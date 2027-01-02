import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const client=readFileSync(new URL('../public/waitlist.js',import.meta.url),'utf8');
async function setup(responses,{navigationThrows=false}={}){
 const label={textContent:''},arrow={hidden:false};
 const button={disabled:true,dataset:{},querySelector:selector=>selector==='.button-label'?label:arrow,setAttribute:()=>{}},result={textContent:''},warning={textContent:''},container={hidden:false},inboxLink={hidden:true};
 const inputs=[{value:'synthetic@example.com',validity:{valid:true},disabled:false},{checked:true,disabled:false,setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},focus(){this.focused=true}},{value:'',disabled:false}];
 const listeners={},form={email:inputs[0],consent:inputs[1],companyWebsite:inputs[2],dataset:{},hidden:true,querySelector:()=>button,querySelectorAll:()=>inputs,checkValidity:()=>true,reportValidity:()=>true,addEventListener:(name,fn)=>listeners[name]=fn};
 let widgetOptions,resetCount=0,removeCount=0,posts=[],redirects=[];
 const turnstile={render:(selector,opts)=>{widgetOptions=opts;return 1},reset:()=>{resetCount++;widgetOptions.callback('fresh-token')},remove:()=>{removeCount++}};
 const document={getElementById:id=>id==='boarding-form'?form:id==='captcha'?container:id==='consent-warning'?warning:id==='inbox-link'?inboxLink:result,createElement:()=>({}),head:{append:script=>script.onload()}};
 const fetch=async(path,opts)=>{if(path.endsWith('/config'))return Response.json({enabled:true,siteKey:'test'});posts.push(JSON.parse(opts.body));return responses.shift()};
 await runInNewContext(client,{document,window:{turnstile,location:{assign:path=>{if(navigationThrows)throw Error("Navigation blocked");redirects.push(path)}}},fetch});
 widgetOptions.callback('first-token');
 const submit=()=>listeners.submit({preventDefault(){}});
 return {form,button,label,arrow,result,warning,container,inboxLink,posts,redirects,input:()=>listeners.input(),submit,resetCount:()=>resetCount,removeCount:()=>removeCount,inputs};
}
test('client success redirects immediately without flashing a second label or removing the widget',async()=>{
 const s=await setup([Response.json({ok:true,message:'Check your inbox for a boarding pass.'},{status:202})]);
 await s.submit();await s.submit();
 assert.deepEqual(s.redirects,['/check-your-inbox/']);assert.equal(s.posts.length,1);assert.equal(s.posts[0].turnstileToken,'first-token');assert.equal(s.posts[0].consent,true);
 assert.equal(s.result.textContent,'Request accepted. Opening your inbox instructions.');
 assert.equal(s.resetCount(),0);assert.equal(s.removeCount(),0);assert.equal(s.container.hidden,false);assert.equal(s.button.disabled,true);assert.equal(s.label.textContent,'Join the boarding list');assert.equal(s.arrow.hidden,false);assert.equal(s.button.dataset.state,'success');
 assert.equal(s.inboxLink.hidden,true);
});
test('client server configuration failure displays code, blocks repeat and preserves address',async()=>{
 const s=await setup([Response.json({ok:false,code:'PMC-V02',message:'Unavailable',retry:false},{status:503})]);
 await s.submit();await s.submit();
 assert.equal(s.posts.length,1);assert.equal(s.resetCount(),0);assert.equal(s.button.disabled,true);assert.match(s.result.textContent,/PMC-V02/);assert.equal(s.form.email.value,'synthetic@example.com');assert.equal(s.label.textContent,'Verification unavailable');assert.equal(s.button.dataset.state,'blocked');
});
test('client expired verification resets once and a new submit uses the fresh token',async()=>{
 const s=await setup([Response.json({ok:false,code:'PMC-V03',message:'Expired',retry:true},{status:400}),Response.json({ok:true,message:'Check inbox'},{status:202})]);
 await s.submit();assert.match(s.result.textContent,/PMC-V03/);assert.equal(s.resetCount(),1);assert.equal(s.button.disabled,false);assert.equal(s.label.textContent,'Try again');assert.equal(s.button.dataset.state,'error');
 await s.submit();assert.equal(s.posts.length,2);assert.equal(s.posts[1].turnstileToken,'fresh-token');assert.equal(s.resetCount(),1);assert.equal(s.removeCount(),0);
});

test('invalid email disables button; valid email without consent shows accessible warning and never posts',async()=>{
 const s=await setup([]);s.form.consent.checked=false;
 for(const value of ['', 'incorrect', 'name@domain', 'name..x@example.com','name@example.c']){
  s.form.email.value=value;s.input();assert.equal(s.button.disabled,true,value);await s.submit();
 }
 s.form.email.value='synthetic@example.com';s.input();assert.equal(s.button.disabled,false);
 await s.submit();assert.equal(s.posts.length,0);assert.equal(s.warning.textContent,'Please check the required consent box to continue.');
 assert.equal(s.form.consent.focused,true);assert.equal(s.form.consent['aria-invalid'],'true');assert.equal(s.resetCount(),0);
 s.form.consent.checked=true;s.input();assert.equal(s.warning.textContent,'');assert.equal(s.form.consent['aria-invalid'],undefined);
});

test('while response is pending the clicked label and widget stay stable, duplicate submission is blocked, and navigation waits for acceptance',async()=>{
 let resolve;
 const response=new Promise(r=>{resolve=r});
 const s=await setup([response]);
 const pending=s.submit();
 assert.equal(s.label.textContent,'Join the boarding list');assert.equal(s.button.disabled,true);assert.equal(s.button.dataset.state,'loading');assert.equal(s.form.dataset.state,'loading');assert.equal(s.arrow.hidden,false);assert.equal(s.container.hidden,false);
 await s.submit();assert.equal(s.posts.length,1);assert.deepEqual(s.redirects,[]);
 resolve(Response.json({ok:true},{status:202}));await pending;
 assert.deepEqual(s.redirects,['/check-your-inbox/']);assert.equal(s.label.textContent,'Join the boarding list');assert.equal(s.form.dataset.state,'success');
});
test('accepted signup remains complete if browser navigation throws, presenting a direct fallback link without repeating signup',async()=>{
 const s=await setup([Response.json({ok:true},{status:202})],{navigationThrows:true});
 await s.submit();await s.submit();
 assert.equal(s.posts.length,1);assert.equal(s.button.disabled,true);assert.equal(s.form.dataset.state,'navigation-error');assert.equal(s.inboxLink.hidden,false);assert.equal(s.resetCount(),0);
 assert.match(s.result.textContent,/Request accepted/);
});
