// Renders the preview flight's sound offline and reports loudness (LUFS) and tone for the mix, the music alone and the cabin alone.
// node test/sound.mjs [--wav]   (--wav also writes test/out/mix.wav)
import {spawn} from 'child_process';import fs from 'fs';import {fileURLToPath} from 'url';
const D=fileURLToPath(new URL('./out/',import.meta.url)),SITE=fileURLToPath(new URL('../site/',import.meta.url)),WAV=process.argv.includes('--wav');fs.mkdirSync(D,{recursive:true});
const srv=spawn('python3',['-m','http.server','8774','--bind','127.0.0.1','-d',SITE],{stdio:'ignore'});
const ch=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--remote-debugging-port=9374','--user-data-dir='+D+'prof-sound','--mute-audio','about:blank'],{stdio:'ignore'});
const S=ms=>new Promise(r=>setTimeout(r,ms));await S(3000);
try{
const tb=(await (await fetch('http://127.0.0.1:9374/json')).json()).find(x=>x.type=='page');
const ws=new WebSocket(tb.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let n=0,P={};const C=(method,params={})=>new Promise(r=>{P[++n]=r;ws.send(JSON.stringify({id:n,method,params}))});
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id)P[m.id](m.result||m.error)};
const ev=async x=>{const r=await C('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value};
await C('Page.enable');await C('Network.enable');await C('Network.setCacheDisabled',{cacheDisabled:true});await C('Page.navigate',{url:'http://127.0.0.1:8774/voice.js'});await S(800);
for(const f of['flight','voice','music','sound'])await ev(await fs.promises.readFile(SITE+f+'.js','utf8')+';0');
await ev(`(${function(){
  const SR=48000,T=[0,18,27,39,56,66,84,96,120,148,168,180,190];
  const N=['boarding','taxi','roll','cloud','climb','cruise','turbulence','cruise2','descent','final','rollout','after'];
  window.render=async function(L){
    const ctx=new OfflineAudioContext(2,SR*190,SR),bufs=[];for(const i of[0,1])bufs[i]=await ctx.decodeAudioData(await (await fetch(WS.music.list[i].file)).arrayBuffer());
    const eng=WS._SoundEngine(ctx,{seed:7,music:{list:WS.music.list,get:i=>bufs[i]||null},state:WS.createFlight('preview').at(0)}),fl=WS.createFlight('preview');
    eng.setLevels(L);
    const ab=await (await fetch('voice.wav')).arrayBuffer();eng.setVoice(await ctx.decodeAudioData(ab));
    let k=0;
    const step=t=>{for(;k<fl.events.length&&fl.events[k].t<=t;k++)eng.event(fl.events[k].name);eng.update(fl.at(t));eng.pump(.25)};
    for(let t=.1;t<189.8;t+=.1)ctx.suspend(t).then(()=>{try{step(t)}catch(e){window.err=String(e.stack)}ctx.resume()});
    step(0);const b=await ctx.startRendering();b.stats=eng.stats;return b;
  };
  function bq(x,c){const y=new Float32Array(x.length);let a=0,b=0;for(let i=0;i<x.length;i++){const v=x[i],o=c[0]*v+a;a=c[1]*v-c[3]*o+b;b=c[2]*v-c[4]*o;y[i]=o}return y}
  const K1=[1.53512485958697,-2.69169618940638,1.19839281085285,-1.69065929318241,.73248077421585],K2=[1,-2,1,-1.99004745483398,.99007225036621];
  const bp=(f,oct)=>{const w=2*Math.PI*f/SR,al=Math.sin(w)*Math.sinh(Math.LN2/2*oct*w/Math.sin(w)),z=1+al;return[al/z,0,-al/z,-2*Math.cos(w)/z,(1-al)/z]};
  const F=[40,80,160,320,640,1280,2560,5120,10240];
  window.measure=function(b){
    const ch=[b.getChannelData(0),b.getChannelData(1)],kw=ch.map(x=>bq(bq(x,K1),K2)),bands=F.map(f=>bq(bq(ch[0],bp(f,1)),bp(f,1)));
    const ms=(x,a,z)=>{let s=0;for(let i=a;i<z;i++)s+=x[i]*x[i];return s/(z-a)},db=v=>+(10*Math.log10(v+1e-12)).toFixed(1);
    return N.map((name,i)=>{const a=T[i]*SR,z=T[i+1]*SR;let pk=0,c=0,l=0,r=0;for(let j=a;j<z;j++){pk=Math.max(pk,Math.abs(ch[0][j]),Math.abs(ch[1][j]));c+=ch[0][j]*ch[1][j];l+=ch[0][j]**2;r+=ch[1][j]**2}
      return{name,lufs:+(db(ms(kw[0],a,z)+ms(kw[1],a,z))-.7).toFixed(1),pk:db(pk*pk),corr:+(c/Math.sqrt(l*r+1e-12)).toFixed(2),bands:bands.map(x=>Math.round(db(ms(x,a,z))))}});
  };
  window.wav=function(b){const n=b.length,o=new Int16Array(n*2),l=b.getChannelData(0),r=b.getChannelData(1);for(let i=0;i<n;i++){o[2*i]=Math.max(-1,Math.min(1,l[i]))*32767;o[2*i+1]=Math.max(-1,Math.min(1,r[i]))*32767}window.pcm=new Uint8Array(o.buffer)};
  window.chunk=(a,z)=>{let s='';for(const v of pcm.subarray(a,z))s+=String.fromCharCode(v);return btoa(s)};
}})();0`);
for(const[name,L]of[['mix',{music:.8,cabin:.8}],['music',{music:.8,cabin:0}],['cabin',{music:0,cabin:.8}]]){
  const r=await ev(`render(${JSON.stringify(L)}).then(b=>{${name=='mix'&&WAV?'wav(b);':''}return{m:measure(b),s:b.stats,e:window.err}})`);
  console.log('\n'+name.toUpperCase(),JSON.stringify(r.s),r.e||'');console.log('phase         LUFS   peak  corr | 40  80 160 320 640 1k3 2k6 5k1 10k (dB)');
  for(const p of r.m)console.log(p.name.padEnd(12),String(p.lufs).padStart(6),String(p.pk).padStart(6),String(p.corr).padStart(5),'|',p.bands.map(x=>String(x).padStart(3)).join(' '));
}
if(WAV){const len=await ev('pcm.length'),parts=[];for(let i=0;i<len;i+=1<<20)parts.push(Buffer.from(await ev(`chunk(${i},${Math.min(len,i+(1<<20))})`),'base64'));
  const h=Buffer.alloc(44);h.write('RIFF');h.writeUInt32LE(36+len,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(2,22);h.writeUInt32LE(48000,24);h.writeUInt32LE(192000,28);h.writeUInt16LE(4,32);h.writeUInt16LE(16,34);h.write('data',36);h.writeUInt32LE(len,40);fs.writeFileSync(D+'mix.wav',Buffer.concat([h,...parts]))}
}finally{ch.kill();srv.kill()}
process.exit()
