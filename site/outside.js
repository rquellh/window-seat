// The world outside the window: sky, volumetric cloud sea, ground, landmarks and the wing.
// Shaders paint in display (sRGB) colour and convert to linear only on output.
(function () {
  var WS = window.WS = window.WS || {}, T = THREE, RAD = Math.PI / 180, WRAP = 24000;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var sst = function (a, b, v) { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  var mix = function (a, b, k) { return a + (b - a) * k; };
  var num = function (v, d) { return typeof v === 'number' && isFinite(v) ? v : d; };
  var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

  // ---------- colour script, keyed on s.sun ----------
  var KEYS = [.16, .42, .58, .8, 1];
  var PAL = {
    uZen: ['#3579bd', '#4169ae', '#3a4f98', '#2c3a80', '#1a2a5e'],
    uMid: ['#86b9d8', '#939cc8', '#8a70b4', '#6a52a2', '#454c94'],
    uLow: ['#fbe0a0', '#fbbf98', '#ee949c', '#c76a96', '#a5729e'],
    uHor: ['#ffc258', '#ff9f5e', '#ff8f66', '#f98a68', '#f09a86'],
    uGlow: ['#ffe7a0', '#ffd28a', '#ffb676', '#d87a60', '#7a4a50'],
    uCLit: ['#fff2d4', '#ffdcbc', '#ffc2aa', '#c489aa', '#6c6690'],
    uCMid: ['#d2a5b4', '#bf93b4', '#b088c0', '#6a5a98', '#3a4070'],
    uCSh: ['#6668ac', '#5f62a6', '#595ca2', '#363b72', '#1c2650'],
    uLandD: ['#2e4f58', '#2c4254', '#272f4c', '#202546', '#151e42'],
    uLandL: ['#6f7a62', '#6a6670', '#524e6e', '#3a3a5e', '#39426e'],
    uWing: ['#7d9fd6', '#6f88c8', '#6474b8', '#46559e', '#2b3868']
  };
  var WET = { uZen: '#6b7b88', uMid: '#939a9e', uLow: '#cdb88f', uHor: '#f6c672', uGlow: '#a8854e', uCLit: '#c8c4b8', uCMid: '#a0a4a6', uCSh: '#7a8288', uLandD: '#37463f', uLandL: '#66735f', uWing: '#8d9aa8' };
  function rgb(h) { var n = parseInt(h.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  for (var pk in PAL) { PAL[pk] = PAL[pk].map(rgb); WET[pk] = rgb(WET[pk]); }

  // ---------- GLSL ----------
  var LIN = 'vec3 toLin(vec3 c){c=clamp(c,0.,1.);return mix(pow((c+.055)/1.055,vec3(2.4)),c/12.92,vec3(lessThanEqual(c,vec3(.04045))));}\n' +
    'float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}\n' +
    'vec3 scr(vec3 a,vec3 b){return 1.-(1.-a)*(1.-b);}\n';
  var OUT = 'gl_FragColor=vec4(toLin(col),alpha);\n#include <colorspace_fragment>\n';
  var QUADV = 'varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,.9999,1.);}';

  var PALU = 'uniform vec3 uZen,uMid,uLow,uHor,uGlow,uCLit,uCMid,uCSh,uLandD,uLandL,uWing;\n';
  // cloud swallowing the plane, and the flood of gold on breaking out; shared by everything drawn
  var FOG = 'uniform vec2 uRes;uniform vec3 uFogC,uFloodC;uniform float uSoft,uCloud,uFlood,uTime,uFogSun,uRain;uniform vec4 uSunPx;uniform sampler2D uNoise;\n' +
    'float wisp(vec2 q){vec2 a=vec2(q.x-uTime*.55,q.y*1.5);float n=texture2D(uNoise,a*.5).b*.62+texture2D(uNoise,vec2(a.x-uTime*.5,a.y)*.85+.3).b*.38;' +
    'n+=.12*(texture2D(uNoise,vec2(a.x*.3-uTime*.4,a.y*1.1)).b-.5);return clamp((n-.5)*3.4+.38,0.,1.);}\n' +
    'vec2 fogQ(){vec2 f=gl_FragCoord.xy/uRes;return vec2(f.x*uRes.x/uRes.y,f.y);}\n' +
    'float fogA(float n){return mix(smoothstep(n*.72,n*.72+.28,uCloud),smoothstep(n*.6-.3,n*.6+.55,uCloud)*.6*smoothstep(0.,.2,uCloud),uSoft);}\n' +
    'vec3 fogCol(vec2 q,float n){float d=length(q-uSunPx.xy);vec3 fc=mix(uFogC*vec3(1.04,1.05,1.12),mix(uFogC,vec3(.72,.62,.74),.30)*vec3(.9,.9,.98),smoothstep(.1,.95,n));return scr(fc,uFloodC*uFogSun*(exp(-d*d*14.)*.7+exp(-d*2.4)*.35));}\n' +
    'vec3 flood(vec3 c,vec2 q){float d=length(q-uSunPx.xy);c=mix(c,c*vec3(1.14,.95,.82),uFlood*.75*exp(-d*.8));return scr(c,uFloodC*uFlood*clamp(exp(-d*d*30.)*.85+exp(-d*3.4)*.42,0.,1.));}\n';

  var SKY = PALU + 'uniform vec3 uSun;uniform float uSunVis,uStar,uCir,uD,uSunR;uniform sampler2D uNoise;\n' +
    'vec3 skyBase(vec3 rd){float x=max(asin(clamp(rd.y,-1.,1.))*57.3,0.);' +
    'vec3 c=mix(uHor,uLow,smoothstep(0.,4.2,x));c=mix(c,uMid,smoothstep(2.4,9.5,x));c=mix(c,uZen,smoothstep(7.,16.5,x));c*=1.-.35*smoothstep(17.,70.,x);' +
    'float a=dot(normalize(rd.xz+1e-5),normalize(uSun.xz));c=mix(c,mix(uMid,c,.55),(1.-smoothstep(.45,.97,a))*(1.-smoothstep(4.,14.,x))*.8);return c;}\n' +
    'vec3 skyGlow(vec3 c,vec3 rd){float g=acos(clamp(dot(rd,uSun),-1.,1.))*57.3;return scr(c,uGlow*uSunVis*(.50*exp(-g*g/14.)+.46*exp(-g/7.)));}\n' +
    'vec3 sky(vec3 rd){vec3 c=skyBase(rd);float e=asin(clamp(rd.y,-1.,1.))*57.3;' +
    // thin cirrus
    'if(e>.4){vec2 q=rd.xz/(rd.y+.09);q.x+=uD*.00008*8.;vec2 w=texture2D(uNoise,q*.021).rg;' +
    'float n=texture2D(uNoise,q*vec2(.034,.05)+w*.035).b*.65+texture2D(uNoise,q*vec2(.10,.19)+w*.06+.4).b*.35;' +
    'float a=smoothstep(.43,.72,n)*smoothstep(.8,4.,e);vec3 cc=mix(uCLit,uHor,.35+.3*smoothstep(8.,2.,e));c=mix(c,scr(c,cc*.62),a*uCir);}' +
    'if(uStar>0.&&e>2.){vec2 s=vec2(atan(rd.z,rd.x),asin(rd.y))*95.;vec2 i=floor(s);vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5453);' +
    'float d=length(s-i-.2-.6*h.xy);c+=uStar*step(.91,h.z)*smoothstep(.10,.02,d)*(h.z-.86)*6.5*smoothstep(3.,12.,e)*vec3(1.,.96,.9);}' +
    'return skyGlow(c,rd);}\n' +
    'vec3 disc(vec3 c,vec3 rd){float g=acos(clamp(dot(rd,uSun),-1.,1.))*57.3;c=scr(c,uGlow*uSunVis*.55*exp(-max(g-uSunR,0.)*1.5));' +
    'return mix(c,mix(vec3(1.,1.,.97),vec3(1.,.96,.82),smoothstep(.0,.5,1.-uSunVis)),smoothstep(uSunR+.07,uSunR-.07,g)*uSunVis*smoothstep(-.001,.002,rd.y));}\n';

  var LAND = 'uniform float uMarsh,uH,uLights;uniform vec2 uFoot;\n' +
    'float n2(vec2 p,float s,int c){vec4 t=texture2D(uNoise,p/s);return c==0?t.r:t.g;}\n' +
    'float ln(float d,float w,float f){return smoothstep(w+f,w-f,d)*clamp(w/f*1.6,0.,1.);}\n' +
    // branching tidal creeks: each order is only as wide as its parent is near, so twigs taper out instead of looping
    'vec3 creeks(vec2 p,float f){vec2 w=texture2D(uNoise,p/4000.).rg*150.+texture2D(uNoise,p/1500.+.5).rg*52.;vec2 w2=w*.55+texture2D(uNoise,p/600.+.2).rg*20.;' +
    'float d0=abs(n2(p+w*1.6,24000.,0))*1000.,d1=abs(n2(p+w,8000.,1))*330.,d2=abs(n2(p+w2,3000.,0))*120.,d3=abs(n2(p+w2*.8,1200.,1))*48.;' +
    'float w0=12.+22.*smoothstep(-.2,.5,texture2D(uNoise,p/8000.+.7).g),w1=1.2+7.*smoothstep(420.,20.,d0)+4.*smoothstep(.1,.6,texture2D(uNoise,p/8000.+.31).r),near=min(d0-w0,d1-w1);' +
    'float w2_=4.2*smoothstep(75.,0.,near)-.5;float nr2=min(near,max(d2-w2_,(near-100.)));float w3=1.9*smoothstep(26.,0.,nr2)-.4;' +
    'float a=max(ln(d0,w0,f),ln(d1,w1,f));a=max(a,ln(d2,max(w2_,0.),f));a=max(a,ln(d3,max(w3,0.),f));' +
    'float e=min(min(d0-w0,d1-w1),min(d2-w2_+max(0.,-w2_)*40.,d3-w3+max(0.,-w3)*40.));return vec3(clamp(a,0.,1.),smoothstep(9.,0.,e),near);}\n' +
    'vec3 water(vec3 rd,vec2 p,float t,float am){float k=am/(1.+t*.0025);vec2 n=(texture2D(uNoise,p/vec2(46.,30.)).rg+texture2D(uNoise,p/vec2(190.,120.)+.2).rg)*k;' +
    'vec3 r=normalize(vec3(rd.x+n.x*.04,abs(rd.y)+n.y*.05+.012,rd.z));r.y=abs(r.y);float F=.42+.58*pow(1.-clamp(abs(rd.y),0.,1.),4.);' +
    'vec3 s=skyGlow(skyBase(normalize(r*vec3(1.,.30,1.))),r);return mix(uLandD*.55+uZen*.12,s,F*.96);}\n' +
    'vec3 hazeC(vec3 rd){vec3 h=normalize(vec3(rd.x,0.004,rd.z));return skyGlow(skyBase(h),h);}\n' +
    'vec3 land(vec2 p,float t,vec3 rd){float f=t*uFoot.x/max(.18,sqrt(max(-rd.y,.0004)));vec3 c;' +
    'float m=texture2D(uNoise,p/6000.).b,g=texture2D(uNoise,p/1000.).b,fine=texture2D(uNoise,p/160.).b;' +
    'c=mix(uLandD*.82,mix(uLandD,uLandL,.32),smoothstep(.3,.7,g));' +
    'if(uMarsh<.99){vec2 q=p/vec2(480.,400.)+texture2D(uNoise,p/6000.).rg*.7;vec2 i=floor(q),r=fract(q);float h=fract(sin(dot(mod(i,60.),vec2(12.99,78.23)))*43758.5);' +
    'float ed=min(min(r.x,1.-r.x),min(r.y,1.-r.y));float fl=step(.56,h)*smoothstep(.02,.05,ed)*smoothstep(.42,.5,m);' +
    'c=mix(c,mix(uLandL,uLandL*1.18+vec3(.04,.02,0.),fract(h*7.3)),fl*.34*smoothstep(90.,8.,f));c*=.9+.2*fine;' +
    'float rv=abs(n2(p+texture2D(uNoise,p/4000.).rg*260.,24000.,0))*1000.;float rw=18.+26.*g*smoothstep(-.2,.4,texture2D(uNoise,p/8000.).g);c=mix(c,water(rd,p,t,.5),ln(rv,rw,f));}' +
    'if(uMarsh>.01){vec3 k=creeks(p,f);vec3 gr=mix(uLandD*.86,mix(uLandD,uLandL,.62),smoothstep(.36,.66,g*.6+fine*.4));' +
    'gr=mix(gr,uLandL*1.02,k.y*.28);gr+=uHor*.05*(m-.4);' +
    'float ham=smoothstep(.60,.66,texture2D(uNoise,p/3000.+.17).b*.8+g*.2);gr=mix(gr,uLandD*.62,ham*(1.-k.x));' +
    'vec3 mk=mix(gr,water(rd,p,t,.8),k.x);c=mix(c,mk,smoothstep(m*.6,m*.6+.4,uMarsh));}' +
    'return c;}\n';

  // ---- aloft: sky + volumetric cloud + far ground ----
  var AIR = 'precision highp sampler3D;varying vec2 vUv;uniform vec3 uR,uU,uF;uniform mat3 uRot;uniform vec2 uJit;uniform float uFrame,uCamY,uOpen,uCloudAmt,uSteps,uTower;uniform sampler3D uVol;uniform vec3 uL;\n' +
    LIN + SKY + LAND +
    'float field(vec3 p,float dist,float lod,out float bil){vec3 q=vec3(p.x+uD,p.y,p.z);float m=texture2D(uNoise,q.xz/12000.).b;float top=150.+260.*(m-.3);' +
    'if(dist>4200.&&uTower>0.){float tw=smoothstep(.49,.68,texture2D(uNoise,q.xz/24000.+vec2(.37,.11)).b)*smoothstep(4200.,8500.,dist);vec2 dz=normalize(p.xz);float a=dot(dz,normalize(uSun.xz));' +
    'tw*=1.-.93*smoothstep(.978,.994,a);top+=tw*uTower*1250.;}' +
    'vec4 a=texture(uVol,q/1500.);bil=a.r;float f=(top-p.y)/150.+(a.r-.5)*3.1+(a.a-.5)*.8;' +
    'if(uOpen>0.){float c=texture2D(uNoise,q.xz/6000.+.6).b*.62+texture2D(uNoise,q.xz/2000.).b*.38;f-=smoothstep(.43,.62,c+uOpen*.05)*uOpen*2.9+max(0.,uOpen-.7)*1.;f=min(f,(p.y-60.)/60.);}' +
    'if(lod>1.5||f<-.35)return f-.32;vec3 d=q+vec3(0.,0.,0.);float fk=smoothstep(3500.,6000.,dist);float b=fk<1.?texture(uVol,d/480.).g:0.;if(fk>0.)b=mix(b,texture(uVol,d/2400.).g,fk);f-=(1.-b)*1.15-.22;if(lod>.5||dist>4500.)return f-.06;' +
    'float c=texture(uVol,d/120.).b;f-=((1.-c)*.26-.06)*smoothstep(4500.,1500.,dist);return f;}\n' +
    'void main(){vec2 nd=(gl_FragCoord.xy-.5+.5)/vec2(uFoot.y,uFoot.y);nd=vUv*2.-1.+uJit;vec3 rd=normalize(uRot*(uF+uR*nd.x+uU*nd.y));' +
    'vec3 haze=hazeC(rd);float Tr=1.,dep=60000.,wd=0.,ws=0.;vec3 acc=vec3(0.);bool hitDone=false;' +
    'if(uCloudAmt>.003){float mx=430.,t0,t1=26000.;if(rd.y<0.){t0=max(0.,(uCamY-mx)/-rd.y);t0=min(t0,4200.);t1=min(t1,(uCamY+(uOpen>.02?-62.:20.))/-rd.y);}else{t0=uCamY<mx?0.:4200.;t1=min(t1,uCamY<mx&&rd.y>.02?max((1700.-uCamY)/rd.y,0.):(1700.-uCamY)/max(rd.y,.001));}' +
    'if(uTower<=0.&&rd.y>=0.&&uCamY>mx)t1=0.;' +
    'float jit=fract(ign(gl_FragCoord.xy)+uFrame*.61803399);float t=t0+jit*(8.+t0*.012),ls=0.;vec3 cc=uCMid,hzc=mix(haze,uLow,.45);float rim=pow(max(dot(rd,uSun),0.),24.);int N=int(uSteps*(1.-.45*smoothstep(0.,.4,uOpen)));' +
    'for(int i=0;i<N;i++){if(t>t1||Tr<.015)break;vec3 p=vec3(0.,uCamY,0.)+rd*t;float bil;float f=field(p,t,0.,bil);float mn=5.+t*.0065;' +
    'if(f>0.){if(ls>0.){float lo=t-ls,hi=t,bq;for(int b=0;b<(t>3000.?6:4);b++){float md=(lo+hi)*.5;if(field(vec3(0.,uCamY,0.)+rd*md,md,0.,bq)>0.)hi=md;else lo=md;}t=hi+mn*.25*jit;p=vec3(0.,uCamY,0.)+rd*t;f=max(field(p,t,0.,bil),.04);}float ds=mn*(.8+.4*jit);ls=0.;float den=clamp(f*6.,0.,1.)*.085*uCloudAmt;float a=1.-exp(-den*ds);' +
    'if(Tr>.45){float tau=0.,bb,f2=field(p+uL*(20.+t*.004),t,0.,bb);float fm=clamp(.5+(f-f2)*(1.5+t*.0002),0.,1.);tau+=max(f2,0.)*.75;tau+=max(field(p+uL*62.,t,1.,bb),0.)*1.15;tau+=max(field(p+uL*140.,t,2.,bb),0.)*1.2;tau+=max(field(p+uL*280.,t,2.,bb),0.)*.9;' +
    'float L=exp(-tau*1.45);float powd=1.-.45*exp(-f*5.);float hh=clamp((p.y-20.)/330.,0.,1.);float sh=clamp(L*powd*.26+fm*.44*(.4+.6*L)+.14*hh*hh+(bil-.62)*.55-.05+.22*(texture2D(uNoise,(p.xz+vec2(uD,0.))/4000.).b-.5),0.,1.);' +
    'cc=mix(uCSh,uCMid,smoothstep(.10,.54,sh));cc=mix(cc,uCLit,smoothstep(.46,.97,sh));cc=scr(cc,uGlow*rim*uSunVis*(.10+.75*L*(1.-clamp(f*1.4,0.,1.))));' +
    'float hz=1.-exp(-pow(t/11500.,1.5));cc=mix(cc,hzc,hz*.9);}float far=smoothstep(26000.,19000.,t);a*=far;acc+=Tr*a*cc;wd+=Tr*a*t;ws+=Tr*a;Tr*=1.-a;t+=ds;}' +
    'else{ls=max(mn,min(-f*(uOpen>.3?95.:66.),mn+500.));t+=ls;}}' +
    'if(rd.y<0.&&uOpen<.4&&t<=t1){float k=1.-smoothstep(0.,.4,uOpen);float a=k*uCloudAmt;acc+=Tr*a*mix(uCMid,haze,1.-exp(-pow(t/8800.,1.5)));wd+=Tr*a*t;ws+=Tr*a;Tr*=1.-a;}' +
    '}' +
    'vec3 bg;float bd=60000.;if(Tr>.012){if(rd.y<-.0015){float t=uH/-rd.y;float hz=1.-exp(-pow(t/(uH*8.+8500.),1.25));vec3 hl=mix(mix(uMid,uLow,.35),haze,smoothstep(.1,.95,hz)*(1.-.5*smoothstep(1200.,3600.,uH)*smoothstep(.0,.2,-rd.y)));bg=mix(uOpen>.02||uCloudAmt<.5?land(rd.xz*t+vec2(uD,0.),t,rd):uCSh,hl,hz*.92);bd=min(t,60000.);bg=mix(bg,haze,smoothstep(-.02,-.0015,rd.y));}' +
    'else{bg=disc(sky(rd),rd);}}else bg=haze;' +
    'if(ws>.3)dep=wd/ws;else dep=bd;vec3 col=acc+Tr*bg;gl_FragColor=vec4(col,dep*.001);}';

  // ---- low: sky + airfields, river, marsh ----
  var LOW = 'varying vec2 vUv;uniform vec3 uR,uU,uF;uniform mat3 uRot;uniform vec2 uJit;uniform float uSx,uAtl,uAx,uBx,uRx,uSpd,uHz;uniform sampler2D uRefl;\n' + LIN + SKY + LAND +
    'vec3 field_(vec2 p,float t,float wet,vec3 rd){vec3 gr=mix(uLandD,uLandL,.35+.75*texture2D(uNoise,p/300.).b);float s=mix(texture2D(uNoise,p/26.).b,texture2D(uNoise,vec2(p.x/900.,p.y/24.)).b,smoothstep(.02,.16,uSpd));' +
    'return gr*(.8+.36*s);}\n' +
    'float band(float z,float a,float b,float f){return smoothstep(a-f,a+f,z)*(1.-smoothstep(b-f,b+f,z));}\n' +
    'void main(){vec2 nd=vUv*2.-1.+uJit;vec3 rd=normalize(uRot*(uF+uR*nd.x+uU*nd.y));vec3 haze=hazeC(rd),col;float dep=60000.;' +
    'if(rd.y>=-.0006)col=disc(sky(rd),rd);else{float t=uH/-rd.y;vec2 q=rd.xz*t,p=q+vec2(uD,0.);dep=min(t,60000.);float f=t*uFoot.x/max(.06,-rd.y)*.6;float z=q.y;' +
    'float fine=mix(texture2D(uNoise,p/9.).b,texture2D(uNoise,vec2(p.x/420.,p.y/9.)).b,smoothstep(.015,.12,uSpd));float patch_=texture2D(uNoise,p/vec2(90.,60.)).b;' +
    'vec3 sr=normalize(vec3(rd.x,-rd.y+.02,rd.z));vec3 skr=skyGlow(skyBase(sr),sr);float F=.10+.90*pow(1.-clamp(-rd.y,0.,1.),5.5);' +
    'if(uAtl>.5){' +
    'float X=q.x+uAx;float ap=1.-smoothstep(150.,190.,X+z*.3);vec3 g=field_(p,t,1.,rd);vec3 fo=mix(uLandD*.82,uLandL*.8,smoothstep(.35,.7,texture2D(uNoise,p/220.).b));g=mix(g,fo,smoothstep(150.,240.,z));' +
    'vec3 as=mix(vec3(.36,.39,.42),vec3(.47,.49,.50),patch_*.7+fine*.3);' +
    'float paved=max(max(1.-smoothstep(27.-f,27.+f,z),band(z,66.,92.,f)),ap*(1.-smoothstep(150.,152.,z)));' +
    'as=mix(as,vec3(.86,.85,.78),max(band(z,22.,22.9,f*.5)*(1.-ap)*clamp(.9/f,0.,1.),0.)*.8);as=mix(as,vec3(.86,.70,.30),band(z,78.6,79.2,f)*(1.-ap)*clamp(.6/f,0.,1.)*.8);' +
    'as=mix(as,vec3(.88,.72,.28),ap*band(z,13.,13.35,f*.5)*clamp(.35/f,0.,1.)*.8);vec2 jq=abs(fract(p/7.5)-.5);as*=1.-.18*ap*(smoothstep(.485,.498,max(jq.x,jq.y)))*smoothstep(60.,20.,t);' +
    'as=mix(as,vec3(.84,.83,.77),(1.-ap)*band(z,6.,8.6,f*.5)*smoothstep(.0,.01,fract(X/150.))*smoothstep(.3,.29,fract(X/150.))*.75);float pud=smoothstep(.40,.62,texture2D(uNoise,p/vec2(34.,16.)).b);vec2 rip=(texture2D(uNoise,p/1.7+uAx*.0).rg)*mix(.7,.25,pud);vec4 rf=vec4(0.);vec2 ru=vUv+rip*vec2(.004,.010);for(int i=0;i<5;i++)rf+=texture2D(uRefl,ru+vec2(0.,(float(i)-2.)*mix(.010,.003,pud)));rf/=5.;' +
    'vec3 rr=mix(skr,rf.rgb/max(rf.a,.001),rf.a);float wet=mix(.34,.72,pud)*mix(.55,1.,F);as=mix(as*.82,rr,clamp(wet+F*.12,0.,.86));as*=.80+.42*fine;as=mix(as,mix(uHor,uLow,.4),(1.-ap)*.17*smoothstep(.5,.72,texture2D(uNoise,vec2(p.x/260.,p.y/18.)).b));' +
    'g=mix(g,skr,F*.16);col=mix(g,as,paved);' +
    '}else{' +
    // river and marsh approaching Savannah, then the airfield; uBx and uRx are metres ahead to the bridge and the runway
    'float Xb=q.x-uBx,Xr=q.x-uRx;float sh=texture2D(uNoise,p/1500.).r*110.+texture2D(uNoise,p/400.).g*26.;' +
    'float riv=smoothstep(-6.,6.+f,z-190.-sh)*(1.-smoothstep(1490.,1494.+f,z+sh*.15))*smoothstep(-690.,-680.,Xb+sh*.6+max(0.,z-1080.)*1.5)*(1.-smoothstep(820.,830.+f,Xb+sh*.8))*(1.-smoothstep(-440.,-430.+f,Xr+sh*1.2-z*.8));' +
    'vec3 m=land(p,t,rd);float isl=smoothstep(30.,24.,length((vec2(Xb,z)-vec2(-120.,1010.))*vec2(.22,1.))+sh*.1);m=mix(m,uLandD*.6,smoothstep(1490.,1500.,z)*smoothstep(1800.,0.,abs(Xb)));' +
    'if(riv>.003){vec3 w=water(rd,p,t,1.);vec2 rp=texture2D(uNoise,p/vec2(60.,26.)+uAx*0.).rg;vec2 ru=vUv+rp*vec2(.0016,.0035);vec4 rf=vec4(0.);for(int i=0;i<5;i++)rf+=texture2D(uRefl,ru+vec2(0.,(float(i)-2.)*.0035));rf/=5.;w=mix(w,rf.rgb/max(rf.a,.001),rf.a*.72);' +
    'float gl=texture2D(uNoise,p/vec2(150.,50.)).b;w*=.93+.14*gl;m=mix(m,w,riv);float bk=smoothstep(26.,0.,abs(z-190.-sh))*(1.-riv);m=mix(m,uLandL*1.1,bk*.4);}' +
    'float air=smoothstep(-330.,-200.,Xr+sh*.4-z*.12);if(air>.002){vec3 g=field_(p,t,0.,rd)*.92;g=mix(g,uLandD*.8,smoothstep(120.,220.,z));vec3 as=mix(uLandL*.82,uLandL*1.0,fine*.6+patch_*.4);float run=step(0.,Xr);' +
    'float paved=max((1.-smoothstep(27.-f,27.+f,z))*run,band(z,52.,66.,f)*smoothstep(-250.,-240.,Xr));as=mix(as,vec3(.86,.84,.92)*(.45+.4*uHor.g),band(z,21.6,22.6,f*.5)*run*clamp(1./f,0.,1.)*.9);as*=.88+.3*smoothstep(.35,.7,texture2D(uNoise,vec2(p.x/300.,p.y/7.)).b);vec2 jr=abs(fract(p/vec2(12.,8.))-.5);as*=1.-.16*smoothstep(.488,.497,max(jr.x,jr.y))*smoothstep(50.,12.,t)*smoothstep(.12,.0,uSpd);as=mix(as,skr,.10+F*.4);g=mix(g,as,paved);vec2 sl=(vec2(q.x-uSx,z)-vec2(0.,74.))*vec2(.028,.06);g=scr(g,vec3(1.,.62,.28)*.42*exp(-dot(sl,sl)));g=mix(g,vec3(.9,.72,.36)*.7,paved*band(z,7.2,7.45,f*.5)*smoothstep(.2,0.,uSpd)*clamp(.25/f,0.,1.)*.8);m=mix(m,g,air);}' +
    'col=m;}' +
    'float hz=1.-exp(-pow(t/uHz,1.25));col=mix(col,uAtl>.5?haze:mix(mix(uMid,uLow,.35),haze,smoothstep(.1,.95,hz)),hz*(uAtl>.5?1.:.92));col=mix(col,haze,smoothstep(uAtl>.5?-.012:-.02,-.0006,rd.y)*.95);}' +
    'gl_FragColor=vec4(col,dep*.001);}';

  var TAA = 'varying vec2 vUv;uniform sampler2D uCur,uHist;uniform vec2 uJit,uCurPx;uniform vec3 uR,uU,uF,uMove;uniform vec4 uTan;uniform mat3 uRot,uPrev;uniform float uBlend,uClip;uniform vec4 uRc0,uRc1;\n' +
    'bool inr(vec2 u,vec4 r){return u.x>r.x&&u.y>r.y&&u.x<r.z&&u.y<r.w;}\n' +
    'void main(){vec2 u=vUv-uJit*.5;vec4 c=texture2D(uCur,u);vec4 a=texture2D(uCur,u+vec2(uCurPx.x,0.)),b=texture2D(uCur,u-vec2(uCurPx.x,0.)),d=texture2D(uCur,u+vec2(0.,uCurPx.y)),e=texture2D(uCur,u-vec2(0.,uCurPx.y));' +
    'vec4 a2=texture2D(uCur,u+uCurPx),b2=texture2D(uCur,u-uCurPx),d2=texture2D(uCur,u+uCurPx*vec2(1.,-1.)),e2=texture2D(uCur,u-uCurPx*vec2(1.,-1.));' +
    'vec3 mn=(c.rgb+a.rgb+b.rgb+d.rgb+e.rgb+a2.rgb+b2.rgb+d2.rgb+e2.rgb)/9.,sq=(c.rgb*c.rgb+a.rgb*a.rgb+b.rgb*b.rgb+d.rgb*d.rgb+e.rgb*e.rgb+a2.rgb*a2.rgb+b2.rgb*b2.rgb+d2.rgb*d2.rgb+e2.rgb*e2.rgb)/9.;vec3 sd=sqrt(max(sq-mn*mn,0.))*1.5+.003;' +
    'vec2 nd=vUv*2.-1.;vec3 rd=normalize(uRot*(uF+uR*nd.x+uU*nd.y));vec3 p=rd*c.a*1000.+(c.a>59.?vec3(0.):uMove);vec3 q=uPrev*p;float w=dot(q,uF);vec2 pn=vec2(dot(q,uR)/uTan.x,dot(q,uU)/uTan.y)/w;vec2 pu=pn*.5+.5;' +
    'float k=uBlend;if(w<=0.||!(inr(pu,uRc0)||inr(pu,uRc1)))k=1.;vec4 h=k>=1.?c:texture2D(uHist,pu);h.rgb=clamp(h.rgb,mn-sd*uClip,mn+sd*uClip);' +
    'vec2 sp=fract(u/uCurPx)-.5;float wgt=1.-.75*clamp(dot(sp,sp)*4.,0.,1.);k=k>=1.?1.:clamp(k*(.5+wgt),.03,1.);gl_FragColor=vec4(mix(h.rgb,c.rgb,k),c.a);}';

  var BG = 'varying vec2 vUv;uniform sampler2D uTex;uniform float uLow,uShow;\n' + LIN + FOG +
    'void main(){vec2 f=gl_FragCoord.xy/uRes;vec3 col=texture2D(uTex,f).rgb;vec2 q=fogQ();float alpha=1.;' +
    'if(uRain>.01){float r=0.;for(int i=0;i<3;i++){float k=1.+float(i)*.7;vec2 s=vec2(q.x*150.*k+q.y*8.*k,q.y*2.4*k+uTime*(5.-float(i)));float h=fract(sin(floor(s.x)*91.7+float(i)*13.)*4375.5);float y=fract(s.y*.5+h*7.);r+=smoothstep(.9,1.,h)*smoothstep(.0,.15,y)*smoothstep(.35,.15,y)*smoothstep(.5,.2,abs(fract(s.x)-.5));}col+=r*.05*uRain;}' +
    'if(uCloud>.002){float n=wisp(q);col=mix(col,fogCol(q,n),fogA(n));}if(uFlood>.002)col=flood(col,q);col+=(ign(gl_FragCoord.xy)-.5)/200.;' + OUT + '}';

  // painted meshes: vertex colour, sky/ground ambient, low sun, haze; aE: 1 = glows, 2 = lit windows small, 3 = large
  var MESHV = 'attribute float aE;attribute vec3 aCol;varying vec3 vC,vN,vP,vL;varying float vE;uniform mat4 uGround;\n#ifdef TREE\nuniform vec3 uLandD,uLandL;attribute vec4 aOff;uniform float uTx,uTMin,uTMax,uTz;\n#endif\n' +
    'void main(){vec3 p=position;vC=aCol;vE=aE;vN=normalize(mat3(modelMatrix)*normal);\n#ifdef TREE\nfloat x=mod(aOff.x-uTx,1600.)-500.;float k=smoothstep(uTMin,uTMin+60.,x)*(1.-smoothstep(uTMax-60.,uTMax,x));p=p*aOff.w*vec3(1.,.9+.4*fract(aOff.x*1.7),1.)*k+vec3(x,0.,aOff.z);vC=mix(uLandD,uLandL,vC.g*1.5-.42+.22*fract(aOff.x*7.13))*(.72+.3*position.y/1.6);\n#endif\n' +
    'vL=p;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  var MESHF = 'varying vec3 vC,vN,vP,vL;varying float vE;uniform vec3 uSunCab,uTint,uTintS;uniform float uMeshHz,uLit,uSunK,uWet,uPre;\n' + PALU + LIN + FOG +
    'void main(){vec3 n=normalize(vN);if(dot(n,vP)>0.)n=-n;vec3 amb=mix(uTintS,uTint,n.y*.5+.5);float s=max(dot(n,uSunCab),0.);vec3 col=vC*(amb+uHor*s*uSunK);' +
    'vec3 v=normalize(vP);float fr=pow(1.-abs(dot(n,v)),3.);col+=uHor*fr*.10*uSunK;vec3 gw=vec3(1.,.80,.48);' +
    'if(vE>1.5&&abs(n.y)<.6){vec2 g=vE>2.5?vec2(vL.x+vL.z*.7,vL.y)/vec2(9.,7.):vec2(vL.x+vL.z,vL.y)/vec2(2.6,3.2);vec2 i=floor(g),r=fract(g);float h=fract(sin(dot(i,vec2(12.99,78.23)))*43758.5);float a=smoothstep(.16,.2,r.x)*smoothstep(.84,.8,r.x)*smoothstep(.2,.26,r.y)*smoothstep(.8,.74,r.y);col=mix(col,gw*(.7+.35*h),a*step(vE>2.5?.5:.2,h)*uLit);}' +
    'else if(vE>.5&&vE<1.5)col=mix(col,vC,max(uLit,.75));' +
    'float hz=1.-exp(-pow(length(vP)/uMeshHz,1.2));col=mix(col,mix(uHor,uLow,.35),hz);vec2 q=fogQ();float alpha=1.;if(uPre>.5){gl_FragColor=vec4(col,1.);return;}if(uCloud>.002){float w=wisp(q);col=mix(col,fogCol(q,w),fogA(w));}if(uFlood>.002)col=flood(col,q);' + OUT + '}';

  var WINGV = 'attribute vec2 aS;attribute float aK;varying vec2 vS;varying float vK;varying vec3 vN,vP;uniform float uFlex,uZt;void main(){vec3 p=position;vS=aS;vK=aK;vec4 w=modelMatrix*vec4(p,1.);float u=clamp(w.z/uZt,0.,1.2);w.y+=uFlex*u*u;vN=normalize(mat3(modelMatrix)*normal);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  var WINGF = 'varying vec2 vS;varying float vK;varying vec3 vN,vP;uniform vec3 uSunCab,uNav;uniform float uSunK,uNavA,uZt;\n' + PALU + LIN + FOG +
    'float lin(float x,float at,float w){float f=fwidth(x);return (1.-smoothstep(w,w+f*1.2,abs(x-at)))*clamp(w*3./max(f,1e-5),0.,1.);}\n' +
    'void main(){vec3 n=normalize(vN),v=normalize(vP);float dn=dot(n,v);if(dn>.3)n=-n;else if(dn>0.)n=normalize(n-v*dn);float up=n.y*.5+.5;vec3 base=uWing;' +
    'vec3 col=mix(uCSh*.50,base,smoothstep(.2,.95,up));vec3 r=reflect(v,n);float e=max(r.y,0.);vec3 rf=mix(uHor,uMid,smoothstep(.02,.22,e));rf=mix(rf,uZen,smoothstep(.15,.6,e));float fr=.06+.94*pow(1.-clamp(-dot(v,n),0.,1.),4.);' +
    'col=mix(col,rf,fr*.42*smoothstep(-.2,.4,n.y));float s=max(dot(n,uSunCab),0.);col=scr(col,uHor*s*uSunK*.55);float sp=pow(max(dot(r,uSunCab),0.),22.);col=scr(col,uGlow*sp*uSunK*.8);' +
    'if(vK<.5){float l=lin(vS.y,.15,.0022)*.7+lin(vS.y,.66,.0016);l+=lin(fract(vS.x*9.),.5,.006)*.8*step(.17,vS.y);l+=lin(fract(vS.x*9.+.5),.5,.004)*step(.66,vS.y);col*=1.-.42*clamp(l,0.,1.)*smoothstep(.2,.8,up);' +
    'col=mix(col,mix(col,uLow,.55),(1.-smoothstep(.0,.15,vS.y))*.65*up);col*=.93+.14*texture2D(uNoise,vS*vec2(1.2,.5)).b;col=mix(col,scr(col,uHor*.5),smoothstep(.96,1.,vS.y)*(.35+.5*uSunK));}' +
    'else if(vK<1.5){col*=.96;}else if(vK<2.5){col*=.62;}else if(vK<3.5){col=mix(col*.82,uWing*.62+uZen*.12,.6);col=scr(col,uHor*pow(1.-abs(dot(n,v)),2.)*.3*uSunK);}' +
    'vec3 d=vP-uNav;col+=vec3(.15,1.,.62)*uNavA*.55/(1.+dot(d,d)*34.);' +
    'vec2 q=fogQ();float alpha=1.;if(uCloud>.002){float w=wisp(q);float u=clamp(vP.z/uZt,0.,1.1);float a=fogA(w)*smoothstep(.0,.75,u*u*.9+uCloud*.25)*mix(.82,1.,u);col=mix(col,fogCol(q,w),clamp(a,0.,.97));}if(uFlood>.002)col=flood(col,q*1.0)*.5+col*.5;' + OUT + '}';

  var PTV = 'attribute vec4 aC;attribute vec2 aW;uniform float uTx,uDpr,uLitP,uFar,uOn;uniform sampler2D uTex;varying vec4 vC;void main(){vec3 p=position;if(aW.x>0.)p.x=mod(p.x-uTx,aW.x)-aW.x*.35;vec4 w=modelMatrix*vec4(p,1.);gl_Position=projectionMatrix*viewMatrix*w;float d=length(w.xyz);' +
    'float px=aW.y*820.*uDpr/d;float sz=clamp(px,1.7*uDpr,26.*uDpr);vC=vec4(aC.rgb,aC.a*uLitP*uOn*exp(-d/uFar)*min(1.,.35+px/(1.7*uDpr)));vec2 s=gl_Position.xy/gl_Position.w*.5+.5;float dep=texture2D(uTex,s).a*1000.;if(dep<d*.82)vC.a=0.;gl_PointSize=vC.a<.01?0.:sz*1.8;}';
  var PTF = 'varying vec4 vC;\n' + LIN + FOG + 'void main(){float d=length(gl_PointCoord-.5)*2.;float a=pow(max(1.-d,0.),2.2)+.9*smoothstep(.42,.2,d);vec3 col=vC.rgb;float alpha=clamp(a*vC.a*(1.-uCloud),0.,1.);' + OUT + '}';

  // ---- noise bakes ----
  var BAKEC = 'vec3 h3(vec3 p){p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));return fract(sin(p)*43758.5453);}\n' +
    'float wor(vec3 p,float n){vec3 i=floor(p*n),f=fract(p*n);float d=9.;for(int x=-1;x<2;x++)for(int y=-1;y<2;y++)for(int z=-1;z<2;z++){vec3 g=vec3(float(x),float(y),float(z));vec3 r=g+h3(mod(i+g,n)+n)-f;d=min(d,dot(r,r));}return 1.-clamp(sqrt(d),0.,1.);}\n' +
    'float per(vec3 p,float n){vec3 i=floor(p*n),f=fract(p*n),u=f*f*f*(f*(f*6.-15.)+10.);float r[8];for(int k=0;k<8;k++){vec3 g=vec3(float(k&1),float((k>>1)&1),float(k>>2));vec3 v=normalize(h3(mod(i+g,n)+n*3.7)-.5);r[k]=dot(v,f-g);}' +
    'return mix(mix(mix(r[0],r[1],u.x),mix(r[2],r[3],u.x),u.y),mix(mix(r[4],r[5],u.x),mix(r[6],r[7],u.x),u.y),u.z);}\n';
  var BAKE3 = 'varying vec2 vUv;uniform float uZ;\n' + BAKEC + 'void main(){vec3 p=vec3(vUv,uZ);float pf=per(p,4.)+.5*per(p,8.)+.25*per(p,16.);float w=wor(p,5.)*.62+wor(p,10.)*.26+wor(p,20.)*.12;' +
    'float g=wor(p,6.)*.64+wor(p,12.)*.25+wor(p,24.)*.11;float b=wor(p,8.)*.65+wor(p,16.)*.35;gl_FragColor=vec4(clamp(w*1.15+pf*.18-.05,0.,1.),g,b,clamp(.5+pf*.6,0.,1.));}';
  var BAKE2 = 'varying vec2 vUv;\n' + BAKEC + 'void main(){vec3 p=vec3(vUv,0.);float f=0.,a=.5,n=4.;for(int i=0;i<6;i++){f+=a*per(vec3(vUv,.13+float(i)*.21),n);a*=.5;n*=2.;}gl_FragColor=vec4(per(vec3(vUv,.317/1.),16.)*1.35,per(vec3(vUv,.771),16.)*1.35,clamp(.5+f*.95,0.,1.),wor(p,16.));}';

  // ---------- little mesh builder ----------
  function Builder() { this.p = []; this.n = []; this.c = []; this.e = []; }
  Builder.prototype.add = function (geo, col, m, e) {
    var g = geo.index ? geo.toNonIndexed() : geo, k = rgb(col), nm = new T.Matrix3().getNormalMatrix(m), v = new T.Vector3(), P = g.attributes.position, N = g.attributes.normal;
    for (var i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
      this.c.push(k[0], k[1], k[2]); this.e.push(e || 0);
    }
    return this;
  };
  var _o = new T.Object3D();
  function M(x, y, z, rx, ry, rz, sx, sy, sz) { _o.position.set(x, y, z); _o.rotation.set(rx || 0, ry || 0, rz || 0); _o.scale.set(sx || 1, sy || sx || 1, sz || sx || 1); _o.updateMatrix(); return _o.matrix.clone(); }
  Builder.prototype.box = function (x, y, z, w, h, d, col, e, ry) { return this.add(new T.BoxGeometry(w, h, d), col, M(x, y + h / 2, z, 0, ry || 0, 0), e); };
  Builder.prototype.cyl = function (x, y, z, r0, r1, h, col, e, seg) { return this.add(new T.CylinderGeometry(r1, r0, h, seg || 12), col, M(x, y + h / 2, z), e); };
  // a beam between two points
  Builder.prototype.beam = function (a, b, r, col, e, seg) {
    var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), d = B.clone().sub(A), L = d.length(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return this.add(new T.CylinderGeometry(r, r, L, seg || 5, 1, true), col, new T.Matrix4().compose(A.add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)), e);
  };
  Builder.prototype.tri = function (a, b, c, col, e) {
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([].concat(a, b, c), 3)); g.computeVertexNormals(); return this.add(g, col, new T.Matrix4(), e);
  };
  Builder.prototype.poly = function (pts, col, thick, m, e) { // x,y outline extruded in z
    var s = new T.Shape(pts.map(function (p) { return new T.Vector2(p[0], p[1]); })); return this.add(new T.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }), col, m, e);
  };
  Builder.prototype.geo = function () {
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aCol', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aE', new T.Float32BufferAttribute(this.e, 1)); return g;
  };

  // a parked jet; dir +1 = nose toward +X. (x,z) is mid fuselage
  function jet(b, x, z, dir, tail, logo) {
    var R = 1.9, y = 3.9, pts = [], i, L = 33;
    [[0, 0], [.4, .5], [1.2, 1.05], [2.6, 1.55], [4.5, 1.83], [6, 1.9], [22, 1.9], [26, 1.62], [29, 1.1], [31.5, .62], [33, .3]].forEach(function (q) { pts.push(new T.Vector2(q[1] * R / 1.9, q[0])); });
    var g = new T.LatheGeometry(pts, 28), pos = g.attributes.position;
    for (i = 0; i < pos.count; i++) { var l = pos.getY(i); if (l > 22) pos.setX(i, pos.getX(i)), pos.setZ(i, pos.getZ(i) + (l - 22) * (l - 22) * .0095); }
    g.computeVertexNormals();
    var m = new T.Matrix4().makeBasis(new T.Vector3(0, 0, -dir), new T.Vector3(-dir, 0, 0), new T.Vector3(0, 1, 0)); m.setPosition(x + dir * L / 2, y, z);
    b.add(g, '#e9e8e4', m);
    var T0 = x - dir * L / 2, f = function (u) { return T0 + dir * u; };            // u metres forward from the tail cone
    b.poly([[f(1.2), y + .9], [f(8.2), y + 1.7], [f(7), y + 2.4], [f(2.6), y + 8.2], [f(-.2), y + 8.2]], tail, .34, M(0, 0, z - .17));
    if (logo) b.add(new T.CircleGeometry(1.15, 28), logo, M(f(3), y + 5.6, z - .2, 0, Math.PI, 0));
    b.add(wingGeo([[f(4.2), f(1), y + 1.1, z + .5], [f(1.2), f(-.4), y + 1.5, z + 5.6]]), '#d5d7d8', new T.Matrix4()).add(wingGeo([[f(4.2), f(1), y + 1.1, z - .5], [f(1.2), f(-.4), y + 1.5, z - 5.6]]), '#d5d7d8', new T.Matrix4());
    [1, -1].forEach(function (s) {
      b.add(wingGeo([[f(20.5), f(13), y - 1.1, z + s * 1.4], [f(12.4), f(10.6), y - .1, z + s * 14.2]]), '#c3c8cd', new T.Matrix4());
      b.poly([[f(12.2), y - .1], [f(10.6), y - .1], [f(9.4), y + 2], [f(10.1), y + 2]], tail, .12, M(0, 0, z + s * 14.2));
      b.add(new T.CylinderGeometry(1.0, .75, 3.6, 20, 1, false), '#dfe0de', M(f(18.6), y - 1.75, z + s * 5, 0, 0, -dir * Math.PI / 2)); b.add(new T.CylinderGeometry(.84, .84, .05, 20), '#20262c', M(f(20.42), y - 1.75, z + s * 5, 0, 0, -dir * Math.PI / 2));
      b.cyl(f(14), 0, z + s * 2.4, .12, .12, 2.4, '#50565c'); b.add(new T.CylinderGeometry(.55, .55, .7, 16), '#1d2126', M(f(14), .55, z + s * 2.4, Math.PI / 2, 0, 0));
    });
    b.cyl(f(28.5), 0, z, .1, .1, 2.4, '#50565c'); b.add(new T.CylinderGeometry(.4, .4, .5, 14), '#1d2126', M(f(28.5), .4, z, Math.PI / 2, 0, 0));
    for (i = 0; i < 27; i++) b.add(new T.PlaneGeometry(.3, .42), i % 7 === 3 ? '#8a96a2' : '#ffdf9c', M(f(7.5 + i * .72), y + .45, z - R * .975, 0, Math.PI, 0), i % 7 === 3 ? 0 : 1);
    b.add(new T.PlaneGeometry(26, .16), tail, M(f(17), y - .12, z - R - .01, 0, Math.PI, 0));
    b.add(new T.PlaneGeometry(.85, 1.8), '#cfcfcc', M(f(27.5), y - .1, z - R * .99, 0, Math.PI, 0));
  }
  function wingGeo(s) { // [xLE, xTE, y, z] sections, thin slab
    var p = [], a = s[0], c = s[1], t = .22, q = function (A, B, C, D) { p.push.apply(p, [].concat(A, B, C, A, C, D)); };
    var P = function (k, te, up) { return [te ? k[1] : k[0], k[2] + (te ? 0 : up * t), k[3]]; };
    q(P(a, 0, 1), P(c, 0, 1), P(c, 1, 1), P(a, 1, 1)); q(P(a, 0, -1), P(a, 1, -1), P(c, 1, -1), P(c, 0, -1)); q(P(a, 0, 1), P(a, 0, -1), P(c, 0, -1), P(c, 0, 1)); q(P(c, 0, 1), P(c, 0, -1), P(c, 1, 1), P(c, 1, 1));
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g;
  }
  function cart(b, x, z, cols) {
    b.box(x, .45, z, 2.6, .16, 1.5, '#3a4046'); b.box(x, 2.15, z, 2.7, .1, 1.6, '#4b5259');
    [-1, 1].forEach(function (s) { [-1, 1].forEach(function (k) { b.box(x + s * 1.25, .5, z + k * .7, .08, 1.7, .08, '#343a40'); b.add(new T.CylinderGeometry(.26, .26, .2, 14), '#14171b', M(x + s * .85, .26, z + k * .62, Math.PI / 2, 0, 0)); }); });
    cols.forEach(function (c, i) { b.box(x - .85 + i * .62 + (i % 2) * .04, .61, z + (i % 2) * .12 - .1, .54, .55 + (i * 37 % 5) * .13, 1, c); }); b.beam([x + 1.3, .4, z], [x + 2.1, .4, z], .05, '#2a2f34');
  }
  function tug(b, x, z) { b.box(x, .4, z, 2.3, .75, 1.4, '#e0a63a'); b.box(x - .35, 1.15, z, .9, .8, 1.25, '#39424a'); b.box(x - .35, 1.95, z, 1.1, .1, 1.4, '#e0a63a'); [-1, 1].forEach(function (s) { b.add(new T.CylinderGeometry(.36, .36, 1.5, 14), '#15181c', M(x + s * .75, .36, z, Math.PI / 2, 0, 0)); }); b.box(x - .35, 2.05, z, .16, .16, .16, '#ffb347', 1); }

  function buildAtl() {
    var b = new Builder(), i, x;
    jet(b, 33, 50, 1, '#1f6f78', '#8fc7c2'); jet(b, 92, 62, 1, '#b5523e', '#f0c9a0'); jet(b, 146, 60, -1, '#27466f', '#c8d4e0');
    // terminal
    b.box(50, 0, 108, 260, 5.2, 26, '#59616a'); b.box(50, 5.2, 107, 256, 5.6, 26, '#4a525b', 2); b.box(50, 10.8, 106, 264, 1.1, 32, '#39414a'); b.box(20, 11.9, 112, 46, 3.6, 16, '#525a63', 2); b.box(20, 15.5, 112, 50, .7, 20, '#39414a');
    for (x = -60; x < 170; x += 9) b.box(x, 1.2, 94.8, 3, 2.1, .3, '#ffd28a', 1);
    [-6, 52, 78, 122].forEach(function (q) { b.box(q, 3.6, 84, 2.8, 2.8, 24, '#6a727a', 2); b.cyl(q, 0, 74, .5, .5, 3.6, '#454c53'); b.cyl(q, 3.2, 72, 2, 2, 3.4, '#59616a', 0, 16); });
    // tower
    b.cyl(99, 0, 190, 3.2, 2.5, 38, '#6d757c', 0, 16); b.cyl(99, 38, 190, 3, 5.4, 3.2, '#59616a', 0, 16); b.cyl(99, 41.2, 190, 5, 5.5, 3.4, '#f3cf8c', 1, 12); b.cyl(99, 44.6, 190, 5.8, 4.4, 1.2, '#3c444c', 0, 16); b.cyl(99, 45.8, 190, .15, .05, 7, '#3c444c');
    // ramp life
    tug(b, 21.2, 27); [18, 14.6, 11.2].forEach(function (q, k) { cart(b, q, 27, [['#b0553f', '#3f5f86', '#2d3640', '#7a8a4e'], ['#3f5f86', '#a8864a', '#8b4a52'], ['#2d3640', '#b0553f', '#4d7a78', '#3f5f86']][k]); });
    tug(b, 62, 34); [58.5, 55].forEach(function (q) { cart(b, q, 34, ['#3f5f86', '#b0553f', '#a8864a']); });
    for (i = 0; i < 9; i++) { x = [13, 22.5, 30, 41, 47, 70, 81, 95, 110][i]; b.add(new T.ConeGeometry(.2, .62, 10), '#ea6a30', M(x, .33, 31 + (i % 3) * 3.2)).box(x, 0, 31 + (i % 3) * 3.2, .46, .05, .46, '#33383d'); }
    // fuel truck
    b.box(46, .9, 39, 2, 1.9, 2.1, '#d9dcd8'); b.add(new T.CylinderGeometry(1.1, 1.1, 5.4, 18), '#c4c9cb', M(50, 2, 39, 0, 0, Math.PI / 2)); b.box(49, .6, 39, 8, .3, 1.9, '#2c3137'); [45.6, 49.5, 52].forEach(function (q) { b.add(new T.CylinderGeometry(.5, .5, 2, 14), '#15181c', M(q, .5, 39, Math.PI / 2, 0, 0)); });
    // light masts
    [2, 40, 78, 130].forEach(function (q) { b.cyl(q, 0, 92, .18, .1, 19, '#4b5259'); b.box(q, 19, 91.7, 2.6, .5, .4, '#ffe9bd', 1); });
    // hangars down the field, seen on the roll
    [[330, 190, 90, 18], [520, 230, 70, 14], [900, 210, 110, 20]].forEach(function (h) { b.box(h[0], 0, h[1], h[2], h[3], 40, '#7b8388'); b.box(h[0], h[3], h[1], h[2] + 4, 1.4, 44, '#4d555c'); for (i = 0; i < 3; i++) b.box(h[0] - h[2] / 3 + i * h[2] / 3, 0, h[1] - 20.2, h[2] / 4.2, h[3] * .7, .4, i === 1 ? '#f4cd88' : '#5d656b', i === 1 ? 1 : 0); });
    jet(b, 350, 150, 1, '#27466f', '#c8d4e0'); jet(b, 545, 175, -1, '#b5523e', '#f0c9a0'); jet(b, 900, 160, 1, '#1f6f78', '#8fc7c2');
    return b.geo();
  }
  function buildBridge() {
    var b = new Builder(), W = '#f4ecec', tx = 170, H = 152, D = 50, i, s, k;
    var deck = function (x) { var a = Math.abs(x); return a < 360 ? D - (a * a) * 5.2e-5 : Math.max(3, D - 6.74 - (a - 360) * .082); };
    for (i = -44; i < 44; i++) { var x0 = i * 20, x1 = x0 + 20; b.beam([x0, deck(x0), -5], [x1, deck(x1), -5], 1.1, '#efe2e4', 1, 4); b.beam([x0, deck(x0), 5], [x1, deck(x1), 5], 1.1, '#d8c6d2', 0, 4); b.box(x0 + 10, deck(x0 + 10) - .9, 0, 20.5, 1.4, 11, '#8f85a4', 0); if (Math.abs(x0) > 190 && i % 2 === 0) b.box(x0, 0, 0, 2.6, deck(x0) - 1, 8, '#a597b2'); }
    for (s = -1; s < 2; s += 2) {
      for (k = -1; k < 2; k += 2) { b.add(new T.CylinderGeometry(1.5, 2.7, H, 4), W, new T.Matrix4().multiply(M(s * tx, H / 2, k * 6.2, k * -.026, 0, 0)).multiply(M(0, 0, 0, 0, Math.PI / 4, 0)), 1); }
      b.box(s * tx, H - 5, 0, 3, 5, 12, W, 1); b.box(s * tx, H * .62, 0, 2.4, 3.2, 12, W, 1); b.box(s * tx, D - 4, 0, 3, 4, 16, '#e3d7e0', 0); b.box(s * tx, 0, 0, 16, 5, 26, '#6d6488', 0); b.box(s * tx, H + .2, 0, 1.4, 2, 1.4, '#ff5a4a', 1);
      for (i = 1; i <= 15; i++) for (k = -1; k < 2; k += 2) { var dx = s * tx + k * i * 11; b.beam([s * tx, H - 4 - (15 - i) * 3.2, -5.2], [dx, deck(dx) + 1, -5], .30, '#f3e6e6', 1, 3); }
    }
    return b.geo();
  }
  function buildCity() {
    var b = new Builder(), i; seed = 41;
    var C = ['#4a4674', '#564f7c', '#403e6a', '#62567e'];
    for (i = 0; i < 70; i++) { var x = -1500 + i * 46 + rnd() * 16, h = 14 + rnd() * 22 + (i % 13 === 5 ? 26 : 0), w = 26 + rnd() * 22; b.box(x, 0, 0 + rnd() * 30, w, h, 24, C[i % 4], 3); if (rnd() < .4) b.box(x, h, 10, w * .4, 4 + rnd() * 5, 10, C[(i + 1) % 4]); }
    for (i = 0; i < 46; i++) { b.box(-1600 + i * 74, 0, 110 + rnd() * 120, 40 + rnd() * 30, 24 + rnd() * 34, 30, C[(i + 2) % 4], 3); }
    // two spires and the gold dome
    [[270, 1], [305, 1], [-160, .85]].forEach(function (q) { var z = 60, k = q[1]; b.box(q[0], 0, z, 17 * k, 52 * k, 17 * k, '#5a527f', 0); b.box(q[0], 34 * k, z - 9 * k, 5, 9, .6, '#ffd48a', 1); b.add(new T.ConeGeometry(11 * k, 66 * k, 8), '#575083', M(q[0], 52 * k + 33 * k, z)); b.cyl(q[0], 118 * k, z, .5, .2, 10, '#8d82a8'); });
    b.box(60, 0, 20, 40, 34, 26, '#7a6a8c', 3); b.cyl(60, 34, 20, 11, 11, 13, '#c9a98e', 0, 20); b.add(new T.SphereGeometry(12, 22, 12, 0, 6.3, 0, 1.6), '#ffcf6a', M(60, 47, 20), 1); b.cyl(60, 58, 20, 1.6, .3, 12, '#ffd98a', 1);
    // trees along the bank
    for (i = 0; i < 130; i++) b.add(new T.IcosahedronGeometry(8 + rnd() * 6, 1), '#23264a', M(-1600 + i * 25 + rnd() * 12, 3, -22 - rnd() * 8, 0, rnd() * 6, 0, 1, .7, 1));
    // container cranes
    for (i = 0; i < 5; i++) { var cx = -620 - i * 72, u = '#4c4a78'; [[-9, -10], [9, -10], [-9, 10], [9, 10]].forEach(function (q) { b.box(cx + q[0], 0, -30 + q[1], 2, 62, 2, u); }); b.box(cx, 40, -30, 20, 2.4, 22, u); b.box(cx, 60, -62, 5, 3.4, 130, u); b.box(cx, 62, -30, 2.2, 30, 2.2, u); b.beam([cx, 91, -30], [cx, 63, -122], .7, u); b.beam([cx, 91, -30], [cx, 63, 2], .7, u); b.box(cx, 92, -30, 1.4, 1.4, 1.4, '#ff5a4a', 1); }
    return b.geo();
  }
  function palm(b, x, z, h, lean, sd) {
    seed = sd; var i, j, t = '#171c38', top = [x + lean, h, z], prev = [x, 0, z];
    for (i = 1; i <= 6; i++) { var u = i / 6, q = [x + lean * u * u, h * u, z]; b.beam(prev, q, .26 - .07 * u, t, 0, 6); prev = q; }
    for (i = 0; i < 17; i++) {
      var a = i / 17 * 6.283 + rnd() * .3, L = 3.7 + rnd() * 1.3, up = i % 3 === 0 ? 1.5 : i % 3 === 1 ? .75 : .1, dx = Math.cos(a), dz = Math.sin(a), P = [];
      for (j = 0; j <= 9; j++) { var r = j / 9; P.push([top[0] + dx * L * r * (1 - .12 * r), top[1] + up * 1.5 * r - (1.4 + up * 1.25) * r * r * 1.15, top[2] + dz * L * r]); }
      for (j = 0; j < 9; j++) { b.beam(P[j], P[j + 1], .045, t, 0, 3); var w = 1.0 * Math.sin((j + 1.4) / 10.6 * 3.14); for (var k = -1; k < 2; k += 2) for (var y = 0; y < 2; y++) { var c = y / 2, bx = P[j][0] + (P[j + 1][0] - P[j][0]) * c, by = P[j][1] + (P[j + 1][1] - P[j][1]) * c, bz = P[j][2] + (P[j + 1][2] - P[j][2]) * c; b.tri([bx, by, bz], [bx + dx * .13, by - .02, bz + dz * .13], [bx - dz * w * k * .8 + dx * .5, by - .65 * w, bz + dx * w * k * .8 + dz * .5], t); } }
    }
  }
  function buildSav() { // origin: where the terminal's middle stands
    var b = new Builder(), i, W = '#4a5384';
    b.box(0, 0, 0, 58, 1, 18, '#2c3560'); b.box(0, 1, 1, 56, 4.4, 16, W, 0); b.box(0, 5.4, 0, 60, 2.4, 20, '#333c6c');
    // pitched roofs
    [[-15, 34], [15, 34]].forEach(function (q) { b.poly([[-q[1] / 2, 0], [q[1] / 2, 0], [0, 4.2]], '#46507f', 20, M(q[0], 7.8, -10)); });
    for (i = 0; i < 18; i++) for (var j = 0; j < 2; j++) b.add(new T.PlaneGeometry(2.5, 1.75), (i * 5 + j * 3) % 4 === 0 ? '#ffe9a4' : '#ffc878', M(-25 + i * 2.95, 2.1 + j * 1.95, -7.1, 0, Math.PI, 0), 1);
    b.box(-40, 0, 4, 20, 4.2, 12, '#333c6c', 0); for (i = 0; i < 5; i++) b.add(new T.PlaneGeometry(2.4, 1.6), '#ffc878', M(-47 + i * 3.3, 2.3, -2.1, 0, Math.PI, 0), 1);
    for (i = 0; i < 46; i++) { seed = 100 + i * 77; rnd(); b.add(new T.IcosahedronGeometry(.8 + rnd() * .5, 1), '#151b38', M(-60 + i * 2.7, .4, -9.6 - rnd() * 1.2, 0, 0, 0, 1.2, .8, 1)); }
    [[-21, -13, 12.5, 1.1], [-16.5, -14, 9.6, -.9], [-27, -12, 10.6, .5], [-9, -14.5, 11.2, 1.0], [24, -13, 10.4, -1.1], [29, -12, 13.2, .9], [36, -13, 9, .4], [44, -11, 12, -1], [52, -12, 10, .8], [-36, -12, 11.5, -1], [-46, -13, 9.5, .7], [62, -10, 12.5, .5], [70, -12, 9.8, -.6], [12, 14, 15, 1.2], [-3, 15, 14, -1]].forEach(function (q, i) { palm(b, q[0], q[1], q[2] * 1.16, q[3], 900 + i * 131); });
    for (i = 0; i < 60; i++) { seed = 5000 + i * 91; rnd(); b.add(new T.IcosahedronGeometry(5 + rnd() * 5, 1), '#222a52', M(-190 + i * 7, 1.5, 60 + rnd() * 40, 0, rnd() * 5, 0, 1.2, .8, 1)); }
    return b.geo();
  }

  // ---------- the wing: local x forward, y up, z out; tip trailing edge at x=0 ----------
  var ZT = 11.4, Z0 = .9;
  function wx(u) { // planform at span u (0 root .. 1 tip): [LE x, TE x, y]
    var z = mix(Z0, ZT, u), o = ZT - z, te = o * .06 + Math.max(0, .42 - u) * .4, le = 1.4 + o * .5; return [le, te, -2.75 + (z - Z0) * .112 + u * u * .2, z];
  }
  function foil(c, up) { var t = .5 * (.2969 * Math.sqrt(c) - .126 * c - .3516 * c * c + .2843 * c * c * c - .1036 * c * c * c * c); return up ? t * 1.25 : -t * .75; }
  function buildWing() {
    var g, pos = [], S = [], K = [], idx = [], NU = 46, NC = 22, i, j, secs = [];
    for (i = 0; i <= NU; i++) { var q = wx(i / NU); secs.push({ le: q[0], te: q[1], y: q[2], z: q[3], oy: 1, oz: 0, u: i / NU, k: 0, th: 1 }); }
    // blended winglet
    var e = wx(1), a = 0, y = e[2], z = e[3], ch = e[0] - e[1], le = e[0], N = 22, len = 1.65;
    for (i = 1; i <= N; i++) { var v = i / N; a = sst(0, .42, v) * 1.36; var ds = len / N; y += Math.sin(a) * ds; z += Math.cos(a) * ds; le -= ds * (.3 + .4 * v); var cc = ch * (1 - .72 * v); secs.push({ le: le, te: le - cc, y: y, z: z, oy: Math.cos(a), oz: -Math.sin(a), u: 1 + v * .18, k: i < 4 ? 0 : 3, th: 1 - .2 * v }); }
    secs.forEach(function (s) { for (j = 0; j < NC * 2; j++) { var up = j < NC, cj = up ? 1 - j / (NC - 1) : (j - NC) / (NC - 1); cj = cj * cj * (3 - 2 * cj) * .5 + cj * .5; var t = foil(cj, up) * (s.le - s.te) * .62 * s.th, x = s.le - cj * (s.le - s.te); pos.push(x, s.y + t * s.oy, s.z + t * s.oz); S.push(s.u, cj); K.push(s.k); } });
    for (i = 0; i < secs.length - 1; i++) for (j = 0; j < NC * 2 - 1; j++) { var A = i * NC * 2 + j, B = A + NC * 2; idx.push(A, A + 1, B, B, A + 1, B + 1); }
    g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(S, 2)); g.setAttribute('aK', new T.Float32BufferAttribute(K, 1)); g.setIndex(idx); g.computeVertexNormals(); if (g.attributes.normal.getY(20 * NC * 2 + 10) < 0) { idx.reverse(); g.setIndex(idx); g.computeVertexNormals(); } return g;
  }
  function tag(g, k) { var n = g.attributes.position.count, a = new Float32Array(n).fill(k); g.setAttribute('aK', new T.Float32BufferAttribute(a, 1)); g.setAttribute('aS', new T.Float32BufferAttribute(new Float32Array(n * 2), 2)); return g; }
  function slab(p, t, k) { // quad p[0..3] with thickness downward
    var q = [], d = p.map(function (v) { return [v[0], v[1] - t, v[2]]; }), f = function (a, b, c, e) { q.push.apply(q, [].concat(a, b, c, a, c, e)); };
    f(p[0], p[1], p[2], p[3]); f(d[3], d[2], d[1], d[0]); for (var i = 0; i < 4; i++) f(p[i], d[i], d[(i + 1) % 4], p[(i + 1) % 4]);
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(q, 3)); g.computeVertexNormals(); var N = g.attributes.normal; if (N.getY(0) < 0) for (i = 0; i < N.count; i++) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i)); return tag(g, k);
  }

  WS.createOutside = function (R, view) {
    var cam = view.camera, scene = new T.Scene(), HF = T.HalfFloatType, i;
    var W = 1280, H = 800, DPR = 1, q = { n: 0, bad: 0, good: 0, last: 0, ema: 16 }, frame = 0, reset = 3, have = false;
    R.autoClear = false;

    // ----- shared uniforms -----
    var U = { uRes: { value: new T.Vector2(1, 1) }, uFogC: { value: new T.Vector3(.6, .62, .64) }, uFloodC: { value: new T.Vector3(1, .67, .30) }, uCloud: { value: 0 }, uFlood: { value: 0 }, uSoft: { value: 0 }, uTime: { value: 0 }, uFogSun: { value: 0 }, uRain: { value: 0 }, uSunPx: { value: new T.Vector4() }, uNoise: { value: null },
      uSun: { value: new T.Vector3(.4, .1, .9) }, uSunVis: { value: 1 }, uStar: { value: 0 }, uCir: { value: 1 }, uD: { value: 0 }, uSunR: { value: 1.05 }, uMarsh: { value: 0 }, uH: { value: 100 }, uLights: { value: 0 }, uSx: { value: 1e5 }, uFoot: { value: new T.Vector2(.001, 800) },
      uR: { value: new T.Vector3() }, uU: { value: new T.Vector3() }, uF: { value: new T.Vector3() }, uRot: { value: new T.Matrix3() }, uPrev: { value: new T.Matrix3() }, uJit: { value: new T.Vector2() }, uFrame: { value: 0 }, uCamY: { value: 600 }, uOpen: { value: 0 }, uCloudAmt: { value: 1 }, uSteps: { value: 64 }, uTower: { value: 1 }, uVol: { value: null }, uL: { value: new T.Vector3(0, 1, 0) },
      uAtl: { value: 1 }, uAx: { value: 0 }, uBx: { value: 1e5 }, uRx: { value: 1e5 }, uSpd: { value: 0 }, uHz: { value: 900 }, uRefl: { value: null }, uCur: { value: null }, uHist: { value: null }, uCurPx: { value: new T.Vector2() }, uMove: { value: new T.Vector3() }, uTan: { value: new T.Vector4() }, uBlend: { value: 1 }, uClip: { value: 1 }, uRc0: { value: new T.Vector4() }, uRc1: { value: new T.Vector4() },
      uTex: { value: null }, uSunCab: { value: new T.Vector3(0, 0, 1) }, uTint: { value: new T.Vector3(1, 1, 1) }, uTintS: { value: new T.Vector3(.5, .5, .5) }, uMeshHz: { value: 1000 }, uLit: { value: 1 }, uSunK: { value: 1 }, uPre: { value: 0 }, uFlex: { value: 0 }, uZt: { value: ZT }, uNav: { value: new T.Vector3() }, uNavA: { value: 1 }, uDpr: { value: 2 } };
    for (var k in PAL) U[k] = { value: new T.Vector3() };
    function mat(v, f, o) { var m = new T.ShaderMaterial({ vertexShader: v, fragmentShader: f, depthTest: false, depthWrite: false }); m.uniforms = U; if (o) { if (o.own) { m.uniforms = Object.assign({}, U, o.own); delete o.own; } m.setValues(o); } return m; }

    // ----- fullscreen passes -----
    var fs = new T.Scene(), fc = new T.Camera(), quad = new T.Mesh(new T.PlaneGeometry(2, 2)); quad.frustumCulled = false; fs.add(quad);
    function pass(m, rt, layer) { quad.material = m; R.setRenderTarget(rt, layer || 0); R.render(fs, fc); }
    var rto = { type: HF, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    function rt(o) { return new T.WebGLRenderTarget(4, 4, Object.assign({}, rto, o)); }
    (function bake() {
      var old = R.getRenderTarget(), nt = new T.WebGLRenderTarget(512, 512, { type: HF, depthBuffer: false, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, anisotropy: 8 });
      var m2 = new T.ShaderMaterial({ vertexShader: QUADV, fragmentShader: BAKE2, depthTest: false }); pass(m2, nt); U.uNoise.value = nt.texture;
      var N = 96, v3 = new T.WebGL3DRenderTarget(N, N, N), tx = v3.texture; tx.type = T.UnsignedByteType; tx.format = T.RGBAFormat; tx.wrapS = tx.wrapT = tx.wrapR = T.RepeatWrapping; tx.minFilter = tx.magFilter = T.LinearFilter; v3.depthBuffer = false;
      var m3 = new T.ShaderMaterial({ vertexShader: QUADV, fragmentShader: BAKE3, uniforms: { uZ: { value: 0 } }, depthTest: false });
      for (var z = 0; z < N; z++) { m3.uniforms.uZ.value = (z + .5) / N; pass(m3, v3, z); }
      U.uVol.value = tx; m2.dispose(); m3.dispose(); R.setRenderTarget(old);
    })();
    var cur = rt(), hist = [rt(), rt()], hi = 0, small = rt({ depthBuffer: true, type: T.UnsignedByteType }), refl = rt({ depthBuffer: true }); small.texture.colorSpace = T.LinearSRGBColorSpace;
    small.texture.type = HF; U.uRefl.value = refl.texture; U.uCur.value = cur.texture;
    var mAir = mat(QUADV, AIR), mLow = mat(QUADV, LOW), mTaa = mat(QUADV, TAA), mBg = mat(QUADV, BG);

    // background: one quad per window, in screen space
    var bgGeo = new T.BufferGeometry(); bgGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(36), 3));
    var bg = new T.Mesh(bgGeo, mBg); bg.frustumCulled = false; bg.renderOrder = -100; scene.add(bg);

    // ----- the turning world -----
    var world = new T.Group(); world.matrixAutoUpdate = false; scene.add(world);
    var ground = new T.Group(); world.add(ground);
    var mMesh = mat(MESHV, MESHF, { depthTest: true, depthWrite: true, side: T.DoubleSide });
    function mesh(g, p) { var m = new T.Mesh(g, mMesh); m.frustumCulled = false; (p || ground).add(m); return m; }
    var atl = mesh(buildAtl()), bridge = mesh(buildBridge()), city = mesh(buildCity()), sav = mesh(buildSav());
    bridge.rotation.y = .16;
    // sign
    (function () {
      var c = document.createElement('canvas'); c.width = 1024; c.height = 128; var x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '600 100px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      var t = 'SAVANNAH'; for (var j = 0; j < t.length; j++) x.fillText(t[j], 120 + j * 112, 68);
      var tx = new T.CanvasTexture(c); tx.anisotropy = 8;
      var m = new T.Mesh(new T.PlaneGeometry(17.5, 2.19), mat('varying vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', 'varying vec2 vU;uniform sampler2D uSign;\n' + LIN + 'void main(){vec3 col=vec3(1.,.93,.70);float alpha=texture2D(uSign,vU).a;' + OUT + '}', { transparent: true, depthTest: true, side: T.DoubleSide, own: { uSign: { value: tx } } }));
      m.rotation.y = Math.PI; m.position.set(9, 6.65, -10.12); sav.add(m);
    })();
    // trees
    var trees = (function () {
      var b = new Builder(); seed = 3; b.add(new T.IcosahedronGeometry(1, 1), '#45564b', M(0, .9, 0, 0, 0, 0, 1, 1.05, 1)).add(new T.IcosahedronGeometry(.72, 0), '#50624f', M(.55, 1.35, .2)).add(new T.IcosahedronGeometry(.66, 0), '#3b4b43', M(-.6, 1.1, -.25));
      var s = b.geo(), g = new T.InstancedBufferGeometry(), o = []; for (var a in s.attributes) g.setAttribute(a, s.attributes[a]);
      for (i = 0; i < 2600; i++) { var z = 168 + Math.pow(rnd(), 1.7) * 700; o.push(rnd() * 1600, 0, z, 2.6 + rnd() * rnd() * 4.2); }
      g.setAttribute('aOff', new T.InstancedBufferAttribute(new Float32Array(o), 4)); g.instanceCount = 2600;
      var m = new T.Mesh(g, mat(MESHV, MESHF, { depthTest: true, depthWrite: true, defines: { TREE: 1 }, own: { uTx: { value: 0 }, uTMin: { value: -1e4 }, uTMax: { value: 1e5 } } })); m.frustumCulled = false; ground.add(m); return m;
    })();
    // lights on the ground
    function points(list, far) {
      var p = [], c = [], w = []; list.forEach(function (l) { p.push(l[0], l[1], l[2]); c.push(l[3][0], l[3][1], l[3][2], l[4]); w.push(l[5], l[6]); });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new T.Float32BufferAttribute(c, 4)); g.setAttribute('aW', new T.Float32BufferAttribute(w, 2));
      var m = new T.Points(g, mat(PTV, PTF, { transparent: true, blending: T.AdditiveBlending, depthTest: true, own: { uTx: { value: 0 }, uLitP: { value: 1 }, uFar: { value: far }, uOn: { value: 1 } } })); m.frustumCulled = false; m.renderOrder = 5; ground.add(m); return m;
    }
    var WARM = [1, .66, .30], WARM2 = [1, .86, .62], COOL = [.82, .9, 1], BLUE = [.35, .5, 1], WHITE = [1, .96, .86], RED = [1, .25, .2], GREEN = [.4, 1, .7];
    var towns = (function () {
      seed = 99; var l = [], n, c;
      for (c = 0; c < 80; c++) { var cx = rnd() * WRAP, cz = 2200 + Math.pow(rnd(), 1.1) * 22000, sp = 200 + rnd() * 700, cnt = 25 + rnd() * 95 | 0, an = rnd() * 3.14; for (n = 0; n < cnt; n++) { var r = Math.pow(rnd(), 1.6) * sp, a = rnd() * 6.28, x = Math.cos(a) * r, z = Math.sin(a) * r * .7; if (n % 2) { z = (n % 4 === 1 ? 0 : x * .3); } l.push([cx + x * Math.cos(an) - z * Math.sin(an), 2, cz + x * Math.sin(an) + z * Math.cos(an), rnd() < .75 ? WARM : rnd() < .6 ? WARM2 : COOL, .16 + rnd() * .34, WRAP, 5 + rnd() * 5]); } }
      return points(l, 26000);
    })();
    var near = (function () {
      seed = 55; var l = []; for (i = 0; i < 260; i++) { var cl = i % 20, cx = (cl * 777) % 6000; l.push([cx + rnd() * 260, 4, 420 + (cl * 331 % 2600) + rnd() * 120, rnd() < .7 ? WARM : COOL, .5 + rnd() * .5, 6000, .9 + rnd()]); } return points(l, 6000);
    })();
    var runway = (function () { var l = []; for (i = 0; i < 24; i++) l.push([i * 50, .5, 26, WHITE, 1, 1200, .34]); for (i = 0; i < 40; i++) l.push([i * 30, .4, 51, BLUE, .9, 1200, .26], [i * 30 + 12, .4, 93, BLUE, .7, 1200, .24]); return points(l, 2600); })();
    var cityL = (function () { seed = 12; var l = []; for (i = 0; i < 180; i++) l.push([-1500 + i * 18 + rnd() * 8, 5 + rnd() * 2, -34, rnd() < .8 ? WARM : WARM2, .9, 0, 2.6]); for (i = -42; i < 43; i++) l.push([i * 20, 0, -650, WARM2, .0, 0, 1]); return points(l, 9000); })();
    var rampL = (function () { var l = []; [2, 40, 78, 130].forEach(function (x) { l.push([x, 19.3, 91, [1, .9, .7], .85, 0, 3.2]); }); for (i = 0; i < 20; i++) l.push([-60 + i * 12, 4.6, 94, WARM, .5, 0, .6]); l.push([20.9, 2.2, 27, [1, .6, .2], .9, 0, .5], [99, 53, 190, RED, .8, 0, .9], [17, 12.4, 50, RED, .6, 0, .4]); return points(l, 2500); })();
    var savL = (function () { var l = []; for (i = 0; i < 6; i++) l.push([-24 + i * 9.5, 4, -9, [1, .8, .45], .3, 0, 4]); l.push([-58, 6, 2, WARM2, .9, 0, .7], [48, 6, 6, WARM2, .9, 0, .7]); return points(l, 2500); })();
    cityL.visible = true;

    // ----- wing -----
    var wing = new T.Group(); scene.add(wing);
    var mWing = mat(WINGV, WINGF, { depthTest: true, depthWrite: true, side: T.DoubleSide });
    function wm(g, p) { var m = new T.Mesh(g, mWing); m.frustumCulled = false; (p || wing).add(m); return m; }
    wm(buildWing());
    var flaps = [], spoil = [];
    (function () {
      // flaps: hinged panels lying under the trailing edge
      [[.30, .52], [.535, .76]].forEach(function (f) {
        var a = wx(f[0]), b = wx(f[1]), ca = (a[0] - a[1]) * .24, cb = (b[0] - b[1]) * .24, g = new T.Group(), y0 = a[2], x0 = a[1];
        g.position.set(x0 + ca * .55, y0, a[3]); g.userData.x = g.position.x;
        wm(slab([[ca * .45, .015, 0], [b[1] + cb - x0 - ca * .55, b[2] - y0 + .015, b[3] - a[3]], [b[1] - x0 - ca * .55 - .02, b[2] - y0, b[3] - a[3]], [-ca * .55 - .02, 0, 0]], .05, 1), g); wing.add(g); flaps.push(g);
      });
      for (i = 0; i < 4; i++) { var u0 = .40 + i * .085, u1 = u0 + .076, a = wx(u0), b = wx(u1), ha = a[1] + (a[0] - a[1]) * .40, hb = b[1] + (b[0] - b[1]) * .40, ta = a[1] + (a[0] - a[1]) * .25, tb = b[1] + (b[0] - b[1]) * .25, g = new T.Group(), hy = a[2] + foil(.62, true) * (a[0] - a[1]) * .62, hy2 = b[2] + foil(.62, true) * (b[0] - b[1]) * .62;
        g.position.set(ha, hy + .005, a[3]); wm(slab([[0, .0, 0], [hb - ha, hy2 - hy, b[3] - a[3]], [tb - ha, hy2 - hy - .03, b[3] - a[3]], [ta - ha, -.03, 0]], .02, 1), g); wing.add(g); spoil.push(g); }
      // flap-track fairings
      [.40, .575, .74, .86].forEach(function (u, n) {
        var a = wx(u), c = a[0] - a[1], L = 1.5 - n * .2, g = new T.SphereGeometry(1, 18, 12), p = g.attributes.position; for (var j = 0; j < p.count; j++) { var x = p.getX(j); p.setXYZ(j, x * L * .5, p.getY(j) * .115 * (1 - .2 * n / 3), p.getZ(j) * .09); } g.computeVertexNormals(); tag(g, 2);
        var m = wm(g); m.position.set(a[1] + c * .10 - .08, a[2] - .13, a[3]); m.rotation.z = .09;
      });
    })();
    var e1 = wx(1), navL = new T.Points(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([0, 0, 0], 3)), mat('uniform float uDpr;uniform vec3 uNav;void main(){gl_Position=projectionMatrix*viewMatrix*vec4(uNav,1.);gl_PointSize=34.*uDpr;}', 'uniform float uNavA;\n' + LIN + FOG + 'void main(){float d=length(gl_PointCoord-.5)*2.;vec3 col=mix(vec3(.16,1.,.62),vec3(.9,1.,.95),smoothstep(.16,.04,d));float alpha=(pow(max(1.-d,0.),3.)*.75+smoothstep(.17,.06,d))*uNavA*(1.-.88*uCloud);' + OUT + '}', { transparent: true, blending: T.AdditiveBlending, depthTest: false }));
    navL.frustumCulled = false; navL.renderOrder = 20; wing.add(navL);

    // ----- flight plan knowledge: distance flown is a pure function of time -----
    function speedOf(s) { return num(s.speed, 0) * mix(180, 65, sst(2500, 9000, num(s.alt, 0))); }
    var plans = {}, plan = null;
    function getPlan(kind) {
      if (plans[kind]) return plans[kind];
      var P = { ev: {}, d: [0], step: .25, end: 180 };
      try {
        var f = WS.createFlight(kind); P.end = f.duration; f.events.forEach(function (e) { P.ev[e.name] = e.t; });
        var d = 0, v0 = speedOf(f.at(0)); for (var t = P.step; t <= P.end + 1; t += P.step) { var v1 = speedOf(f.at(t)); d += (v0 + v1) * .5 * P.step; v0 = v1; P.d.push(d); }
      } catch (x) { P.d = [0, 0]; }
      var e = P.ev, g = num(e.gear, 148), td = num(e.touchdown, 168);
      P.bt = num(e.breakthrough, 56); P.bridge = g + (td - g) * .47; P.td = td; P.gear = g;
      return plans[kind] = P;
    }
    function distAt(P, t) { var x = clamp(t / P.step, 0, P.d.length - 1.001), j = Math.floor(x); return P.d[j] + (P.d[Math.min(j + 1, P.d.length - 1)] - P.d[j]) * (x - j); }
    plan = getPlan('preview');

    // ----- view-dependent placement -----
    var rects = [{}, {}], winAz = 1.1, winTop = .2, v = new T.Vector3(), camSig = '', win0 = null;
    function aim() {
      cam.updateMatrixWorld();
      var m = cam.matrixWorld.elements, th = Math.tan(cam.fov * RAD / 2), tw = th * cam.aspect;
      U.uR.value.set(m[0], m[1], m[2]).multiplyScalar(tw); U.uU.value.set(m[4], m[5], m[6]).multiplyScalar(th); U.uF.value.set(-m[8], -m[9], -m[10]); U.uTan.value.set(tw * tw, th * th, 0, 0);
      var g = bgGeo.attributes.position.array, z = 0;
      for (var n = 0; n < 2; n++) {
        var r = view.rect(n), p = Math.max(6, r.w * .05), x0 = clamp(r.x - p, 0, W), x1 = clamp(r.x + r.w + p, 0, W), y0 = clamp(r.y - p, 0, H), y1 = clamp(r.y + r.h + p, 0, H);
        var ok = x1 - x0 > 2 && y1 - y0 > 2 && isFinite(x0 + x1 + y0 + y1); rects[n] = { on: ok, x0: x0 / W, x1: x1 / W, y0: 1 - y1 / H, y1: 1 - y0 / H };
        if (n === 0) win0 = r;
        var o = rects[n], X0 = ok ? o.x0 * 2 - 1 : 0, X1 = ok ? o.x1 * 2 - 1 : 0, Y0 = ok ? o.y0 * 2 - 1 : 0, Y1 = ok ? o.y1 * 2 - 1 : 0, l = [X0, Y0, X1, Y0, X1, Y1, X0, Y0, X1, Y1, X0, Y1];
        for (var c = 0; c < 6; c++) { g[z++] = l[c * 2]; g[z++] = l[c * 2 + 1]; g[z++] = 0; }
        (n ? U.uRc1 : U.uRc0).value.set(ok ? o.x0 : 2, o.y0, ok ? o.x1 : 2, o.y1);
      }
      bgGeo.attributes.position.needsUpdate = true;
      var d = function (fx, fy) { v.set((win0.x + win0.w * fx) / W * 2 - 1, 1 - (win0.y + win0.h * fy) / H * 2, .5).unproject(cam).sub(cam.position).normalize(); return v; };
      var c0 = d(.5, .5); winAz = Math.atan2(c0.z, c0.x); var rt_ = d(.95, .5), azR = Math.atan2(rt_.z, rt_.x), lf = d(.05, .5), azL = Math.atan2(lf.z, lf.x); aim.azR = azR; aim.azL = azL; var tp = d(.62, .03); winTop = Math.asin(tp.y);
      // the wing: its tip sits just left of the middle of your window
      var az = mix(azL, azR, .45); wing.position.x = ZT / Math.tan(az) - .6; wing.updateMatrixWorld();
      var ph = cam.fov * RAD / (H * Math.min(DPR, 2)); U.uFoot.value.set(ph * 1.3, H);
    }
    function scales() { var base = [1, .78, .6, .45][q.n]; return { cur: Math.min(base, DPR * .8), hist: Math.min(DPR, [1.6, 1.4, 1, 1][q.n]) }; }
    function size() {
      var s = scales(), w = Math.max(8, Math.round(W * s.cur)), h = Math.max(8, Math.round(H * s.cur)); cur.setSize(w, h); U.uCurPx.value.set(1 / w, 1 / h);
      hist.forEach(function (r) { r.setSize(Math.max(8, Math.round(W * s.hist)), Math.max(8, Math.round(H * s.hist))); });
      small.setSize(Math.max(8, Math.round(W * .6)), Math.max(8, Math.round(H * .6))); refl.setSize(Math.max(8, Math.round(W * .6)), Math.max(8, Math.round(H * .6)));
      U.uSteps.value = [72, 60, 46, 34][q.n]; reset = 3;
    }
    function scissored(rtg, m) {
      for (var n = 0; n < 2; n++) { var o = rects[n]; if (!o.on) continue; var x = Math.floor(o.x0 * rtg.width), y = Math.floor(o.y0 * rtg.height); rtg.scissorTest = true; rtg.scissor.set(x, y, Math.ceil(o.x1 * rtg.width) - x, Math.ceil(o.y1 * rtg.height) - y); pass(m, rtg); }
      rtg.scissorTest = false;
    }

    // ----- state -----
    var Qm = new T.Matrix4(), Qa = new T.Matrix4(), Qb = new T.Matrix4(), m3 = new T.Matrix3(), prevRot = new T.Matrix3(), lastD = 0, lastH = 0, sunCab = new T.Vector3();
    var L = { sky: new T.Color(), sun: new T.Color(), sunDir: new T.Vector3(.4, .1, .9), sunAmt: 0 };
    var col = [0, 0, 0]; function pal(name, sun, wet) {
      var P = PAL[name], x = clamp(sun, KEYS[0], KEYS[4]), j = 0; while (j < 3 && x > KEYS[j + 1]) j++; var t = (x - KEYS[j]) / (KEYS[j + 1] - KEYS[j]);
      for (var c = 0; c < 3; c++) { col[c] = mix(P[j][c], P[j + 1][c], t); col[c] = mix(col[c], WET[name][c], wet); } U[name].value.set(col[0], col[1], col[2]);
    }
    var GOLD = {}; (function () { var G = { uZen: '#d98f4a', uMid: '#f7b860', uLow: '#ffd678', uHor: '#ffbe4e', uCLit: '#ffeab8', uCMid: '#f2b98c', uCSh: '#a97fa6', uGlow: '#ffe9a0' }; for (var g in G) { var c = rgb(G[g]); GOLD[g] = new T.Vector3(c[0], c[1], c[2]); } })();
    var WETP = { boarding: 1, taxi: 1, roll: 1, cloud: 1 }, st = { air: false, wet: 1 };

    function apply(s, env) {
      var t = num(s.t, 0), p = num(s.p, 0), time = num(env && env.time, 0), red = !!(env && env.reduced), alt = num(s.alt, 0), sun = num(s.sun, 0), ph = s.phase || 'cruise', kk = num(s.k, 0);
      if (t > 0 && p > 0) plan = getPlan(t / p > 600 ? 'full' : 'preview');
      var D = distAt(plan, t), wet = WETP[ph] ? 1 : 0, cl = clamp(num(s.cloud, 0), 0, 1), open = num(s.deckOpen, 0), above = num(s.above, 0), turb = red ? 0 : num(s.turb, 0);
      st.wet = wet;
      for (var n in PAL) pal(n, sun, wet);
      var sB = t - plan.bt, gold = ph === 'cloud' || ph === 'climb' ? (sB < 0 ? 1 : 1 - sst(.8, 6, sB)) * (red ? .5 : 1) : 0;
      if (ph === 'cloud' && sB < -12) gold = 0;
      if (gold > 0) for (var gn in GOLD) { U[gn].value.lerp(GOLD[gn], gold * (gn === 'uZen' ? .7 : .85)); }
      var sf = scenePhase(ph, alt, kk); st.air = sf;
      // sun: in your window, right of the wing, sinking
      var el = wet ? 6 : mix(Math.min(5.2, winTop * 57.3 * .38), -2.5, sst(.1, .9, sun) * .55 + clamp((sun - .16) / .84, 0, 1) * .45), az = mix(aim.azL, aim.azR, .66 - .05 * clamp(sun, 0, 1));
      U.uSun.value.set(Math.cos(el * RAD) * Math.cos(az), Math.sin(el * RAD), Math.cos(el * RAD) * Math.sin(az));
      U.uSunVis.value = wet ? .12 : clamp(1.02 - sst(.45, .95, sun) * .8, 0, 1) * (1); U.uSunR.value = wet ? -1 : mix(.95, 1.25, sst(.2, .6, sun));
      U.uStar.value = wet ? 0 : sst(.72, 1, sun); U.uCir.value = wet ? .28 : 1;
      // attitude
      var sh = turb * 1, pit = num(s.pitch, 0) + sh * (.42 * Math.sin(time * 5.3) + .3 * Math.sin(time * 8.7 + 1)), bk = num(s.bank, 0) + sh * (.75 * Math.sin(time * 3.1 + .5) + .4 * Math.sin(time * 6.1));
      Qa.makeRotationX(-bk * RAD); Qb.makeRotationZ(-pit * RAD); Qm.multiplyMatrices(Qa, Qb); world.matrix.copy(Qm); world.matrixWorldNeedsUpdate = true;
      m3.setFromMatrix4(Qm); U.uRot.value.copy(m3).transpose();
      sunCab.copy(U.uSun.value).applyMatrix3(m3); U.uSunCab.value.copy(sunCab);
      var h = 3 + .035 * alt + 4e-6 * alt * alt; h = Math.max(h, 2.6);
      U.uH.value = h + (sh ? sh * .6 * Math.sin(time * 4.4) : 0); U.uD.value = ((D % WRAP) + WRAP) % WRAP;
      var early = t < plan.bt + .01, sinceB = t - plan.bt;
      // deck
      var gap = 70 + 380 * sst(8500, 19000, alt) ; if (ph === 'descent') gap = mix(250, 450, above);
      if (sf) { U.uCamY.value = 345 + gap + sh * 2 * Math.sin(time * 4.4); U.uOpen.value = ph === 'descent' ? 1 : open * .95; U.uCloudAmt.value = ph === 'descent' ? sst(0, .4, above) : 1; U.uTower.value = ph === 'descent' ? above : 1; U.uL.value.copy(U.uSun.value).multiplyScalar(.62).add(v.set(.05, .5, -.42)).normalize(); }
      U.uMarsh.value = ph === 'descent' ? sst(.25, .62, kk) : (ph === 'final' || ph === 'rollout') ? 1 : 0; U.uLights.value = num(s.lights, 0);
      U.uAtl.value = wet; U.uAx.value = Math.min(D, 1e5); U.uSpd.value = num(s.speed, 0) * (red ? .2 : 1);
      U.uBx.value = clamp(distAt(plan, plan.bridge) + 455 - D, -1e5, 1e5); U.uRx.value = clamp(distAt(plan, plan.td) - 180 - D, -1e5, 1e5);
      U.uHz.value = wet ? 620 + h * 5 : 8500 + h * 8;
      // inside cloud
      var b = sst(600, 9000, alt), dusk = ph === 'descent';
      U.uTime.value = red ? time * .15 : time; U.uCloud.value = cl; U.uSoft.value = dusk ? sst(0, .02, cl) : 0; U.uRain.value = red ? 0 : num(s.rain, 0) * (alt < 2500 ? 1 : 0) * .9;
      if (dusk) U.uFogC.value.copy(U.uMid.value).lerp(U.uLow.value, .65); else if (ph === 'climb') U.uFogC.value.set(.99, .83, .58); else U.uFogC.value.set(mix(.57, .97, b * b), mix(.60, .825, b * b), mix(.63, .60, b * b));
      var fl = sinceB < 0 ? sst(-3.2, 0, sinceB) * .35 : (ph === 'climb' ? mix(.35, 1, sst(0, 1.2, sinceB)) * (1 - sst(.9, 4.8, sinceB)) : 0); U.uFlood.value = wet && ph !== 'cloud' ? 0 : fl * (red ? .45 : 1); if (dusk || ph === 'final') U.uFlood.value = 0;
      U.uFogSun.value = dusk ? .15 : ph === 'cloud' ? sst(.35, 1, kk) : 1;
      v.copy(sunCab).multiplyScalar(100).add(cam.position).project(cam); U.uSunPx.value.set((v.x * .5 + .5) * W / H, v.y * .5 + .5, 0, 0);
      // meshes
      var low = !sf; ground.position.y = -U.uH.value; ground.visible = true;
      var bx = U.uBx.value, sx = distAt(plan, plan.end) - D;
      atl.visible = wet && low && D < 1600; atl.position.x = -D; rampL.visible = atl.visible; rampL.position.x = -D;
      var fin = low && !wet; bridge.visible = fin && bx > -1500 && bx < 6000; bridge.position.set(bx, 0, 860); city.visible = cityL.visible = fin && bx > -3500 && bx < 9000; city.position.set(bx + 120, 0, 1510); cityL.position.set(bx + 120, 0, 1510);
      var saz = mix(aim.azL, aim.azR, .66); sav.position.set(sx + 92 / Math.tan(saz) - 9, 0, 92); sav.visible = fin && sx < 1500; U.uSx.value = sav.position.x; savL.visible = sav.visible; savL.position.copy(sav.position);
      trees.visible = low && (wet ? D > 60 : U.uRx.value < 2600); var tu = trees.material.uniforms; tu.uTx.value = ((D % 1600) + 1600) % 1600; tu.uTMin.value = wet ? 420 - D : U.uRx.value - 60; tu.uTMax.value = 1e5;
      if (!wet) tu.uTMin.value = Math.max(tu.uTMin.value, -600);
      towns.visible = num(s.lights, 0) > .01 && !wet && alt > 1200; towns.material.uniforms.uTx.value = U.uD.value; towns.material.uniforms.uLitP.value = num(s.lights, 0) * sst(1200, 3000, alt); towns.material.uniforms.uOn.value = 1;
      near.visible = low && (wet ? D > 250 : true); near.material.uniforms.uTx.value = ((D % 6000) + 6000) % 6000; near.material.uniforms.uLitP.value = wet ? .8 * sst(0, 250, alt) : .9 * num(s.lights, 0) * (fin ? sst(60, 500, alt) * (1 - sst(1800, 4200, alt)) : 1);
      runway.visible = low && (wet ? D > 90 : U.uRx.value < 900); runway.material.uniforms.uTx.value = ((D % 1200) + 1200) % 1200; runway.material.uniforms.uLitP.value = wet ? .85 * sst(90, 260, D) : sst(850, 100, U.uRx.value);
      cityL.material.uniforms.uLitP.value = num(s.lights, 0);
      U.uMeshHz.value = wet ? 520 + h * 4 : 6000; U.uLit.value = wet ? .92 : Math.max(.35, num(s.lights, 0)); U.uSunK.value = wet ? .28 : clamp(1.1 - sun, .06, 1);
      var m = U.uMid.value, z = U.uZen.value, lo = U.uLow.value;
      if (wet) { U.uTint.value.set(.92, .93, .93); U.uTintS.value.set(.50, .50, .52); } else { U.uTint.value.set(m.x * .6 + .34, m.y * .62 + .36, m.z * .6 + .40); U.uTintS.value.set(lo.x * .35 + .3, lo.y * .3 + .32, lo.z * .3 + .4); }
      tu.uTint = U.uTint;
      // wing
      var fx = .12 * sst(0, 600, alt) + .02 * Math.sin(time * 1.1) * (alt > 100 ? 1 : 0) + turb * (.10 * Math.sin(time * 5.6) + .06 * Math.sin(time * 9.1 + 1)); U.uFlex.value = fx;
      var fd = (ph === 'final' ? sst(.02, .5, kk) : ph === 'rollout' ? 1 : ph === 'taxi' ? .35 * sst(.2, .8, kk) : ph === 'roll' ? .35 : ph === 'cloud' ? .35 * (1 - sst(0, .4, kk)) : 0);
      flaps.forEach(function (f) { f.rotation.z = fd * .62; f.position.x = f.userData.x - fd * .3; f.visible = true; f.position.y = -.0 + wx(f === flaps[0] ? .30 : .535)[2] - fd * .12; });
      var sp = ph === 'rollout' ? sst(0, .06, kk) * (1 - sst(.75, .95, kk)) : 0; spoil.forEach(function (f) { f.rotation.z = sp * .85; f.visible = sp > .01; });
      U.uNav.value.set(wing.position.x + e1[0] - .05, e1[2] + fx + .03, ZT + .12); U.uNavA.value = wet ? .7 : mix(.5, 1, sst(.3, .8, sun));
      U.uDpr.value = Math.min(2, DPR);
      // light for the cabin
      var fogK = cl, f = U.uFogC.value, sk = L.sky;
      var pick = function (a) { return Math.max(0, a); }; var cx = [0, 0, 0], hc = U.uHor.value, cm = sf ? U.uCMid.value : U.uLandL.value;
      ['x', 'y', 'z'].forEach(function (c, n) { cx[n] = mix(lo[c] * .34 + m[c] * .24 + hc[c] * .16 + cm[c] * .26, f[c] * .92, fogK); cx[n] = mix(cx[n], [1, .87, .6][n], clamp(U.uFlood.value, 0, 1) * .7); });
      sk.setRGB(pick(cx[0]), pick(cx[1]), pick(cx[2]), T.SRGBColorSpace);
      var gl = U.uGlow.value; L.sun.setRGB(mix(gl.x, hc.x, .45), mix(gl.y, hc.y, .45), mix(gl.z, hc.z, .45), T.SRGBColorSpace);
      L.sunDir.copy(sunCab); L.sunAmt = clamp(wet ? (ph === 'cloud' ? .25 * b : .08) : (1 - cl) * sst(-1.2, 1.6, el) * mix(1, .75, sst(.2, .6, sun)) + U.uFlood.value * .25, 0, 1);
      return D;
    }
    function scenePhase(ph, alt, k) { if (ph === 'cloud') return k > .4; return ph === 'climb' || /cruise|turb/.test(ph) || (ph === 'descent' && k < .54); }

    var halton = []; (function () { var hl = function (n, b) { var f = 1, r = 0; while (n > 0) { f /= b; r += f * (n % b); n = Math.floor(n / b); } return r; }; for (i = 1; i <= 16; i++) halton.push([hl(i, 2) - .5, hl(i, 3) - .5]); })();
    var wasAir = null, cc = new T.Color(), warmed = false;
    function warm() { // compile every shader before it is needed, screen and target variants
      warmed = true; var vis = []; scene.traverse(function (o) { vis.push(o, o.visible); o.visible = true; });
      U.uTex.value = U.uHist.value = hist[0].texture; cur.setSize(8, 8);
      [mAir, mLow].forEach(function (m) { pass(m, cur); }); pass(mTaa, hist[1]);
      R.setRenderTarget(small); R.render(scene, cam); R.setRenderTarget(null); R.clear(); R.render(scene, cam); R.clear();
      for (var n = 0; n < vis.length; n += 2) vis[n].visible = vis[n + 1];
    }

    var buf = new T.Vector2();
    function prerender(s, env) {
      s = s || {}; env = env || {};
      var old = R.getRenderTarget(), now = performance.now(), gap = now - q.last; q.last = now;
      // adaptive quality from real frame times; ignores pauses and hidden tabs
      if (frame > 90 && gap > 1 && gap < 120) { q.ema += (gap - q.ema) * .05; if (q.ema > 22) { if (++q.bad > 70 && q.n < 3) { q.n++; q.bad = 0; q.ema = 16; size(); } } else q.bad = Math.max(0, q.bad - 2); }
      var sig = cam.fov + ',' + cam.aspect + ',' + WS.geo.win.x + ',' + WS.geo.win.y + ',' + WS.geo.win.w + ',' + cam.matrixWorld.elements[0]; if (sig !== camSig) { aim(); camSig = cam.fov + ',' + cam.aspect + ',' + WS.geo.win.x + ',' + WS.geo.win.y + ',' + WS.geo.win.w + ',' + cam.matrixWorld.elements[0]; }
      var acv = R.autoClear; R.autoClear = false; var oldA = R.getClearAlpha(); R.getClearColor(cc);
      var D = apply(s, env);
      if (!warmed) { warm(); size(); }
      frame++; U.uFrame.value = frame % 64; var j = halton[frame % 16]; U.uJit.value.set(j[0] * 2 * U.uCurPx.value.x, j[1] * 2 * U.uCurPx.value.y);
      var dD = D - lastD; if (Math.abs(dD) > 60) reset = Math.max(reset, 2); wasAir = st.air; U.uMove.value.set(dD, st.air ? 0 : U.uH.value - lastH, 0); lastD = D; lastH = U.uH.value;
      U.uPrev.value.copy(prevRot); U.uBlend.value = reset > 0 ? 1 : st.air ? .06 : .16; U.uClip.value = st.air ? 1.5 : 1; if (reset > 0) reset--;
      // reflections of the meshes in wet tarmac or river
      var lowRefl = !st.air && (st.wet ? lastD < 1300 : bridge.visible || city.visible);
      R.setRenderTarget(refl); R.setClearColor(0, 0); R.clear();
      if (lowRefl) {
        var keep = [trees.visible, towns.visible, near.visible, runway.visible]; trees.visible = towns.visible = near.visible = runway.visible = wing.visible = bg.visible = false; ground.scale.y = -1; U.uPre.value = 1; U.uRes.value.set(refl.width, refl.height); scene.updateMatrixWorld(); R.render(scene, cam);
        ground.scale.y = 1; U.uPre.value = 0; trees.visible = keep[0]; towns.visible = keep[1]; near.visible = keep[2]; runway.visible = keep[3]; wing.visible = bg.visible = true;
      }
      scissored(cur, st.air ? mAir : mLow);
      U.uHist.value = hist[hi].texture; hi = 1 - hi; scissored(hist[hi], mTaa); U.uTex.value = hist[hi].texture;
      prevRot.copy(U.uRot.value).transpose();
      // the same picture without the wing, for drops and reflections in the cabin
      if (frame % 3 === 0 || frame < 4) { wing.visible = false; U.uRes.value.set(small.width, small.height); R.setRenderTarget(small); R.clearDepth(); R.render(scene, cam); wing.visible = true; }
      R.getDrawingBufferSize(buf); U.uRes.value.copy(buf);
      R.setClearColor(cc, oldA); R.autoClear = acv; R.setRenderTarget(old); have = true;
    }
    return {
      scene: scene, prerender: prerender,
      resize: function (w, h, dpr) { W = Math.max(1, w); H = Math.max(1, h); DPR = clamp(num(dpr, 1), .5, 2); cam.updateMatrixWorld(); camSig = ''; aim(); size(); },
      texture: function () { return have ? small.texture : null; }, light: function () { return L; },
      event: function () {}, seek: function () { reset = 3; }, quality: function () { return q.n; }
    };
  };
})();
