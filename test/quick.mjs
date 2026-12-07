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
await ev('document.body.classList.add("idle");0');await until(5);await S(3500);await shot('q8');for(const v of[58,66,80,110]){await ev('seekTo('+v+')');await S(2500);await shot('q'+v);console.log(v,JSON.stringify(await ev('song&&song.title')))}
// the whole radio playlist, by jumping through a 45-minute flight
await ev('flight=WS.createFlight("full");0');for(let v=20;v<2700;v+=90){await ev('seekTo('+v+')');await S(1500);console.log(v,await ev('JSON.stringify([sound.playing()&&sound.playing().title, WS.music.list[WS.music.where(t,t-175).i].title])'))}
await S(1500);await shot('booklet');await ev('document.getElementById("pass").classList.remove("away");document.getElementById("credits").open=true;0');await S(1500);await shot('credits');
ch.kill();srv.kill();fs.unlinkSync(SITE+'test-page.html');process.exit()
