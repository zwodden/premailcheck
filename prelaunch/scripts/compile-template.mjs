// Source HTML and image assets are separate from the email sending logic.
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const html=readFileSync(resolve(root,'templates/boarding-pass.html'),'utf8');
for(const token of ['%%CONFIRM_URL%%','%%UNSUBSCRIBE_URL%%']){
 if(html.split(token).length!==2) throw Error('Expected exactly one '+token);
}
writeFileSync(resolve(root,'src/boarding-pass-template.generated.js'),'// Generated; edit templates/boarding-pass.html instead.\nexport const boardingTemplate='+JSON.stringify(html)+';\n');
const assets=resolve(root,'public/email-assets');
mkdirSync(assets,{recursive:true});
for(const [source,dest] of [['logo.png.b64','logo-v1.png'],['runway.png.b64','runway-v1.png'],['logo-v2.png.b64','logo-v2.png'],['runway-v2.png.b64','runway-v2.png']]){
 const bytes=Buffer.from(readFileSync(resolve(root,'templates/assets',source),'utf8'),'base64');
 if(bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a'||bytes.length>150000) throw Error('Invalid email image: '+source);
 writeFileSync(resolve(assets,dest),bytes);
}
