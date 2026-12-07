// The cabin: sidewall with real window holes, the seat ahead, its tray, and everything the window light falls on.
// One small lighting model for every surface (see GLSL): two windows as area lights, an analytic sun beam through them, a reading lamp.
(function () {
  var WS = window.WS = window.WS || {};
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, min = Math.min, max = Math.max, abs = Math.abs;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  function ss(a, b, v) { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function mod(a, n) { return ((a % n) + n) % n; }
  function rng(s) { return function () { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }; }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; c.g = c.getContext('2d'); return c; }

  WS.createCabin = function (renderer, view) {
    var G = WS.geo, W = G.win, N = 3.1, SX = G.seatX, SZ = .145, TY = -.222, T3 = THREE, V3 = T3.Vector3;
    var TR = { x0: SX - .345, x1: SX - .015, z0: -.07, z1: .362 };          // the tray, seen from above
    var scene = new T3.Scene(), r0 = rng(77);

    /* ---------- wall section: z of the wall at height y ---------- */
    function wallZ(y) {
      if (y > .06) { var q = y - .06; return .442 - .62 * q * q - .5 * q * q * q; }
      if (y > -.315) return .442;
      if (y > -.345) { var k = (-.315 - y) / .03; return .442 - .05 * Math.sqrt(max(0, 1 - (1 - k) * (1 - k))); }
      return .392 + min(.02, (-.345 - y) * .3);
    }

    /* ---------- painted textures ---------- */
    function tex(c, rep, srgb) {
      var t = new T3.CanvasTexture(c); t.colorSpace = srgb ? T3.SRGBColorSpace : T3.NoColorSpace;
      if (rep) t.wrapS = t.wrapT = T3.RepeatWrapping; t.anisotropy = 8; return t;
    }
    function speckle() {                                                     // mid grey, moulded plastic
      var c = mk(256, 256), g = c.g, im = g.createImageData(256, 256), d = im.data, i, v;
      for (i = 0; i < d.length; i += 4) { v = 128 + (r0() - .5) * 34; if (r0() < .02) v += (r0() - .5) * 90; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
      g.putImageData(im, 0, 0); return tex(c, 1);
    }
    function fabric() {
      var c = mk(256, 256), g = c.g; g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
      for (var y = 0; y < 64; y++) for (var x = 0; x < 64; x++) {
        var up = (x + y * 2) % 4 < 2, v = 128 + (up ? 22 : -22) + (r0() - .5) * 46; g.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ')';
        g.fillRect(x * 4, y * 4 + (up ? 0 : 1), 4, up ? 3 : 3);
      }
      for (var i = 0; i < 260; i++) { g.strokeStyle = 'rgba(255,255,255,' + r0() * .1 + ')'; g.beginPath(); var a = r0() * 256, b = r0() * 256; g.moveTo(a, b); g.lineTo(a + r0() * 12 - 6, b + r0() * 12 - 6); g.stroke(); }
      return tex(c, 1);
    }
    function brush() {                                                       // broad soft strokes: the painted finish
      var c = mk(512, 512), g = c.g; g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512); g.lineCap = 'round';
      for (var i = 0; i < 620; i++) {
        var x = r0() * 512, y = r0() * 512, l = 40 + r0() * 120, a = -.5 + r0() * .7, w = 5 + r0() * 26, col = r0() < .5 ? '255,255,255' : '0,0,0';
        for (var o = -512; o <= 512; o += 512) for (var p = -512; p <= 512; p += 512) {
          g.strokeStyle = 'rgba(' + col + ',' + .045 + ')';
          for (var k = 0; k < 3; k++) { g.lineWidth = w * (1 - k * .27); g.beginPath(); g.moveTo(x + o, y + p); g.lineTo(x + o + cos(a) * l, y + p + sin(a) * l); g.stroke(); }
        }
      }
      return tex(c, 1);
    }
    function scrawl(g, x, y, w, h) {                                         // a line of handwriting
      g.beginPath(); var px = x; g.moveTo(px, y);
      while (px < x + w) {
        var n = 2 + (r0() * 5 | 0);
        for (var i = 0; i < n && px < x + w; i++) { var t = r0() < .22 ? h * 1.5 : h * .7; g.quadraticCurveTo(px + h * .1, y - t, px + h * .45, y - t * .2); g.quadraticCurveTo(px + h * .55, y + h * .1, px + h * .75, y - h * .1); px += h * .75; }
        px += h * .9; g.moveTo(px, y);
      }
      g.stroke();
    }
    function pages() {
      var c = mk(1024, 720), g = c.g, i, q = g.createLinearGradient(0, 0, 1024, 0);
      q.addColorStop(0, '#efe3c9'); q.addColorStop(.42, '#f3e9d2'); q.addColorStop(.485, '#cdbb98'); q.addColorStop(.5, '#8d7a5c'); q.addColorStop(.515, '#d8c8a6'); q.addColorStop(.6, '#f5ecd7'); q.addColorStop(1, '#eee0c3');
      g.fillStyle = q; g.fillRect(0, 0, 1024, 720);
      g.strokeStyle = 'rgba(96,128,150,.34)'; g.lineWidth = 2; for (i = 0; i < 13; i++) { g.beginPath(); g.moveTo(34, 96 + i * 46); g.lineTo(474, 96 + i * 46); g.moveTo(550, 96 + i * 46); g.lineTo(990, 96 + i * 46); g.stroke(); }
      g.strokeStyle = '#2b3a55'; g.lineWidth = 3.4; g.lineCap = g.lineJoin = 'round';
      g.lineWidth = 5; scrawl(g, 60, 84, 220, 20); g.lineWidth = 3.2;
      for (i = 1; i < 11; i++) if (i !== 6) scrawl(g, 60, 92 + i * 46, (i % 4 === 1 ? 200 : 340) + r0() * 60, 15);
      for (i = 0; i < 3; i++) { g.strokeRect(570, 120 + i * 46, 18, 18); scrawl(g, 606, 138 + i * 46, 170 + r0() * 130, 15); }
      g.strokeStyle = '#b4532f'; g.lineWidth = 4; g.beginPath(); g.moveTo(570, 126); g.lineTo(580, 138); g.lineTo(604, 104); g.stroke();
      // a small sketch: a wing over clouds
      g.strokeStyle = '#2b3a55'; g.lineWidth = 3; g.beginPath(); g.moveTo(590, 560); g.bezierCurveTo(690, 520, 800, 480, 870, 440); g.lineTo(890, 400); g.lineTo(886, 448); g.bezierCurveTo(800, 520, 700, 570, 600, 610); g.stroke();
      g.globalAlpha = .6; for (i = 0; i < 5; i++) { g.beginPath(); for (var k = 0; k < 3; k++) g.arc(620 + i * 70 + k * 26, 660 - (i % 2) * 18, 16 + k * 4, PI, 0); g.stroke(); } g.globalAlpha = 1;
      return tex(c, 0, 1);
    }
    function card() {                                                        // safety card in the pocket
      var c = mk(256, 256), g = c.g; g.fillStyle = '#ece6d6'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#2b7a80'; g.fillRect(0, 0, 256, 74);
      g.fillStyle = '#f4efe2'; g.font = '600 34px Barlow, Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('SAFETY', 128, 50);
      g.strokeStyle = '#2b7a80'; g.lineWidth = 5; g.lineCap = 'round'; for (var i = 0; i < 3; i++) { g.strokeRect(20 + i * 76, 96, 62, 70); g.beginPath(); g.arc(51 + i * 76, 116, 9, 0, 7); g.moveTo(51 + i * 76, 126); g.lineTo(51 + i * 76, 148); g.stroke(); }
      wear(g, 256, 256, 3); return tex(c, 0, 1);
    }
    function wear(g, w, h, seed) {                                           // thumbed paper: rubbed edges, creases, scuffs, a lost corner's stain
      var r = rng(seed * 7919), i, x, y, q; g.save(); g.lineCap = 'round';
      for (i = 0; i < 90; i++) { g.fillStyle = r() < .5 ? 'rgba(255,248,230,' + r() * .10 + ')' : 'rgba(60,40,28,' + r() * .08 + ')'; g.beginPath(); g.ellipse(r() * w, r() * h, r() * w * .05, r() * w * .012, r() * 3, 0, 7); g.fill(); }
      for (i = 0; i < 70; i++) { x = r() * w; y = r() < .4 ? r() * h * .008 : r() * h; if (y > h * .012) x = r() < .5 ? r() * w * .014 : w - r() * w * .014; g.fillStyle = 'rgba(238,228,206,' + (.2 + r() * .45) + ')'; g.beginPath(); g.arc(x, y, w * (.002 + r() * .006), 0, 7); g.fill(); }
      (seed === 5 ? [[.80, 0, 1, .16]] : seed === 3 ? [[0, .42, .13, 0]] : [[.1, 0, .16, .6]]).forEach(function (k) { [['rgba(40,26,18,.28)', 0], ['rgba(255,248,230,.45)', w * .006]].forEach(function (c) { g.strokeStyle = c[0]; g.lineWidth = w * .006; g.beginPath(); g.moveTo(k[0] * w, k[1] * h + c[1]); g.quadraticCurveTo((k[0] + k[2]) / 2 * w + w * .01, (k[1] + k[3]) / 2 * h + c[1] + w * .008, k[2] * w, k[3] * h + c[1]); g.stroke(); }); });
      q = g.createLinearGradient(0, h * .22, 0, h * .56); q.addColorStop(0, 'rgba(22,16,14,0)'); q.addColorStop(1, 'rgba(22,16,14,.42)'); g.fillStyle = q; g.fillRect(0, 0, w, h); g.restore();
    }
    function magazine() {                                                    // last month's, face out and faded
      var c = mk(512, 600), g = c.g, q = g.createLinearGradient(0, 0, 0, 340); q.addColorStop(0, '#5f7480'); q.addColorStop(.55, '#a98d78'); q.addColorStop(1, '#8a6f63'); g.fillStyle = q; g.fillRect(0, 0, 512, 600);
      g.fillStyle = '#566069'; g.beginPath(); g.moveTo(0, 250); g.quadraticCurveTo(150, 190, 290, 245); g.quadraticCurveTo(400, 285, 512, 230); g.lineTo(512, 600); g.lineTo(0, 600); g.fill();
      g.fillStyle = '#b9aa92'; g.fillRect(0, 0, 512, 14);
      wear(g, 512, 600, 11); return tex(c, 0, 1);
    }
    // a limp sheet w by h: the top flops out of the pocket by `flop`, one corner further than the other by `twist`
    function sheet(w, h, flop, twist) {
      var g = new T3.PlaneGeometry(w, h, 14, 14); bend(g, function (o) { var k = max(0, o.y / h + .5 - .4) / .6; o.z += flop * k * k + twist * (o.x / w) * k + .0025 * cos(o.x / w * PI) * (1 - k); });
      g.computeVertexNormals(); return g;
    }
    var paper = function (w, h) { return 'vec2 pq=(vU-.5)*vec2(' + f(w) + ',' + f(h) + '); vec2 pd=abs(pq)-vec2(' + f(w / 2 - .005) + ',' + f(h / 2 - .005) + '); pd+=.0004*sin(pq.yx*110.+1.); if(length(max(pd,0.))>.005) discard; if(pq.x+pq.y>' + f(w / 2 + h / 2 - .009) + ') discard;'; };
    var guideC = mk(590, 650), guideT = tex(guideC, 0, 1), guideFor;
    function paintGuide(song) {                                             // in-flight music booklet: only its top half shows above the pocket
      var g = guideC.g, lines, size = 74, y;
      guideFor = song; g.fillStyle = '#cfc5b0'; g.fillRect(0, 0, 590, 650); g.fillStyle = '#8c5a46'; g.fillRect(0, 0, 590, 78);
      function font(px, wt) { g.font = wt + ' ' + px + 'px Barlow, Helvetica, Arial, sans-serif'; }
      function wrap(t) { var out = [''], i = 0; t.split(' ').forEach(function (w) { var k = out[i] ? out[i] + ' ' + w : w; if (out[i] && g.measureText(k).width > 450) out[++i] = w; else out[i] = k; }); return out; }
      g.textAlign = 'left'; g.fillStyle = '#e4dac6'; font(50, 600); if (song) g.fillText('NOW PLAYING', 44, 60);
      g.fillStyle = '#54433a';
      for (;; size -= 4) { font(size, 600); lines = wrap(song ? song.title : ''); if (size < 50 || lines.length < (size > 58 ? 2 : 3) && lines.every(function (l) { return g.measureText(l).width < 450; })) break; }
      y = 84 + size * 1.02; lines.forEach(function (l, i) { g.fillText(l, 44, y + i * size * 1.02); });
      if (song) { font(50, 500); g.fillStyle = '#7f5c4c'; g.fillText(song.artist, 44, y + (lines.length - 1) * size * 1.02 + 56, 450); }
      wear(g, 590, 650, 5);
      guideT.needsUpdate = true;
    }
    function belt() {
      var c = mk(256, 128), g = c.g; g.strokeStyle = g.fillStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; g.translate(128, 62);
      g.beginPath(); g.arc(0, -36, 15, 0, 7); g.fill(); g.beginPath(); g.roundRect(-27, -14, 54, 30, [16, 16, 2, 2]); g.fill();
      g.lineWidth = 10; g.beginPath(); g.moveTo(-80, 8); g.quadraticCurveTo(-52, 34, -26, 34); g.moveTo(80, 8); g.quadraticCurveTo(52, 34, 26, 34); g.stroke(); g.lineWidth = 8; g.strokeRect(-18, 25, 36, 20);
      return tex(c, 0);
    }
    var trayC = mk(1024, 768), trayT = tex(trayC, 0, 1);
    function paintTray(gx, gz, nx, nz, rot) {                                // u along z, top of the canvas is the far edge (+x)
      var g = trayC.g, w = 1024, h = 768, kz = w / (TR.z1 - TR.z0), kx = h / (TR.x1 - TR.x0), X = function (z) { return (z - TR.z0) * kz; }, Y = function (x) { return (TR.x1 - x) * kx; };
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#b9aa98'; g.fillRect(0, 0, w, h);
      var i, q; for (i = 0; i < 5000; i++) { g.fillStyle = r0() < .5 ? 'rgba(255,250,240,.05)' : 'rgba(40,28,20,.05)'; g.fillRect(r0() * w, r0() * h, 2, 2); }
      function rr(m, r) { g.beginPath(); g.roundRect(m, m, w - 2 * m, h - 2 * m, r); }
      g.lineWidth = 5; g.strokeStyle = 'rgba(40,28,22,.42)'; rr(38, 46); g.stroke(); g.lineWidth = 3; g.strokeStyle = 'rgba(255,246,228,.5)'; rr(42.5, 43); g.stroke();
      q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(30,20,20,.55)'); q.addColorStop(.12, 'rgba(30,20,20,.14)'); q.addColorStop(.3, 'rgba(30,20,20,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h);
      function blob(x, y, rx, ry, a, d) { g.save(); g.translate(x, y); g.rotate(d || 0); g.scale(rx, ry); var b = g.createRadialGradient(0, 0, 0, 0, 0, 1); b.addColorStop(0, 'rgba(28,18,18,' + a + ')'); b.addColorStop(.55, 'rgba(28,18,18,' + a * .62 + ')'); b.addColorStop(1, 'rgba(28,18,18,0)'); g.fillStyle = b; g.beginPath(); g.arc(0, 0, 1, 0, 7); g.fill(); g.restore(); }
      // glass: coaster, contact, and the long soft shadow away from the window
      blob(X(gz - .035), Y(gx - .012), .075 * kz, .042 * kx, .5); blob(X(gz), Y(gx), .046 * kz, .046 * kx, .8);
      // notebook
      g.save(); g.translate(X(nz), Y(nx)); g.scale(kz, kx); g.rotate(rot); g.filter = 'blur(9px)'; g.fillStyle = 'rgba(28,18,18,.66)'; g.fillRect(-.125, -.078, .237, .166); g.filter = 'none'; g.restore();
      trayT.needsUpdate = true;
    }

    /* ---------- shaders ---------- */
    var U = {                                                                // shared by every material
      uSky: { value: new T3.Color(.4, .4, .4) }, uSun: { value: new T3.Color(0, 0, 0) }, uDir: { value: new V3(.6, .4, .7) }, uShade: { value: 9 }, uOpen: { value: 1 },
      uAmb: { value: new T3.Color(.1, .08, .06) }, uLamp: { value: new T3.Color(.3, .2, .1) }, uRes: { value: new T3.Vector2(1, 1) }, uTime: { value: 0 },
      uBrush: { value: brush() }, uGlass: { value: new V3() }, uSlosh: { value: new T3.Vector2() }, uBelt: { value: 0 }
    };
    var SIGN = new V3(W.x + G.pitch / 2, .203, 0); SIGN.z = wallZ(SIGN.y) - .004;
    function f(n) { n = String(+(+n).toFixed(5)); n = /\./.test(n) ? n : n + '.'; return n[0] === '-' ? '(' + n + ')' : n; }
    var GLSL = [
      'uniform vec3 uSky,uSun,uDir,uAmb,uLamp,uGlass; uniform float uShade,uOpen,uTime,uBelt; uniform vec2 uRes; uniform sampler2D uBrush;',
      'const vec2 WC=vec2(' + f(W.x) + ',' + f(W.y) + '); const vec2 WH=vec2(' + f(W.w / 2) + ',' + f(W.h / 2) + '); const float WZ=' + f(G.wallZ) + ', PITCH=' + f(G.pitch) + ', TY=' + f(TY) + ';',
      'float se(vec2 p, vec2 h){ p=abs(p)/h; return pow(pow(p.x,3.1)+pow(p.y,3.1),.32258); }',
      'float hash(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }',
      // is the point h of the pane plane inside an open window?
      'float holes(vec2 h, float k){ float a=1.-smoothstep(1.-k,1.+k,se(h-WC,WH)); a*=1.-smoothstep(uShade-k*.1-.002,uShade+k*.1+.002,h.y);',
      '  float b=1.-smoothstep(1.-k,1.+k,se(h-WC-vec2(PITCH,0.),WH)); return a+b; }',
      'float beam(vec3 p){ float t=(WZ-p.z)/max(.05,uDir.z); if(t<0.) return 0.; vec2 h=p.xy+uDir.xy*t; float m=holes(h,.03+t*.08);',
      '  if(p.z<.385){ float x=p.x+uDir.x/max(.05,uDir.z)*(.385-p.z); m*=1.-smoothstep(' + f(SX - .03) + ',' + f(SX + .04) + ',x); } return m; }',
      // light arriving through the two windows, as four soft patches
      'float win1(vec3 p, vec3 n, vec3 c, float wrap){ vec3 l=c-p; float d=dot(l,l)+.012; l*=inversesqrt(d); return max(0.,(dot(n,l)+wrap)/(1.+wrap))*(.12+.88*max(0.,l.z))/(d+.03); }',
      'vec3 windows(vec3 p, vec3 n, float wrap){ float y1=WC.y+WH.y*.5, y0=WC.y-WH.y*.5, z=WZ+.01;',
      '  float o1=smoothstep(y1-.07,y1+.07,uShade), o0=smoothstep(y0-.09,y0+.09,uShade);',
      '  float s=win1(p,n,vec3(WC.x,y1,z),wrap)*o1+win1(p,n,vec3(WC.x,y0,z),wrap)*o0; float q=win1(p,n,vec3(WC.x+PITCH,y1,z),wrap)+win1(p,n,vec3(WC.x+PITCH,y0,z),wrap);',
      '  return uSky*(s+q)*.05; }',
      'float underTray(vec3 p){ vec2 c=vec2(' + f((TR.x0 + TR.x1 + .4) / 2) + ',' + f((TR.z0 + TR.z1) / 2) + '), h=vec2(' + f((TR.x1 + .4 - TR.x0) / 2) + ',' + f((TR.z1 - TR.z0) / 2) + '); vec2 q=max(abs(p.xz-c)-h,0.);',
      '  return smoothstep(TY-.004,TY-.07,p.y)*(1.-smoothstep(.0,.16,length(q))); }',
      'vec3 finish(vec3 c, vec3 p){ vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-dot(v,v)*.8; c=1.-exp(-c*1.35); return c; }',
      'vec3 grain(vec3 c){ float n=hash(gl_FragCoord.xy+fract(uTime*.37)*61.)-.5; return c+n*.018; }'
    ].join('\n');
    var VERT = 'varying vec3 vP,vN; varying vec2 vU; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }';
    var white = (function () { var t = new T3.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.needsUpdate = true; return t; })();
    var grey = (function () { var t = new T3.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; })();
    // o: col, map (uv), det (tiling detail) + scale + amt, spec, rough, rim, wrap, kind: extra GLSL that may change `alb`, `n`, `E`, `ao`, `add`
    function mat(o) {
      var u = { uCol: { value: new T3.Color(o.col || '#888') }, uMap: { value: o.map || white }, uDet: { value: o.det || grey } };
      for (var k in U) u[k] = U[k]; for (k in (o.u || {})) u[k] = o.u[k];
      return new T3.ShaderMaterial({
        uniforms: u, side: o.side || T3.FrontSide, transparent: !!o.alpha, depthWrite: !o.alpha, vertexShader: VERT,
        fragmentShader: GLSL + '\nuniform vec3 uCol; uniform sampler2D uMap,uDet; ' + (o.decl || '') + ' varying vec3 vP,vN; varying vec2 vU;\nvoid main(){ vec3 p=vP, n=normalize(vN), v=normalize(p); if(!gl_FrontFacing) n=-n;' +
          'float ao=1., sunk=1., alpha=1.; vec3 add=vec3(0.), E; vec3 an=abs(n); vec2 tu=an.y>.6?p.xz:(an.x>an.z?p.zy:p.xy);' +
          'float det=texture2D(uDet,tu*' + f(o.scale || 8) + ').r*2.-1.; float br=texture2D(uBrush,tu*1.7+.13).r*2.-1.;' +
          'vec3 alb=uCol*texture2D(uMap,vU).rgb; alb*=1.+det*' + f(o.amt || 0) + '; alb*=1.+br*vec3(.09,.11,.14);' + (o.pre || '') +
          'float ut=underTray(p); ao*=1.-.82*ut; float up=n.y*.5+.5;' +
          'E=uAmb*mix(.55,1.25,up)*mix(vec3(1.),vec3(1.06,.98,.9),up); E+=windows(p,n,' + f(o.wrap == null ? .25 : o.wrap) + ')*' + f(o.win || 1) + ';' +
          'vec3 ll=vec3(.50,.85,.12)-p; float lr=length(p.xz-vec3(.50,0.,.16).xz); E+=uLamp*max(0.,(dot(n,normalize(ll))+.15)/1.15)*exp(-lr*lr*13.);' +
          'E+=uSun*beam(p)*smoothstep(-.12,.5,dot(n,uDir))*sunk*(1.-ut);' + (o.mid || '') +
          'vec3 c=alb*E*ao;' +
          'float ndv=max(0.,-dot(n,v)), fr=pow(1.-ndv,4.); vec3 r=reflect(v,n); if(r.z>.02){ vec2 h=p.xy+r.xy*((WZ-p.z)/r.z); c+=uSky*holes(h,' + f(o.rough || .5) + ')*(.04+.96*fr)*' + f(o.spec == null ? .25 : o.spec) + '*ao; }' +
          'c+=(uSky*.5+uSun*.35)*pow(1.-ndv,3.)*smoothstep(-.1,.7,n.z)*' + f(o.rim || 0) + '*ao;' +
          'c+=add; c*=1.-.8*ut;' + (o.post || '') + 'gl_FragColor=vec4(finish(c,p),alpha);\n#include <colorspace_fragment>\ngl_FragColor.rgb=grain(gl_FragColor.rgb); }'
      });
    }
    function fx(o) {                                                         // see-through extras: glow, pane, rain, shaft
      var u = {}; for (var k in U) u[k] = U[k]; for (k in (o.u || {})) u[k] = o.u[k];
      var m = new T3.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, depthTest: o.depthTest !== false, side: o.side || T3.DoubleSide, vertexShader: o.vert || VERT, fragmentShader: GLSL + '\nvarying vec3 vP,vN; varying vec2 vU; ' + (o.decl || '') + 'void main(){' + o.frag + '}' });
      m.blending = T3.CustomBlending; m.blendSrc = T3.OneFactor; m.blendDst = o.add ? T3.OneFactor : T3.OneMinusSrcAlphaFactor; m.blendEquation = T3.AddEquation; return m;
    }

    /* ---------- shapes ---------- */
    function rbox(sx, sy, sz, r) {                                           // box with round edges and true normals
      var g = new T3.BoxGeometry(2, 2, 2, 12, 12, 12), P = g.attributes.position, Q = g.attributes.normal, h = [sx / 2, sy / 2, sz / 2], R = [0, 0, 0], a = [0, 0, 0], d = [0, 0, 0];
      r = min(r, h[0], h[1], h[2]);
      for (var i = 0; i < P.count; i++) {
        a[0] = P.getX(i); a[1] = P.getY(i); a[2] = P.getZ(i); var L = 0, j;
        for (j = 0; j < 3; j++) { var t = abs(a[j]), s = a[j] < 0 ? -1 : 1, inr = h[j] - r, v = t <= .5 ? t / .5 * inr : inr + r * Math.tan((t - .5) / .5 * PI / 4); R[j] = cl(s * v, -inr, inr); d[j] = s * v - R[j]; L += d[j] * d[j]; }
        L = Math.sqrt(L) || 1; P.setXYZ(i, R[0] + d[0] / L * r, R[1] + d[1] / L * r, R[2] + d[2] / L * r); Q.setXYZ(i, d[0] / L, d[1] / L, d[2] / L);
      }
      return g;
    }
    function slab(w, h, d, r, b) {                                           // rounded plate in x/y, thickness d toward +z
      var s = new T3.Shape(), x = w / 2 - b, y = h / 2 - b; r = max(.0005, r - b);
      s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5);
      var g = new T3.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -d / 2 + b); return g;
    }
    function bend(g, fn) { var P = g.attributes.position, o = new V3(); for (var i = 0; i < P.count; i++) { o.fromBufferAttribute(P, i); fn(o); P.setXYZ(i, o.x, o.y, o.z); } return g; }
    function add(g, m, x, y, z, parent) { var o = new T3.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); (parent || scene).add(o); return o; }
    function grid(nu, nv, fn, loop) {                                        // surface from fn(u, v, out)
      var p = [], uv = [], ix = [], o = new V3(), i, j;
      for (j = 0; j <= nv; j++) for (i = 0; i <= nu; i++) { fn(loop && i === nu ? 0 : i / nu, j / nv, o); p.push(o.x, o.y, o.z); uv.push(i / nu, j / nv); }
      for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { var a = j * (nu + 1) + i, b = loop && i === nu - 1 ? j * (nu + 1) : a + 1, c = a + nu + 1, e = loop && i === nu - 1 ? c - nu + 0 : c + 1; if (loop && i === nu - 1) e = (j + 1) * (nu + 1); ix.push(a, b, c, b, e, c); }
      var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
    }
    var SP = speckle(), FB = fabric();

    /* ---------- sidewall ---------- */
    var FL = .052;                                                           // how far the bezel reaches past the pane
    var wallM = mat({
      col: '#a28f7d', det: SP, scale: 9, amt: .1, side: T3.DoubleSide, spec: .1, rough: .9, win: .25,
      pre: 'vec2 w0=p.xy-WC, w1=w0-vec2(PITCH,0.); vec2 OH=WH+' + f(FL - .012) + '; float s0=se(w0,OH), s1=se(w1,OH); if(p.z>.3&&min(s0,s1)<1.) discard;' +
        'float dado=smoothstep(-.338,-.35,p.y); alb=mix(alb,uCol*vec3(.62,.56,.55)*(1.+det*.2),dado);' +
        // panel seams, half way between windows
        'float sx=abs(mod(p.x-(WC.x+PITCH*.5)+PITCH*.5,PITCH)-PITCH*.5), fw=fwidth(p.x)*.7; alb*=1.-.55*smoothstep(.0016+fw,.0006,sx)*(1.-dado); alb*=1.+.10*smoothstep(.0055+fw,.003,abs(sx-.004));' +
        'float sy=abs(p.y-.262), fy=fwidth(p.y)*.7; alb*=1.-.4*smoothstep(.0018+fy,.0006,sy); ' +
        'ao*=1.-.5*smoothstep(.2,0.,abs(p.y+.36))*smoothstep(-.28,-.33,p.y); ao*=1.-.5*smoothstep(-.31,-.8,p.y); ao*=mix(1.,.5,smoothstep(.62,.86,p.x)*smoothstep(.14,-.12,p.y));' +
        'ao*=1.-.42*smoothstep(.04,.008,(min(s0,s1)-1.)*.17);',
      mid: 'float d0=max(0.,s0-1.)*.175, d1=max(0.,s1-1.)*.175; float g0=uOpen*(exp(-d0*9.)*.42+exp(-d0*32.)*.26), g1=exp(-d1*9.)*.42+exp(-d1*32.)*.26; E+=(uSky+uSun*vec3(.20,.15,.10))*(g0+g1)*(1.-.4*dado);' +
        'vec3 sg=p-vec3(' + f(SIGN.x) + ',' + f(SIGN.y) + ',' + f(SIGN.z) + '); E+=vec3(1.,.55,.2)*uBelt*.34*exp(-dot(sg,sg)*260.);' +
        'E*=mix(1.,.55,smoothstep(.9,2.6,p.x));'
    });
    var ys = []; (function () { var y; for (y = -1.15; y < -.36; y += .1) ys.push(y); for (y = -.36; y < -.31; y += .0025) ys.push(y); for (y = -.31; y < .06; y += .06) ys.push(y); for (y = .06; y < .72; y += .03) ys.push(y); })();
    add(grid(40, ys.length - 1, function (u, v, o) { var y = ys[Math.round(v * (ys.length - 1))]; o.set(5.2 - u * 6.4, y, wallZ(y)); }), wallM);
    // ceiling and the far end: only ever glimpsed
    var dimM = mat({ col: '#75675c', side: T3.DoubleSide, spec: 0, pre: 'ao*=.6;' });
    var ce = add(new T3.PlaneGeometry(6.4, 2), dimM, 2, .7, -.8); ce.rotation.x = PI / 2;
    var bk = add(new T3.PlaneGeometry(3, 3), dimM, 5.1, 0, -.6); bk.rotation.y = -PI / 2;
    var fl = add(new T3.PlaneGeometry(7, 3), mat({ col: '#2c2830', side: T3.DoubleSide, spec: 0 }), 2, -1.1, -.6); fl.rotation.x = -PI / 2;

    /* ---------- windows ---------- */
    var winM = mat({ col: '#cbbba6', det: SP, scale: 12, amt: .05, side: T3.DoubleSide, spec: .5, rough: .7, rim: .05, wrap: .5, win: .5,
      pre: 'float gk=smoothstep(.865,.875,vU.y); alb=mix(alb,vec3(.075,.062,.058),gk); ao*=mix(1.,.82,smoothstep(.45,.2,vU.y)); ao*=1.-.35*smoothstep(.06,0.,abs(vU.y-.36));' +
        'vec2 wq=p.xy-WC; float own=1.; if(wq.x>PITCH*.5){ wq.x-=PITCH; own=0.; } float lit=mix(1.,smoothstep(p.y-.06,p.y+.05,uShade)*smoothstep(0.,.2,uOpen),own);',
      mid: 'E+=uSky*smoothstep(.30,.84,vU.y)*(.62+.55*smoothstep(.1,-.2,wq.y))*lit*1.15; E+=(uSky*.27+uSun*vec3(.035,.025,.015))*mix(1.,uOpen,own)*smoothstep(.5,.3,vU.y);' });
    // profile from the wall to the pane: [offset past the pane edge, depth 0 wall .. 1 pane, v]
    var PR = [[FL, .04, 0], [FL - .001, -.10, .06], [FL - .004, -.17, .12], [FL - .010, -.19, .2], [FL - .017, -.15, .27], [FL - .022, -.06, .33], [FL - .0245, .06, .38], [.0215, .28, .46], [.015, .5, .56], [.0095, .68, .65], [.0065, .8, .72], [.005, .87, .77], [.0046, .905, .82], [.0030, .915, .86], [.0010, .90, .89], [-.0015, .93, .94], [-.0020, 1.02, 1]];
    function reveal(cx) {
      var NU = 128, e = 2 / N, p = [], uv = [], ix = [], i, j;
      for (j = 0; j < PR.length; j++) for (i = 0; i <= NU; i++) {
        var t = (i % NU) / NU * PI * 2, c = cos(t), s = sin(t), q = PR[j], a = W.w / 2 + q[0], b = W.h / 2 + q[0];
        var x = cx + a * (c < 0 ? -1 : 1) * Math.pow(abs(c), e), y = W.y + b * (s < 0 ? -1 : 1) * Math.pow(abs(s), e), z0 = wallZ(y); p.push(x, y, z0 + (G.wallZ - z0) * q[1]); uv.push(i / NU, q[2]);
      }
      for (j = 0; j < PR.length - 1; j++) for (i = 0; i < NU; i++) { var k = j * (NU + 1) + i, m = k + NU + 1; ix.push(k, k + 1, m, k + 1, m + 1, m); }
      var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
      var n = g.attributes.normal; for (j = 0; j < PR.length; j++) { var f0 = j * (NU + 1), l0 = f0 + NU, o = new V3().fromBufferAttribute(n, f0).add(new V3().fromBufferAttribute(n, l0)).normalize(); n.setXYZ(f0, o.x, o.y, o.z); n.setXYZ(l0, o.x, o.y, o.z); }
      return g;
    }
    function flip(w, h) { var g = new T3.PlaneGeometry(w, h); g.rotateY(PI); return g; }  // faces the cabin; u runs forward to aft, as you see it
    add(reveal(W.x), winM); add(reveal(W.x + G.pitch), winM);

    // rain on the pane, carried over from the 2D version
    var RH = 1024, RW = 768, rainC = mk(RW, RH), rainT = new T3.CanvasTexture(rainC); rainT.generateMipmaps = false; rainT.minFilter = T3.LinearFilter; rainT.premultiplyAlpha = true;
    var drops = [], rr = rng(3); for (var i = 0; i < 250; i++) drops.push({ u: rr(), v: rr(), s: .9 + Math.pow(rr(), 2.6) * 4.2, f: rr(), p: rr() * 9 });
    var sprite = mk(128, 128); (function () {
      var d = sprite.g; d.scale(128 / 48, 128 / 48); var q = d.createRadialGradient(24, 24, 2, 24, 24, 22);
      q.addColorStop(0, 'rgba(150,145,138,.18)'); q.addColorStop(.7, 'rgba(60,60,66,.32)'); q.addColorStop(.93, 'rgba(26,28,34,.58)'); q.addColorStop(1, 'rgba(26,28,34,0)'); d.fillStyle = q; d.fillRect(0, 0, 48, 48);
      q = d.createLinearGradient(0, 4, 0, 26); q.addColorStop(0, 'rgba(20,22,30,.42)'); q.addColorStop(1, 'rgba(20,22,30,0)'); d.fillStyle = q; d.beginPath(); d.arc(24, 24, 20, 0, 7); d.fill();
      q = d.createRadialGradient(24, 36, 1, 24, 32, 15); q.addColorStop(0, 'rgba(255,240,214,.95)'); q.addColorStop(.5, 'rgba(248,222,180,.45)'); q.addColorStop(1, 'rgba(248,222,180,0)'); d.fillStyle = q; d.beginPath(); d.arc(24, 24, 20, 0, 7); d.fill();
      d.fillStyle = 'rgba(255,255,255,.88)'; d.beginPath(); d.arc(18, 14, 2.4, 0, 7); d.fill();
    })();
    var tail = mk(8, 128); (function () { var q = tail.g.createLinearGradient(0, 0, 0, 128); q.addColorStop(0, 'rgba(255,244,220,0)'); q.addColorStop(1, 'rgba(255,244,220,.8)'); tail.g.fillStyle = q; tail.g.fillRect(0, 0, 8, 128); })();
    var rainD = 0, rainAt = -9, rainDrawn = -1;
    function paintRain(s, time, reduced) {
      var g = rainC.g, amt = cl(s.rain, 0, 1), sp = reduced ? 0 : num(s.speed, 0), stretch = 1 + sp * 24, hh = RH / 1.06, hwR = RW / 2.2;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, RW, RH);
      var still = 1 - ss(.03, .07, sp), smear = 1 - still;
      for (var i = 0; i < drops.length; i++) {
        var d = drops[i], run = d.f > .86, fall = run && !reduced ? time * (.03 + d.f * .03) * (1 - min(1, sp * 4)) : 0; if (d.f * 1.02 > amt * 1.6) continue;
        var wob = run ? sin(d.v * 40 + time * .9 + d.p) * .006 : 0, x = mod(d.u + rainD * (.25 + d.s * .16) + wob, 1) * hwR * 2.2, y = mod(d.v + fall + rainD * .05, 1) * RH, r = d.s * hh / 640 * 1.9, st = 1 + (stretch - 1) * smear;
        if (still > .01) {
          if (run) { g.globalAlpha = amt * .9 * .24 * still; g.drawImage(tail, x - r * .35, y - hh * .12, r * .7, hh * .12); }
          g.globalAlpha = amt * still * (run ? .95 : .9); g.drawImage(sprite, x - r, y - r * (run ? 1.4 : 1.1), r * 2, r * (run ? 2.8 : 2.2));
        }
        if (smear > .01) {
          var a = .35 * (1 - min(1, sp * 3)); g.globalAlpha = amt * smear * (sp > .12 ? .42 : .9 - (.48) * ss(.06, .12, sp));
          for (var o = 0; o < 2; o++) { var ox = x - o * RW; if (ox + r * 2 * st < 0) continue; g.setTransform(cos(a), sin(a), -sin(a), cos(a), ox, y); g.drawImage(sprite, -r * st, -r * .5, r * 2 * st, r); }
          g.setTransform(1, 0, 0, 1, 0, 0);
        }
      }
      g.globalAlpha = 1; rainT.needsUpdate = true;
    }
    var rains = [0, 1].map(function (n) {
      var o = add(flip(W.w * 1.03, W.h * 1.03), fx({ u: { uMap: { value: rainT }, uOff: { value: n * .37 } }, decl: 'uniform sampler2D uMap; uniform float uOff;',
        frag: 'vec2 q=vU; if(uOff>0.) q=vec2(1.-q.x,fract(q.y+.5)); gl_FragColor=texture2D(uMap,q);' }), W.x + n * G.pitch, W.y, G.wallZ - .003); o.renderOrder = 2; return o;
    });
    // the pane itself: scratches, a ghost of the cabin, the breather hole
    var scr = mk(384, 512); (function () {
      var g = scr.g; g.lineCap = 'round'; for (var i = 0; i < 70; i++) { var x = r0() * 384, y = r0() * 512, a = r0() * 6.3, l = 6 + r0() * 60; g.strokeStyle = 'rgba(255,255,255,' + (.05 + r0() * .3) + ')'; g.lineWidth = .5 + r0() * .5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cos(a) * l * .5 + 5, y + sin(a) * l * .5, x + cos(a + .2) * l, y + sin(a + .2) * l); g.stroke(); }
    })();
    var paneF = 'vec2 h=(vU-.5)*2.; float e=se(h,vec2(1.)); float s=texture2D(uMap,vU).a; vec3 c=uSky*s*.10; float k=vU.x*.8+vU.y; c+=vec3(1.,.93,.84)*(smoothstep(.62,.66,k)*smoothstep(.86,.8,k)+.5*smoothstep(.9,.91,k)*smoothstep(.96,.94,k))*.022;' +
      'vec2 b=(vU-vec2(.5,.085))*vec2(WH.x,WH.y)*2.; float r=length(b); float dk=smoothstep(.0052,.0046,r)*.35+smoothstep(.0030,.0022,r)*.5; c*=1.-dk; c+=uSky*smoothstep(.0010,.0,abs(r-.0046))*smoothstep(-.4,.9,-b.y/max(r,.0001))*.45; gl_FragColor=vec4(c,dk)*smoothstep(1.,.98,e);';
    [0, 1].forEach(function (n) { add(flip(W.w, W.h), fx({ u: { uMap: { value: tex(scr) } }, decl: 'uniform sampler2D uMap;', frag: paneF }), W.x + n * G.pitch, W.y, G.wallZ - .004).renderOrder = 3; });
    // bloom round the glass
    [0, 1].forEach(function (n) {
      add(flip(W.w * 2.6, W.h * 2.2), fx({ add: true, u: { uOwn: { value: 1 - n } }, decl: 'uniform float uOwn;', frag: 'vec2 q=vP.xy-WC; q.x-=PITCH*' + f(n) + '; float e=se(q,WH), d=max(0.,e-1.)*.16; float a=(e<1.?.035:.035*exp(-d*26.))*mix(1.,uOpen,uOwn); float ed=smoothstep(1.,.6,max(abs(vU.x-.5),abs(vU.y-.5))*2.); gl_FragColor=vec4((uSky+uSun*.35)*a*ed,1.);' }), W.x + n * G.pitch, W.y, .405).renderOrder = 8;
    });

    /* ---------- shade ---------- */
    var shade = new T3.Group(); scene.add(shade);
    var shadeM = mat({ col: '#cdbfae', det: SP, scale: 12, amt: .05, spec: .12, rough: .9, win: .3, side: T3.DoubleSide, pre: 'if(se(p.xy-WC,WH+.0045)>1.||p.y<uShade+mix(0.,-.04,smoothstep(.2,0.,uOpen))) discard; float rb=vU.y*34., rf=fract(rb); n=normalize(n+vec3(0.,cos(rf*6.283)*.55,0.)); ao*=.80+.20*sin(rf*3.1416);',
      mid: 'vec2 hp=p.xy-WC; float ins=1.-smoothstep(.75,1.1,se(hp,WH)); E+=(uSky*.26+uSun*.42*vec3(1.,.78,.55))*mix(.25,1.,ins)*(.9+.16*cos(rf*6.283)); ao=mix(ao,ao*.55,smoothstep(.9,1.06,se(hp,WH)));' });
    add(flip(W.w + .03, W.h + .06), shadeM, 0, (W.h + .06) / 2 - .036, 0, shade); var rail = new T3.Group(); shade.add(rail);
    var railM = mat({ col: '#d6c6b0', spec: .5, rough: .5, rim: .1, wrap: .5, win: .6, pre: 'if(se(p.xy-WC,WH+.0035)>1.) discard;' });
    add(rbox(W.w + .02, .013, .008, .004), railM, 0, .004, -.003, rail); add(rbox(.075, .009, .012, .0045), railM, 0, .003, -.009, rail);

    /* ---------- seat belt sign ---------- */
    var sg = new T3.Group(); sg.position.copy(SIGN); sg.rotation.x = -Math.atan((wallZ(SIGN.y - .01) - wallZ(SIGN.y + .01)) / .02); scene.add(sg);
    var plate = add(slab(.060, .033, .008, .009, .002), mat({ col: '#1d1a1c', spec: .6, rough: .4, rim: .1 }), 0, 0, 0, sg);
    add(flip(.050, .025), fx({ u: { uMap: { value: belt() } }, decl: 'uniform sampler2D uMap;', frag: 'float a=texture2D(uMap,vU).a; vec2 q=(vU-.5)*2.; vec3 c=a*mix(vec3(.16,.14,.13),vec3(1.,.74,.36),uBelt)+vec3(1.,.5,.15)*uBelt*.16*exp(-dot(q,q)*2.); gl_FragColor=vec4(c,a);' }), 0, 0, -.0048, sg).renderOrder = 4;

    /* ---------- the seat ahead ---------- */
    var seat = new T3.Group(); seat.position.set(SX, TY, SZ); seat.rotation.z = .085; scene.add(seat);   // local y = 0 at tray height
    var cloth = mat({ col: '#34455a', det: FB, scale: 26, amt: .34, spec: .05, rough: 1, rim: .42, wrap: .3, decl: 'uniform vec3 uO;', u: { uO: { value: new V3(SX, TY, SZ) } },
      pre: 'float qz=abs(p.z-uO.z); float st=smoothstep(.0028,.0008,abs(qz-.150)); ao*=1.-.5*st; alb*=1.+.25*smoothstep(.004,.002,abs(qz-.1545)); ' });
    var shellM = mat({ col: '#8d8074', det: SP, scale: 10, amt: .10, spec: .12, rough: .9, rim: .03 });
    var darkM = mat({ col: '#3a3433', det: SP, scale: 10, amt: .1, spec: .15, rough: .8 });
    var lea = mat({ col: '#43566b', det: FB, scale: 26, amt: .3, spec: .06, rough: .9, rim: .12, pre: 'float qy=p.y-' + f(TY + .2085) + '; ao*=1.-.4*smoothstep(.0014,.0005,abs(qy)); alb*=1.+.22*step(0.,qy);' });
    var guide;
    function chair(z, full) {
      var c = new T3.Group(); c.position.z = z; seat.add(c);
      add(bend(rbox(.125, .95, .466, .058), function (o) { var k = ss(.10, .475, o.y), kz = o.z / .233; o.z *= 1 - .13 * k * k; o.x += .035 * kz * kz * (o.x < 0 ? 1 : .2); }), cloth, .0655, -.215, 0, c);   // back cushion, top at y = .26
      function head(q) { return bend(rbox(.098 + q, .18 + q, .31 + q, .046 + q / 2), function (o) { var kz = o.z / .15; o.x -= .012 * kz * kz; o.z *= 1 - .12 * ss(0, .085, o.y); }); }
      add(head(0), cloth, .052, .285, 0, c);                                        // headrest, top at .37
      add(head(.005), mat({ col: '#cfbfa4', det: FB, scale: 34, amt: .16, spec: 0, rim: .3, wrap: .35, side: T3.DoubleSide, pre: 'float hz=p.z-' + f(SZ) + '; if(hz<-.25) hz+=.5; float hy=p.y-' + f(TY + .283) + '; float hem=.0015*cos(hz*30.); if(abs(hz)>.112||hy<hem) discard; float tr=hy-hem; alb=mix(alb,vec3(.22,.09,.05),smoothstep(.0035,.0025,abs(tr-.013))+.8*smoothstep(.0016,.0010,abs(tr-.0205))); alb*=1.-.35*smoothstep(.0025,.001,tr); ao*=1.+.06*sin(hz*70.+p.y*20.);' }), .052, .285, 0, c);
      var sh = add(slab(.372, .66, .02, .07, .008), shellM, .003, -.165, 0, c); sh.rotation.y = -PI / 2;                                      // hard back shell, top at .165
      if (!full) return;
      var rec = add(slab(.315, .150, .004, .026, .0015), mat({ col: '#766a60', det: SP, scale: 10, amt: .1, spec: .2, rough: .8, pre: 'float ry=p.y-' + f(TY) + '; ao*=.55+.45*smoothstep(.135,.09,ry); ao*=.6+.4*smoothstep(0.,.06,ry);' }), -.0075, .064, 0, c); rec.rotation.y = -PI / 2;                                // where the tray stows
      var lat = add(slab(.05, .014, .012, .006, .003), shellM, -.014, .124, 0, c); lat.rotation.y = -PI / 2;                                  // its latch
      // pocket and safety card, above
      function tuck(w, h, o, x, y, z, lean, flop, twist) {
        o.side = T3.DoubleSide; o.col = '#fff'; o.spec = .12; o.pre = paper(w, h);
        var m = add(sheet(w, h, flop, twist), mat(o), x, y, z, c), d; m.rotation.set(0, -PI / 2, 0); m.rotateZ(lean);
        d = add(new T3.PlaneGeometry(w * 1.12, h * 1.10), fx({ frag: 'vec2 e=abs(vU-.5)*2.; float a=(1.-smoothstep(.74,1.,e.x))*(1.-smoothstep(.76,1.,e.y))*.5; gl_FragColor=vec4(0.,0.,0.,a);' }), x + .0008, y - .002, z + .003, c); d.rotation.copy(m.rotation); return m;
      }
      tuck(.125, .146, { map: magazine() }, -.0088, .196, -.052, -.055, .004, -.006);
      guide = tuck(.108, .119, { map: guideT }, -.0112, .2165, -.002, .085, .007, .007); paintGuide(null);
      tuck(.094, .098, { map: card() }, -.0138, .2005, .078, -.12, .005, -.006);
      var pk = add(bend(slab(.285, .086, .022, .026, .009), function (o) { if (o.z > 0) o.z += .010 * cos(o.x / .285 * PI) * ss(-.04, .04, o.y); }), lea, -.014, .176, 0, c); pk.rotation.y = -PI / 2;
    }
    chair(0, true); chair(-.5, false);
    // armrest beyond the gap, against the wall
    add(rbox(.30, .045, .05, .02), darkM, SX + .02 + .20, TY - .14, .36);

    var arm = add(rbox(.56, .05, .075, .022), mat({ col: '#6d5f58', det: SP, scale: 14, amt: .14, spec: .25, rough: .8, rim: .12 }), .05, -.352, .362);

    /* ---------- the tray, folded down from the seat ---------- */
    var tray = new T3.Group(); scene.add(tray);
    var caus = 'vec2 cq=p.xz-uGlass.xz; vec2 cd=-normalize(uDir.xz); float ca=dot(cq,cd), cb=abs(dot(cq,vec2(-cd.y,cd.x))); float cs=exp(-pow(cb/(.011+ca*.10),2.))*smoothstep(.012,.05,ca)*exp(-ca*11.); E+=vec3(1.,.42,.07)*(uSun*.8+uSky*.16)*cs*1.7; float gs=smoothstep(.042,.02,cb)*smoothstep(.0,.05,ca)*exp(-ca*5.); sunk*=1.; E*=1.-.28*gs*(1.-cs);';
    var plastic = mat({ col: '#b3a493', det: SP, scale: 10, amt: .06, spec: .4, rough: .5, rim: .12 });
    var tg = slab(TR.z1 - TR.z0, TR.x1 - TR.x0, .015, .03, .005); tg.rotateX(-PI / 2); tg.rotateY(-PI / 2);   // plate in x/z
    add(tg, plastic, (TR.x0 + TR.x1) / 2, TY - .0078, (TR.z0 + TR.z1) / 2, tray);
    var top = grid(1, 1, function (u, v, o) { o.set(TR.x0 + v * (TR.x1 - TR.x0), TY, TR.z0 + u * (TR.z1 - TR.z0)); });
    var topN = top.attributes.normal; for (i = 0; i < 4; i++) topN.setXYZ(i, 0, 1, 0);
    add(top, mat({ map: trayT, col: '#fff', side: T3.DoubleSide, spec: .5, rough: .35, pre: 'n=vec3(0.,1.,0.); vec2 tq=abs(vU-.5)*vec2(' + f(TR.z1 - TR.z0) + ',' + f(TR.x1 - TR.x0) + '); vec2 th=vec2(' + f((TR.z1 - TR.z0) / 2 - .0055) + ',' + f((TR.x1 - TR.x0) / 2 - .0055) + ')-.026; if(length(max(tq-th,0.))>.026) discard;', mid: caus }), 0, .0003, 0, tray);
    [TR.z1 + .006, TR.z0 - .006].forEach(function (z) {                     // support arms, from a hinge low on the seat
      var a = new V3(SX + .028, TY - .155, z), b = new V3(SX - .20, TY - .014, z), d = a.distanceTo(b), m = add(rbox(d + .02, .016, .008, .0039), darkM, (a.x + b.x) / 2, (a.y + b.y) / 2, z, tray); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x) + PI;
      var h = add(new T3.CylinderGeometry(.011, .011, .012, 24), shellM, b.x, b.y + .004, z, tray); h.rotation.x = PI / 2;
    });

    /* ---------- notebook and pen ---------- */
    var book = new T3.Group(); tray.add(book);
    var bw = .116, bh = .158;                                                // one page
    var cov = slab(bw * 2 + .012, bh + .010, .003, .008, .0012); cov.rotateX(-PI / 2); cov.rotateY(-PI / 2); add(cov, mat({ col: '#6b3a26', spec: .2, rim: .1 }), 0, .0016, 0, book);
    function pageY(z) { var k = min(1, abs(z) / bw); return .0030 + .0055 * Math.pow(sin(PI * Math.pow(k, .55)), 1) * (1 - k * .35) + .003 * (1 - k); }
    var pg = grid(40, 1, function (u, v, o) { var z = (u - .5) * 2 * bw; o.set((v - .5) * bh, pageY(z), z); });
    (function () { var n = pg.attributes.normal; for (var i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); })();
    add(pg, mat({ map: pages(), col: '#fff', side: T3.DoubleSide, spec: .04, rough: 1, pre: 'if(n.y<0.) n=-n;', mid: caus }), 0, .001, 0, book);
    var edgeG = grid(40, 1, function (u, v, o) { var z = (u - .5) * 2 * bw; o.set(-bh / 2, .003 + (pageY(z) - .002) * v, z); });
    var edgeM = mat({ col: '#cdbfa2', side: T3.DoubleSide, spec: 0, pre: 'alb*=.9+.1*sin(p.y*7000.);' }); add(edgeG, edgeM, 0, 0, 0, book);
    var pen = new T3.Group(); book.add(pen);
    (function () {
      var b = new T3.Mesh(new T3.CylinderGeometry(.0042, .0042, .105, 20), mat({ col: '#b8502c', spec: .9, rough: .35, rim: .3 })), m = mat({ col: '#d2b98c', spec: 1.2, rough: .3 }), t = new T3.Mesh(new T3.CylinderGeometry(.0040, .0008, .016, 16), m), c = new T3.Mesh(new T3.CylinderGeometry(.0036, .0042, .006, 16), m), q = new T3.Mesh(rbox(.0015, .034, .0022, .0007), m);
      t.position.y = -.0605; c.position.y = .0555; q.position.set(0, .036, .0052); [b, t, c, q].forEach(function (o) { pen.add(o); });
      pen.position.set(-.012, .0135, .062); pen.rotation.set(0, 0, 0); pen.rotation.order = 'YXZ'; pen.rotation.y = -1.02; pen.rotation.x = PI / 2 - .02;
    })();

    /* ---------- the drink ---------- */
    var cup = new T3.Group(); tray.add(cup); var GH = .098, DH = .058, R1 = .0275, R2 = .0335;
    function rad(y) { return R1 + (R2 - R1) * y / GH; }
    var VS = 'uniform vec2 uSlosh; varying vec3 vP,vN; varying vec2 vU; void main(){ vec3 q=position; float k=smoothstep(.3,1.,q.y/' + f(DH) + '); q.y+=k*dot(q.xz,uSlosh); vec4 w=modelMatrix*vec4(q,1.); vP=w.xyz; vN=mat3(modelMatrix)*normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*w; }';
    var iceM = mat({ col: '#e8e6e0', spec: 1.3, rough: .35, rim: .6, wrap: .9, post: 'c=mix(c,c*vec3(1.,.62,.26),.35); c+=uSky*.10;' });
    var ices = [[-.006, .0535, .010, .4], [.011, .049, -.007, 1.1], [-.011, .040, -.010, 2], [.006, .030, .011, 2.9]].map(function (q, i) { var m = add(rbox(.0185, .017, .018, .0045), iceM, q[0], q[1], q[2], cup); m.rotation.set(q[3] * .5, q[3], q[3] * .3); m.userData = q; return m; });
    var pts = []; for (i = 0; i <= 10; i++) pts.push(new T3.Vector2(rad(.007 + (DH - .007) * i / 10) - .0022, .007 + (DH - .007) * i / 10)); pts.unshift(new T3.Vector2(0, .0068));
    var drinkF = 'vec3 p=vP,n=normalize(vN),v=normalize(p); float h=clamp((p.y-TY)/' + f(DH) + ',0.,1.); float ndv=abs(dot(n,v)); vec3 side=normalize(cross(v,vec3(0.,1.,0.))); float a=dot(n,side);' +
      'vec3 L=uSky*(.55+.55*smoothstep(.9,-.3,abs(a-.25)))+uLamp*.28+uAmb*1.2+uSun*.45*max(.25,beam(p+vec3(0.,0.,.03)));' +
      'vec3 deep=vec3(.30,.055,.006), hot=vec3(1.1,.33,.035); vec3 c=mix(deep,hot,pow(ndv,1.1)*(.35+.65*h)); c*=L; c+=vec3(1.,.5,.12)*(uSky*.35+uSun*.4)*exp(-pow((a+.55)/.16,2.))*.45*(1.-h*.4); float al=.84;';
    var dm = fx({ vert: VS, side: T3.FrontSide, frag: drinkF + 'gl_FragColor=vec4(finish(c,p),1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb=gl_FragColor.rgb*al; gl_FragColor.a=al;' });
    var dr = new T3.Mesh(new T3.LatheGeometry(pts, 48), dm); dr.renderOrder = 4; cup.add(dr);
    var sf = new T3.Mesh(new T3.CircleGeometry(rad(DH) - .0022, 48).rotateX(-PI / 2).translate(0, DH, 0), fx({ vert: VS, frag: 'vec3 p=vP,v=normalize(p); vec2 q=(vU-.5)*2.; float r=length(q); vec3 c=vec3(.85,.28,.035)*(uSky*.55+uLamp*.5+uAmb+uSun*.3); vec3 R=reflect(v,normalize(vec3(sin(q.y*9.+uTime*2.)*.015,1.,sin(q.x*8.+uTime*1.7)*.015))); vec2 h=p.xy+R.xy*((WZ-p.z)/max(.02,R.z)); c+=uSky*holes(h,.2)*.45; c+=uSky*smoothstep(.86,1.,r)*.5*vec3(1.,.6,.25); float al=.72; gl_FragColor=vec4(finish(c,p),1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb*=al; gl_FragColor.a=al;' }));
    sf.renderOrder = 5; cup.add(sf);
    var gp = [[0, .0004], [R1 - .003, .0004], [R1 - .0006, .0016], [rad(.004), .004]]; for (i = 1; i <= 12; i++) gp.push([rad(.004 + (GH - .006) * i / 12), .004 + (GH - .006) * i / 12]); gp.push([R2 - .0006, GH], [R2 - .0018, GH - .0012]);
    var gl = new T3.LatheGeometry(gp.map(function (q) { return new T3.Vector2(q[0], q[1]); }), 64);
    var glassF = 'vec3 p=vP,n=normalize(vN),v=normalize(p); float ndv=abs(dot(n,v)), fr=pow(1.-ndv,2.6); vec3 side=normalize(cross(v,vec3(0.,1.,0.))); float a=dot(n,side); float y=(p.y-TY)/' + f(GH) + ';' +
      'vec3 c=uSky*fr*.24+uLamp*fr*.08; c+=(uSky*.55+uSun*.4)*exp(-pow((a-.62)/.085,2.))*smoothstep(.06,.2,y)*smoothstep(1.,.86,y)*.5; c+=uSky*exp(-pow((a+.74)/.04,2.))*.35; c+=(uSky*.22+uSun*.15)*smoothstep(.975,.99,y); c+=uSky*smoothstep(.06,.02,y)*(.03+.14*abs(a)); float dk=fr*.22+smoothstep(.05,0.,y)*.15; gl_FragColor=vec4(finish(c,p),1.);\n#include <colorspace_fragment>\ngl_FragColor.rgb*=.5; gl_FragColor.a=dk;';
    [T3.BackSide, T3.FrontSide].forEach(function (sd, k) { var m = new T3.Mesh(gl, fx({ side: sd, frag: (k ? '' : '') + glassF.replace('uSky*fr*.24', k ? 'uSky*fr*.24' : 'uSky*fr*.1') })); m.renderOrder = k ? 6 : 3; cup.add(m); });

    /* ---------- a shaft of sun in the air, from the window ahead ---------- */
    var SH = 7, shaftG = (function () {
      var p = [], uv = [], ix = [], NU = 48, e = 2 / N; for (var l = 0; l < SH; l++) { var sc = .97 - l * .11; for (var j = 0; j < 2; j++) for (var i = 0; i <= NU; i++) { var t = i / NU * PI * 2, c = cos(t), s = sin(t); p.push(sc * W.w / 2 * (c < 0 ? -1 : 1) * Math.pow(abs(c), e), sc * W.h / 2 * (s < 0 ? -1 : 1) * Math.pow(abs(s), e), j); uv.push(i / NU, j); } var o = l * 2 * (NU + 1); for (i = 0; i < NU; i++) ix.push(o + i, o + i + 1, o + i + NU + 1, o + i + 1, o + i + NU + 2, o + i + NU + 1); }
      var g = new T3.BufferGeometry(); g.setAttribute('position', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new T3.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new T3.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return g;
    })();
    var shaft = new T3.Mesh(shaftG, fx({ add: true, vert: 'uniform vec3 uDir; varying vec3 vP,vN; varying vec2 vU; void main(){ vec3 q=vec3(' + f(W.x + G.pitch) + '+position.x,' + f(W.y) + '+position.y,' + f(G.wallZ - .02) + ')-uDir/max(.05,uDir.z)*position.z*.42; vP=q; vN=normal; vU=uv; gl_Position=projectionMatrix*viewMatrix*vec4(q,1.); }',
      frag: 'float k=vU.y; float m=sin(vP.x*31.+vP.y*23.+uTime*.1)*.12+.88; gl_FragColor=vec4(uSun*.005*smoothstep(0.,.12,k)*pow(1.-k,1.6)*m,1.);' }));
    shaft.frustumCulled = false; shaft.renderOrder = 7; scene.add(shaft);

    /* ---------- live ---------- */
    var beltA = 0, slosh = 0, jolt = 0, seeked = true, sx = 0, sv = 0, tmp = new T3.Color(), DEF = { sky: new T3.Color(.5, .47, .42), sun: new T3.Color(1, .7, .4), sunDir: new V3(.6, .15, .78), sunAmt: 0 }, warm = new T3.Color('#ffb877');
    function place(phone) {
      var gx = phone ? .425 : .560, gz = phone ? .300 : .312, nx = phone ? .52 : .505, nz = phone ? .18 : .165, rot = -.12;
      cup.position.set(gx, TY + .0006, gz); U.uGlass.value.copy(cup.position).add(tray.position); book.position.set(nx, TY, nz); book.rotation.y = rot; paintTray(gx, gz, nx, nz, rot);
    }
    place(false);
    var size = new T3.Vector2();
    return {
      scene: scene,
      resize: function (w, h) { var a = w / h, n = cl((1.25 - a) / .7, 0, 1); renderer.getDrawingBufferSize(size); U.uRes.value.copy(size); tray.position.x = -.07 * n * n; tray.position.z = .045 * n * n; arm.visible = n > .2; place(a < .7); },
      update: function (s, env) {
        s = s || {}; env = env || {}; var dt = cl(num(env.dt, 0), 0, .1), time = num(env.time, 0), red = !!env.reduced, L = env.light || DEF;
        var sky = L.sky || DEF.sky, sun = L.sun || DEF.sun, sd = L.sunDir || DEF.sunDir, amt = cl(num(L.sunAmt, 0), 0, 1), sh = cl(num(s.shade, 0), 0, 1), dusk = cl(num(s.sun, 0), 0, 1);
        if ((env.song || null) !== guideFor) paintGuide(env.song || null);
        U.uTime.value = red ? 0 : time % 1000;
        // window light; a floor and a roof, so that any sky leaves a readable, cozy cabin
        var lum = sky.r * .3 + sky.g * .59 + sky.b * .11, k = lum > .85 ? .85 / lum : 1; U.uSky.value.copy(sky).multiplyScalar(k * 1.05);
        U.uSun.value.copy(sun).multiplyScalar(amt * 2.1);
        // the beam: the sun's own bearing, held within the range that reaches the tray
        var z = max(.2, sd.z), bx = cl(sd.x / z, .45, 1.0), by = cl(.34 + sd.y / z * .6, .22, .75); U.uDir.value.set(bx, by, 1).normalize();
        var yTop = W.y + W.h / 2, yB = yTop + .014 - sh * (W.h + .016); shade.position.set(W.x, yB, G.wallZ - .016); rail.position.y = .026 * ss(.8, 1, sh); U.uShade.value = yB; U.uOpen.value = 1 - sh;
        // warm ambient, a little of it from the sky; the reading light comes up as the sun goes down
        U.uAmb.value.setRGB(.112, .085, .068).multiplyScalar(1 - .22 * sh).add(tmp.copy(U.uSky.value).multiplyScalar(.05 * (1 - .6 * sh)));
        U.uLamp.value.copy(warm).multiplyScalar(.30 + .34 * ss(.3, .9, dusk) + .10 * sh);
        // sign
        var b = s.belt ? 1 : 0; beltA = seeked ? b : beltA + (b - beltA) * min(1, dt * 5); U.uBelt.value = beltA;
        // drink
        jolt *= Math.exp(-dt * 3.2); var tb = red ? 0 : num(s.turb, 0), drive = tb * (sin(time * 9.1) + sin(time * 13.7 + 1)) * 9 + jolt * sin(time * 24) * 22;
        sv += (drive - sx * 190 - sv * 4.5) * min(dt, .033); sx += sv * min(dt, .033); if (red || !isFinite(sx)) sx = sv = 0; sx = cl(sx, -.16, .16);
        var idle = red ? 0 : .006; U.uSlosh.value.set(sx * .9 + sin(time * 1.3) * idle, -num(s.bank, 0) * .004 + sx * .5 + cos(time * 1.1) * idle);
        for (var i = 0; i < ices.length; i++) { var q = ices[i].userData; ices[i].position.y = q[1] + q[0] * U.uSlosh.value.x + q[2] * U.uSlosh.value.y + (red ? 0 : sin(time * 1.2 + i * 2) * .0004); ices[i].rotation.z = q[3] * .3 + sx * 1.6; ices[i].rotation.y = q[3] + sx * .8; }
        tray.position.y = red ? 0 : (tb * sin(time * 31) * .0004 + jolt * sin(time * 40) * .0012);
        // rain
        var rain = cl(num(s.rain, 0), 0, 1), on = rain > .01; rains[0].visible = on && sh < .995; rains[1].visible = on;
        if (seeked) rainD = num(s.t, 0) * .02; else if (!red) rainD += dt * Math.pow(num(s.speed, 0), 2) * 3.2;
        if (on && (seeked || (red ? abs(rain - rainDrawn) > .02 : time - rainAt > .030 || time < rainAt))) { paintRain(s, time, red); rainAt = time; rainDrawn = rain; }
        shaft.visible = amt > .02; seeked = false;
      },
      card: function () { return { song: guideFor ? guideFor.title : null, shown: this.songShown() }; },   // the Now Playing card
      songShown: function () { guide.updateWorldMatrix(true, false); var q = new V3(-.054, .0595, 0).applyMatrix4(guide.matrixWorld).project(view.camera); return abs(q.x) < 1 && abs(q.y) < 1; },
      event: function (n) { if (n === 'touchdown') jolt = 1; else if (n === 'gear') jolt = .25; },
      seek: function () { seeked = true; jolt = 0; sx = sv = 0; }
    };
  };
})();
