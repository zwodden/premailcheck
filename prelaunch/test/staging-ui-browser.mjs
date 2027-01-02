import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve} from 'node:path';
const dir=resolve(process.env.PMC_STAGE_DIR),output=resolve(process.env.PMC_STAGE_SCREENSHOTS);
mkdirSync(output,{recursive:true});
const csp=readFileSync(resolve(dir,'_headers'),'utf8').match(/Content-Security-Policy: (.+)/)[1];
assert.match(csp,/connect-src 'none'/);assert.match(csp,/form-action 'none'/);
const origin='https://staging.premailcheck.com';
const types={html:'text/html',js:'application/javascript',svg:'image/svg+xml',png:'image/png',woff2:'font/woff2',css:'text/css'};
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROMIUM_PATH||undefined});
try{
 for(const [width,height] of [[1440,900],[390,844],[1366,768],[1280,720],[1280,650]]){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage(),requests=[];
  await page.route('**/*',async route=>{
   const req=route.request(), url=new URL(req.url());
   requests.push([req.method(),url.origin,url.pathname]);
   if(url.origin!==origin||req.method()!=='GET'||url.pathname.startsWith('/api/'))return route.abort();
   const p=resolve(dir,'.'+(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
   if(!p.startsWith(dir+'/')||!existsSync(p))return route.abort();
   return route.fulfill({body:readFileSync(p),contentType:types[p.split('.').pop()]||'application/octet-stream',headers:{'Content-Security-Policy':csp,'X-Robots-Tag':'noindex, nofollow, noarchive'}});
  });
  await page.goto(origin+'/');await page.locator('#synthetic-widget').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  assert.equal(await page.locator('h1').textContent(),'Great things take preparation.');
  assert.equal(await page.locator('.wordmark').evaluate(el=>window.getComputedStyle(el).gap),'8px');
  assert.equal(await page.locator('#synthetic-widget').textContent(),'Private staging — no real signup');
  assert.equal(await page.locator('button[type=submit]').isDisabled(),true);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  const layout=await page.evaluate(()=>({headlineBottom:document.querySelector('.content').getBoundingClientRect().bottom,sceneTop:document.querySelector('.scene').getBoundingClientRect().top,sceneBottom:document.querySelector('.scene').getBoundingClientRect().bottom,formTop:document.querySelector('form').getBoundingClientRect().top,buttonBottom:document.querySelector('button').getBoundingClientRect().bottom,footerBottom:document.querySelector('footer').getBoundingClientRect().bottom,scrollHeight:document.documentElement.scrollHeight}));
  console.log('Staging viewport '+width+'x'+height+': '+JSON.stringify(layout));
  if(width===390){
    assert.ok(layout.headlineBottom<=layout.sceneTop&&layout.sceneBottom<=layout.formTop,'mobile layout order');
    assert.ok(layout.buttonBottom<=height+1,'CTA below first mobile screen');
  }else assert.ok(layout.scrollHeight<=height+1&&layout.footerBottom<=height+1,'desktop scroll '+JSON.stringify(layout));
  const size=width===1440||width===390?String(width):width+'x'+height;
  await page.screenshot({path:resolve(output,'staging-'+size+'.png'),fullPage:width===390});
  await page.locator('#email').fill('invalid');assert.equal(await page.locator('button[type=submit]').isDisabled(),true);
  await page.locator('#email').fill('synthetic@example.com');assert.equal(await page.locator('button[type=submit]').isEnabled(),true);
  await page.locator('button[type=submit]').click();assert.match(await page.locator('#consent-warning').textContent(),/required consent box/);
  assert.equal(await page.locator('input[name=consent]').getAttribute('aria-invalid'),'true');
  await page.screenshot({path:resolve(output,'staging-consent-'+size+'.png'),fullPage:width===390});
  await page.locator('input[name=consent]').check();assert.equal(await page.locator('#consent-warning').textContent(),'');
  await page.locator('button[type=submit]').click();
  await page.waitForURL('**/check-your-inbox/');assert.equal(await page.locator('h1').textContent(),'Check your inbox.');
  assert.equal(await page.locator('.preview-label').count(),1);
  assert.equal(await page.locator('.brand').evaluate(el=>window.getComputedStyle(el).gap),'8px');
  const art=page.locator('.mail-flight'),plane=page.locator('.flight-plane');
  assert.equal(await art.getAttribute('aria-hidden'),'true');assert.equal(await plane.evaluate(el=>window.getComputedStyle(el).animationName),'none');
  const positions=await page.evaluate(()=>{const a=document.querySelector('.mail-flight').getBoundingClientRect(),b=document.querySelector('a.primary').getBoundingClientRect(),c=document.querySelector('.card').getBoundingClientRect();return {art:{left:a.left,top:a.top,bottom:a.bottom,right:a.right},cta:{bottom:b.bottom},card:{right:c.right},scrollHeight:document.documentElement.scrollHeight}});
  assert.ok(positions.scrollHeight<=height+1,'inbox page scroll '+JSON.stringify(positions));
  if(width<=960)assert.ok(positions.art.top>=positions.cta.bottom,'mobile artwork must follow the CTA');
  else assert.ok(positions.art.left>positions.card.right,'desktop artwork must be right of the text');
  assert.ok(requests.every(([method,source,path])=>method==='GET'&&source===origin&&!path.startsWith('/api/')));
  await page.screenshot({path:resolve(output,'staging-inbox-'+size+'.png'),fullPage:width===390});
  if(width===1440||width===390){
    await page.emulateMedia({reducedMotion:'no-preference'});await page.reload();await page.locator('.flight-plane').waitFor();
    assert.equal(await page.locator('.flight-plane').evaluate(el=>window.getComputedStyle(el).animationName),'mail-flight-in');
    const motion=await page.locator('.flight-plane').evaluate(el=>{
      const a=el.getAnimations()[0];if(!a)throw Error('No flight animation');
      const box=()=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}};
      a.pause();const frames=[];
      for(let t=0;t<=1600;t+=100){a.currentTime=t;frames.push({t,distance:parseFloat(window.getComputedStyle(el).offsetDistance),...box()})}
      return {frames,duration:a.effect.getTiming().duration,iterations:a.effect.getTiming().iterations,keyframes:a.effect.getKeyframes().length};
    });
    assert.equal(motion.duration,1600);assert.equal(motion.iterations,1);assert.equal(motion.keyframes,2);
    assert.equal(motion.frames[0].distance,0);assert.equal(motion.frames.at(-1).distance,100);
    assert.ok(motion.frames.every((f,i)=>i===0||f.distance>motion.frames[i-1].distance),'motion distance must advance continuously');
    assert.ok(motion.frames.at(-1).x>motion.frames[0].x+40,'plane did not travel across the illustration');
    await page.locator('.flight-plane').evaluate(el=>{el.getAnimations()[0].currentTime=700});
    await page.screenshot({path:resolve(output,'staging-inbox-flight-'+size+'.png'),fullPage:true});
    await page.locator('.flight-plane').evaluate(el=>{el.getAnimations()[0].finish()});
    await page.emulateMedia({reducedMotion:'reduce'});
    assert.equal(await page.locator('.flight-plane').evaluate(el=>window.getComputedStyle(el).animationName),'none');
    const still=await plane.boundingBox();const final=motion.frames.at(-1);
    assert.ok(Math.abs(still.x-final.x)<2&&Math.abs(still.y-final.y)<2,'animated plane must finish at the reduced-motion pose '+JSON.stringify({still,final}));
    console.log('Continuous mail-flight '+size+': '+JSON.stringify(motion));
    await page.goto(origin+'/boarding-pass/');await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    assert.equal(await page.locator('a.cta').getAttribute('href'),'/confirm-boarding/');
    assert.equal(await page.locator('img[src*=logo-v2]').evaluate(el=>window.getComputedStyle(el.parentElement).paddingRight),'8px');
    await page.screenshot({path:resolve(output,'staging-email-'+size+'.png'),fullPage:true});
    for(const [action,target] of [['confirm-boarding','boarding-confirmed'],['unsubscribe','unsubscribed']]){
      await page.goto(origin+'/'+action+'/');await page.locator('#confirm:not([disabled])').waitFor();assert.equal(await page.locator('.preview-label').count(),1);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.screenshot({path:resolve(output,'staging-'+action+'-'+size+'.png'),fullPage:true});
      await page.locator('#confirm').click();await page.waitForURL('**/'+target+'/');assert.equal(await page.locator('#verified').isVisible(),true);
      await page.screenshot({path:resolve(output,'staging-'+target+'-'+size+'.png'),fullPage:true});
    }
    assert.ok(requests.every(([method,source,path])=>method==='GET'&&source===origin&&!path.startsWith('/api/')));
  }
  await context.close();
 }
 // Fresh browser contexts + a deliberately gated font response prove that the
 // optional font cannot replace a visible fallback on either primary screen.
 for(const [width,height] of [[1440,900],[390,844]])for(const path of ['/','/check-your-inbox/']){
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce'});
  const page=await context.newPage();let releaseFont;const gate=new Promise(resolve=>{releaseFont=resolve});
  let fontRequested=false;
  await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.origin!==origin||req.method()!=='GET'||url.pathname.startsWith('/api/'))return route.abort();
   const p=resolve(dir,'.'+(url.pathname.endsWith('/')?url.pathname+'index.html':url.pathname));
   if(!p.startsWith(dir+'/')||!existsSync(p))return route.abort();
   if(url.pathname==='/Geist-Variable.woff2'){fontRequested=true;await gate}
   return route.fulfill({body:readFileSync(p),contentType:types[p.split('.').pop()]||'application/octet-stream',headers:{'Content-Security-Policy':csp}});
  });
  const geometry=()=>page.evaluate(()=>{
   const coords=r=>[r.x,r.y,r.width,r.height].map(v=>Math.round(v*100)/100);
   return [...document.querySelectorAll('h1, main p, .wordmark, .brand, .primary, button[type=submit]')].filter(el=>el.getBoundingClientRect().height).map(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    return {text:el.textContent.trim(),box:coords(el.getBoundingClientRect()),lines:[...range.getClientRects()].map(coords)};
   });
  });
  try{
   await page.goto(origin+path,{waitUntil:'domcontentloaded'});
   if(path==='/')await page.locator('#synthetic-widget').waitFor();
   await page.waitForTimeout(350);assert.ok(fontRequested,'font preload must request Geist');
   assert.equal(await page.locator('h1').isVisible(),true);
   const before=await geometry();
   const response=page.waitForResponse(r=>r.url().endsWith('/Geist-Variable.woff2'));
   releaseFont();await response;await page.evaluate(()=>document.fonts.ready);await page.waitForTimeout(150);
   const after=await geometry();assert.deepEqual(after,before,'slow font caused visible geometry change '+width+' '+path);
   console.log('Delayed font settled without text or layout changes: '+width+' '+path);
  }finally{releaseFont();await context.close()}
 }
 console.log('Staged static asset browser QA passed at desktop and mobile viewport sizes; no API or external requests.');
}finally{await browser.close()}
