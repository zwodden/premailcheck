// Private static review build. No worker, API, live verification, credentials or data storage.
import assert from 'node:assert/strict';
import {cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {boardingPass} from '../src/boarding-pass.js';

const root=fileURLToPath(new URL('../dist-direct/',import.meta.url));
assert.ok(process.env.PMC_STAGE_DIR,'Set a fresh PMC_STAGE_DIR');
const target=resolve(process.env.PMC_STAGE_DIR);
mkdirSync(target,{recursive:false});
for(const dir of ['email-assets','boarding-pass','check-your-inbox','boarding-confirmed','confirm-boarding','unsubscribe','unsubscribed','privacy'])mkdirSync(resolve(target,dir));
const read=path=>readFileSync(resolve(root,path),'utf8');
const write=(path,data)=>writeFileSync(resolve(target,path),data);
for(const path of ['favicon.svg','boarding.css','design-system.css','Geist-Variable.woff2','GeistMono-Variable.woff2','OFL.txt','hero-ui.js','email-assets/logo-v1.png','email-assets/runway-v1.png','email-assets/logo-v2.png','email-assets/runway-v2.png'])cpSync(resolve(root,path),resolve(target,path));
const meta='<meta name="robots" content="noindex,nofollow,noarchive">';
const banner='<div style="background:#FAF9F6;color:#57534E;text-align:center;padding:8px;font:14px Arial,sans-serif">PRIVATE SYNTHETIC PREVIEW — no real subscription or email</div>';
// Keep the revised homepage layout and client code; strip search/verification metadata and install a no-network fixture before the client.
// Only local static scripts are allowed by the staging Content Security Policy.
const html=read('index.html').replace(/<meta name="msvalidate\.01"[^>]*>\s*/,'')
 .replace(/<link rel="canonical"[^>]*>\s*/,'')
 .replace(/<meta (?:property="og:[^"]+"|name="twitter:[^"]+")[^>]*>\s*/g,'')
 .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>\s*/,'')
 .replace('<title>',''+meta+'\n<title>')
 .replace('<script src="/waitlist.js','<script src="/staging-fixture.js" defer></script>\n<script src="/waitlist.js');
assert.ok(html.includes('/staging-fixture.js')&&html.includes(meta)&&!html.includes('https://premailcheck.com'));
write('index.html',html);
const client=read('waitlist.js').replace('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit','/staging-verification.js');
assert.ok(client.includes('/staging-verification.js')&&!client.includes('https://challenges.cloudflare.com'));
write('waitlist.js',client);
// Do not delegate any call to native fetch. The original submit handler exercises its actual pending/retry state,
// and the synthetic response exercises navigation without saving input or sending email.
write('staging-fixture.js',String.raw`'use strict';
window.fetch=async (path,options={})=>{
 if(path==='/api/waitlist/config'&&(!options.method||options.method==='GET'))return new Response(JSON.stringify({enabled:true,siteKey:'fixture-only'}),{headers:{'Content-Type':'application/json'}});
 if(path==='/api/waitlist'&&options.method==='POST'){
   await new Promise(resolve=>setTimeout(resolve,500));
   return new Response(JSON.stringify({ok:true,message:'Private staging: no signup created and no email was sent.'}),{status:202,headers:{'Content-Type':'application/json'}});
 }
 throw new Error('Network disabled in private staging');
};
`);
write('staging-verification.js',String.raw`'use strict';
let fixtureOptions;
window.turnstile={
 render:(selector,options)=>{
   fixtureOptions=options;
   const box=document.createElement('div');box.id='synthetic-widget';
   box.style.cssText='height:65px;width:300px;max-width:100%;border:1px solid #858F89;background:#FAF9F6;display:grid;place-items:center;font-size:14px;text-align:center';
   box.textContent='Private staging — no real signup';
   document.querySelector(selector).append(box);
   options.callback('fixture-token');return 1;
 },
 reset:()=>fixtureOptions?.callback('fixture-token'),
 remove:()=>document.querySelector('#synthetic-widget')?.remove()
};
`);
const mail=boardingPass('/confirm-boarding/','/unsubscribe/').html.replaceAll('https://premailcheck.com','').replace(/(<body[^>]*>)/,'$1'+banner);
write('boarding-pass/index.html',mail);
// Preview label, separate from the production design. The synthetic action only navigates to a labelled mock result.
write('boarding.css',read('boarding.css')+'\n.preview-label{grid-column:8/-1;justify-self:end;text-align:right;color:var(--muted);font-size:var(--size-small);line-height:1.5}@media(max-width:960px){.preview-label{grid-column:1/-1;justify-self:start;text-align:left;margin-top:var(--space-8)}}\n');
const previewLabel='<span class="preview-label">Private staging — simulated action only</span>';
for(const name of ['confirm-boarding','unsubscribe']){
 const page=read(name+'/index.html').replace(/<script[^>]*><\/script>/g,'<script src="/staging-action.js" defer></script>').replace('</header>',previewLabel+'</header>');
 write(name+'/index.html',page);
}
write('staging-action.js',String.raw`'use strict';
const panel=document.querySelector('main .card'),button=document.querySelector('#confirm');
button.disabled=false;button.dataset.state='idle';
button.addEventListener('click',()=>{
 if(button.disabled)return;
 button.disabled=true;button.dataset.state='loading';button.textContent='Processing…';button.setAttribute('aria-busy','true');
 window.setTimeout(()=>window.location.assign(panel.dataset.action==='confirm'?'/boarding-confirmed/':'/unsubscribed/'),350);
});
`);
for(const name of ['check-your-inbox','boarding-confirmed','unsubscribed']){
 const page=read(name+'/index.html').replace(/<script[^>]*><\/script>/g,'').replace('id="verified" hidden','id="verified"').replace('id="unverified"','id="unverified" hidden').replace('</header>',previewLabel+'</header>');
 write(name+'/index.html',page);
}
write('privacy/index.html','<!doctype html><html lang="en"><meta charset="utf-8">'+meta+'<title>Synthetic preview</title><h1>Private synthetic preview</h1><p>No personal data is collected, no email is sent, and no waitlist action is performed.</p><a href="/">Return to homepage</a></html>');
write('404.html','<!doctype html><html lang="en"><meta charset="utf-8">'+meta+'<title>Not available</title><h1>Not available in synthetic staging</h1><a href="/">Return to homepage</a></html>');
write('robots.txt','User-agent: *\nDisallow: /\n');
write('_headers',`/*
  X-Robots-Tag: noindex, nofollow, noarchive
  Cache-Control: no-store
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'none'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self'; script-src 'self'; connect-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
  Permissions-Policy: camera=(), microphone=(), geolocation=()
`);
const expected=['404.html','Geist-Variable.woff2','GeistMono-Variable.woff2','OFL.txt','_headers','boarding-confirmed/index.html','check-your-inbox/index.html','boarding-pass/index.html','confirm-boarding/index.html','unsubscribe/index.html','boarding.css','design-system.css','email-assets/logo-v1.png','email-assets/runway-v1.png','email-assets/logo-v2.png','email-assets/runway-v2.png','favicon.svg','hero-ui.js','index.html','privacy/index.html','robots.txt','staging-action.js','staging-fixture.js','staging-verification.js','unsubscribed/index.html','waitlist.js'].sort();
assert.deepEqual(readdirSync(target,{recursive:true,withFileTypes:true}).filter(e=>e.isFile()).map(e=>resolve(e.parentPath||e.path,e.name).slice(target.length+1)).sort(),expected);
for(const path of expected.filter(p=>p.endsWith('.html')&&p!=='index.html')){
 const page=readFileSync(resolve(target,path),'utf8');
 const action=['confirm-boarding/index.html','unsubscribe/index.html'].includes(path);
 if(action)assert.ok(page.includes('<script src="/staging-action.js" defer></script>'));
 assert.doesNotMatch(action?page.replace('<script src="/staging-action.js" defer></script>',''):page,/<form|<script|https:\/\/premailcheck\.com/i);
}
console.log('Staging static allowlist verified; no worker, API files or live network connections.');
