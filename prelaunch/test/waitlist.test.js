import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handle} from '../src/waitlist.js';
import {boardingPass} from '../src/boarding-pass.js';
const origin='https://premailcheck.com', now=1800000000;
function db(){
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('../migrations/0001_waitlist.sql',import.meta.url),'utf8'));
 return {sql,prepare(query){return {bind(...args){return {first:async()=>sql.prepare(query).get(...args),run:async()=>sql.prepare(query).run(...args)}}}}}
}
function setup(){
 const d=db(), sent=[],calls=[];
 const env={WAITLIST_ENABLED:'true',PRIVACY_NOTICE_READY:'true',WAITLIST_DB:d,TURNSTILE_SITE_KEY:'test',TURNSTILE_SECRET_KEY:'test',RESEND_API_KEY:'test',SENDER_EMAIL:'boarding@updates.premailcheck.com',RATE_LIMIT_SECRET:'test-rate-secret'.repeat(4),UNSUBSCRIBE_SECRET:'test-unsub-secret'.repeat(4)};
 const fetcher=async(url,opts)=>{calls.push(url);const body=url.includes('siteverify')?Object.fromEntries(new URLSearchParams(opts.body)):JSON.parse(opts.body);
  if(url.includes('siteverify'))return Response.json(body.response==='valid'?{success:true,hostname:'premailcheck.com',action:'waitlist'}:{success:false,'error-codes':['invalid-input-response']});
  if(url==='https://api.resend.com/emails'){sent.push(body);return Response.json({id:'synthetic-message-'+sent.length})}
  throw new Error('unexpected outbound request')
 };
 const call=(path,body,{time=now,env:override=env,source=origin,ip='192.0.2.1',fetch:f=fetcher,method=body===undefined?'GET':'POST',host=origin,extraHeaders={}}={})=>handle(new Request(host+path,{method,headers:{origin:source,'content-type':'application/json','CF-Connecting-IP':ip,...extraHeaders},...(body===undefined?{}:{body:JSON.stringify(body)})}),override,{now:time,fetcher:f})
 const signup=(email='test@example.com',extra={},opts={})=>call('/api/waitlist',{email,consent:true,turnstileToken:'valid',companyWebsite:'',...extra},opts)
 const confirmToken=()=>sent.at(-1).text.match(/confirm-boarding\/#token=([a-f0-9]{64})/)[1]
 const unsubToken=()=>sent.at(-1).text.match(/unsubscribe\/#token=([a-f0-9-]{36}\.[a-f0-9]{64})/)[1]
 return {d,env,sent,calls,call,signup,confirmToken,unsubToken}
}
test('disabled by default, no secrets returned',async()=>{const s=setup();const r=await s.call('/api/waitlist/config',undefined,{env:{...s.env,PRIVACY_NOTICE_READY:'false'}});assert.deepEqual(await r.json(),{enabled:false,siteKey:null});assert.equal((await s.signup(undefined,{}, {env:{...s.env,WAITLIST_ENABLED:'false'}})).status,503);assert.equal(s.sent.length,0)})
test('enabled configuration returns public key only',async()=>{const s=setup();assert.deepEqual(await (await s.call('/api/waitlist/config')).json(),{enabled:true,siteKey:'test'})})
test('reject cross-origin and provider hostname',async()=>{const s=setup();assert.equal((await s.signup(undefined,{}, {source:'https://example.com'})).status,403);assert.equal((await s.signup(undefined,{}, {host:'https://example.pages.dev'})).status,404);assert.equal(s.sent.length,0)})
test('validation, consent, honeypot, captcha',async()=>{const s=setup();for(const [email,extra] of [['bad',{}],['test@example.com',{consent:false}],['test@example.com',{companyWebsite:'spam'}],['test@example.com',{turnstileToken:'invalid'}]]) assert.equal((await s.signup(email,extra)).status,400);assert.equal(s.sent.length,0)})
test('signup persists hashed token, sends boarding pass and confirms exactly once',async()=>{const s=setup();assert.equal((await s.signup(' Test@Example.com ')).status,202);assert.equal(s.sent.length,1);const row=s.d.sql.prepare('select * from subscribers').get();assert.equal(row.email,'test@example.com');assert.equal(row.state,'pending');assert.equal(row.verify_hash.length,64);assert.notEqual(row.verify_hash,s.confirmToken());assert.match(s.sent[0].html,/Confirm boarding/);const t=s.confirmToken();assert.equal((await s.call('/api/waitlist/confirm',{token:t})).status,200);assert.equal(s.d.sql.prepare('select state,verify_hash from subscribers').get().state,'confirmed');assert.equal(s.d.sql.prepare('select verify_hash from subscribers').get().verify_hash,null);assert.equal((await s.call('/api/waitlist/confirm',{token:t})).status,400)})
test('duplicate pending and confirmed email do not resend',async()=>{const s=setup();await s.signup();assert.equal((await s.signup()).status,202);await s.call('/api/waitlist/confirm',{token:s.confirmToken()});assert.equal((await s.signup(undefined,{}, {time:now+7200})).status,202);assert.equal(s.sent.length,1)})
test('confirmation expires and GET avoids side effects',async()=>{const s=setup();await s.signup();assert.equal((await s.call('/api/waitlist/confirm')).status,405);assert.equal((await s.call('/api/waitlist/confirm',{token:s.confirmToken()},{time:now+86401})).status,400);assert.equal(s.d.sql.prepare('select state from subscribers').get().state,'pending')})
test('unsubscribe stable, signed, idempotent and works when collection paused',async()=>{const s=setup();await s.signup();await s.call('/api/waitlist/confirm',{token:s.confirmToken()});const token=s.unsubToken();assert.equal((await s.call('/api/waitlist/unsubscribe',{token:token.slice(0,-1)+(token.endsWith('0')?'1':'0')})).status,400);assert.equal((await s.call('/api/waitlist/unsubscribe',{token},{env:{...s.env,WAITLIST_ENABLED:'false'}})).status,200);assert.equal((await s.call('/api/waitlist/unsubscribe',{token})).status,200);assert.equal(s.d.sql.prepare('select state from subscribers').get().state,'unsubscribed')})
test('unsubscribed address can explicitly opt in again after cooldown',async()=>{const s=setup();await s.signup();await s.call('/api/waitlist/unsubscribe',{token:s.unsubToken()});assert.equal((await s.signup(undefined,{}, {time:now+3601})).status,202);assert.equal(s.sent.length,2);assert.equal(s.d.sql.prepare('select state from subscribers').get().state,'pending')})
test('IP quota blocks sixth request, daily cap fails closed',async()=>{const s=setup();for(let i=0;i<5;i++)assert.equal((await s.signup('user'+i+'@example.com')).status,202);assert.equal((await s.signup('next@example.com')).status,429);const day=Math.floor(now/86400);s.d.sql.prepare('INSERT INTO rate_limits VALUES(?,?,?) ON CONFLICT(scope) DO UPDATE SET count=excluded.count').run('send:'+day,80,now+86400);assert.equal((await s.signup('other@example.com',{}, {ip:'192.0.2.2'})).status,503);assert.equal(s.sent.length,5)})
test('provider failure fails closed and never confirms',async()=>{const s=setup(),f=async(u)=>u.includes('siteverify')?Response.json({success:true,hostname:'premailcheck.com',action:'waitlist'}):new Response('rejected',{status:429});assert.equal((await s.signup(undefined,{}, {fetch:f})).status,503);assert.equal(s.d.sql.prepare('select state from subscribers').get().state,'pending')})
test('malformed and oversized requests rejected',async()=>{const s=setup();const r=await handle(new Request(origin+'/api/waitlist',{method:'POST',headers:{origin,'content-type':'application/json'},body:'x'.repeat(9000)}),s.env);assert.equal(r.status,400);assert.equal(s.sent.length,0)})
test('email is text and HTML, no external image tracking, link escaping',()=>{const m=boardingPass('https://premailcheck.com/confirm-boarding/#token=a&b','https://premailcheck.com/unsubscribe/#token=c&d');assert.match(m.html,/a&amp;b/);assert.match(m.html,/c&amp;d/);assert.match(m.text,/unsubscribe/);assert.equal([...m.html.matchAll(/<img[^>]+src="([^"]+)"/gi)].length,2);assert.ok([...m.html.matchAll(/<img[^>]+src="([^"]+)"/gi)].every(x=>/^https:\/\/premailcheck\.com\/email-assets\/(logo|runway)-v2\.png$/.test(x[1])));assert.doesNotMatch(m.html,/%%(?:CONFIRM|UNSUBSCRIBE)_URL%%/)})


test('retired private test cannot bypass activation flags',async()=>{
 const s=setup(),secret='a'.repeat(64),env={...s.env,WAITLIST_ENABLED:'false',PRIVACY_NOTICE_READY:'false',OWNER_TEST_EMAIL:'owner@example.com',OWNER_TEST_SECRET:secret};
 const opts={env,extraHeaders:{'X-PMC-Owner-Test':secret}};
 assert.deepEqual(await (await s.call('/api/waitlist/config',undefined,opts)).json(),{enabled:false,siteKey:null});
 assert.equal((await s.signup('owner@example.com',{},opts)).status,503);
 assert.equal(s.sent.length,0);
});
test('expired public pending records are removed but opt-outs, confirmed and owner-test rows remain',async()=>{
 const s=setup();await s.signup('expired@example.com');await s.signup('confirmed@example.com');await s.call('/api/waitlist/confirm',{token:s.confirmToken()});await s.signup('optout@example.com');await s.call('/api/waitlist/unsubscribe',{token:s.unsubToken()});await s.signup('owner@example.com');
 s.d.sql.prepare("UPDATE subscribers SET consent_version='owner-test-v1' WHERE email='owner@example.com'").run();
 assert.equal((await s.signup('new@example.com',{}, {time:now+8*86400})).status,202);
 assert.deepEqual(s.d.sql.prepare('SELECT email FROM subscribers ORDER BY email').all().map(x=>x.email),['confirmed@example.com','new@example.com','optout@example.com','owner@example.com']);
});
test('historical confirmed private test can join only with new public consent and fresh confirmation',async()=>{
 const s=setup();await s.signup('owner@example.com');await s.call('/api/waitlist/confirm',{token:s.confirmToken()});
 s.d.sql.prepare("UPDATE subscribers SET consent_version='owner-test-v1'").run();
 assert.equal((await s.signup('owner@example.com',{}, {time:now+7200})).status,202);
 const row=s.d.sql.prepare('SELECT state,consent_version FROM subscribers').get();
 assert.equal(row.state,'pending');assert.equal(row.consent_version,'launch-only-v1');assert.equal(s.sent.length,2);
});
test('public notice and consent agree on launch-only emails and privacy contact',()=>{
 const notice=readFileSync(new URL('../public/privacy/index.html',import.meta.url),'utf8');
 const main=readFileSync(new URL('../public/index.html',import.meta.url),'utf8');
 assert.match(notice,/mailto:privacy@premailcheck\.com/);assert.match(notice,/seven days/i);assert.match(notice,/24 hours/i);assert.match(notice,/unsubscribe/i);assert.match(main,/Privacy notice/);
});


test('correct verified sender and strong secret lengths are required without changing activation logic',async()=>{
 const s=setup();
 for(const change of [{SENDER_EMAIL:'boarding@other.example'},{RATE_LIMIT_SECRET:'short'},{UNSUBSCRIBE_SECRET:'short'},{WAITLIST_DB:null}]){
  const env={...s.env,...change};assert.deepEqual(await (await s.call('/api/waitlist/config',undefined,{env})).json(),{enabled:false,siteKey:null});
 }
 assert.deepEqual(await (await s.call('/api/waitlist/config',undefined,{env:{...s.env,SENDER_EMAIL:'boarding@updates.premailcheck.com'}})).json(),{enabled:true,siteKey:'test'});
});

test('Siteverify uses form encoding and an idempotency UUID; expected hostname and action remain enforced',async()=>{
 const s=setup();
 const f=async(url,opts)=>{if(url.includes('siteverify')){
  const payload=new URLSearchParams(opts.body);assert.equal(opts.headers['Content-Type'],'application/x-www-form-urlencoded');assert.equal(payload.get('response'),'valid');assert.equal(payload.get('secret'),s.env.TURNSTILE_SECRET_KEY);assert.match(payload.get('idempotency_key'),/^[a-f0-9-]{36}$/);return Response.json({success:true,hostname:'premailcheck.com',action:'waitlist'});
 } return Response.json({id:'synthetic-provider-id'})};
 assert.equal((await s.signup(undefined,{}, {fetch:f})).status,202);
});
test('verification error mapping identifies failed provider stage without email or database side effects',async()=>{
 const scenarios=[
  [{success:false,'error-codes':['invalid-input-secret']},503,'PMC-V02',false],
  [{success:false,'error-codes':['timeout-or-duplicate']},400,'PMC-V03',true],
  [{success:false,'error-codes':['invalid-input-response']},400,'PMC-V04',true],
  [{success:false,'error-codes':['internal-error']},503,'PMC-V10',false],
  [{success:true,hostname:'other.example',action:'waitlist'},503,'PMC-V07',false],
  [{success:true,hostname:'premailcheck.com',action:'wrong'},503,'PMC-V08',false]
 ];
 for(const [payload,status,code,retry] of scenarios){
  const s=setup(),f=async url=>{assert.match(url,/siteverify/);return Response.json(payload)};
  const r=await s.signup(undefined,{}, {fetch:f});
  assert.equal(r.status,status);const d=await r.json();assert.equal(d.code,code);assert.equal(d.retry,retry);
  assert.equal(s.d.sql.prepare('SELECT count(*) AS n FROM subscribers').get().n,0);
  assert.equal(s.sent.length,0);
 }
});
test('non-2xx error bodies are parsed, but non-2xx success responses never pass',async()=>{
 const cases=[
  [Response.json({success:false,'error-codes':['invalid-input-secret']},{status:400}),'PMC-V02'],
  [Response.json({success:false,'error-codes':['bad-request']},{status:400}),'PMC-V09'],
  [new Response('error',{status:502}),'PMC-V06-HTTP-502'],
  [new Response('not JSON'),'PMC-V06-RESPONSE'],
  [Response.json({success:true,hostname:'premailcheck.com',action:'waitlist'},{status:400}),'PMC-V06-HTTP-400']
 ];
 for(const [response,code] of cases){
  const s=setup();const r=await s.signup(undefined,{}, {fetch:async()=>response});assert.equal(r.status,503);assert.equal((await r.json()).code,code);assert.equal(s.sent.length,0);
 }
});
test('network failure reports network-specific code without leaking exceptions',async()=>{
 const s=setup();const r=await s.signup(undefined,{}, {fetch:async()=>{throw new Error('private provider detail')}});assert.equal(r.status,503);const b=await r.json();assert.equal(b.code,'PMC-V06-NET');assert.doesNotMatch(JSON.stringify(b),/private provider detail/);
});
test('retired diagnostic route rejects all requests before external or database access',async()=>{
 const s=setup(),path='/api/waitlist/diagnostics/'+'a'.repeat(48)+'?probe=turnstile';
 for(const method of ['GET','POST']){
  const r=await s.call(path,method==='POST'?{}:undefined,{method});assert.equal(r.status,404);
 }
 assert.equal(s.calls.length,0);assert.equal(s.sent.length,0);
});

test('apex sender uses only the domain-restricted apex key and legacy sender is a reversible explicit choice',async()=>{
 const s=setup(), apex={...s.env,SENDER_EMAIL:'updates@premailcheck.com'};
 assert.deepEqual(await (await s.call('/api/waitlist/config',undefined,{env:apex})).json(),{enabled:false,siteKey:null});
 assert.equal((await s.signup('apex@example.com',{}, {env:apex})).status,503);
 assert.equal(s.sent.length,0);
 const both={...apex,RESEND_APEX_API_KEY:'synthetic-apex-key'};
 const observed=[];
 const f=async(url,opts)=>{
  if(url.includes('siteverify'))return Response.json({success:true,hostname:'premailcheck.com',action:'waitlist'});
  observed.push({authorization:opts.headers.Authorization,from:JSON.parse(opts.body).from});
  return Response.json({id:'synthetic-id'});
 };
 assert.deepEqual(await (await s.call('/api/waitlist/config',undefined,{env:both})).json(),{enabled:true,siteKey:'test'});
 assert.equal((await s.signup('apex@example.com',{}, {env:both,fetch:f})).status,202);
 assert.equal((await s.signup('legacy@example.com',{}, {env:{...both,SENDER_EMAIL:s.env.SENDER_EMAIL},fetch:f})).status,202);
 assert.deepEqual(observed,[
  {authorization:'Bearer synthetic-apex-key',from:'PreMailCheck <updates@premailcheck.com>'},
  {authorization:'Bearer test',from:'PreMailCheck <boarding@updates.premailcheck.com>'}
 ]);
});
