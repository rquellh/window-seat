// The picture: seat 14F, looking southwest into the sunset. Canvas 2D; every sprite is painted once, then tinted as the sun sinks.
(function () {
  'use strict';
  var WS = window.WS = window.WS || {};
  var PI = Math.PI, sin = Math.sin, cos = Math.cos, abs = Math.abs, min = Math.min, max = Math.max;
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function ss(a, b, v) { v = cl((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function mod(a, n) { return ((a % n) + n) % n; }
  function num(v, d) { return typeof v === 'number' && isFinite(v) ? v : d; }
  var HX = {};
  function hx(h) { return HX[h] || (HX[h] = [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]); }
  function C(c) { return typeof c === 'string' ? hx(c) : c; }
  function mx(a, b, t) { a = C(a); b = C(b); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgb(c, a) { c = C(c); return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a === undefined ? 1 : (a < .0005 ? 0 : a > 1 ? 1 : a).toFixed(4)) + ')'; }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = max(1, Math.round(w)); c.height = max(1, Math.round(h)); c.g = c.getContext('2d'); return c; }
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

  /* ---------- colour script ---------- */
  var KEYS = [.06, .2, .37, .55, .8, 1];
  var PAL = {
    s0: ['#174f98', '#1f4f95', '#254d8e', '#233c78', '#132452', '#0a1533'],   // zenith
    s1: ['#4287c2', '#4f7fb6', '#5572ac', '#4b5794', '#2b3873', '#18284f'],
    s2: ['#9cc4d3', '#a7b9c6', '#a694b4', '#9272a0', '#5f5089', '#33426f'],
    s3: ['#f8d9a2', '#fbc793', '#eda88f', '#df8186', '#a65e82', '#5f5d87'],
    s4: ['#ffc468', '#ffb05f', '#ff9d66', '#ff8560', '#e6786a', '#a97883'],
    s5: ['#ffab48', '#ff9a45', '#ff9152', '#ff9457', '#ffa163', '#eaa27c'],   // horizon
    lit: ['#ffedc0', '#ffdda6', '#ffc290', '#ffa98f', '#d9808c', '#7f7496'],
    mid: ['#fbbd8e', '#f4a88a', '#dc9498', '#bd7897', '#7a5f90', '#465381'],
    shd: ['#8a8fc4', '#7f82ba', '#7375ac', '#5c609c', '#3f4a82', '#283762'],
    dep: ['#6f83b9', '#6271ab', '#4f5d9a', '#3f4c86', '#2a376b', '#182448'],
    haz: ['#ffd08a', '#ffbd7c', '#fba987', '#f19080', '#c97881', '#8f7690'],
    sun: ['#fff3cf', '#ffe9b5', '#ffd28c', '#ffae6a', '#ff8f5e', '#e8927c'],
    cst: ['#ffc98a', '#ffb877', '#ff9868', '#f58074', '#a06a92', '#586aa4']   // what it throws into the cabin
  };
  function palAt(v) {
    var i = 0; while (i < KEYS.length - 2 && v > KEYS[i + 1]) i++;
    var t = cl((v - KEYS[i]) / (KEYS[i + 1] - KEYS[i]), 0, 1), o = {};
    for (var n in PAL) o[n] = mx(PAL[n][i], PAL[n][i + 1], t);
    return o;
  }
  var RAIN = { s0: hx('#566069'), s1: hx('#6f767b'), s2: hx('#8f8f8a'), s3: hx('#b3a58d'), s4: hx('#dfb87c'), s5: hx('#f2c27c'), cst: hx('#b59c80') };

  /* ---------- noise ---------- */
  var N = null, NS = 256;
  function buildNoise() {
    if (N) return; N = new Float32Array(NS * NS);
    var r = rng(77), amp = .5, tot = 0;
    for (var p = 4; p <= 128; p *= 2) {
      var g = new Float32Array(p * p), i; for (i = 0; i < p * p; i++) g[i] = r();
      for (var y = 0; y < NS; y++) for (var x = 0; x < NS; x++) {
        var fx = x * p / NS, fy = y * p / NS, ix = fx | 0, iy = fy | 0; fx -= ix; fy -= iy;
        fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
        var jx = (ix + 1) % p, jy = (iy + 1) % p;
        N[y * NS + x] += amp * lerp(lerp(g[iy * p + ix], g[iy * p + jx], fx), lerp(g[jy * p + ix], g[jy * p + jx], fx), fy);
      }
      tot += amp; amp *= .55;
    }
    var lo = 9, hi = -9; for (i = 0; i < N.length; i++) { lo = min(lo, N[i]); hi = max(hi, N[i]); }
    for (i = 0; i < N.length; i++) N[i] = (N[i] - lo) / (hi - lo);
  }
  function noise(x, y) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy; ix &= 255; iy &= 255;
    var jx = (ix + 1) & 255, jy = (iy + 1) & 255;
    var a = N[iy * NS + ix], b = N[iy * NS + jx], c = N[jy * NS + ix], d = N[jy * NS + jx];
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }

  /* ---------- clouds: spheres upon spheres, shaded, as two masks (body and light) ---------- */
  // lobes: {x, y, r, z, g} painted back to front; g dims the light (buried lobes)
  function cloudMaster(w, h, lobes, f0, f1) {
    var A = new Float32Array(w * h), L = new Float32Array(w * h);
    var kx = NS * Math.round(w / 150) / w, kf = NS * Math.round(w / 60) / w, ky = kx;
    lobes.sort(function (a, b) { return a.z - b.z; });
    for (var i = 0; i < lobes.length; i++) {
      var o = lobes[i], r = o.r, ext = r * 1.25;
      var y0 = max(0, Math.floor(o.y - ext)), y1 = min(h - 1, Math.ceil(o.y + ext));
      for (var y = y0; y <= y1; y++) for (var xx = Math.floor(o.x - ext); xx <= o.x + ext; xx++) {
        var x = mod(xx, w), n1 = noise(x * kx, y * ky + i * 3), n2 = noise(x * kx + 90, y * ky + 40 + i * 5), n3 = noise(x * kf, y * kf);
        var dx = (xx + (n1 - .5) * r * .55 + (n3 - .5) * 9 - o.x) / r, dy = (y + (n2 - .5) * r * .55 + (n3 - .5) * 9 - o.y) / r, q = dx * dx + dy * dy;
        if (q >= 1) continue;
        var nz = Math.sqrt(1 - q), a = ss(0, .55, nz);
        var lam = dx * .34 - dy * .74 + nz * .34 + (n3 - .5) * .3;
        var l = ss(-.05, .95, lam) * .85 + Math.pow(1 - nz, 2) * max(0, -dy) * .9;
        l = cl(l * o.g, 0, 1);
        var k = y * w + x; L[k] += (l - L[k]) * a; A[k] += (1 - A[k]) * a;
      }
    }
    function out(fn) {
      var c = mk(w, h), im = c.g.createImageData(w, h), d = im.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var k = y * w + x, fade = 1 - ss(f0, f1, y / h + (noise(x * kx, y * ky + 9) - .5) * .22);
        d[k * 4] = d[k * 4 + 1] = d[k * 4 + 2] = 255;
        d[k * 4 + 3] = 255 * cl(fn(k) * fade, 0, 1) + Math.random() * .9;
      }
      c.g.putImageData(im, 0, 0); return c;
    }
    return { body: out(function (k) { return A[k]; }), light: out(function (k) { return A[k] * L[k]; }), w: w, h: h };
  }
  function heap(list, r, x, y, R, z, g, levels) {
    list.push({ x: x, y: y, r: R, z: z, g: g });
    if (!levels || R < 7) return;
    var n = levels > 1 ? 8 : 6;
    for (var i = 0; i < n; i++) {
      var a = -PI * (.02 + .96 * (i + r()) / n), d = R * (.62 + r() * .28), q = R * (.36 + r() * .24);
      heap(list, r, x + cos(a) * d, y + sin(a) * d * .85, q, z + (r() - .4) * R * .3 + 1, g, levels - 1);
    }
  }
  function seaMaster(seed, w, h, n, lo, hi) {
    var r = rng(seed), L = [], i;
    for (i = 0; i < n; i++) {
      var x = (i + r() * .9) / n * w, big = Math.pow(r(), 1.6), R = lerp(lo, hi, big), y = h * .60 + (r() - .5) * h * .16;
      heap(L, r, x, y, R, y, 1, 2);
      heap(L, r, x + R, y + R * .3, R * .6, y + 8, .85, 1);
    }
    for (i = 0; i < n * 1.6; i++) L.push({ x: r() * w, y: h * .72 + r() * h * .14, r: hi * (.7 + r() * .6), z: h * .7 + r() * 60, g: .42 });
    return cloudMaster(w, h, L, .66, .95);
  }
  function towerMaster(seed, w, h) {
    var r = rng(seed), L = [], xs = [.1, .36, .55, .84], hs = [.6, .36, .74, .48];
    xs.forEach(function (q, i) {
      var top = h * (1 - hs[i]) + 70, y = h * .9, x = q * w, R = 100 + hs[i] * 60;
      while (y > top) {
        var t = (h - y) / h;
        heap(L, r, x + (r() - .5) * R * 1.1, y, R * (.75 + r() * .4), y * .3 + r() * 60, lerp(.5, 1.05, t), 2);
        if (r() < .6) heap(L, r, x + (r() < .5 ? -1 : 1) * R * (.9 + r() * .7), y + 20, R * .55, y * .3 + 40 + r() * 40, lerp(.45, 1, t), 2);
        y -= R * (.5 + r() * .2); R *= .93; x += (r() - .42) * 26;
      }
    });
    for (var i = 0; i < 46; i++) heap(L, r, r() * w, h * .9 + r() * 30, 34 + r() * 60, h + r() * 30, .8, 1);
    return cloudMaster(w, h, L, .86, 1);
  }
  function islandMaster(seed, w, h, n) {
    var r = rng(seed), L = [];
    for (var i = 0; i < n; i++) {
      var x = (i + .2 + r() * .6) / n * w, m = 3 + r() * 5 | 0, S = 22 + r() * 30, b = h * .62;
      for (var j = 0; j < m; j++) { var e = (j + .5) / m * 2 - 1; heap(L, r, x + e * S * m * .55, b - S * .2 + r() * 8, S * (1.05 - .55 * e * e) * (.7 + r() * .5), b + r() * 20, 1, 2); }
    }
    return cloudMaster(w, h, L, .6, .8);
  }
  function puff(seed, size, sx, sy) {
    var c = mk(size, size), im = c.g.createImageData(size, size), d = im.data;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) {
      var u = x / size * 2 - 1, v = y / size * 2 - 1, wx = noise(x * .25 * sx + seed, y * .25 * sy) - .5;
      var n = noise(x * .42 * sx + wx * 50 + seed * 7, y * .42 * sy + wx * 34), f = 1 - Math.sqrt(u * u + v * v);
      var a = ss(.22, 1.0, n * .9 + f * .75 - .3) * ss(0, .45, f), k = (y * size + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255 + (a > 0 ? Math.random() * .9 : 0);
    }
    c.g.putImageData(im, 0, 0); return c;
  }
  function tinted(src, col) { var c = mk(src.width, src.height); c.g.drawImage(src, 0, 0); c.g.globalCompositeOperation = 'source-in'; c.g.fillStyle = rgb(col); c.g.fillRect(0, 0, c.width, c.height); return c; }
  function cirrusMaster(w, h) {
    var c = mk(w, h), im = c.g.createImageData(w, h), d = im.data, kx = NS * 2 / w;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
      var v = y / h, wp = noise(x * kx, y * .22) - .5, wp2 = noise(x * kx * 2, y * .3 + 120) - .5;
      var n = noise(x * kx + 20 + wp2 * 10, y * .95 + x * 0 + wp * 70), m = noise(x * kx + 140, y * .25 + 60), f = noise(x * kx * 4, y * 2.4 + wp * 90);
      var a = ss(.42, .95, n * .62 + m * .5 + f * .16 - .1) * ss(0, .25, v) * (1 - ss(.65, 1, v)), k = (y * w + x) * 4;
      d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 235 + Math.random() * .9;
    }
    c.g.putImageData(im, 0, 0); return c;
  }

  /* ---------- the land, from above; water is simply left out so the sky shows through ---------- */
  function wrapDraw(g, w, h, fn) { for (var i = -1; i <= 1; i++) for (var j = -1; j <= 1; j++) { g.save(); g.translate(i * w, j * h); fn(); g.restore(); } }
  function mottled(g, w, h, dark, pale, scale, lo, hi) {
    var q = mk(w / 2, h / 2), im = q.g.createImageData(q.width, q.height), d = im.data, kx = NS * scale / q.width, ky = NS * Math.max(1, Math.round(scale * h / w)) / q.height;
    dark = C(dark); pale = C(pale);
    for (var y = 0; y < q.height; y++) for (var x = 0; x < q.width; x++) {
      var n = noise(x * kx, y * ky) * .6 + noise(x * kx * 4, y * ky * 4) * .4, t = ss(lo, hi, n), k = (y * q.width + x) * 4, e = (Math.random() - .5) * 10;
      for (var i = 0; i < 3; i++) d[k + i] = lerp(dark[i], pale[i], t) + e; d[k + 3] = 255;
    }
    q.g.putImageData(im, 0, 0); g.drawImage(q, 0, 0, w, h);
  }
  function creekPath(r, x, y, ang, len, wd, out, depth, swing) {
    var f = (.42 + r() * .2) / max(6, wd * 1.15 + 5), ph = r() * 9, amp = (swing || 1.15) + r() * .35, st = 4, seg = [], next = 90 + r() * 170;
    for (var s = 0; s < len; s += st) {
      var a = ang + amp * sin(s * f + ph) + .35 * sin(s * f * .37 + ph * 2), t = 1 - s / len;
      seg.push(x, y, wd * (depth ? .25 + .75 * t : 1));
      x += cos(a) * st; y += sin(a) * st;
      if (s > next && depth < 2 && wd > 3) { next = s + 130 + r() * 260; creekPath(r, x, y, a + (r() < .5 ? -1 : 1) * (.8 + r() * .7), len * (.22 + r() * .3) + 40, wd * (.36 + r() * .2), out, depth + 1); }
    }
    out.push(seg);
  }
  function strokeSegs(g, segs, extra, mul) {
    g.lineCap = 'round'; g.lineJoin = 'round';
    segs.forEach(function (q) {
      for (var i = 0; i + 14 < q.length; i += 12) { g.lineWidth = max(1, q[i + 2] * mul + extra); g.beginPath(); g.moveTo(q[i], q[i + 1]); for (var j = 3; j <= 12 && i + j < q.length; j += 3) g.lineTo(q[i + j], q[i + j + 1]); g.stroke(); }
    });
  }
  function seal(c, extra) { var o = mk(c.width, c.height + extra); o.g.drawImage(c, 0, 0); o.g.drawImage(c, 0, c.height); return o; }
  function mips(c) {
    var m = [c]; for (var i = 1; i < 4; i++) { var p = m[i - 1], q = mk(p.width / 2, p.height / 2); q.g.imageSmoothingQuality = 'high'; q.g.drawImage(p, 0, 0, q.width, q.height); m.push(q); }
    return m.map(function (q) { return seal(q, 48); }).map(function (q, i) { q.tw = m[i].width; q.th = m[i].height; return q; });
  }
  function marshMap() {
    var w = 2048, h = 2048, c = mk(w, h), g = c.g, r = rng(5), segs = [];
    mottled(g, w, h, '#1d2430', '#4a4340', 5, .3, .72);
    for (var i = 0; i < 2600; i++) { g.fillStyle = r() < .5 ? 'rgba(120,96,74,.07)' : 'rgba(10,14,24,.12)'; g.fillRect(r() * w, r() * h, 14 + r() * 50, 2 + r() * 4); }
    for (i = 0; i < 6; i++) creekPath(r, r() * w, (i + r() * .5) / 6 * h, (r() < .5 ? 0 : PI) + (r() - .5) * .9, 1500 + r() * 900, 15 + r() * 24, segs, 0, 1.25);
    for (i = 0; i < 7; i++) creekPath(r, r() * w, r() * h, r() * 6.3, 300 + r() * 420, 5 + r() * 7, segs, 1);
    g.strokeStyle = 'rgba(16,18,28,.17)'; wrapDraw(g, w, h, function () { strokeSegs(g, segs, 22, 1.35); });
    g.strokeStyle = 'rgba(104,78,66,.45)'; wrapDraw(g, w, h, function () { strokeSegs(g, segs, 5, 1.08); });
    g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; wrapDraw(g, w, h, function () { strokeSegs(g, segs, .6, 1); });
    for (i = 0; i < 16; i++) { (function () { var x = r() * w, y = r() * h, a = 2 + r() * 7; wrapDraw(g, w, h, function () { g.beginPath(); g.ellipse(x, y, a * 1.5, a * .8, r() * 3, 0, 7); g.fill(); }); })(); }
    g.globalCompositeOperation = 'source-over';
    for (i = 0; i < 26; i++) { // hammocks: islands of live oak
      var hx0 = r() * w, hy0 = r() * h, n = 40 + r() * 70 | 0, pts = []; for (var j = 0; j < n; j++) pts.push([hx0 + (r() + r() - 1) * 90, hy0 + (r() + r() - 1) * 40, 2 + r() * 5.5]);
      wrapDraw(g, w, h, function () { pts.forEach(function (p) { g.fillStyle = '#10161f'; g.beginPath(); g.arc(p[0], p[1] + 3, p[2], 0, 7); g.fill(); }); pts.forEach(function (p) { g.fillStyle = 'rgba(58,58,62,.5)'; g.beginPath(); g.arc(p[0], p[1] - 1.5, p[2] * .55, 0, 7); g.fill(); }); });
    }
    return mips(c);
  }
  function countryMap() {
    var w = 2048, h = 2048, c = mk(w, h), g = c.g, r = rng(11), i, segs = [];
    mottled(g, w, h, '#1a2638', '#2f3a48', 6, .3, .7);
    var cols = ['#4c4a4c', '#5d534c', '#39443f', '#665848', '#434b55', '#2f3b3d'];
    for (i = 0; i < 520; i++) (function () {
      var x = r() * w, y = r() * h; if (noise(x / 8, y / 8) < .46) return;
      var q = 18 + r() * 46, s = .5 + r() * .7, rot = Math.round(r() * 3) * .5 + .2, col = cols[r() * cols.length | 0], al = .35 + r() * .5, round = r() < .2;
      wrapDraw(g, w, h, function () { g.translate(x, y); g.rotate(rot); g.globalAlpha = al; g.fillStyle = col; if (round) { g.beginPath(); g.arc(0, 0, q * .5, 0, 7); g.fill(); } else { g.fillRect(-q / 2, -q * s / 2, q, q * s); g.globalAlpha = .15; g.fillStyle = '#0c1422'; for (var k = -q / 2; k < q / 2; k += 5) g.fillRect(k, -q * s / 2, 1.5, q * s); } g.globalAlpha = 1; });
    })();
    g.strokeStyle = 'rgba(150,130,120,.20)'; g.lineWidth = 2;
    for (i = 0; i < 9; i++) { var y0 = r() * h, y1 = r() * h, b = r() * 300 - 150; wrapDraw(g, w, h, function () { g.beginPath(); g.moveTo(0, y0); g.bezierCurveTo(w * .3, y0 + b, w * .7, y0 - b, w, y0); g.stroke(); g.beginPath(); g.moveTo(y1, 0); g.bezierCurveTo(y1 + b, h * .3, y1 - b, h * .7, y1, h); g.stroke(); }); }
    for (i = 0; i < 4; i++) creekPath(r, r() * w, (i + r() * .6) / 4 * h, (r() - .5) * .9, 1900, 5 + r() * 6, segs, 0, .7);
    g.strokeStyle = 'rgba(12,20,32,.035)'; [70, 54, 40, 28, 18].forEach(function (e) { wrapDraw(g, w, h, function () { strokeSegs(g, segs, e, 1); }); });
    g.globalCompositeOperation = 'destination-out'; g.strokeStyle = '#000'; wrapDraw(g, w, h, function () { strokeSegs(g, segs, 0, 1); });
    for (i = 0; i < 46; i++) (function () { var x = r() * w, y = r() * h, a = 3 + r() * 13, ro = r() * 3; wrapDraw(g, w, h, function () { g.beginPath(); g.ellipse(x, y, a * 1.7, a * .8, ro, 0, 7); g.fill(); g.beginPath(); g.ellipse(x + a, y + a * .5, a, a * .5, ro + 1, 0, 7); g.fill(); }); })();
    return mips(c);
  }
  function townLights(seed, n, per) {
    var r = rng(seed), o = [];
    for (var i = 0; i < n; i++) {
      var cx = r() * per, cz = r() * per, m = 12 + Math.pow(r(), 2) * 70 | 0, sp = .1 + m * .006, ang = r() * 3;
      for (var j = 0; j < m; j++) { var u = (r() + r() + r() - 1.5) * sp, v = (r() + r() + r() - 1.5) * sp; if (j % 3 === 0) v *= .06; o.push({ x: cx + u * cos(ang) - v * sin(ang), z: cz + (u * sin(ang) + v * cos(ang)) * 1.5, on: r(), c: r() < .72 ? 0 : 1, s: .6 + r() * .9, p: r() * 9 }); }
    }
    return o;
  }

  /* ---------- superellipse ---------- */
  function sup(g, cx, cy, a, b, n, ccw) {
    var N2 = 96; n = 2 / (n || 3.1);
    for (var i = 0; i <= N2; i++) {
      var t = (ccw ? -i : i) / N2 * PI * 2, c = cos(t), s = sin(t), x = cx + a * (c < 0 ? -1 : 1) * Math.pow(abs(c), n), y = cy + b * (s < 0 ? -1 : 1) * Math.pow(abs(s), n);
      if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  }
  function supPath(g, cx, cy, a, b, n) { g.beginPath(); sup(g, cx, cy, a, b, n); }
  function poly(g, p) { g.beginPath(); g.moveTo(p[0], p[1]); for (var i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); }

  WS.createScene = function (canvas) {
    var g = canvas.getContext('2d') || null;
    if (!g) return { resize: function () {}, draw: function () {}, event: function () {}, seek: function () {}, shadeRect: function () { return { x: 0, y: 0, w: 0, h: 0 }; } };
    buildNoise();
    var W = 0, H = 0, D = 1, UH = 0, U = 600, hw = 210, cx = 0, cy = 0, pitchX = 0, X0 = 0, X1 = 0, wins = [], phone = false;
    var ready = false, M = {}, layers = [], cab = null, castM = null, castT = null, castKey = '', maskB = null, shadeSp = null, patchSp = null, spr = {}, vign = null, grain = null, grainPat = null;
    var tray = {}, seatX = 0, sign = {};
    var dAir = 0, dGnd = 0, dGround = 0, rainD = 0, last = null, T = 0, jolt = 0, beltA = 0, flightCache = {}, seeked = true, sloshV = 0, sloshX = 0;
    var r0 = rng(3), drops = [], stars = [], wispsA = [];
    for (var i = 0; i < 250; i++) drops.push({ u: r0(), v: r0(), s: .9 + Math.pow(r0(), 2.6) * 4.2, f: r0(), p: r0() * 9 });
    for (i = 0; i < 110; i++) stars.push({ x: r0() * 2 - .7, y: r0(), s: .4 + Math.pow(r0(), 3) * 1.1, p: r0() * 9 });
    for (i = 0; i < 16; i++) wispsA.push({ x: r0(), y: r0(), s: .7 + r0() * .9, v: .7 + r0() * .9, k: i % 3, q: r0() });

    function buildMasters() {
      M.sea = [seaMaster(21, 2048, 400, 17, 30, 92), seaMaster(48, 2048, 400, 24, 22, 70), seaMaster(91, 1792, 400, 13, 40, 112)];
      M.tow = towerMaster(8, 2048, 640);
      M.isl = [islandMaster(5, 2048, 300, 7), islandMaster(15, 1792, 300, 9)];
      M.cir = cirrusMaster(1280, 420);
      var p = [puff(3, 320, 1, 1), puff(40, 320, .6, 1.5), puff(90, 320, .8, 1.2)];
      spr.wispW = p; spr.wispG = p.map(function (q) { return tinted(q, '#8d959e'); }); spr.wispY = p.map(function (q) { return tinted(q, '#ffdcae'); }); spr.wispD = p.map(function (q) { return tinted(q, '#a78bab'); });
      M.marsh = marshMap(); M.country = countryMap();
      M.lc = townLights(4, 26, 14); M.lm = townLights(9, 3, 7);
      grain = mk(192, 192); var im = grain.g.createImageData(192, 192); for (var k = 0; k < im.data.length; k += 4) { im.data[k] = im.data[k + 1] = im.data[k + 2] = Math.random() * 255; im.data[k + 3] = 255; } grain.g.putImageData(im, 0, 0);
      grainPat = g.createPattern(grain, 'repeat');
      spr.drop = mk(48, 48); var d = spr.drop.g, gr = d.createRadialGradient(24, 24, 2, 24, 24, 22);
      gr.addColorStop(0, 'rgba(150,145,138,.18)'); gr.addColorStop(.7, 'rgba(60,60,66,.32)'); gr.addColorStop(.93, 'rgba(26,28,34,.55)'); gr.addColorStop(1, 'rgba(26,28,34,0)');
      d.fillStyle = gr; d.fillRect(0, 0, 48, 48);
      gr = d.createRadialGradient(24, 36, 1, 24, 32, 15); gr.addColorStop(0, 'rgba(255,240,214,.95)'); gr.addColorStop(.5, 'rgba(248,222,180,.45)'); gr.addColorStop(1, 'rgba(248,222,180,0)'); d.fillStyle = gr; d.beginPath(); d.arc(24, 24, 20, 0, 7); d.fill();
      d.fillStyle = 'rgba(255,255,255,.85)'; d.beginPath(); d.arc(18, 14, 2.4, 0, 7); d.fill();
      function glow(col) { var c = mk(64, 64), q = c.g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, rgb('#ffffff', 1)); q.addColorStop(.09, rgb(mx(col, '#ffffff', .5), .9)); q.addColorStop(.22, rgb(col, .38)); q.addColorStop(.5, rgb(col, .1)); q.addColorStop(1, rgb(col, 0)); c.g.fillStyle = q; c.g.fillRect(0, 0, 64, 64); return c; }
      spr.gW = glow('#ffe2ac'); spr.gG = glow('#12e85c'); spr.gB = glow('#5b8cff'); spr.gA = glow('#ff9a3c'); spr.gR = glow('#ff4a3a');
    }

    /* ---- layout ---- */
    function layout() {
      phone = W < 560; var wide = W >= 980;
      if (phone) { U = min(UH * .60, W * 1.09); cx = W / 2; cy = max(64, UH * .085) + U * .58; }
      else if (wide) { U = min(UH * .79, W * .56); cy = UH * .485; var ow = U * .70 + U * .17; cx = max(W * .565, 370 + ow / 2 + 70); cx = min(cx, W - ow / 2 - 30); }
      else { U = min(UH * .76, W * .86); cx = W * .53; cy = UH * .47; }
      hw = U * .35; pitchX = U * .95;
      wins = [{ x: cx }];
      if (!phone) { if (cx + pitchX - hw < W + 20) wins.push({ x: cx + pitchX }); if (!wide && cx - pitchX + hw > 0) wins.push({ x: cx - pitchX }); }
      X0 = -hw - 4; X1 = hw + 4;
      wins.forEach(function (w) { X0 = min(X0, max(-cx, w.x - cx - hw)); X1 = max(X1, min(W - cx, w.x - cx + hw)); });
      tray.y = phone ? UH - 46 : UH - max(34, UH * .052); tray.x1 = phone ? W * .74 : min(cx - hw * .55, W * .52); tray.gx = tray.x1 - (phone ? 46 : 70); tray.gh = phone ? 62 : min(104, UH * .125);
      seatX = phone ? 0 : wide ? 76 : 46;
      sign = phone ? { x: W - 46, y: 34 } : { x: cx + pitchX / 2, y: max(26, cy - U * .5), };
      if (!phone && sign.x > W - 40) sign = { x: W - 46, y: 30 };
    }

    /* ---- strips standing on the ground ---- */
    function strip(w, h, fn) { var c = mk(w * U * D, h * U * D); c.g.scale(U * D, U * D); c.wu = w; c.hu = h; c.g.translate(0, h); fn(c.g, w, h); return c; }
    function bumps(q, w, base, hh, seed, step) {
      var r = rng(seed), xs = []; for (var x = 0; x < w; x += step * (.5 + r())) xs.push([x, hh * (.45 + .55 * noise(x / w * 256, seed) + .25 * (r() - .5)), step * (.6 + r() * .9)]);
      q.beginPath(); q.rect(0, -base, w, base + .01);
      [-w, 0, w].forEach(function (o) { xs.forEach(function (p) { q.moveTo(p[0] + o + p[2], -base - p[1]); q.ellipse(p[0] + o, -base - p[1] + p[2] * .6, p[2], p[2] * 1.0, 0, 0, 7); q.rect(p[0] + o - p[2], -base - p[1] + p[2] * .5, p[2] * 2, p[1] + base); }); });
      q.fill();
    }
    function winRow(q, x0, x1, y, s, gap, col, r, p) { q.fillStyle = col; for (var x = x0; x < x1; x += gap) if (r() < p) q.fillRect(x, y, s, s * 1.2); }
    function jet(q, x, s, tail, flip) {
      q.save(); q.translate(x, 0); q.scale(flip ? -s : s, s);
      q.fillStyle = 'rgba(28,32,40,.9)'; q.fillRect(.17, -.035, .006, .035); q.fillRect(.50, -.04, .012, .04);
      // far wing, fuselage, fin
      var gr = q.createLinearGradient(0, -.115, 0, -.03); gr.addColorStop(0, '#d9d2c4'); gr.addColorStop(.45, '#aeaba6'); gr.addColorStop(1, '#5b6069');
      q.fillStyle = tail; poly(q, [.74, -.1, .84, -.255, .905, -.255, .885, -.1]); q.fill();
      q.fillStyle = 'rgba(255,240,215,.22)'; q.beginPath(); q.arc(.845, -.185, .026, 0, 7); q.fill();
      q.fillStyle = gr; q.beginPath(); q.moveTo(.05, -.062); q.quadraticCurveTo(.09, -.112, .18, -.113); q.lineTo(.72, -.113); q.quadraticCurveTo(.84, -.112, .93, -.095); q.quadraticCurveTo(.86, -.06, .70, -.035); q.lineTo(.17, -.035); q.quadraticCurveTo(.07, -.04, .05, -.062); q.fill();
      q.fillStyle = 'rgba(255,214,150,.9)'; for (var k = 0; k < 24; k++) q.fillRect(.19 + k * .0215, -.088, .009, .011);
      q.fillStyle = '#2b3038'; poly(q, [.082, -.095, .1, -.103, .125, -.103, .122, -.09]); q.fill();
      q.fillStyle = '#6d737b'; poly(q, [.36, -.05, .56, -.05, .70, -.028, .66, -.024]); q.fill();
      q.fillStyle = '#868a90'; q.beginPath(); q.ellipse(.42, -.03, .062, .021, 0, 0, 7); q.fill(); q.fillStyle = '#23272e'; q.beginPath(); q.ellipse(.365, -.03, .009, .018, 0, 0, 7); q.fill();
      q.fillStyle = '#7a7f86'; poly(q, [.80, -.095, .95, -.12, .975, -.12, .9, -.09]); q.fill();
      q.restore();
    }
    function palm(q, x, h, seed, col) {
      var r = rng(seed), bend = (r() - .5) * h * .3; q.strokeStyle = q.fillStyle = col; q.lineCap = 'round';
      var tx = x + bend, ty = -h;
      q.lineWidth = h * .045; q.beginPath(); q.moveTo(x, .01); q.quadraticCurveTo(x - bend * .2, -h * .5, tx, ty); q.stroke();
      for (var i = 0; i < 17; i++) {
        var a = -PI * (.5 + (i / 16 - .5) * 1.75) + (r() - .5) * .15, L = h * (.30 + r() * .13), ex = tx + cos(a) * L, ey = ty + sin(a) * L * .8 + L * .42, mxx = tx + cos(a) * L * .62, my = ty + sin(a) * L * .95 - L * .06;
        q.lineWidth = h * .011; q.beginPath(); q.moveTo(tx, ty); q.quadraticCurveTo(mxx, my, ex, ey); q.stroke();
        for (var k = .2; k < 1; k += .075) { var ux = (1 - k) * (1 - k) * tx + 2 * k * (1 - k) * mxx + k * k * ex, uy = (1 - k) * (1 - k) * ty + 2 * k * (1 - k) * my + k * k * ey, f = L * .24 * (1 - k * .55); q.lineWidth = h * .007; q.beginPath(); q.moveTo(ux, uy); q.lineTo(ux + cos(a) * f * .5 + f * .25, uy + f * .9); q.moveTo(ux, uy); q.lineTo(ux + cos(a) * f * .5 - f * .25, uy + f * .8); q.stroke(); }
      }
      q.beginPath(); q.arc(tx, ty + h * .02, h * .04, 0, 7); q.fill();
    }
    function glowAt(q, sp, x, y, r, a) { q.globalAlpha = a === undefined ? 1 : a; q.globalCompositeOperation = 'lighter'; q.drawImage(sp, x - r, y - r, r * 2, r * 2); q.globalCompositeOperation = 'source-over'; q.globalAlpha = 1; }
    function buildStrips() {
      spr.ramp = strip(3.6, .42, function (q, w) {
        var r = rng(4); q.fillStyle = '#6d6f70'; bumps(q, w, .03, .05, 8, .05);
        q.fillStyle = '#4b4f56'; q.fillRect(0, -.125, w, .125); q.fillStyle = '#3d4148'; q.fillRect(0, -.135, w, .014);
        var gl = q.createLinearGradient(0, -.11, 0, -.02); gl.addColorStop(0, '#e2b272'); gl.addColorStop(1, '#a9825a'); q.fillStyle = gl; q.fillRect(0, -.105, w, .048);
        q.fillStyle = '#3a3e46'; for (var x = 0; x < w; x += .05) q.fillRect(x, -.105, x % .2 < .05 ? .018 : .005, .05); q.fillStyle = 'rgba(58,62,70,.55)'; q.fillRect(0, -.083, w, .004);
        winRow(q, 0, w, -.035, .012, .042, 'rgba(255,214,150,.8)', r, .5);
        // control tower
        q.fillStyle = '#565b62'; poly(q, [2.84, 0, 2.852, -.3, 2.898, -.3, 2.91, 0]); q.fill(); poly(q, [2.83, -.345, 2.92, -.345, 2.905, -.3, 2.845, -.3]); q.fillStyle = '#e9bd7c'; q.fill(); q.fillStyle = '#42474e'; q.fillRect(2.825, -.357, .1, .014); q.fillRect(2.873, -.40, .003, .05);
        // jet bridges and jets
        [.42, 1.56, 2.6].forEach(function (x0) { q.fillStyle = '#7b7d7f'; poly(q, [x0 - .03, -.1, x0 + .16, -.115, x0 + .16, -.07, x0 - .03, -.055]); q.fill(); q.fillStyle = '#4a4e55'; q.fillRect(x0 + .12, -.07, .012, .07); });
        jet(q, .5, .94, '#2d6d76'); jet(q, 1.6, .9, '#b2553a'); jet(q, 2.58, .8, '#42507f');
        [.18, 1.48, 2.52, 3.5].forEach(function (x0) { q.fillStyle = '#494d54'; q.fillRect(x0, -.24, .006, .24); q.fillRect(x0 - .025, -.244, .056, .008); glowAt(q, spr.gW, x0 + .003, -.238, .11, .9); });
      });
      spr.equip = strip(4.3, .2, function (q) {
        function cart(x, c) { q.fillStyle = c; q.fillRect(x, -.075, .13, .05); q.fillStyle = '#22252b'; q.fillRect(x - .02, -.028, .17, .007); q.fillRect(x + .004, -.09, .004, .05); q.fillRect(x + .122, -.09, .004, .05); q.fillRect(x - .003, -.095, .136, .008); [x + .02, x + .11].forEach(function (w) { q.beginPath(); q.arc(w, -.012, .013, 0, 7); q.fill(); }); q.fillStyle = 'rgba(160,96,70,.8)'; q.fillRect(x + .02, -.068, .04, .03); q.fillStyle = 'rgba(70,96,120,.8)'; q.fillRect(x + .065, -.06, .045, .025); }
        function tug(x) { q.fillStyle = '#c9a24a'; poly(q, [x, -.02, x, -.06, x + .05, -.066, x + .058, -.1, x + .1, -.1, x + .115, -.06, x + .14, -.055, x + .14, -.02]); q.fill(); q.fillStyle = '#2a2e36'; poly(q, [x + .063, -.066, x + .068, -.093, x + .096, -.093, x + .104, -.066]); q.fill(); [x + .03, x + .112].forEach(function (w) { q.fillStyle = '#1d2026'; q.beginPath(); q.arc(w, -.016, .018, 0, 7); q.fill(); }); glowAt(q, spr.gA, x + .08, -.108, .09); glowAt(q, spr.gW, x - .002, -.04, .07); }
        function cone(x) { q.fillStyle = '#c96a38'; poly(q, [x - .014, 0, x, -.045, x + .014, 0]); q.fill(); q.fillStyle = 'rgba(255,240,220,.7)'; q.fillRect(x - .007, -.024, .014, .008); }
        tug(.55); cart(.73, '#585d66'); cart(.92, '#585d66'); cart(1.11, '#585d66'); [.18, .34, 1.5, 1.62].forEach(cone);
        q.fillStyle = '#8b8f92'; poly(q, [2.0, 0, 2.3, -.16, 2.33, -.16, 2.33, 0]); q.fill(); q.fillStyle = '#3f444b'; for (var k = 0; k < 9; k++) q.fillRect(2.03 + k * .031, -.02 - k * .0165, .03, .004); glowAt(q, spr.gW, 2.31, -.165, .06, .7);
        tug(3.0); cart(3.2, '#4f5a66'); [2.6, 2.72, 3.6].forEach(cone);
      });
      function suburb(seed, w, c1, c2, litc, pn) {
        return strip(w, .13, function (q) {
          var r = rng(seed); q.fillStyle = c2; bumps(q, w, .012, .055, seed, .02);
          for (var x = .06; x < w - .08; x += .06 + r() * .14) if (r() < .6) { var s = .03 + r() * .03, hh = .016 + r() * .012; q.fillStyle = mxs(c1, '#8a8078', .3 + r() * .3); q.fillRect(x, -hh, s, hh); q.fillStyle = mxs(c1, '#3a3c42', .6); poly(q, [x - .005, -hh, x + s * .5, -hh - .018, x + s + .005, -hh]); q.fill(); q.fillStyle = litc; for (var k = 0; k < 3; k++) if (r() < pn) q.fillRect(x + s * (.15 + k * .28), -hh * .7, .006, .007); }
          q.fillStyle = c1; bumps(q, w, 0, .026, seed + 3, .016);
        });
      }
      function mxs(a, b, t) { return rgb(mx(a, b, t)); }
      spr.subR = [suburb(5, 2.1, '#3f463f', '#555a52', '#ffd08a', .6), suburb(9, 2.7, '#4a5049', '#636760', '#ffd08a', .5)];
      spr.treeR = strip(2.9, .1, function (q, w) { q.fillStyle = '#666a66'; bumps(q, w, .012, .04, 31, .022); q.fillStyle = '#4c514d'; bumps(q, w, .004, .024, 33, .016); });
      spr.treeD = strip(3.1, .12, function (q, w) { q.fillStyle = '#39406a'; bumps(q, w, .014, .05, 41, .03); q.fillStyle = '#232a4d'; bumps(q, w, .004, .030, 43, .02); });
      spr.palms = strip(3.7, .5, function (q, w) { var r = rng(12); for (var i = 0; i < 9; i++) palm(q, .25 + i * .4 + (r() - .5) * .22, .2 + r() * .2, 60 + i, '#121a38'); q.fillStyle = '#131b38'; bumps(q, w, 0, .018, 71, .02); });
      spr.term = strip(1.6, .6, function (q) { // Savannah's small terminal and its palms
        q.fillStyle = '#2a3154'; poly(q, [.16, 0, .16, -.11, .3, -.15, 1.0, -.15, 1.1, -.11, 1.45, -.11, 1.45, 0]); q.fill();
        q.fillStyle = '#394069'; poly(q, [.28, -.15, .48, -.21, .68, -.15]); q.fill(); poly(q, [.62, -.15, .82, -.21, 1.02, -.15]); q.fill();
        var gl = q.createLinearGradient(0, -.1, 0, -.01); gl.addColorStop(0, '#ffd690'); gl.addColorStop(1, '#f2a65c');
        q.fillStyle = gl; q.fillRect(.2, -.095, 1.2, .07); q.fillStyle = '#2a3154'; for (var x = .2; x < 1.4; x += .05) q.fillRect(x, -.1, .006, .08); q.fillRect(.2, -.063, 1.2, .005);
        q.fillStyle = '#ffe3b0'; q.font = '600 .042px Georgia,serif'; q.save(); q.scale(.01, .01); q.font = '600 3.3px Georgia,serif'; q.textAlign = 'center'; q.fillText('S A V A N N A H', 65, -11.2); q.restore();
        glowAt(q, spr.gW, .3, -.06, .22, .4); glowAt(q, spr.gW, .75, -.06, .3, .45); glowAt(q, spr.gW, 1.2, -.06, .22, .4);
        palm(q, .09, .34, 5, '#0f1733'); palm(q, .2, .27, 7, '#131c3c'); palm(q, 1.12, .25, 8, '#131c3c'); palm(q, 1.36, .40, 19, '#0f1733'); palm(q, 1.5, .31, 11, '#0f1733');
        q.fillStyle = '#141c3a'; bumps(q, 1.6, 0, .012, 5, .02);
      });
      spr.front = strip(3.4, .24, function (q, w) { // River Street, steeples, the gold dome, the port beyond
        var r = rng(17), k;
        function crane(x, s) { q.fillStyle = '#5a5279'; q.strokeStyle = '#5a5279'; q.lineWidth = .0035 * s; q.beginPath(); q.moveTo(x, 0); q.lineTo(x + .008 * s, -.15 * s); q.moveTo(x + .05 * s, 0); q.lineTo(x + .042 * s, -.15 * s); q.moveTo(x - .06 * s, -.085 * s); q.lineTo(x + .10 * s, -.085 * s); q.moveTo(x + .025 * s, -.16 * s); q.lineTo(x - .06 * s, -.085 * s); q.moveTo(x + .025 * s, -.16 * s); q.lineTo(x + .1 * s, -.085 * s); q.stroke(); glowAt(q, spr.gR, x + .025 * s, -.163 * s, .016, .9); }
        crane(.08, .9); crane(.22, 1); crane(.36, .95); crane(.52, .85);
        q.fillStyle = '#3e3c63'; bumps(q, w, .006, .026, 23, .026);
        for (var x = .75; x < 3.1; x += .045 + r() * .04) { var bh = .022 + r() * .04; q.fillStyle = r() < .5 ? '#3b3557' : '#463b59'; q.fillRect(x, -bh, .07, bh); winRow(q, x + .005, x + .066, -bh + .006, .005, .011, '#ffc87e', r, .6); winRow(q, x + .005, x + .066, -bh + .018, .005, .011, '#ffb566', r, .55); }
        [[1.3, .16], [1.95, .2], [2.6, .145]].forEach(function (p) { q.fillStyle = '#514669'; q.fillRect(p[0] - .013, -p[1] * .52, .026, p[1] * .52); poly(q, [p[0] - .015, -p[1] * .5, p[0], -p[1], p[0] + .015, -p[1] * .5]); q.fillStyle = '#6a597a'; q.fill(); q.fillStyle = '#ffd08c'; q.fillRect(p[0] - .003, -p[1] * .42, .006, .014); glowAt(q, spr.gW, p[0], -p[1] * .4, .05, .5); });
        q.fillStyle = '#5a4a66'; q.fillRect(1.63, -.075, .07, .075); q.fillStyle = '#e8b463'; q.beginPath(); q.arc(1.665, -.085, .022, PI, 0); q.fill(); q.fillRect(1.663, -.118, .004, .02); glowAt(q, spr.gW, 1.665, -.09, .07, .6);
        for (k = .7; k < 3.2; k += .055) glowAt(q, k % .2 < .1 ? spr.gA : spr.gW, k, -.006, .02, .9);
        q.fillStyle = '#28294a'; bumps(q, w, 0, .009, 29, .02);
      });
      spr.bridge = strip(2.1, .46, function (q, w) {
        function deck(x) { var t = (x - w / 2) / (w / 2); return -.145 * (1 - t * t * .97); }
        q.lineCap = 'butt'; var k, x;
        for (x = .1; x < w; x += .105) if (abs(x - w / 2) > .42) { q.fillStyle = '#a58f9c'; q.fillRect(x, deck(x), .009, -deck(x)); }
        var tw = [w / 2 - .30, w / 2 + .30];
        tw.forEach(function (tx) {
          q.lineWidth = .0019;
          [-1, 1].forEach(function (d) { for (k = 1; k <= 15; k++) { var ex = tx + d * k * .0197, ty = -.405 + (15 - k) * .0065; q.strokeStyle = 'rgba(255,' + (232 - k * 2) + ',205,' + (.85 - k * .02) + ')'; q.beginPath(); q.moveTo(tx, ty); q.lineTo(ex, deck(ex)); q.stroke(); } });
        });
        q.strokeStyle = '#6c5c78'; q.lineWidth = .013; q.beginPath(); for (x = 0; x <= w; x += .03) q.lineTo(x, deck(x) + .006); q.stroke();
        q.strokeStyle = '#fff0d8'; q.lineWidth = .0055; q.beginPath(); for (x = 0; x <= w; x += .03) q.lineTo(x, deck(x)); q.stroke();
        tw.forEach(function (tx) {
          var gr = q.createLinearGradient(0, 0, 0, -.43); gr.addColorStop(0, '#c9a9a4'); gr.addColorStop(.33, '#ffe9c8'); gr.addColorStop(1, '#fff9ec'); q.fillStyle = gr;
          poly(q, [tx - .022, .0, tx - .010, -.425, tx - .002, -.425, tx - .011, .0]); q.fill(); poly(q, [tx + .011, .0, tx + .002, -.425, tx + .010, -.425, tx + .022, .0]); q.fill();
          q.fillRect(tx - .012, -.30, .024, .009); q.fillRect(tx - .018, -.13, .036, .011); q.fillRect(tx - .008, -.428, .016, .008); q.fillStyle = '#8d7a88'; q.fillRect(tx - .035, -.01, .07, .012);
          glowAt(q, spr.gW, tx, -.14, .16, .55); glowAt(q, spr.gW, tx, -.38, .13, .4); glowAt(q, spr.gR, tx, -.432, .022, 1);
        });
        for (x = .06; x < w; x += .05) glowAt(q, spr.gW, x, deck(x) - .012, .016, .9);
        q.fillStyle = '#1f2140'; q.beginPath(); [.04, 1.69].forEach(function (x0) { for (var j = 0; j < 22; j++) { var u = j / 21, hh = .03 * sin(u * PI); q.moveTo(x0 + u * .35 + .03, 0); q.ellipse(x0 + u * .35, .004, .028, hh + .004 + .006 * (j % 3), 0, PI, 0); } }); q.fill();
      });
    }

    /* ---- cloud layers ---- */
    function buildLayers() {
      layers = [];
      var zs = [23, 15.5, 10.4, 7, 4.8, 3.25, 2.25, 1.55, 1.05, .74];
      layers.push({ kind: 'tow', m: M.tow, z: 60, tw: 1.95, h: .50, far: .46, up: .88, q: 1 });
      zs.forEach(function (z, i) { layers.push({ kind: 'sea', m: M.sea[[1, 0, 2, 1, 0, 2, 1, 2, 0, 2][i]], z: z, tw: lerp(1.75, 2.7, Math.pow(1 / z, .4)) + (i * 37 % 11) * .03, h: .50 * Math.pow(z, -.72), far: cl(Math.pow((i < 8 ? 8 - i : 0) / 8, 1.5), 0, 1) * .8, up: .60, off: i * .61, idx: i }); });
      [9, 5, 3, 1.9].forEach(function (z, i) { layers.push({ kind: 'isl', m: M.isl[i % 2], z: z, tw: 1.9 + i * .33, h: .36 * Math.pow(z, -.7), far: [.6, .4, .2, .06][i], up: .62, off: i * .77 + .3, idx: i }); });
      layers.push({ kind: 'cir', m: null, z: 200, tw: 2.5, h: .62 });
      layers.sort(function (a, b) { return b.z - a.z; });
      layers.forEach(function (l) { l.key = -1; l.pw = Math.round(min(2400, l.tw * U * D * (l.z > 8 || l.kind === 'cir' ? .8 : .75))); l.ph = Math.round(l.h * U * D * .9) + 2; l.c = mk(l.pw + 4, l.ph); });
      spr.tmp = mk(2410, max.apply(null, layers.map(function (l) { return l.ph; })));
    }
    function paintLayer(l, sun) {
      var P = palAt(sun), c = l.c.g, w = l.c.width, h = l.ph, t = spr.tmp.g, gr;
      c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, w, h); c.imageSmoothingQuality = 'high'; t.imageSmoothingQuality = 'high';
      function blit(q, m) { q.drawImage(m, 0, 0, l.pw, h); q.drawImage(m, 0, 0, m.width * 4 / l.pw, m.height, l.pw, 0, 4, h); }
      if (l.kind === 'cir') { blit(c, M.cir); c.globalCompositeOperation = 'source-in'; gr = c.createLinearGradient(0, 0, 0, h); var u = ss(.12, .6, sun); gr.addColorStop(0, rgb(mx(mx(P.s1, '#ffffff', .7), P.lit, u), .75)); gr.addColorStop(.55, rgb(mx(P.lit, P.s4, .35 * u), .9)); gr.addColorStop(1, rgb(mx(P.s5, P.lit, .4), .9)); c.fillStyle = gr; c.fillRect(0, 0, w, h); return; }
      blit(c, l.m.body); c.globalCompositeOperation = 'source-in';
      gr = c.createLinearGradient(0, 0, 0, h); var hz = P.haz, f = l.far;
      gr.addColorStop(0, rgb(mx(mx(P.mid, P.shd, .25), hz, f))); gr.addColorStop(l.up * .55, rgb(mx(mx(P.shd, P.mid, .28), hz, f * .9))); gr.addColorStop(l.up, rgb(mx(P.shd, hz, f * .82))); gr.addColorStop(1, rgb(mx(P.dep, hz, f * .85)));
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      t.globalCompositeOperation = 'source-over'; t.clearRect(0, 0, spr.tmp.width, spr.tmp.height); blit(t, l.m.light); t.globalCompositeOperation = 'source-in';
      gr = t.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, rgb(mx(P.lit, hz, f * .45))); gr.addColorStop(l.up * .8, rgb(mx(mx(P.lit, P.mid, .3), hz, f * .5))); gr.addColorStop(1, rgb(P.mid)); t.fillStyle = gr; t.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-atop'; c.drawImage(spr.tmp, 0, 0, w, h, 0, 0, w, h); c.globalCompositeOperation = 'source-over';
    }
    function tile(c, tw, h, off, y, x0, x1) { var o = x0 + mod(off - x0, tw) - tw, o = Math.round(o * D) / D; for (; o < x1; o += tw) if (o + tw > x0) g.drawImage(c, 0, 0, c.width - 4, c.height, o, y, tw + .35 / D, h); }
    function tileS(c, off, y, x0, x1, sc) { var tw = c.wu * U * (sc || 1), h = c.hu * U * (sc || 1), o = x0 + mod(off - x0, tw) - tw; for (; o < x1; o += tw) if (o + tw > x0) g.drawImage(c, o, y - h, tw, h); }

    /* ---- cabin ---- */
    function buildCabin() {
      cab = mk(W * D, H * D); var q = cab.g; q.scale(D, D);
      var gr = q.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#453934'); gr.addColorStop(.12, '#58463f'); gr.addColorStop(.55, '#4a3a37'); gr.addColorStop(.86, '#2e2628'); gr.addColorStop(1, '#1e191d');
      q.fillStyle = gr; q.fillRect(0, 0, W, H);
      gr = q.createRadialGradient(cx, -H * .1, 10, cx, -H * .1, max(W, H) * .8); gr.addColorStop(0, 'rgba(255,214,160,.17)'); gr.addColorStop(.5, 'rgba(255,200,140,.05)'); gr.addColorStop(1, 'rgba(255,200,140,0)'); q.fillStyle = gr; q.fillRect(0, 0, W, H);
      gr = q.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(12,9,14,.42)'); gr.addColorStop(.3, 'rgba(12,9,14,.06)'); gr.addColorStop(.75, 'rgba(12,9,14,.0)'); gr.addColorStop(1, 'rgba(12,9,14,.34)'); q.fillStyle = gr; q.fillRect(0, 0, W, H);
      // panel seams, one between each pair of windows, and the ceiling rail
      for (var sx = cx + pitchX / 2 - pitchX * 4; sx < W + 10; sx += pitchX) { if (sx < 0 || phone) continue; gr = q.createLinearGradient(sx - 16, 0, sx + 16, 0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.46, 'rgba(0,0,0,.16)'); gr.addColorStop(.5, 'rgba(0,0,0,.42)'); gr.addColorStop(.54, 'rgba(255,230,200,.10)'); gr.addColorStop(1, 'rgba(255,230,200,0)'); q.fillStyle = gr; q.fillRect(sx - 16, 0, 32, H); }
      var dy = min(H - 10, UH * .965); gr = q.createLinearGradient(0, dy - 3, 0, dy + 30); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.1, 'rgba(0,0,0,.4)'); gr.addColorStop(.16, 'rgba(255,226,196,.10)'); gr.addColorStop(1, 'rgba(0,0,0,.2)'); q.fillStyle = gr; q.fillRect(0, dy - 3, W, H - dy + 3);
      wins.forEach(function (w) {
        var k, t, b = U / 2;
        for (k = 0; k < 14; k++) { q.fillStyle = 'rgba(0,0,0,.022)'; supPath(q, w.x, cy + U * .012, hw + U * (.092 + k * .0035), b + U * (.092 + k * .0035), 3.1); q.fill(); }
        gr = q.createLinearGradient(0, cy - b, 0, cy + b); gr.addColorStop(0, '#6b5b52'); gr.addColorStop(.5, '#5d4f48'); gr.addColorStop(1, '#63554d'); q.fillStyle = gr; supPath(q, w.x, cy, hw + U * .088, b + U * .088, 3.1); q.fill();
        q.strokeStyle = 'rgba(255,232,204,.16)'; q.lineWidth = 1.2; supPath(q, w.x, cy, hw + U * .086, b + U * .086, 3.1); q.stroke();
        for (k = 0; k < 30; k++) { // the moulded slope
          t = k / 29; gr = q.createLinearGradient(w.x - hw, cy - b, w.x + hw * .6, cy + b);
          var a = lerp(0, 1, t); gr.addColorStop(0, rgb(mx('#5f5149', '#241d20', a * .85))); gr.addColorStop(.5, rgb(mx('#594c45', '#2c2425', a * .8))); gr.addColorStop(1, rgb(mx('#67584f', '#473b38', a)));
          q.fillStyle = gr; var e = U * lerp(.078, .026, t); supPath(q, w.x, cy, hw + e, b + e, 3.1); q.fill();
        }
        q.strokeStyle = 'rgba(0,0,0,.35)'; q.lineWidth = 1.5; supPath(q, w.x, cy, hw + U * .026, b + U * .026, 3.1); q.stroke();
        gr = q.createLinearGradient(0, cy - b, 0, cy + b); gr.addColorStop(0, '#2b2426'); gr.addColorStop(1, '#5e5049'); q.fillStyle = gr; supPath(q, w.x, cy, hw + U * .023, b + U * .023, 3.1); q.fill();
        q.fillStyle = '#17131a'; supPath(q, w.x, cy, hw + U * .009, b + U * .009, 3.1); q.fill();
        q.strokeStyle = 'rgba(255,230,200,.12)'; q.lineWidth = 1; supPath(q, w.x, cy, hw + U * .021, b + U * .021, 3.1); q.stroke();
      });
      q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; wins.forEach(function (w) { supPath(q, w.x, cy, hw, U / 2, 3.1); q.fill(); }); q.globalCompositeOperation = 'source-over';
      q.save(); q.globalCompositeOperation = 'source-atop'; q.globalAlpha = .055; q.fillStyle = q.createPattern(grain, 'repeat'); q.scale(1 / D, 1 / D); q.fillRect(0, 0, W * D, H * D); q.restore();
      // darkness, shaped like the cabin
      maskB = mk(W * D / 2, H * D / 2); q = maskB.g; q.scale(D / 2, D / 2); q.fillStyle = '#0b0a12'; q.fillRect(0, 0, W, H); q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; wins.forEach(function (w) { supPath(q, w.x, cy, hw, U / 2, 3.1); q.fill(); });
      // window light falling on the cabin (white; tinted later)
      castM = mk(W * D / 2, H * D / 2); q = castM.g; q.scale(D / 2, D / 2);
      wins.forEach(function (w) {
        q.save(); q.translate(w.x, cy + U * .06); q.scale(.86, 1); gr = q.createRadialGradient(0, 0, U * .35, 0, 0, U * .98); gr.addColorStop(0, 'rgba(255,255,255,.30)'); gr.addColorStop(.35, 'rgba(255,255,255,.125)'); gr.addColorStop(.7, 'rgba(255,255,255,.04)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(-U * 1.3, -U * 1.2, U * 2.6, U * 2.4); q.restore();
      });
      wins.forEach(function (w) {
        var b = U / 2; q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; supPath(q, w.x, cy, hw + U * .08, b + U * .08, 3.1); q.fill(); q.globalCompositeOperation = 'source-over';
        for (var k = 0; k < 16; k++) { // the sun is low and to the right, so it lies on the left of the reveal, and on the sill
          var t = k / 15, e = U * lerp(.08, .024, t), p = [[0, .26 + .34 * t], [.35, .20 + .20 * t], [.7, .12 + .14 * t], [1, .20 + .26 * t]];
          q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; supPath(q, w.x, cy, hw + e, b + e, 3.1); q.fill(); q.globalCompositeOperation = 'source-over';
          gr = q.createLinearGradient(w.x - hw, cy - b * .1, w.x + hw, cy + b * .35); p.forEach(function (z) { gr.addColorStop(z[0], 'rgba(255,255,255,' + z[1] + ')'); }); q.fillStyle = gr; supPath(q, w.x, cy, hw + e, b + e, 3.1); q.fill();
          gr = q.createLinearGradient(0, cy + b * .55, 0, cy + b + e); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,' + (.14 + .46 * t) + ')'); q.fillStyle = gr; supPath(q, w.x, cy, hw + e, b + e, 3.1); q.fill();
        }
        q.strokeStyle = 'rgba(255,255,255,.5)'; q.lineWidth = 1.4; supPath(q, w.x, cy, hw + U * .012, b + U * .012, 3.1); q.stroke();
        q.globalCompositeOperation = 'destination-out'; q.fillStyle = '#000'; supPath(q, w.x, cy, hw, b, 3.1); q.fill(); q.globalCompositeOperation = 'source-over';
      });
      castT = mk(castM.width, castM.height); castKey = '';
      buildProps();
      // a lozenge of sunlight, soft at the edges
      patchSp = mk(220, 320); q = patchSp.g; for (var k = 0; k < 26; k++) { q.fillStyle = 'rgba(255,255,255,.05)'; supPath(q, 110, 160, 78 + k * 1.15, 126 + k * 1.15, 3.1); q.fill(); }
      // the shade
      shadeSp = mk(hw * 2.1 * D, U * 1.06 * D); q = shadeSp.g; q.scale(D, D); var sw = hw * 2.1, sh = U * 1.06; gr = q.createLinearGradient(0, 0, sw, 0); gr.addColorStop(0, '#7f7063'); gr.addColorStop(.12, '#a8978a'); gr.addColorStop(.5, '#b3a294'); gr.addColorStop(.88, '#a08f83'); gr.addColorStop(1, '#75675c'); q.fillStyle = gr; q.fillRect(0, 0, sw, sh);
      var rib = U * .026; for (var y = sh - rib * 2.6; y > -rib; y -= rib) { gr = q.createLinearGradient(0, y - rib, 0, y); gr.addColorStop(0, 'rgba(255,245,230,.13)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(.9, 'rgba(30,18,14,.22)'); gr.addColorStop(1, 'rgba(255,245,230,.16)'); q.fillStyle = gr; q.fillRect(0, y - rib, sw, rib); }
      gr = q.createLinearGradient(0, sh - rib * 2.6, 0, sh); gr.addColorStop(0, 'rgba(40,26,20,.35)'); gr.addColorStop(.1, 'rgba(255,245,230,.2)'); gr.addColorStop(.85, 'rgba(255,245,230,.05)'); gr.addColorStop(1, 'rgba(20,12,10,.5)'); q.fillStyle = gr; q.fillRect(0, sh - rib * 2.6, sw, rib * 2.6);
      rr(q, sw / 2 - U * .075, sh - rib * 1.9, U * .15, rib * 1.1, rib * .5); q.fillStyle = '#c9b8a8'; q.fill(); rr(q, sw / 2 - U * .072, sh - rib * 1.9, U * .144, rib * .5, rib * .25); q.fillStyle = 'rgba(255,244,228,.35)'; q.fill();
    }
    function rr(q, x, y, w, h, r) { q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r); q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath(); }
    function buildProps() {
      var c = spr.props = mk(W * D, H * D), q = c.g, gr, k; q.scale(D, D);
      if (seatX) { // seat back, forward
        var sy = UH * (W >= 980 ? .30 : .52), sx = seatX;
        q.beginPath(); q.moveTo(-20, sy); q.bezierCurveTo(sx * .5, sy - 6, sx * .72, sy + 8, sx * .78, sy + 46); q.bezierCurveTo(sx * .86, sy + 120, sx * .8, sy + 150, sx * .86, sy + 190); q.bezierCurveTo(sx, sy + 300, sx * 1.06, UH * .9, sx * 1.16, H + 20); q.lineTo(-20, H + 20); q.closePath();
        gr = q.createLinearGradient(0, 0, sx * 1.1, 0); gr.addColorStop(0, '#1b1720'); gr.addColorStop(.7, '#2a232d'); gr.addColorStop(.9, '#3a3038'); gr.addColorStop(1, '#4b3d3f'); q.fillStyle = gr; q.fill();
        q.strokeStyle = 'rgba(255,214,170,.16)'; q.lineWidth = 1.5; q.stroke(); q.strokeStyle = 'rgba(0,0,0,.35)'; q.lineWidth = 2; q.beginPath(); q.moveTo(-10, sy + 168); q.quadraticCurveTo(sx * .5, sy + 180, sx * .84, sy + 172); q.stroke();
      }
      // tray
      var x1 = tray.x1, y = tray.y, x0 = -20, d = phone ? 30 : 36, sk = d * .8;
      q.fillStyle = 'rgba(0,0,0,.28)'; q.beginPath(); q.ellipse(x1 * .5, y + d + 22, x1 * .48, 13, 0, 0, 7); q.fill();
      q.beginPath(); q.moveTo(x0, y); q.lineTo(x1 - sk - 14, y); q.quadraticCurveTo(x1 - sk, y, x1 - sk + 10, y + 8); q.lineTo(x1, y + d - 8); q.quadraticCurveTo(x1 + 6, y + d, x1 - 8, y + d); q.lineTo(x0, y + d); q.closePath();
      gr = q.createLinearGradient(0, y, x1, y + d); gr.addColorStop(0, '#3a3032'); gr.addColorStop(.6, '#65554d'); gr.addColorStop(1, '#8a7465'); q.fillStyle = gr; q.fill(); q.strokeStyle = 'rgba(255,226,190,.22)'; q.lineWidth = 1; q.stroke();
      q.fillStyle = '#241d20'; q.beginPath(); q.moveTo(x0, y + d); q.lineTo(x1 - 8, y + d); q.quadraticCurveTo(x1 + 3, y + d, x1, y + d - 5); q.lineTo(x1 - 2, y + d + 6); q.quadraticCurveTo(x1 - 6, y + d + 11, x1 - 16, y + d + 11); q.lineTo(x0, y + d + 11); q.closePath(); q.fill();
      // notebook, open, with a pencil
      var nw = phone ? 120 : min(200, x1 * .34), nx = tray.gx - nw - (phone ? 20 : 46), ny = y + 5, nh = d - 10, s = 14, mid = nx + nw / 2;
      q.fillStyle = 'rgba(0,0,0,.35)'; poly(q, [nx - s, ny + nh + 4, nx + 2, ny + 2, nx + nw + 2, ny + 2, nx + nw + s + 6, ny + nh + 4]); q.fill();
      [[-1, '#b8a084', '#8f7a68'], [1, '#8c7764', '#cbb293']].forEach(function (p) { gr = q.createLinearGradient(p[0] < 0 ? nx - s : mid, 0, p[0] < 0 ? mid : nx + nw + s, 0); gr.addColorStop(0, p[1]); gr.addColorStop(1, p[2]); q.fillStyle = gr; q.beginPath(); var ox = p[0] < 0 ? nx : nx + nw, bx = p[0] < 0 ? nx - s : nx + nw + s; q.moveTo(mid, ny + 1); q.quadraticCurveTo(lerp(mid, ox, .4), ny - 5, ox, ny); q.lineTo(bx, ny + nh); q.quadraticCurveTo(lerp(mid, bx, .4), ny + nh - 7, mid, ny + nh + 1); q.closePath(); q.fill(); });
      q.strokeStyle = 'rgba(60,40,40,.30)'; q.lineWidth = .8; for (k = 1; k < 6; k++) { var t = k / 6, yy = ny + nh * t - 1, l = nx - s * t; q.beginPath(); q.moveTo(l + 10, yy); q.quadraticCurveTo(lerp(l, mid, .6), yy - 5, mid - 8, yy); q.stroke(); if (k < 4) { q.beginPath(); q.moveTo(mid + 8, yy); q.quadraticCurveTo(lerp(mid, nx + nw + s * t, .4), yy - 5, nx + nw + s * t - 30 - k * 9, yy - 1); q.stroke(); } }
      q.strokeStyle = 'rgba(50,30,30,.5)'; q.beginPath(); q.moveTo(mid, ny); q.lineTo(mid, ny + nh); q.stroke();
      q.lineCap = 'round'; q.strokeStyle = '#a8623c'; q.lineWidth = 3; q.beginPath(); q.moveTo(mid + nw * .16, ny + nh - 5); q.lineTo(mid + nw * .44, ny + 7); q.stroke(); q.strokeStyle = 'rgba(255,220,170,.6)'; q.lineWidth = .8; q.stroke();
      spr.propsY = min(H, seatX ? UH * .28 : y - 20);
    }
    function glass(s, P, castC, castA, turb, time) {
      var h = tray.gh, w = h * .30, x = tray.gx, y = tray.y + 26, tl = (sloshX + -num(s.pitch, 0) * .006), k;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(x - 8, y + 1, w * 1.35, 6, 0, 0, 7); g.fill();
      var gr = g.createRadialGradient(x - w * 1.2, y + 1, 1, x - w * 1.2, y + 1, w * 1.6); gr.addColorStop(0, rgb('#ffb45c', .34 * castA)); gr.addColorStop(1, rgb('#ffb45c', 0)); g.save(); g.globalCompositeOperation = 'lighter'; g.fillStyle = gr; g.translate(0, y); g.scale(1, .22); g.translate(0, -y); g.fillRect(x - w * 3, y - w * 2, w * 4, w * 4); g.restore();
      var bw = w * .8, lv = y - h * .56;
      g.save(); g.beginPath(); g.moveTo(x - w, y - h); g.lineTo(x + w, y - h); g.lineTo(x + bw, y - 3); g.quadraticCurveTo(x + bw, y + 5, x, y + 5); g.quadraticCurveTo(x - bw, y + 5, x - bw, y - 3); g.closePath(); g.fillStyle = 'rgba(210,220,232,.07)'; g.fill(); g.clip();
      gr = g.createLinearGradient(x - w, 0, x + w, 0); gr.addColorStop(0, rgb(mx('#5a2c14', '#a8531c', castA), .95)); gr.addColorStop(.6, rgb(mx('#7d4318', '#e08a34', castA), .92)); gr.addColorStop(.88, rgb(mx('#96602c', '#ffc873', castA), .95)); gr.addColorStop(1, rgb('#6d3a18', .95));
      g.fillStyle = gr; poly(g, [x - w, lv - tl * w, x + w, lv + tl * w, x + w, y + 8, x - w, y + 8]); g.fill();
      var cubes = [[-.36, -.02, .25], [.3, .06, -.3], [-.02, .30, .5]];
      for (k = 0; k < 3; k++) { var q = cubes[k], sz = w * .68; g.save(); g.translate(x + q[0] * w + tl * 6, lv + q[1] * h + sin(time * (7 + k * 2.3) + k) * turb * 1.6 + tl * q[0] * w); g.rotate(q[2] + sin(time * (5 + k) + k * 2) * turb * .09 + tl * .6); rr(g, -sz / 2, -sz / 2, sz, sz, sz * .2); g.fillStyle = rgb(mx('#b9c4d0', castC, .4), .26); g.fill(); g.strokeStyle = 'rgba(255,246,230,.42)'; g.lineWidth = 1; g.stroke(); g.beginPath(); g.moveTo(-sz * .3, -sz * .28); g.lineTo(sz * .16, -sz * .3); g.stroke(); g.restore(); }
      g.strokeStyle = rgb(mx('#e0a060', castC, .5), .6); g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, lv, w * .93, w * .13, tl * .9, 0, 7); g.stroke();
      g.restore();
      g.lineWidth = 1.1; g.strokeStyle = 'rgba(235,240,248,.34)'; g.beginPath(); g.ellipse(x, y - h, w, w * .14, 0, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(x - w, y - h); g.lineTo(x - bw, y - 3); g.quadraticCurveTo(x - bw, y + 5, x, y + 5); g.quadraticCurveTo(x + bw, y + 5, x + bw, y - 3); g.lineTo(x + w, y - h); g.stroke();
      g.strokeStyle = rgb(mx('#ffffff', castC, .5), .25 + .6 * castA); g.lineWidth = 2; g.beginPath(); g.moveTo(x + w * .80, y - h * .93); g.lineTo(x + bw * .78, y - h * .1); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - w * .7, y - h * .9); g.lineTo(x - bw * .7, y - h * .2); g.stroke();
    }

    /* ---- mode 7 ground ---- */
    function ground(maps, per, a, off, alpha, x0, x1, yMax) {
      var y = U * .010, base = maps[0].tw / per; g.globalAlpha = alpha;
      while (y < yMax) {
        var st = y < U * .06 ? .9 : .65, wpp = a / y /* world units per px */, tpp = wpp * base / D, m = tpp > 5 ? 3 : tpp > 2.4 ? 2 : tpp > 1.25 ? 1 : 0, t = maps[m], k = t.tw / per;
        var z0 = U * a / (y + st), z1 = U * a / y, sv = mod(z0 * k * -1 - (z1 - z0) * k, t.th), sh = max(.5, min(40, (z1 - z0) * k));
        sv = mod(-z1 * k, t.th);
        // x screen -> world (x*wpp - off) -> texels
        var tw = per / wpp, o = x0 + mod(off / wpp - x0, tw) - tw;
        if (tw > x1 - x0) { // magnified: take only what is needed
          for (; o < x1; o += tw) { var l = max(o, x0), r = min(o + tw, x1); if (r > l) g.drawImage(t, (l - o) * wpp * k, sv, max(.5, (r - l) * wpp * k), sh, l, y, r - l, st + .35); }
        } else for (; o < x1; o += tw) if (o + tw > x0) g.drawImage(t, 0, sv, t.tw, sh, o, y, tw + .3, st + .35);
        y += st;
      }
      g.globalAlpha = 1;
    }
    function lights(list, per, a, off, amt, x0, x1, yMax, time) {
      if (amt <= 0) return; g.globalCompositeOperation = 'lighter';
      for (var c = 0; c < 2; c++) {
        g.fillStyle = c ? '#ffe9c9' : '#ffb35e';
        for (var i = 0; i < list.length; i++) {
          var p = list[i]; if (p.c !== c || p.on > amt) continue;
          for (var zz = 0; zz < 3; zz++) {
            var z = mod(p.z, per) + zz * per + .6 * a, y = U * a / z; if (y > yMax || y < U * .02) continue;
            var sc = y / a, tw = per * sc, x = x0 + mod((p.x + off) * sc - x0, tw);
            for (; x < x1; x += tw) { g.globalAlpha = min(1, (amt - p.on) * 4) * (.5 + .35 * sin(time * 2.3 + p.p)) * cl(y / (U * .07), .25, 1); var q = p.s * (.8 + y / U * 2.2); g.fillRect(x, y, q, q * .8); if (p.s > 1.2) { g.globalAlpha *= .3; g.drawImage(c ? spr.gW : spr.gA, x - 5 * q, y - 4 * q, 10 * q, 8 * q); } }
          }
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }

    /* ---- flight helpers ---- */
    function since(s) { // seconds since breakthrough, worked out from s alone
      var end = s.p > 0 ? s.t / s.p : 180, k = end > 500 ? 'full' : 'preview';
      if (!flightCache[k]) { var ev = {}, f = WS.createFlight ? WS.createFlight(k) : null; if (f) f.events.forEach(function (e) { ev[e.name] = e.t; }); flightCache[k] = ev; }
      var e = flightCache[k]; return { bt: s.t - num(e.breakthrough, 56), roll: num(e.arrive, 180) - num(e.touchdown, 168) };
    }
    function lg(x0, y0, x1, y1, st) { var q = g.createLinearGradient(x0, y0, x1, y1); for (var i = 0; i < st.length; i += 2) q.addColorStop(st[i], st[i + 1]); return q; }
    function rg(x, y, r, st) { var q = g.createRadialGradient(x, y, 0, x, y, r); for (var i = 0; i < st.length; i += 2) q.addColorStop(st[i], st[i + 1]); return q; }

    /* ---- wing ---- */
    function wing(s, P, wet, time, turb, reduced) {
      var b = U, lit = 1 - ss(.55, .95, s.sun), fl = s.phase === 'final' ? ss(0, .12, num(s.k, 0)) : s.phase === 'rollout' ? 1 : /boarding|taxi|roll/.test(s.phase) ? .45 : s.phase === 'cloud' ? .45 * (1 - ss(0, .3, num(s.k, 0))) : 0;
      var sp = s.phase === 'rollout' ? ss(0, .08, num(s.k, 0)) : 0;
      var lift = /boarding|taxi/.test(s.phase) ? .016 : s.phase === 'roll' ? .016 * (1 - ss(.7, 1, s.k)) : s.phase === 'rollout' ? .016 * ss(0, .15, s.k) : 0;
      var fx = reduced ? 0 : (sin(time * 5.1) * .5 + sin(time * 8.3) * .3 + sin(time * 13.7) * .2) * turb * .010 + sin(time * .8) * .0015;
      var ty = .112 + lift + fx - jolt * .012;
      g.save(); g.translate(cx, cy); g.scale(b, b);
      var warm = wet > .5 ? hx('#e9d3ae') : P.lit, topA = wet > .5 ? hx('#6d7378') : mx(mx(P.s1, P.shd, .55), '#2a3048', .30), topB = wet > .5 ? hx('#3e444c') : mx(mx(P.dep, '#20263c', .45), P.s0, .25);
      var TE = function (t) { return [lerp(.035, -.365, t) + sin(t * PI) * .020, lerp(ty + .012, .50, t) - sin(t * PI) * .030]; }; // t 0 tip .. 1 root
      var LE = function (t) { return [lerp(-.012, -.46, t), lerp(ty, .222, t) - sin(t * PI) * .012]; };
      var i, p;
      // canoe fairings under the trailing edge
      [.17, .36, .58].forEach(function (t) { var q = TE(t), z = .28 + t * 1.25; g.fillStyle = rgb(mx(topB, '#10121c', .45)); g.beginPath(); g.moveTo(q[0] - .05 * z, q[1] - .004 * z); g.quadraticCurveTo(q[0] + .01 * z, q[1] + .034 * z, q[0] + .075 * z, q[1] + .024 * z); g.quadraticCurveTo(q[0] + .05 * z, q[1] - .006 * z, q[0] - .01 * z, q[1] - .012 * z); g.closePath(); g.fill(); g.strokeStyle = rgb(warm, .12 + .5 * lit); g.lineWidth = .0016 + .001 * t; g.beginPath(); g.moveTo(q[0] + .005 * z, q[1] + .000 * z); g.quadraticCurveTo(q[0] + .045 * z, q[1] + .004 * z, q[0] + .075 * z, q[1] + .024 * z); g.stroke(); });
      if (fl > .01) { // flaps
        [[.21, .50], [.53, .99]].forEach(function (f) { var A = TE(f[0]), B = TE(f[1]), za = (.3 + f[0]) * fl, zb = (.3 + f[1]) * fl; poly(g, [A[0] - .008, A[1], B[0] - .01, B[1], B[0] + .060 * zb, B[1] + .052 * zb, A[0] + .060 * za, A[1] + .048 * za]); g.fillStyle = lg(A[0], A[1], A[0] + .05, A[1] + .09, [0, rgb(mx(topA, warm, .12)), 1, rgb(mx(topB, '#0c0e18', .3))]); g.fill(); g.strokeStyle = rgb(warm, .2 + .5 * lit); g.lineWidth = .0018; g.beginPath(); g.moveTo(A[0] + .06 * za, A[1] + .048 * za); g.lineTo(B[0] + .06 * zb, B[1] + .052 * zb); g.stroke(); });
      }
      // skin
      g.beginPath(); p = LE(0); g.moveTo(p[0], p[1]); for (i = 1; i <= 10; i++) { p = LE(i / 10); g.lineTo(p[0], p[1]); } g.lineTo(-.46, .62); for (i = 10; i >= 0; i--) { p = TE(i / 10); g.lineTo(p[0], p[1]); } g.closePath();
      g.fillStyle = lg(.04, ty, -.40, .44, [0, rgb(mx(topA, warm, .22 * lit + .08)), .25, rgb(topA), .65, rgb(mx(topA, topB, .6)), 1, rgb(topB)]); g.fill();
      g.save(); g.clip();
      g.globalCompositeOperation = 'lighter'; // the sky lying along the skin
      g.fillStyle = lg(-.2, .14, -.06, .42, [0, rgb(warm, 0), .30, rgb(mx(P.s4, warm, .5), .05 + .15 * lit * (1 - wet)), .42, rgb(warm, .10 + .16 * lit * (1 - wet)), .55, rgb(P.s3, .05), 1, rgb(warm, 0)]); g.fillRect(-.5, 0, .6, .6);
      g.globalCompositeOperation = 'source-over';
      function along(f, col, w, t0, t1) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); for (var k = 0; k <= 8; k++) { var t = lerp(t0, t1, k / 8), l = LE(t), e = TE(t), x = lerp(l[0], e[0], f), y = lerp(l[1], e[1], f); if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
      function across(t, f0, f1, col, w) { var l = LE(t), e = TE(t); g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(lerp(l[0], e[0], f0), lerp(l[1], e[1], f0)); g.lineTo(lerp(l[0], e[0], f1), lerp(l[1], e[1], f1)); g.stroke(); }
      along(.16, 'rgba(14,16,30,.30)', .0022, 0, 1); along(.64, 'rgba(14,16,30,.45)', .0024, .02, 1); along(.655, rgb(warm, .16), .0014, .02, 1); along(.80, 'rgba(14,16,30,.35)', .0018, .2, 1); along(.40, 'rgba(14,16,30,.16)', .0016, 0, 1);
      [.12, .2, .31, .42, .52, .66, .8].forEach(function (t, k) { across(t, .16, .64, 'rgba(14,16,30,.15)', .0014); across(t, .64, 1, 'rgba(14,16,30,.4)', .002); });
      if (sp > .01) { g.restore(); [.34, .44, .54, .66].forEach(function (t, k) { var a = TE(t), l = LE(t), a2 = TE(t + .085), l2 = LE(t + .085), f = .66, x1 = lerp(l[0], a[0], f), y1 = lerp(l[1], a[1], f), x2 = lerp(l2[0], a2[0], f), y2 = lerp(l2[1], a2[1], f), hh = (.03 + .05 * t) * sp; poly(g, [x1, y1, x2, y2, x2 + .02 * sp, y2 - hh * 1.1, x1 + .02 * sp, y1 - hh]); g.fillStyle = rgb(mx(topA, '#ffffff', .12)); g.fill(); g.strokeStyle = rgb(warm, .4); g.lineWidth = .0014; g.stroke(); }); } else g.restore();
      // edges that catch the sun
      g.lineCap = 'round';
      g.strokeStyle = lg(.04, ty, -.37, .5, [0, rgb(warm, .95 * lit + .15), .35, rgb(mx(warm, P.s4, .5), .75 * lit + .1), 1, rgb(P.s4, .12)]); g.lineWidth = .0034; g.beginPath(); for (i = 0; i <= 10; i++) { p = TE(i / 10); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
      g.strokeStyle = lg(0, ty, -.4, .22, [0, rgb(warm, .85 * lit + .2), 1, rgb(warm, .25 * lit + .1)]); g.lineWidth = .003; g.beginPath(); for (i = 0; i <= 10; i++) { p = LE(i / 10); if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); } g.stroke();
      // winglet
      var l0 = LE(0), t0 = TE(0); g.beginPath(); g.moveTo(l0[0] - .012, l0[1] + .002); g.bezierCurveTo(l0[0] + .022, l0[1] - .004, l0[0] + .032, ty - .05, .052, ty - .128); g.lineTo(.069, ty - .131); g.bezierCurveTo(.063, ty - .07, .060, ty - .02, t0[0], t0[1]); g.closePath();
      g.fillStyle = lg(.0, ty - .13, .06, ty, [0, rgb(mx(topA, P.s0, .3)), 1, rgb(topB)]); g.fill(); g.strokeStyle = rgb(warm, .9 * lit + .12); g.lineWidth = .0026; g.beginPath(); g.moveTo(.069, ty - .131); g.bezierCurveTo(.063, ty - .07, .060, ty - .02, t0[0], t0[1]); g.stroke();
      // the right wing carries green
      var bl = .5 + .5 * sin(time * 4.2); bl = reduced ? .8 : .28 + .72 * bl * bl; var gs = .034 + .02 * (1 - lit); g.globalCompositeOperation = 'lighter'; g.globalAlpha = bl; g.drawImage(spr.gG, l0[0] - gs + .004, l0[1] - gs, gs * 2, gs * 2); g.globalAlpha = bl * .25; g.drawImage(spr.gG, l0[0] - gs * 1.8, l0[1] - gs * 1.8, gs * 3.6, gs * 3.6);
      g.restore();
    }

    /* ---- outside parts; origin on the horizon below the window centre ---- */
    function airfield(s, P, wet, x0, x1, alpha, time, reduced) {
      var alt = max(0, num(s.alt, 0)), e = .9 + alt * .011, yb = U * 1.0, i; // y(z) = U*e/z
      function Y(z) { return U * e / z; }
      function off(z) { return dGround * U / z; }
      g.globalAlpha = alpha;
      var far = wet ? hx('#b7a184') : mx(P.haz, '#39406a', .45), near = wet ? hx('#4c5254') : mx(P.dep, '#10182c', .55);
      g.fillStyle = wet ? lg(0, 0, 0, U * .5, [0, rgb('#b09c80'), .12, rgb('#8c8778'), .4, rgb('#6b7072'), 1, rgb('#4a5056')]) : lg(0, 0, 0, U * .5, [0, rgb(mx(P.haz, P.dep, .55)), .1, rgb(mx(P.dep, '#1a2444', .4)), .5, rgb(near), 1, rgb('#0d1428')]); g.fillRect(x0, 0, x1 - x0, yb);
      var sinkRows = wet ? spr.subR : null, tr = wet ? spr.treeR : spr.treeD;
      if (alt > 8) [190, 120, 78, 54].forEach(function (z, k) { g.globalAlpha = alpha * ss(8, 120, alt) * (.45 + k * .16); var c = wet ? (k < 2 ? tr : sinkRows[k % 2]) : tr; tileS(c, off(z) + k * 130, Y(z), x0, x1, (.45 + k * .12)); });
      g.globalAlpha = alpha; tileS(tr, off(36), Y(36), x0, x1, 1);
      if (wet && alt > 8) tileS(sinkRows[0], off(24) + 80, Y(24), x0, x1, 1);
      var spd = num(s.speed, 0), onRamp = wet ? (s.phase === 'boarding' ? 1 : s.phase === 'taxi' ? 1 - ss(.62, 1, s.k) : 0) : 0;
      // wet pavement or grass
      if (wet) {
        g.fillStyle = lg(0, Y(9), 0, Y(1.9), [0, rgb('#c9ab7e', .75), .15, rgb('#8f8a7e', .85), .5, rgb('#6c7276', .9), 1, rgb('#515860', .95)]); g.globalAlpha = alpha * max(onRamp, 0); if (onRamp) g.fillRect(x0, Y(9), x1 - x0, yb);
        if (onRamp > .01) {
          var h = spr.ramp.hu * U, yy = Y(9);
          tileS(spr.ramp, off(9) - U * 1.10, yy, x0, x1);
          g.save(); g.translate(0, yy); g.scale(1, -1); g.globalAlpha = alpha * onRamp * .34; tileS(spr.ramp, off(9) - U * 1.10, 0, x0, x1); g.restore();
          g.globalAlpha = alpha * onRamp; // sheen and painted lines
          g.fillStyle = 'rgba(226,190,120,.35)'; for (i = 0; i < 2; i++) { var yl = Y(i ? 3.3 : 5.6); g.fillRect(x0, yl, x1 - x0, i ? 2.4 : 1.4); }
          for (i = 0; i < 26; i++) { var rz = 2.3 + (i * 7 % 26) / 26 * 6, rx = x0 + mod(off(rz) + i * 211.7, x1 - x0), ry = Y(rz); g.fillStyle = i % 3 ? 'rgba(245,225,190,.10)' : 'rgba(40,46,56,.14)'; g.beginPath(); g.ellipse(rx, ry, U * .5 / rz * (.5 + i % 4 * .35), U * .028 / rz * (1 + i % 3), 0, 0, 7); g.fill(); }
          if (!reduced) { g.strokeStyle = 'rgba(255,244,222,.22)'; g.lineWidth = .8; for (i = 0; i < 22; i++) { var f = mod(time * 1.1 + i * .37, 1), z2 = 2.4 + i % 11 * .55; g.globalAlpha = alpha * onRamp * (1 - f) * .8; g.beginPath(); g.ellipse(x0 + mod(i * 173.3 + off(z2) + Math.floor(time * 1.1 + i * .37) * 97, x1 - x0), Y(z2) + 4, f * U * .04 / z2 * 2, f * U * .012 / z2 * 2, 0, 0, 7); g.stroke(); } }
          g.globalAlpha = alpha * onRamp; var ye = Y(4.4); tileS(spr.equip, off(4.4) - U * .75, ye, x0, x1, .9);
          g.save(); g.translate(0, ye); g.scale(1, -.8); g.globalAlpha = alpha * onRamp * .28; tileS(spr.equip, off(4.4) - U * .75, 0, x0, x1, .9); g.restore();
        }
      }
      var rw = (1 - onRamp) * alpha; g.globalAlpha = rw;
      if (rw > .01) {
        // taxiway: a paler ribbon beyond the grass; runway shoulder closer in
        g.fillStyle = wet ? 'rgba(150,146,136,.75)' : rgb(mx(P.dep, P.s3, .28), .7); g.fillRect(x0, Y(9.5), x1 - x0, Y(7.6) - Y(9.5));
        g.fillStyle = wet ? lg(0, Y(3), 0, Y(1.9), [0, '#7f8080', 1, '#5a6066']) : lg(0, Y(3), 0, Y(1.9), [0, rgb(mx(P.dep, '#3b4062', .7)), 1, '#20263e']); g.fillRect(x0, Y(3.05), x1 - x0, yb);
        g.fillStyle = wet ? 'rgba(236,228,210,.75)' : 'rgba(226,214,220,.5)'; g.fillRect(x0, Y(2.75), x1 - x0, Y(2.66) - Y(2.75));
        if (Y(2.2) < U * .8) { for (i = -1; i < 14; i++) { var gz = 3.3 + i % 4 * .9, gx = x0 + mod(off(gz) + i * 157, x1 - x0); g.fillStyle = wet ? 'rgba(60,70,60,.28)' : 'rgba(10,16,34,.35)'; var gl = U * (.14 + (reduced ? 0 : spd * .9)); g.fillRect(gx - gl / 2, Y(gz), gl, 2.5); } }
        // lights
        var st = reduced ? 1 : 1 + spd * 13;
        function row(z, gap, sp, r, dy) { var o = off(z), p = gap * U / z, x = x0 + mod(o - x0, p) - p, y = Y(z) - dy * U / z; if (y > U * .75) return; g.globalCompositeOperation = 'lighter'; for (; x < x1 + p; x += p) { var R = r * U / z; g.globalAlpha = rw * (st > 2 ? .55 : .95); g.drawImage(sp, x - R * st, y - R, R * 2 * st, R * 2); if (wet || z < 3) { g.globalAlpha = rw * .2; g.drawImage(sp, x - R * st, y - R * .2, R * 2 * st, R * (wet ? 4 : 2)); } } g.globalCompositeOperation = 'source-over'; g.globalAlpha = rw; }
        row(8.8, 2.3, spr.gB, .16, .02); row(2.9, 2.6, spr.gW, .16, .1);
        if (!wet) row(22, 5.1, spr.gA, .3, .5);
      }
      g.globalAlpha = 1;
    }
    function reflection(P, x0, x1, sx, sunv) { // the sky again, upside down, for water
      g.fillStyle = lg(0, 0, 0, U * .56, [0, rgb(mx(P.s5, '#ffffff', .12)), .12, rgb(mx(P.s5, P.s4, .5)), .34, rgb(mx(P.s4, P.s3, .4)), .66, rgb(mx(mx(P.s3, P.s4, .3), '#ffffff', .06)), 1, rgb(mx(P.s3, P.s2, .55))]); g.fillRect(x0, -1, x1 - x0, U * 1.1);
      g.save(); g.globalCompositeOperation = 'lighter'; g.translate(sx, 0); g.scale(.42, 1); g.fillStyle = rg(0, U * .05, U * .6, [0, rgb(P.sun, .55), .4, rgb(P.s5, .25), 1, rgb(P.s5, 0)]); g.fillRect(-U * .6, 0, U * 1.2, U * .7); g.restore();
    }

    function draw(s, m) {
      if (!ready || !s) return;
      m = m || {}; s = Object.assign({ t: 0, p: 0, phase: 'boarding', k: 0, alt: 0, speed: 0, pitch: 0, rain: 0, sun: 0, cloud: 0, above: 0, deckOpen: 0, turb: 0, bank: 0, lights: 0, shade: 0, belt: false }, s);
      var time = num(m.time, s.t), dt = cl(num(m.dt, .016), 0, .1), reduced = !!m.reduced, ph = s.phase, k = num(s.k, 0); T = time;
      if (seeked) { sloshX = 0; castKey = ''; dAir = s.t * .06 + 2; dGnd = s.t * .03; dGround = ph === 'boarding' ? 0 : ph === 'taxi' ? k * .9 : s.t * 2.1; rainD = s.t * .02; beltA = s.belt ? 1 : 0; }
      // distance flown; air and ground at their own pace
      var close = 1 / (1 + s.alt / 260);
      dAir += dt * .075 * s.speed * (reduced ? .7 : 1); dGround += dt * s.speed * lerp(2.5, 15 * (reduced ? .5 : 1), close);
      var mk0 = ph === 'final' || ph === 'descent' && k > .4; dGnd += dt * s.speed * (mk0 ? lerp(.42, .30, ss(0, 1, k)) : .19);
      rainD += dt * Math.pow(s.speed, 2) * 3.2; jolt *= Math.exp(-dt * 3.2); beltA += ((s.belt ? 1 : 0) - beltA) * min(1, dt * 5);
      var turb = reduced ? 0 : s.turb, tgt = (sin(time * 6.1) + sin(time * 9.7)) * .05 * turb + sin(time * .9) * .004 * (reduced ? 0 : 1); sloshX += (tgt - sloshX) * min(1, dt * 8);

      var pre = /boarding|taxi|roll$|cloud/.test(ph) && ph !== 'rollout', S = since(s), P = palAt(s.sun);
      // repaint the clouds a little at a time as the sun goes down; the sky is only needed above, so the first tint is the breakthrough's
      var lsun = max(.09, s.sun), key = Math.round(lsun * 160), n = 0, i, l;
      for (i = 0; i < layers.length; i++) { l = layers[i]; if (l.key !== key && (n < 1 || seeked || l.key < 0 || abs(l.key - key) > 4)) { paintLayer(l, key / 160); l.key = key; n++; } }

      var bt = ph === 'climb' || s.above >= 1 ? S.bt : pre ? -1 : 99, bloom = bt < 0 ? 0 : ss(.1, 1.5, bt) * (1 - ss(1.5, 5.5, bt)), seaIn = !pre && ph !== 'final' && ph !== 'rollout';
      if (reduced) bloom *= .35;
      var sky = P; if (pre) { sky = Object.assign({}, P); for (var q in RAIN) sky[q] = RAIN[q]; }
      var late = ph === 'cloud' ? ss(.3, 1, k) : 0;

      /* frame of the world */
      var shx = sin(time * 11.3) * .5 + sin(time * 17.1) * .3, shy = sin(time * 9.2) * .5 + sin(time * 14.6) * .35 + sin(time * 5.3) * .4;
      var hy = cy + U * (.07 - s.bank * .0135 + (reduced ? 0 : (shy * turb * .008 + jolt * sin(time * 30) * .012))), tilt = -(s.pitch * .8 + (reduced ? 0 : shx * turb * .35)) * PI / 180;
      var rumble = reduced ? 0 : ph === 'roll' && s.alt <= 0 ? s.speed : ph === 'rollout' ? s.speed : 0; hy += sin(time * 41) * rumble * U * .0035;
      var x0 = X0 - U * .12, x1 = X1 + U * .12;
      g.setTransform(D, 0, 0, D, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.imageSmoothingQuality = 'medium';
      g.fillStyle = '#0c0a10'; g.fillRect(0, 0, W, H);
      g.save(); g.beginPath(); g.rect(cx + X0, cy - U / 2 - 2, X1 - X0, U + 4); g.clip();
      g.save(); g.translate(cx, hy); g.rotate(tilt);

      /* sky */
      var sx = U * .145, sy = -U * (.225 - .335 * s.sun);
      g.fillStyle = lg(0, -U * .66, 0, 0, [0, rgb(sky.s0), .30, rgb(sky.s1), .56, rgb(sky.s2), .77, rgb(sky.s3), .91, rgb(sky.s4), 1, rgb(sky.s5)]); g.fillRect(x0, -U * 1.1, x1 - x0, U * 2.1);
      if (pre) { // rain cloud, lit under its hem
        var wv = pre ? time * 4 : 0; g.globalAlpha = .35; for (i = 0; i < 5; i++) { var ww = U * (1.2 + i * .2), wx = x0 + mod(i * U * .47 + wv * (1 + i * .3), x1 - x0 + ww) - ww; g.drawImage(spr.wispG[i % 3], wx, -U * (.62 - i * .1), ww, U * (.34 - i * .03)); } g.globalAlpha = 1;
      } else {
        var sa = ss(.62, 1, s.sun); if (sa > 0) { g.fillStyle = '#fff3e6'; for (i = 0; i < stars.length; i++) { var st = stars[i], yy = -U * (.2 + .5 * st.y); g.globalAlpha = sa * (.35 + .65 * st.y) * (.65 + .3 * sin(time * 1.7 + st.p)) * ss(.2, .5, st.y + sa * .25); g.fillRect(st.x * U, yy, st.s * 1.5, st.s * 1.5); } g.globalAlpha = 1; }
        // sun and its air
        g.globalCompositeOperation = 'screen'; var ga = 1 - ss(.85, 1.05, s.sun) * .7, gy = min(sy, U * .02);
        g.fillStyle = rg(sx, gy, U * .62, [0, rgb(P.s5, .50 * ga), .25, rgb(P.s4, .24 * ga), .6, rgb(P.s3, .07 * ga), 1, rgb(P.s3, 0)]); g.fillRect(x0, -U * .7, x1 - x0, U * 1.1);
        if (sy < U * .05) { g.fillStyle = rg(sx, sy, U * .16, [0, rgb(P.sun, 1), .16, rgb(P.sun, .85), .3, rgb(mx(P.sun, P.s5, .4), .42), .6, rgb(P.s5, .12), 1, rgb(P.s5, 0)]); g.fillRect(sx - U * .2, sy - U * .2, U * .4, U * .4); g.globalCompositeOperation = 'source-over'; g.fillStyle = rgb(mx(P.sun, '#fffdf2', .85 - .3 * s.sun)); g.beginPath(); g.arc(sx, sy, U * (.026 + .012 * s.sun), 0, 7); g.fill(); }
        g.globalCompositeOperation = 'source-over';
        l = layers.filter(function (a) { return a.kind === 'cir'; })[0]; g.globalAlpha = lerp(.55, .85, ss(.3, .7, s.sun)) * (1 - ss(.9, 1.2, s.sun)); tile(l.c, l.tw * U, l.h * U, dAir * U * .06 + time * .12, -U * .655, x0, x1); g.globalAlpha = 1;
      }

      /* below the horizon */
      var gyMax = U * (.46 + s.bank * .0135) + U * .14;
      if (pre) airfield(s, P, true, x0, x1, 1, time, reduced);
      var yMax = min(U * .8, gyMax);
      if (!pre) {
        var dsc = ph === 'descent', fin = ph === 'final', roll = ph === 'rollout', open = s.deckOpen, marshA = fin ? 1 : dsc ? ss(.40, .60, k) : 0, afA = roll ? 1 : fin ? ss(.74, .90, k) : 0;
        var landH = mx(P.haz, P.s5, .3);
        if (open > 0 && afA < 1) {
          reflection(P, x0, x1, sx, s.sun);
          if (marshA < 1) ground(M.country, 14, cl(s.alt / 27000, .3, 1) * 1.0, dGnd, 1, x0, x1, yMax);
          if (marshA > 0) ground(M.marsh, 7, cl(s.alt / 4500, .16, 1.7), dGnd * 1, marshA, x0, x1, yMax);
          // dusk lies over the land, and distance turns to light
          g.fillStyle = lg(0, 0, 0, U * .5, [0, rgb(P.dep, .0),   .25, rgb(P.shd, .20), 1, rgb(P.shd, .12)]); g.fillRect(x0, 0, x1 - x0, yMax);
          g.fillStyle = lg(0, -2, 0, U * .34, [0, rgb(landH, 1), .05, rgb(landH, .88), .16, rgb(mx(landH, P.shd, .3), .6), .45, rgb(mx(landH, P.shd, .6), .24), 1, rgb(P.shd, 0)]); g.fillRect(x0, -1, x1 - x0, U * .36);
          lights(M.lc, 14, cl(s.alt / 27000, .3, 1), dGnd, s.lights * (1 - marshA), x0, x1, yMax, time); lights(M.lm, 7, cl(s.alt / 4500, .16, 1.7), dGnd, s.lights * marshA * (1 - ss(.2, .5, fin ? k : 0)), x0, x1, yMax, time);
        }
        if (fin && k < .95) river(s, P, k, x0, x1, sx, time);
        if (fin || dsc && k > .5 || roll) { g.globalAlpha = (dsc ? ss(.5, .8, k) : 1) * .9; g.fillStyle = lg(0, -U * .05, 0, U * .012, [0, rgb(P.s4, 0), .7, rgb(mx(P.s4, P.mid, .4), .35), 1, rgb(mx(P.haz, P.shd, .5), .6)]); g.fillRect(x0, -U * .05, x1 - x0, U * .062); g.globalAlpha = 1; }
        if (afA > 0) {
          airfield(s, P, false, x0, x1, afA, time, reduced);
          g.globalAlpha = afA; var e2 = .9 + s.alt * .011; // palms, and home
          var rem = roll ? .35 * S.roll * (.5 - (k - k * k * k + k * k * k * k / 2)) : .35 * S.roll * .5 + (1 - k) * 8, pz = 15 * (reduced ? .5 : 1);
          tileS(spr.palms, -rem * pz * U / 14 + U * .9, U * e2 / 14 + 1, x0, x1, .52);
          g.drawImage(spr.term, -U * .27 - rem * pz * U / 11, U * e2 / 11 - spr.term.hu * U * .78, spr.term.wu * U * .78, spr.term.hu * U * .78);
          g.globalAlpha = 1;
        }
        if (seaIn) {
          var cam = .50 + .50 * ss(9000, 25000, s.alt), big = 1 + (1 - cam) * 1.5, sol = dsc ? 0 : 1, up = dsc ? s.above : 1;
          var deckA = 1 - ss(.1, .75, open);
          if (deckA > 0) { g.globalAlpha = deckA; g.fillStyle = lg(0, -U * .004, 0, U * .5, [0, rgb(mx(P.haz, P.lit, .3)), .08, rgb(mx(P.haz, P.mid, .5)), .3, rgb(mx(P.mid, P.shd, .55)), 1, rgb(mx(P.shd, P.dep, .6))]); g.fillRect(x0, -1, x1 - x0, yMax + U * .2); g.globalAlpha = 1; }
          for (i = 0; i < layers.length; i++) {
            l = layers[i]; if (l.kind === 'cir') continue;
            var y = U * .60 * cam / l.z, h = l.h * U * (l.kind === 'sea' ? big : 1), al = 1, off = dAir * U / l.z * 1.0 + (l.off || 0) * U;
            if (l.kind === 'tow') { al = up * (1 - .3 * open); h *= lerp(1.15, .8, cam); y = U * .012; off = dAir * U * .022 + U * 1.40; }
            else if (l.kind === 'sea') { al = l.idx === 0 ? up : 1 - ss(.0 + l.idx * 0, .5, open * 1.25 - (8 - l.idx) * .085); if (dsc) al = l.idx === 0 ? up * .8 : 0; }
            else { al = ss(.06, .5, open) * up; y *= .86; if (al > .01 && open > .3) { g.globalAlpha = al * .30 * ss(.3, .7, open); g.globalCompositeOperation = 'multiply'; tile(l.sh || l.c, l.tw * U, h * .45, off, y * 1.75 + h * .1, x0, x1); g.globalCompositeOperation = 'source-over'; } }
            if (y - h * l.m.h / l.m.h * .6 > yMax || al <= .01) continue;
            g.globalAlpha = al; tile(l.c, l.tw * U, h, off, y - h * .60 * (l.kind === 'tow' ? 1.5 : 1), x0, x1);
            if (l.kind === 'sea' && (l.idx === 1 || l.idx === 3) && al > .2) { g.globalAlpha = al * (l.idx === 1 ? .6 : .34); g.fillStyle = lg(0, -U * .05, 0, U * .13, [0, rgb(P.haz, 0), .34, rgb(mx(P.haz, P.lit, .35), .95), 1, rgb(P.haz, 0)]); g.fillRect(x0, -U * .05, x1 - x0, U * .18); }
          }
          g.globalAlpha = 1;
          // gold lying along the tops beneath the sun
          var ra = (1 - ss(.45, .8, s.sun)) * (1 - .7 * open) ; if (ra > .01) { g.save(); g.globalCompositeOperation = 'overlay'; g.translate(sx, 0); g.scale(.62, 1); g.fillStyle = rg(0, U * .02, U * .55, [0, rgb('#ffc470', .55 * ra), .35, rgb('#ffa860', .32 * ra), 1, rgb('#ff9a50', 0)]); g.fillRect(-U, -U * .5, U * 2, U * 1.1); g.restore(); }
        }
        g.globalCompositeOperation = 'screen'; var wa = (1 - ss(.55, .95, s.sun)); g.fillStyle = rg(sx, min(sy, 0), U * .42, [0, rgb(P.s5, .34 * wa + .05), .3, rgb(P.s4, .13 * wa + .03), 1, rgb(P.s4, 0)]); g.fillRect(x0, -U * .6, x1 - x0, U * 1.1); g.globalCompositeOperation = 'source-over';
      }
      g.restore();

      /* wing, then whatever we are flying through */
      wing(s, P, pre ? 1 : 0, time, turb, reduced);
      var cloud = cl(s.cloud, 0, 1);
      if (cloud > 0 || bt >= 0 && bt < 4) {
        var lum = ph === 'cloud' ? late : 1, cT, cB, bx = cx + X0, bw = X1 - X0, by = cy - U / 2;
        if (ph === 'descent') { cT = mx(P.mid, P.s1, .3); cB = mx(P.shd, P.dep, .4); } else { cT = mx('#979fa6', '#fff0dc', lum); cB = mx('#7c858e', '#f6cba2', lum); if (bt >= 0) { cT = mx(cT, '#fff6df', .6 * ss(0, 1, bt)); cB = mx(cB, '#ffc488', ss(0, 1, bt)); } }
        var wo = ph === 'climb' ? ss(.08, .96, cloud) : ph === 'descent' ? ss(.0, 1, cloud) * .55 : ss(0, .9, cloud) * .985;
        if (wo > .002) {
          g.globalAlpha = wo; g.fillStyle = lg(bx, by, bx + bw * .25, by + U, [0, rgb(cT), .55, rgb(mx(cT, cB, .5)), 1, rgb(cB)]); g.fillRect(bx, by, bw, U);
          g.globalAlpha = 1; g.globalCompositeOperation = 'screen'; g.fillStyle = rg(cx + sx, cy - U * .05, U * .7, [0, rgb('#fff0cc', .75 * lum * wo), .5, rgb('#ffe0a8', .28 * lum * wo), 1, rgb('#ffe0a8', 0)]); g.fillRect(bx, by, bw, U); g.globalCompositeOperation = 'source-over';
        }
        // wisps, tearing past to the right
        var vw = reduced ? .25 : ph === 'cloud' ? 1.1 + k * 1.2 : bt >= 0 && bt < 4 ? 2.4 : .7, wt = time * vw;
        for (i = 0; i < wispsA.length; i++) {
          var w = wispsA[i], wa2 = ph === 'climb' ? ss(w.q * 2.2 + 2.2, w.q * 2.2 + .4, bt) : 0; wa2 = ph === 'climb' ? 1 - ss(.5 + w.q * 1.6, 1.4 + w.q * 2.4, bt) : min(1, cloud * 1.3);
          if (wa2 < .01) continue; var R = U * w.s * 1.25, span = bw + R * 2, xx = bx - R * 1.5 + mod(w.x * span + time * w.v * U * (reduced ? .12 : ph === 'descent' ? .5 : 1.35), span);
          var set = ph === 'climb' ? spr.wispY : ph === 'descent' ? spr.wispD : i % 3 === 0 ? spr.wispG : lum > .6 ? spr.wispY : spr.wispW; g.globalAlpha = wa2 * (ph === 'cloud' ? (i % 3 === 0 ? .42 * (1 - lum * .6) : .55) : lerp(i % 3 ? .55 : .17, .72, ss(0, .5, bt)));
          g.drawImage(set[w.k], xx, by - U * .25 + w.y * U * 1.05, R * 1.5, R * .62);
        }
        g.globalAlpha = 1;
      }
      if (bloom > .003) { g.globalCompositeOperation = 'screen'; g.fillStyle = rg(cx + sx, hy + sy, U * 1.05, [0, rgb('#fffaf0', .95 * bloom), .14, rgb('#ffe6a4', .85 * bloom), .45, rgb('#ffb64e', .62 * bloom), 1, rgb('#ff8f36', .42 * bloom)]); g.fillRect(cx + X0, cy - U / 2, X1 - X0, U); g.globalCompositeOperation = 'source-over'; }
      rainOn(s, time, reduced); var vg = 1 - .75 * max(bloom, cloud * (pre ? late : 1));
      // grain, against banding; then the pane itself
      g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .055; g.fillStyle = grainPat; g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect((cx + X0) * D | 0, (cy - U / 2) * D | 0, (X1 - X0) * D, U * D); g.restore();
      wins.forEach(function (w) {
        g.save(); g.translate(w.x, cy); g.scale(.72, 1); var v = g.createRadialGradient(0, 0, U * .30, 0, 0, U * .60); v.addColorStop(0, 'rgba(30,18,30,0)'); v.addColorStop(.5, 'rgba(30,18,30,' + (.05 * vg) + ')'); v.addColorStop(1, 'rgba(30,18,30,' + (.34 * vg) + ')'); g.fillStyle = v; g.fillRect(-hw * 1.45, -U / 2, hw * 2.9, U); g.restore();
        g.fillStyle = lg(w.x - hw, cy - U * .5, w.x + hw * .3, cy + U * .1, [0, 'rgba(255,244,226,.07)', .42, 'rgba(255,244,226,.025)', .425, 'rgba(255,244,226,0)', .6, 'rgba(255,244,226,0)', .605, 'rgba(255,244,226,.02)', 1, 'rgba(255,244,226,0)']); g.fillRect(w.x - hw, cy - U / 2, hw * 2, U);
        var hyb = cy + U * .452; g.fillStyle = 'rgba(255,240,220,.14)'; g.beginPath(); g.arc(w.x, hyb, U * .0085, 0, 7); g.fill(); g.fillStyle = 'rgba(20,16,24,.75)'; g.beginPath(); g.arc(w.x, hyb, U * .0048, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,245,230,.5)'; g.lineWidth = .8; g.beginPath(); g.arc(w.x, hyb, U * .0085, .4, 2.6); g.stroke();
      });
      /* shade */
      var shade = cl(num(s.shade, 0), 0, 1), into = ph === 'climb' ? ss(0, 1.5, bt) : 1, castC = pre ? mx(RAIN.cst, '#f2dcb4', late) : mx('#f2dcb4', P.cst, into), bright = pre ? lerp(.34, .75, late) : lerp(.64, (1 - ss(.5, 1, s.sun)) * .72 + .28, into); if (ph === 'roll') bright *= .9;
      if (shade > .002) {
        var yb2 = cy - U / 2 + U * shade * 1.002, xs = cx - hw * 1.05, sH = U * 1.06; g.drawImage(shadeSp, xs, yb2 - sH, hw * 2.1, sH);
        g.fillStyle = 'rgba(22,16,22,' + (.62 - .10 * bright) + ')'; g.fillRect(xs, yb2 - sH, hw * 2.1, sH);
        g.globalCompositeOperation = 'lighter'; var tq = .11 * bright; g.fillStyle = rgb(castC, tq); g.fillRect(xs, yb2 - sH, hw * 2.1, sH);
        if (!pre) { g.fillStyle = rg(cx + sx, hy + min(sy, 0), U * .5, [0, rgb(P.s5, .30 * bright), .4, rgb(P.s4, .12 * bright), 1, rgb(P.s4, 0)]); g.fillRect(xs, yb2 - sH, hw * 2.1, sH); }
        g.fillStyle = lg(0, yb2 - U * .05, 0, yb2, [0, rgb(castC, 0), 1, rgb(castC, .38 * bright)]); g.fillRect(xs, yb2 - U * .05, hw * 2.1, U * .05); // light sneaking round the edges
        g.globalAlpha = 1; g.strokeStyle = rgb(castC, .22 * bright); for (i = 0; i < 4; i++) { g.lineWidth = U * (.006 + i * .010); g.save(); g.beginPath(); g.rect(xs, cy - U / 2 - 4, hw * 2.1, yb2 - cy + U / 2 + 4); g.clip(); supPath(g, cx, cy, hw, U / 2, 3.1); g.stroke(); g.restore(); }
        g.globalCompositeOperation = 'source-over'; if (yb2 < cy + U / 2) { g.fillStyle = lg(0, yb2, 0, yb2 + U * .02, [0, 'rgba(10,8,14,.35)', 1, 'rgba(10,8,14,0)']); g.fillRect(xs, yb2, hw * 2.1, U * .02); }
      }
      g.restore();

      /* cabin */
      g.imageSmoothingQuality = 'low'; g.drawImage(cab, 0, 0, W, H);
      var openL = 1 - shade * .86, dark = cl((pre ? lerp(.10, .26, ss(0, 1, s.p * 5)) : ss(.4, 1, s.sun) * .30 + .10) + shade * .20 - bloom * .1, 0, .75); if (ph === 'cloud') dark = .24 - .12 * late;
      if (ph === 'rollout') dark -= .1 * k;
      var cA = cl(bright * openL * (1 + .55 * bloom) * (pre ? .85 : 1), 0, 1.5);
      // sunlight that has come in
      var patch = pre || roll || fin ? 0 : (bt >= 0 ? ss(.8, 3.5, bt) : 0) * (1 - ss(.42, .66, s.sun)) * openL;
      g.globalAlpha = dark; g.drawImage(maskB, 0, 0, W, H); g.globalAlpha = 1;
      var ck = castC.map(function (v) { return Math.round(v / 3); }).join(); if (ck !== castKey) { castKey = ck; var ct = castT.g; ct.globalCompositeOperation = 'source-over'; ct.clearRect(0, 0, castT.width, castT.height); ct.drawImage(castM, 0, 0); ct.globalCompositeOperation = 'source-in'; ct.fillStyle = rgb(castC); ct.fillRect(0, 0, castT.width, castT.height); }
      g.globalCompositeOperation = 'lighter'; g.globalAlpha = min(1, cA); g.drawImage(castT, 0, 0, W, H); if (cA > 1) { g.globalAlpha = cA - 1; g.drawImage(castT, 0, 0, W, H); }
      if (patch > .01 && (phone || W >= 980)) {
        var pw = U * .36, phh = U * .60, px = (phone ? cx - hw - U * .30 : cx - hw - U * .50) + s.bank * U * .010 + (reduced ? 0 : sin(time * .31) * 2 + shx * turb * 3), py = cy - U * .12 + s.sun * U * .12 - s.bank * U * .016 + (reduced ? 0 : shy * turb * 4);
        g.save(); g.beginPath(); if (phone) { g.rect(0, cy + U * .59, W, tray.y - cy - U * .59); px = cx - U * .12 + s.bank * U * .01; py = cy + U * .80 - s.bank * U * .008; phh = U * .24; pw = U * .34; } else g.rect(0, 0, cx - hw - U * .088, H); g.clip(); g.globalAlpha = patch * .30; g.transform(1, .13, -.22, 1, px, py); g.drawImage(patchT(mx(castC, P.s5, .6)), -pw / 2, -phh / 2, pw, phh); g.restore();
        g.globalAlpha = 1;
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      // props, dimmed with the room
      var sy0 = spr.propsY * D | 0; g.drawImage(spr.props, 0, sy0, W * D, H * D - sy0, 0, sy0 / D, W, H - sy0 / D);
      g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(tray.x1, tray.y, tray.x1 * .7, [0, rgb(castC, .13 * cA), 1, rgb(castC, 0)]); g.save(); g.beginPath(); poly(g, [0, tray.y, tray.x1 - 34, tray.y, tray.x1 - 2, tray.y + 32, 0, tray.y + 34]); g.clip(); g.fillRect(0, tray.y, tray.x1, 36); g.restore(); g.globalCompositeOperation = 'source-over';
      glass(s, P, castC, cl(cA, 0, 1), turb, time);
      if (beltA > .01) belt(beltA);
      g.globalAlpha = 1; seeked = false; last = s;
    }
    var pT = null, pK = '';
    function patchT(c) { var k2 = c.map(function (v) { return v >> 2; }).join(); if (k2 !== pK) { pK = k2; pT = tinted(patchSp, c); } return pT; }
    function belt(a) {
      var x = sign.x, y = sign.y; g.save(); g.translate(x, y); g.globalCompositeOperation = 'lighter'; g.fillStyle = rg(0, 0, 46, [0, rgb('#ffb560', .20 * a), 1, rgb('#ffb560', 0)]); g.fillRect(-46, -46, 92, 92); g.globalCompositeOperation = 'source-over';
      rr(g, -17, -11, 34, 22, 6); g.fillStyle = 'rgba(20,14,14,.6)'; g.fill(); g.globalAlpha = a; g.strokeStyle = '#ffc27a'; g.lineWidth = 1.6; g.lineCap = 'round';
      g.beginPath(); g.moveTo(-11, 2); g.quadraticCurveTo(-7, 4, -3.5, 2.5); g.moveTo(11, 2); g.quadraticCurveTo(7, 4, 4.5, 2.5); g.stroke(); rr(g, -3.5, -.5, 7.5, 6, 1.4); g.stroke(); g.beginPath(); g.arc(0, -5.6, 2, 0, 7); g.moveTo(-5.5, .2); g.quadraticCurveTo(-4.5, -2.6, 0, -2.6); g.quadraticCurveTo(4.5, -2.6, 5.5, .2); g.stroke(); g.restore();
    }
    function river(s, P, k, x0, x1, sx, time) { // the Savannah, the bridge, the city
      var a = ss(.02, .16, k) * (1 - ss(.80, .93, k)); if (a <= 0) return;
      var e = lerp(1.0, .42, ss(0, .75, k)), yF = U * .030 * lerp(1.2, .8, k), yN = U * .25 * e + U * .05, i, x;
      g.globalAlpha = a; var bk = function (x, yb, amp, f) { return yb + (noise((x - dGnd * U * .10) / U * f + 40, yb * .3) - .5) * amp; };
      g.save(); g.beginPath(); g.moveTo(x0, yF); g.lineTo(x1, yF); for (x = x1; x >= x0; x -= U * .012) g.lineTo(x, bk(x, yN, U * .07, 60)); g.closePath(); g.fillStyle = lg(0, yF, 0, yN, [0, rgb(mx(P.s5, P.s4, .4)), .25, rgb(mx(P.s4, P.s3, .5)), .65, rgb(mx(P.s3, P.s2, .55)), 1, rgb(mx(P.s2, P.s1, .6))]); g.fill(); g.clip();
      g.globalCompositeOperation = 'lighter'; g.save(); g.translate(sx, yF); g.scale(.4, 1); g.fillStyle = rg(0, 0, U * .4, [0, rgb(P.sun, .5), 1, rgb(P.s5, 0)]); g.fillRect(-U, 0, U * 2, U * .5); g.restore(); g.globalCompositeOperation = 'source-over';
      // bridge reflected, broken into ripples
      var bw = spr.bridge.wu * U * .66, bh = spr.bridge.hu * U * .66, bx = lerp(-1.15, .78, ss(-.1, 1.05, k * .9 + .02) ) * U - bw * .18, byy = U * .078 * lerp(1.1, .85, k) + U * .012;
      g.save(); g.translate(0, byy); g.scale(1, -.75); for (i = 0; i < 2; i++) { g.globalAlpha = a * .17; g.drawImage(spr.bridge, bx + sin(time * 1.1 + i * 3) * 1.2, -bh + i * 3, bw, bh); } g.restore();
      for (i = 0; i < 70; i++) { var t = (i * .618) % 1, yy = lerp(yF, yN, t * t), ww = U * (.015 + t * .09); x = x0 + mod(i * 137.7 + dGnd * U * (.05 + t * .25), x1 - x0); g.globalAlpha = a * (.10 + .10 * sin(time * 1.3 + i)); g.fillStyle = i % 3 ? rgb(P.s2, 1) : rgb(P.s5, 1); g.fillRect(x, yy, ww, .7 + t * .9); }
      g.restore();
      g.globalAlpha = a; tileS(spr.front, dGnd * U * .045 + U * .2 + k * U * .55, yF + 1, x0, x1, .8);
      g.save(); g.translate(0, yF); g.scale(1, -.55); g.globalAlpha = a * .25; tileS(spr.front, dGnd * U * .045 + U * .2 + k * U * .55, 0, x0, x1, .8); g.restore();
      g.globalAlpha = a; g.drawImage(spr.bridge, bx, byy - bh, bw, bh);
      // dark marsh bank, near side
      g.beginPath(); g.moveTo(x1, yN + U * .05); for (x = x1; x >= x0; x -= U * .012) g.lineTo(x, bk(x, yN, U * .07, 60) - 1); g.lineTo(x0, yN + U * .05); g.strokeStyle = rgb(mx(P.dep, '#191a2c', .6), .9); g.lineWidth = 5; g.stroke();
      g.globalAlpha = 1;
    }
    function rainOn(s, time, reduced) {
      var amt = cl(s.rain, 0, 1); if (amt <= .01) return; var sp = reduced ? 0 : s.speed, stretch = 1 + sp * 24, ang = -Math.min(1, sp * 6) * 0 + (1 - min(1, sp * 5)) * PI / 2;
      wins.forEach(function (w, wi) {
        if (w.x - hw > W) return;
        for (var i = 0; i < drops.length; i++) {
          var d = drops[i], run = d.f > .86, fall = run && !reduced ? time * (.03 + d.f * .03) * (1 - min(1, sp * 4)) : 0; if (d.f * 1.02 > amt * 1.6) continue;
          var wob = run ? sin(d.v * 40 + time * .9 + d.p) * .006 : 0, x = w.x - hw * 1.1 + mod(d.u + wi * .37 + rainD * (.25 + d.s * .16) + wob, 1) * hw * 2.2, y = cy - U * .53 + mod(d.v + wi * .2 + fall + rainD * .05, 1) * U * 1.06, r = d.s * U / 640 * 1.25;
          g.globalAlpha = min(1, amt) * (sp > .12 ? .42 : .9);
          if (sp > .04) { g.save(); g.translate(x, y); g.rotate((.35 * (1 - min(1, sp * 3)))); g.drawImage(spr.drop, -r * stretch, -r * .5, r * 2 * stretch, r * 1.0); g.restore(); }
          else { if (run) { g.globalAlpha *= .22; g.fillStyle = lg(0, y - U * .12, 0, y, [0, 'rgba(255,244,220,0)', 1, 'rgba(255,244,220,.8)']); g.fillRect(x - r * .35, y - U * .12, r * .7, U * .12); g.globalAlpha = .95 * amt; } g.drawImage(spr.drop, x - r, y - r * (run ? 1.4 : 1.1), r * 2, r * (run ? 2.8 : 2.2)); }
        }
      });
      g.globalAlpha = 1;
    }

    return {
      resize: function (w, h, dpr, inset) {
        W = max(1, w || canvas.clientWidth || 800); H = max(1, h || canvas.clientHeight || 600); D = cl(dpr || 1, 1, 2); UH = max(200, H - (inset || 0));
        canvas.width = Math.round(W * D); canvas.height = Math.round(H * D);
        if (!M.sea) buildMasters();
        layout(); buildStrips(); buildLayers(); buildCabin(); ready = true; if (last) draw(last, { time: T, dt: 0 });
      },
      draw: draw,
      event: function (n) { if (n === 'touchdown') jolt = 1; else if (n === 'gear') jolt = .22; },
      seek: function (s) { seeked = true; jolt = 0; if (s) draw(Object.assign({}, last ? { shade: last.shade } : null, s), { time: T, dt: 0 }); },
      shadeRect: function () { return { x: cx - hw, y: cy - U / 2, w: hw * 2, h: U }; }
    };
  };
})();
