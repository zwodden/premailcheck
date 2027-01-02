import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../public/'+p,import.meta.url),'utf8');
const pages=['index.html','check-your-inbox/index.html','confirm-boarding/index.html','boarding-confirmed/index.html','unsubscribe/index.html','unsubscribed/index.html','privacy/index.html','404.html'];
test('all public web pages preload Geist and use the same no-late-swap font policy',()=>{
 for(const file of pages){
  const html=read(file);
  assert.match(html,/<link rel="preload" href="\/Geist-Variable\.woff2" as="font" type="font\/woff2" crossorigin>/,file);
  assert.match(html,/design-system\.css\?v=0\.1\.14/,file);
  assert.doesNotMatch(html,/@font-face|font-display:swap/,file);
 }
 const css=read('design-system.css');
 assert.match(css,/font-display:optional/);
 assert.match(css,/size-adjust:104\.5%/);
 assert.match(css,/--sans:Geist,"Geist Fallback"/);
});
test('the single motion-path animation has a static accessible fallback and no intermediate keyframes',()=>{
 const css=read('boarding.css');
 assert.match(css,/@media\(prefers-reduced-motion:no-preference\)/);
 assert.match(css,/offset-rotate:auto/);
 assert.match(css,/@keyframes mail-flight-in\{from\{offset-distance:0%\}to\{offset-distance:100%\}\}/);
 const inbox=read('check-your-inbox/index.html');
 assert.match(inbox,/aria-hidden="true" focusable="false"/);
 assert.match(inbox,/class="flight-plane" transform="translate\(282 155\) rotate\(-9\)"/);
 for(const file of ['confirm-boarding/index.html','boarding-confirmed/index.html'])assert.doesNotMatch(read(file),/mail-flight--animated/);
});
