// Synthetic browser QA for the prelaunch design. All network is intercepted.
import {chromium} from 'playwright';
import {setTimeout} from 'node:timers';
import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../public');
const debug=resolve(root,'../scripts/ui-grid-debug.js');
const baseline=process.env.PMC_UI_BASELINE;
const output=process.env.PMC_UI_OUTPUT||resolve(root,'../../ui-checks');
mkdirSync(output,{recursive:true});
const origin='https://premailcheck.com';
const browser=await chromium.launch({headless:true,args:['--no-sandbox'],executablePath:process.env.CHROMIUM_PATH||undefined});
const cases=[];
async function releasePost(state,count){for(let i=0;i<100&&(!state.release||state.posts<count);i++)await new Promise(r=>setTimeout(r,20));assert.equal(state.posts,count);assert.ok(state.release);const release=state.release;state.release=null;release()}
const contentTypes={html:'text/html',css:'text/css',js:'application/javascript',svg:'image/svg+xml',woff2:'font/woff2',png:'image/png'};
const baseKeys=['index.html','waitlist.js'];
function mime(path){return contentTypes[path.split('.').pop()]||'application/octet-stream'}
async function open(viewport,{variant='after',reducedMotion='reduce',javaScriptEnabled=true,touch=false}={}){
 const context=await browser.newContext({viewport,deviceScaleFactor:1,reducedMotion,javaScriptEnabled,hasTouch:touch,isMobile:touch});
 const page=await context.newPage();
 const state={posts:0,release:null};
 if(javaScriptEnabled)await page.addInitScript(()=>{window.pmcShifts=[];new window.PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.pmcShifts.push(e.value)}).observe({type:'layout-shift',buffered:true})});
 await page.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(url.hostname==='challenges.cloudflare.com'){
     const body="window.turnstile={render:(selector,opts)=>{window.fixtureOpts=opts;const el=document.querySelector(selector),box=document.createElement('div');box.id='synthetic-widget';box.style.cssText='height:65px;width:300px;max-width:100%;border:1px solid #858F89;background:#FAF9F6;display:grid;place-items:center;font-size:14px';box.textContent='Synthetic verification';el.append(box);opts.callback('fixture-token');return 1},reset:()=>window.fixtureOpts.callback('retry-token'),remove:()=>document.querySelector('#synthetic-widget')?.remove()};";
     return route.fulfill({contentType:'application/javascript',body});
   }
   if(url.origin!==origin)return route.abort();
   if(url.pathname==='/api/waitlist/config')return route.fulfill({json:{enabled:true,siteKey:'fixture-only'}});
   if(url.pathname==='/api/waitlist'){
     assert.equal(req.method(),'POST');state.posts++;
     const data=req.postDataJSON();assert.equal(data.email,'synthetic@example.com');assert.equal(data.consent,true);
     assert.equal(data.turnstileToken,state.posts===1?'fixture-token':'retry-token');
     await new Promise(r=>{state.release=r});
     return route.fulfill(state.posts===1?{status:400,json:{ok:false,code:'TEST',message:'Synthetic error — no message sent.',retry:true}}:{status:202,json:{ok:true,message:'Synthetic success — no message sent.'}});
   }
   if(url.pathname.startsWith('/api/'))return route.abort();
   const relative=url.pathname.endsWith('/')?url.pathname.slice(1)+'index.html':url.pathname.slice(1);
   const path=resolve(root,relative);
   if(!path.startsWith(root+'/'))return route.abort();
   const file=variant==='before'&&baseline&&baseKeys.includes(relative)?resolve(baseline,relative):path;
   try{return route.fulfill({contentType:mime(file),body:readFileSync(file)})}catch{return route.fulfill({status:404,body:'Not found'})}
 });
 await page.goto(origin+'/',{waitUntil:'domcontentloaded'});
 if(javaScriptEnabled){await page.locator('#synthetic-widget').waitFor();await page.evaluate(()=>document.fonts.ready)}
 return {context,page,state};
}
async function inventory(page){
 return page.evaluate(()=>{
  function visible(el){const r=el.getBoundingClientRect(),s=window.getComputedStyle(el);return r.width>0&&r.height>0&&r.right>=0&&s.visibility==='visible'&&s.display!=='none'&&!el.closest('script,style,svg title,svg desc,.trap,#synthetic-widget')}
  const groups={size:{},weight:{},family:{}},details=[];
  function add(el,txt,style=window.getComputedStyle(el)){
   const values={size:style.fontSize,weight:style.fontWeight,family:style.fontFamily};
   for(const [key,value] of Object.entries(values))groups[key][value]=(groups[key][value]||0)+1;
   details.push({text:txt,...values});
  }
  for(const el of document.body.querySelectorAll('*')){
   if(!visible(el))continue;
   const direct=[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent.trim()).filter(Boolean).join(' ');
   if(direct)add(el,direct);
   if(el instanceof window.HTMLInputElement&&el.placeholder)add(el,'[placeholder] '+el.placeholder,window.getComputedStyle(el,'::placeholder'));
  }
  return {groups,details,elementCount:details.length};
 });
}
async function grid(page){
 return page.evaluate(()=>{
   const rect=sel=>{const r=document.querySelector(sel).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right}};
   const rootStyle=window.getComputedStyle(document.documentElement);
   const margin=parseFloat(rootStyle.getPropertyValue('--grid-margin')),gap=parseFloat(rootStyle.getPropertyValue('--grid-gap')),count=parseInt(rootStyle.getPropertyValue('--grid-columns'));
   const col=(window.innerWidth-2*margin-(count-1)*gap)/count;
   const lines=Array.from({length:count},(_,i)=>[margin+i*(col+gap),margin+i*(col+gap)+col]);
   const boxes=Object.fromEntries(['header','.wordmark','main','.content','h1','.content>p','.waitlist','button','.scene','footer'].map(s=>[s,rect(s)]));
   const error=(val,candidates)=>Math.min(...candidates.map(x=>Math.abs(val-x)));
   const offsets=Object.fromEntries(['header','main','.content','.scene','.waitlist','footer'].map(s=>[s,{left:error(boxes[s].x,lines.map(x=>x[0])),right:error(boxes[s].right,lines.map(x=>x[1]))}]));
   return {margin,gap,count,col,lines,boxes,offsets,overflow:document.documentElement.scrollWidth>window.innerWidth};
 });
}
async function lines(page){
 return page.evaluate(()=>{
   const selectors=['h1','.content>p','.consent span','.notice','.scene-note span:first-child','.scene-note span:last-child'];
   return Object.fromEntries(selectors.map(selector=>{
     const el=document.querySelector(selector),walker=document.createTreeWalker(el,window.NodeFilter.SHOW_TEXT);
     const rows=[];let node;
     while((node=walker.nextNode())){for(let i=0;i<node.length;i++){
       const range=document.createRange();range.setStart(node,i);range.setEnd(node,i+1);const rect=range.getBoundingClientRect();
       if(!rect.height)continue;
       let row=rows.find(x=>Math.abs(x.y-rect.y)<3);if(!row){row={y:rect.y,text:''};rows.push(row)}row.text+=node.textContent[i];
     }}
     return [selector,rows.map(r=>({text:r.text.trim(),characters:r.text.trim().length}))];
   }));
 });
}
async function styles(page){return page.evaluate(()=>{
 const resolve=(s,pseudo)=>{const c=window.getComputedStyle(document.querySelector(s),pseudo);return {foreground:c.color,background:c.backgroundColor,outline:c.outlineColor,border:c.borderTopColor,transform:c.transform}};
 return {canvas:resolve('body').background==='rgba(0, 0, 0, 0)'?window.getComputedStyle(document.documentElement).backgroundColor:resolve('body').background,heading:resolve('h1'),sentence:resolve('.content>p'),label:resolve('.waitlist label'),consent:resolve('.consent'),link:resolve('.consent a'),notice:resolve('.notice'),status:resolve('.status'),footer:resolve('footer'),input:resolve('#email'),placeholder:resolve('#email','::placeholder'),button:resolve('button'),arrow:resolve('.button-arrow'),hold:resolve('.hold-marker')};
})}
function components(color){
 const numbers=color.match(/-?\d*\.?\d+/g).map(Number);
 if(color.startsWith('color(srgb'))return numbers.slice(0,3);
 return numbers.slice(0,3).map(x=>x/255);
}
function brightness(c){return components(c).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0)}
function ratio(a,b){const x=brightness(a),y=brightness(b);return +( (Math.max(x,y)+.05)/(Math.min(x,y)+.05) ).toFixed(2)}
function ratios(s){
 const result=Object.fromEntries(['heading','sentence','label','consent','link','notice','status','footer','placeholder'].map(k=>[k,ratio(s[k].foreground,s.canvas)]));
 return {...result,inputText:ratio(s.input.foreground,s.input.background),inputBorder:ratio(s.input.border,s.input.background),button:ratio(s.button.foreground,s.button.background),hold:ratio(s.hold.foreground,s.hold.background),focus:ratio(s.input.outline,s.canvas)};
}
async function screenshot(page,name,fullPage=false){await page.screenshot({path:resolve(output,name+'.png'),fullPage})}
async function blur(page,name,viewport){
 const png=await page.screenshot();
 const context=await browser.newContext({viewport,deviceScaleFactor:1});
 const blurred=await context.newPage();
 await blurred.setContent('<style>html,body{margin:0;overflow:hidden;background:#FAF9F6}img{display:block;width:100vw;height:100vh;filter:blur(10px)}</style><img alt="" src="data:image/png;base64,'+png.toString('base64')+'">');
 await blurred.locator('img').evaluate(img=>img.decode());
 await screenshot(blurred,name);await context.close();
}
try{
 for(const viewport of [{width:1440,height:900},{width:390,height:844}]){
   if(baseline){
     const {page,context}=await open(viewport,{variant:'before'});
     const typography=await inventory(page);
     await screenshot(page,'before-'+viewport.width,true);
     cases.push({variant:'before',width:viewport.width,typography,lines:await lines(page)});
     await context.close();
   }
   const {page,context,state}=await open(viewport);
   const typography=await inventory(page),layout=await grid(page),wraps=await lines(page);
   await screenshot(page,'after-'+viewport.width);if(viewport.width===390)await screenshot(page,'after-390-full',true);
   writeFileSync(resolve(output,'diagnostic-'+viewport.width+'.json'),JSON.stringify({typography,layout,wraps},null,2));
   const order=await page.evaluate(()=>({heading:document.querySelector('.content').getBoundingClientRect().bottom,sceneTop:document.querySelector('.scene').getBoundingClientRect().top,sceneBottom:document.querySelector('.scene').getBoundingClientRect().bottom,form:document.querySelector('.waitlist').getBoundingClientRect().top,cta:document.querySelector('button').getBoundingClientRect().bottom,scrollHeight:document.documentElement.scrollHeight,viewportHeight:window.innerHeight}));
   if(viewport.width===390){
     assert.ok(order.heading<=order.sceneTop&&order.sceneBottom<=order.form,'mobile hero order '+JSON.stringify(order));
     assert.ok(order.cta<=viewport.height+1,'mobile first-screen CTA '+JSON.stringify(order));
   }else assert.ok(order.scrollHeight<=viewport.height+1,'desktop viewport overflow '+JSON.stringify(order));
   assert.equal(layout.count,viewport.width===1440?12:4);assert.equal(layout.margin,viewport.width===1440?72:20);assert.equal(layout.gap,24);assert.equal(layout.overflow,false);
   for(const [name,error] of Object.entries(layout.offsets))assert.ok(error.left<1&&error.right<1,name+' off grid '+JSON.stringify(error));
   for(const key of ['.wordmark','h1','.content>p','.waitlist','button'])assert.ok(Math.abs(layout.boxes[key].x-layout.margin)<1,key+' off left edge');
   assert.equal(Object.keys(typography.groups.size).length,3,JSON.stringify(typography.groups));
   assert.ok(Object.keys(typography.groups.family).every(family=>family.startsWith('Geist,')),'Unexpected type family');
   for(const row of Object.values(wraps).flat())assert.ok(row.characters<=65,'Line >65 characters: '+row.text);
   const disabled=await styles(page),disabledRatios=ratios(disabled);
   for(const [caption,number] of Object.entries(disabledRatios)){if(caption==='focus')continue;assert.ok(number>=(caption==='inputBorder'?3:4.5),caption+' contrast '+number)}
   assert.equal(await page.getByRole('button').isDisabled(),true);
   await blur(page,'blur-'+viewport.width,viewport);
   await page.addScriptTag({path:debug});
   await page.locator('body').press('g');
   assert.equal(await page.locator('#pmc-grid-overlay > div').count(),layout.count);
   assert.equal(await page.locator('#pmc-grid-overlay').evaluate(el=>window.getComputedStyle(el).pointerEvents),'none');
   await screenshot(page,'grid-'+viewport.width);
   await page.locator('body').press('g');assert.equal(await page.locator('#pmc-grid-overlay').count(),0);
   await page.locator('#email').focus();await page.keyboard.press('g');assert.equal(await page.locator('#pmc-grid-overlay').count(),0);
   await page.locator('#email').fill('invalid');assert.equal(await page.getByRole('button').isDisabled(),true);
   await page.locator('#email').fill('synthetic@example.com');
   await page.getByRole('button').click();assert.match(await page.locator('#consent-warning').innerText(),/required consent box/);assert.equal(state.posts,0);assert.equal(await page.locator('input[name=consent]').getAttribute('aria-invalid'),'true');
   await screenshot(page,'consent-warning-'+viewport.width);
   await page.locator('input[name=consent]').check();assert.equal(await page.locator('#consent-warning').textContent(),'');
   const button=page.getByRole('button');assert.equal(await button.isEnabled(),true);
   const enabled=await styles(page);assert.ok(ratio(enabled.button.foreground,enabled.button.background)>=4.5);
   await screenshot(page,'enabled-'+viewport.width);
   // Keyboard focus and native checkbox/submit states.
   await page.locator('#email').focus();await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').getAttribute('name'),'consent');
   await page.keyboard.press('Tab');assert.equal(await page.locator(':focus').getAttribute('href'),'/privacy/');
   await page.keyboard.press('Tab');assert.equal(await button.evaluate(el=>el===document.activeElement),true);
   const focus=await button.evaluate(el=>({color:window.getComputedStyle(el).outlineColor,width:window.getComputedStyle(el).outlineWidth,offset:window.getComputedStyle(el).outlineOffset,visible:el.matches(':focus-visible')}));
   assert.equal(focus.visible,true);assert.equal(focus.width,'3px');assert.ok(ratio(focus.color,disabled.canvas)>=3);
   // Mouse hover/press need normal motion; reduced-motion context must not translate.
   await button.hover();assert.equal(await page.locator('.button-arrow').evaluate(el=>window.getComputedStyle(el).transform),'none');
   const initialButton=await button.boundingBox();
   await page.keyboard.press('Enter');await page.waitForFunction(()=>document.querySelector('button').dataset.state==='loading');
   const loading=await styles(page);assert.equal(await button.getAttribute('aria-busy'),'true');assert.equal(await button.isDisabled(),true);
   assert.equal(await page.locator('.button-label').innerText(),'Join the boarding list');
   const pendingButton=await button.boundingBox();for(const key of ['width','height','x','y'])assert.ok(Math.abs(initialButton[key]-pendingButton[key])<1,'loading button moved '+key);
   assert.equal(await page.locator('.button-arrow').evaluate(el=>window.getComputedStyle(el,'::after').animationName),'none');
   assert.equal(await page.locator('#captcha').isVisible(),true);
   assert.ok(ratio(loading.button.foreground,loading.button.background)>=4.5);await screenshot(page,'loading-'+viewport.width);
   await releasePost(state,1);
   await page.waitForFunction(()=>document.querySelector('button').dataset.state==='error');assert.equal(await page.locator('.button-label').innerText(),'Try again');
   assert.equal(await button.isEnabled(),true);const error=await styles(page);assert.ok(ratio(error.button.foreground,error.button.background)>=4.5);await screenshot(page,'error-'+viewport.width);
   await button.click();await page.waitForFunction(()=>document.querySelector('button').dataset.state==='loading');await releasePost(state,2);
   await page.waitForURL('**/check-your-inbox/');
   assert.equal(await page.getByRole('heading',{name:'Check your inbox.'}).isVisible(),true);
   assert.equal(await page.locator('a.primary').getAttribute('href'),'/');
   await screenshot(page,'success-'+viewport.width);
   cases.push({variant:'after',width:viewport.width,typography,grid:layout,lines:wraps,colors:{disabled:disabledRatios,enabled:ratio(enabled.button.foreground,enabled.button.background),loading:ratio(loading.button.foreground,loading.button.background),error:ratio(error.button.foreground,error.button.background),focus:ratio(focus.color,disabled.canvas)},states:['disabled','missing consent warning','enabled','keyboard focus','Enter','loading','error/retry','success'],syntheticPosts:state.posts});
   await context.close();
   // Normal-motion entrance, mouse hover/press or touch, accessibility and fallback.
   const motion=await open(viewport,{reducedMotion:'no-preference',touch:viewport.width===390});
   const m=motion.page;
   const reveal=await m.evaluate(()=>{
     const h=document.querySelector('h1'),b=document.querySelector('button'),animations=[...h.querySelectorAll('.headline-letter')].flatMap(x=>x.getAnimations()).concat(h.nextElementSibling.getAnimations(),b.getAnimations());
     return {aria:h.getAttribute('aria-label'),text:h.textContent,letters:h.querySelectorAll('.headline-letter').length,animationEnd:Math.max(0,...animations.map(a=>a.effect.getComputedTiming().endTime))};
   });
   assert.equal(reveal.text,'Great things take preparation.');assert.equal(reveal.aria,reveal.text);assert.ok(reveal.letters>0);assert.ok(reveal.animationEnd<=1201&&reveal.animationEnd>=1000,JSON.stringify(reveal));
   await m.waitForFunction(()=>!document.querySelector('.headline-letter'));assert.equal(await m.getByRole('heading',{name:'Great things take preparation.'}).count(),1);
   const shifts=await m.evaluate(()=>window.pmcShifts.reduce((a,b)=>a+b,0));
   await m.locator('#email').fill('synthetic@example.com');await m.locator('input[name=consent]').check();
   let gesture;
   if(viewport.width===1440){
     const btn=m.getByRole('button');await btn.hover();await m.waitForTimeout(180);
     const hs=await styles(m);assert.equal(hs.arrow.transform,'matrix(1, 0, 0, 1, 2, 0)');assert.ok(ratio(hs.button.foreground,hs.button.background)>=4.5);
     await m.mouse.down();const press=await btn.evaluate(el=>window.getComputedStyle(el).transform);assert.match(press,/matrix\(0.97,/);
     await m.mouse.move(1,1);await m.mouse.up();assert.equal(motion.state.posts,0);
     gesture={mouseHoverArrowPx:2,pressScale:.97,hoverContrast:ratio(hs.button.foreground,hs.button.background)};
   }else{
     await m.getByRole('button').tap();await m.waitForFunction(()=>document.querySelector('button').dataset.state==='loading');assert.equal(await m.locator('.button-arrow').evaluate(el=>window.getComputedStyle(el,'::after').animationName),'waitlist-spin');await releasePost(motion.state,1);await m.waitForFunction(()=>document.querySelector('button').dataset.state==='error');gesture={touchTap:'passed'};
   }
   cases.push({variant:'motion',width:viewport.width,reveal,syntheticCLS:shifts,gesture});await motion.context.close();
   const fallback=await open(viewport,{javaScriptEnabled:false});
   assert.equal(await fallback.page.getByRole('heading',{name:'Great things take preparation.'}).isVisible(),true);assert.equal(await fallback.page.locator('#boarding-form').isVisible(),false);await fallback.context.close();
   cases.push({variant:'no-js',width:viewport.width,headingVisible:true,waitlistHidden:true});
   writeFileSync(resolve(output,'ui-report.json'),JSON.stringify(cases,null,2));
   console.log('UI checks completed at '+viewport.width+'px');
 }
 // Test viewport heights as well as widths; a wide laptop window may be considerably
 // shorter than its screen. Natural scrolling is retained for truly short windows.
 for(const viewport of [{width:1366,height:768},{width:1280,height:720},{width:1440,height:700},{width:1280,height:650},{width:1024,height:600}]){
   for(const variant of baseline?['before','after']:['after']){
     const {page,context}=await open(viewport,{variant});
     const fit=await page.evaluate(()=>{
       const root=document.documentElement,button=document.querySelector('button'),footer=document.querySelector('footer');
       return {scrollHeight:root.scrollHeight,scrollWidth:root.scrollWidth,innerHeight:window.innerHeight,innerWidth:window.innerWidth,buttonBottom:button.getBoundingClientRect().bottom,footerBottom:footer.getBoundingClientRect().bottom,overflowY:window.getComputedStyle(root).overflowY,bodyOverflowY:window.getComputedStyle(document.body).overflowY};
     });
     const name=variant+'-'+viewport.width+'x'+viewport.height;
     await screenshot(page,name);
     cases.push({variant:'viewport-fit-'+variant,width:viewport.width,height:viewport.height,fit});
     writeFileSync(resolve(output,'ui-report.json'),JSON.stringify(cases,null,2));
     if(variant==='after'){
       assert.equal(fit.scrollWidth,viewport.width,'horizontal overflow '+name);
       assert.ok(!['hidden','clip'].includes(fit.overflowY)&&!['hidden','clip'].includes(fit.bodyOverflowY),'scroll locked '+name);
       if(viewport.height>=650){
         assert.ok(fit.scrollHeight<=viewport.height+1&&fit.footerBottom<=viewport.height+1&&fit.buttonBottom<=viewport.height+1,'desktop viewport overflow '+name+' '+JSON.stringify(fit));
       }else{
         await page.locator('footer').scrollIntoViewIfNeeded();
         assert.ok(await page.locator('footer').isVisible(),'short window footer inaccessible');
       }
     }
     await context.close();
   }
 }
}finally{await browser.close()}
