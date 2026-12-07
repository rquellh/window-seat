import {spawn} from 'child_process';import fs from 'fs';
import {fileURLToPath} from 'url';
const D=fileURLToPath(new URL('./out/',import.meta.url)),SITE=fileURLToPath(new URL('../site/',import.meta.url));fs.mkdirSync(D,{recursive:true});
let s=fs.readFileSync(SITE+'index.html','utf8');s=s.replace('<script>\n{\n','<script>\n').replace('}\n</script>\n</body>','</script>\n</body>');fs.writeFileSync(SITE+'test-page.html',s);
const srv=spawn('python3',['-m','http.server','8773','--bind','127.0.0.1','-d',SITE],{stdio:'ignore'});
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=9373','--user-data-dir='+D+'prof','--use-angle=metal','--enable-gpu','--mute-audio','about:blank'],{stdio:'ignore'});
const S=ms=>new Promise(r=>setTimeout(r,ms));await S(3000);
const tb=(await (await fetch('http://127.0.0.1:9373/json')).json()).find(x=>x.type=='page');
const ws=new WebSocket(tb.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let n=0,P={};const C=(method,params={})=>new Promise(r=>{P[++n]=r;ws.send(JSON.stringify({id:n,method,params}))});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)P[m.id](m.result||m.error);else if(m.method=='Runtime.exceptionThrown'||m.method=='Runtime.consoleAPICalled')console.log('EXC',JSON.stringify(m.params).slice(0,500))};
await C('Runtime.enable');await C('Page.enable');await C('Network.enable');await C('Network.setCacheDisabled',{cacheDisabled:true});
const ev=async x=>{const r=await C('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});return r.result?.value??JSON.stringify(r).slice(0,200)};
const size=(w,h)=>C('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
const shot=async f=>fs.writeFileSync(D+f+'.jpg',Buffer.from((await C('Page.captureScreenshot',{format:'jpeg',quality:85})).data,'base64'));
const click=async(x,y)=>{for(const type of['mouseMoved','mousePressed','mouseReleased'])await C('Input.dispatchMouseEvent',{type,x,y,button:'left',clickCount:1})};
const until=async v=>{while(+(await ev('t'))<v)await S(60)};
await size(390,844);await C('Page.navigate',{url:'http://127.0.0.1:8773/test-page.html'});await S(2500);await shot('gate390');
await size(1280,800);await S(1200);await shot('gate');
const b=JSON.parse(await ev('JSON.stringify(document.getElementById("board").getBoundingClientRect())'));await click(b.x+30,b.y+20);
for(const v of[9,33,57.2,61]){await until(v);await shot('t'+v)}
console.log('fps',await ev('new Promise(r=>{let k=0,q=performance.now();(function f(){k++;performance.now()-q>2000?r(k/2):requestAnimationFrame(f)})()})'));
await C('Input.dispatchMouseEvent',{type:'mouseMoved',x:60,y:200});await S(1400);await shot('controls');
// shade drag
const r=JSON.parse(await ev('JSON.stringify(scene.shadeRect())'));const x=r.x+r.w/2;await C('Input.dispatchMouseEvent',{type:'mousePressed',x,y:r.y+40,button:'left',clickCount:1});await C('Input.dispatchMouseEvent',{type:'mouseMoved',x,y:r.y+40+r.h/2,button:'left'});await C('Input.dispatchMouseEvent',{type:'mouseReleased',x,y:r.y+40+r.h/2,button:'left'});console.log('shade',await ev('shade'));await ev('shade=0');
await ev('toggle()');const a=await ev('t');await S(700);console.log('paused',a===await ev('t'));await ev('toggle()');
await size(390,844);await S(800);await C('Input.dispatchMouseEvent',{type:'mouseMoved',x:60,y:700});await S(1500);await shot('fly390');console.log('390',await ev('document.documentElement.scrollWidth+" "+document.getElementById("bar").offsetHeight'));await size(720,800);await S(1500);await shot('fly720');await size(1280,800);
for(const v of[123,143,157]){await until(v);await shot('t'+v)}
while(await ev('mode')!='landed')await S(300);await S(4000);await shot('end');
await ev('document.getElementById("again").click()');await S(1500);await shot('again');await ev('document.getElementById("board").click()');await S(2500);console.log('second flight',await ev('mode+" "+t'));
ch.kill();srv.kill();fs.unlinkSync(SITE+'test-page.html');process.exit()
