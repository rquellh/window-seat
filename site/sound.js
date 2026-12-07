/* Window Seat: recorded lofi (music.js) and a synthesised aeroplane, mixed by the flight. If the recordings cannot load, a generated score plays. Plain Web Audio. */
(function () {
  'use strict';
  var WS = window.WS = window.WS || {};

  // ---------------------------------------------------------------- constants
  var BPM = 74, BEAT = 60 / BPM, S16 = BEAT / 4, SWING = 0.58, TAU = Math.PI * 2, MAX_VOICES = 64;
  var PHASES = ['boarding', 'taxi', 'roll', 'cloud', 'climb', 'cruise', 'turbulence', 'cruise2', 'descent', 'final', 'rollout'];

  // b = bass note, v = Rhodes voicings, avoid = melody pitch classes to step around
  var C = {
    D:  { b: 38, v: [[57, 61, 64, 66], [61, 64, 66, 69]] },             // Dmaj9
    B:  { b: 35, v: [[57, 62, 64, 66], [54, 57, 62, 64]] },             // Bm11
    B9: { b: 35, v: [[57, 61, 62, 66], [54, 57, 61, 62]] },             // Bm9
    G:  { b: 43, v: [[54, 57, 59, 62], [57, 59, 62, 66]] },             // Gmaj9
    A:  { b: 45, v: [[55, 59, 62, 66], [57, 62, 64, 67]] },             // A13sus
    Fs: { b: 42, v: [[52, 57, 59, 64], [57, 59, 64, 66]] },             // F#m11
    E:  { b: 40, v: [[55, 59, 62, 66], [54, 55, 59, 62]] },             // Em9
    DF: { b: 42, v: [[57, 59, 62, 66], [57, 62, 64, 69]] },             // D6/F#
    g:  { b: 43, v: [[58, 62, 64, 69], [57, 58, 62, 64]], avoid: [6, 11] } // Gm6/9, the sunset ache
  };
  // Nothing before the breakthrough may rest on D: that chord belongs to the drop.
  var CABIN = ['G', 'A', 'Fs', 'B'], HOME = ['D', 'B', 'G', 'A'], CODA = ['G', 'DF', 'E', 'A'];
  var GOLD = [
    ['G', 'A', 'Fs', 'B'], ['D', 'Fs', 'G', 'A', 'B9', 'Fs', 'E', 'A'], ['B9', 'E', 'G', 'DF'], ['G', 'DF', 'E', 'D', 'G', 'DF', 'g', 'A']
  ];
  var DUSK = [
    ['E', 'A', 'D', 'B'], ['G', 'g', 'DF', 'B9'], ['G', 'DF', 'E', 'D', 'G', 'DF', 'g', 'A'], ['B9', 'G', 'D', 'Fs', 'B9', 'G', 'E', 'A']
  ];
  // The motif, four bars of it: [step, note, length]. Up a fourth, then up further; it only comes to rest at the gate.
  var MOTIF = [[0, 74, 3], [3, 76, 3], [6, 81, 6], [12, 78, 4], [16, 76, 14], [32, 74, 3], [35, 76, 3], [38, 83, 6], [44, 81, 4], [48, 78, 14]];
  var SCALE = [];
  for (var m0 = 62; m0 <= 90; m0++) if ([2, 4, 6, 9, 11].indexOf(m0 % 12) >= 0) SCALE.push(m0);
  var CELLS = [[2, 4, 7, 10, 16], [6, 8, 11, 14, 18], [0, 3, 6, 12, 22], [10, 12, 14, 16, 22], [4, 7, 12, 20], [3, 6, 8, 16, 19]];
  var WALKS = [[1, 1, -1, -2, 1], [2, -1, -1, -1, 2], [-1, -1, 2, 1, -2], [1, 2, -1, -2, -1], [-2, 1, 1, 1, -1]];
  // comping: [step, length, velocity, top notes only]
  var COMP = [[[0, 9, .8], [10, 5, .55]], [[0, 6, .8], [7, 8, .6]], [[0, 5, .78], [6, 2, .4, 1], [11, 5, .55]], [[2, 7, .7], [10, 6, .5, 1]], [[0, 15, .75]]];
  var COMP_SOFT = [[[0, 15, .62]], [[0, 9, .62], [11, 4, .32, 1]], [[2, 13, .56]], [[0, 7, .6], [8, 8, .4, 1]]];
  // bass: [step, kind, length, velocity]
  var BASS = [
    [[0, 'R', 6, .9], [7, 'R', 2, .45], [10, 'F', 4, .65]], [[0, 'R', 8, .9], [10, 'O', 3, .55], [14, 'A', 2, .55]],
    [[0, 'R', 5, .9], [6, 'R', 3, .55], [11, 'F', 3, .6], [15, 'A', 1, .5]], [[0, 'R', 11, .9], [14, 'A', 2, .5]]
  ];
  var KICKS = [[[0, 1], [10, .75]], [[0, 1], [7, .45], [10, .8]], [[0, 1], [3, .4], [10, .75]], [[0, 1], [6, .55], [11, .6]]];

  // ------------------------------------------------------------------ helpers
  function num(v, d) { v = v == null ? NaN : +v; return isFinite(v) ? v : d; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function mix(a, b, k) { return a + (b - a) * k; }
  function smooth(k) { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); }
  function hz(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function stepOffset(s) { return s * S16 + (s % 2 ? (SWING - .5) * 2 * S16 : 0); }
  function clean(s) {                    // a flight state with every field we use present and sane
    s = s || {};
    var ph = PHASES.indexOf(s.phase) < 0 ? 'boarding' : s.phase, o = { phase: ph, i: PHASES.indexOf(ph) };
    o.t = Math.max(0, num(s.t, 0)); o.sky = num(s.sky, -1e6);
    o.k = clamp(num(s.k, 0), 0, 1); o.alt = Math.max(0, num(s.alt, 0));
    ['speed', 'engine', 'rain', 'sun', 'music', 'cloud', 'turb', 'shade'].forEach(function (n) { o[n] = clamp(num(s[n], n === 'music' ? .3 : n === 'engine' ? .12 : 0), 0, 1); });
    return o;
  }

  // ------------------------------------------------------------------- engine
  // Works on any BaseAudioContext: call pump(horizon) often; it schedules from ctx.currentTime.
  function Engine(ctx, opts) {
    opts = opts || {};
    var R = rngFrom(opts.seed != null ? opts.seed : (Math.random() * 4e9));
    var SR = ctx.sampleRate, t0 = ctx.currentTime + .15, nextStep = 0, reg = [], stats = { dropped: 0, maxVoices: 0 };
    var st = clean(opts.state), mode = '', sinceDrop = 99;
    function rr(a, b) { return a + (b - a) * R(); }
    function pick(a) { return a[Math.floor(R() * a.length) % a.length]; }

    // ---- node helpers
    function gain(v, to) { var n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }
    function filt(type, f, q, to, db) {
      var n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f;
      n.Q.value = q == null ? .7 : q; if (db != null) n.gain.value = db; if (to) n.connect(to); return n;
    }
    function panner(p, to) {
      var n = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
      if (n.pan) n.pan.value = clamp(p, -1, 1);
      if (to) n.connect(to); return n;
    }
    function shaper(fn, to, over) {
      var n = ctx.createWaveShaper(), c = new Float32Array(2049);
      for (var i = 0; i < 2049; i++) c[i] = fn(i / 1024 - 1);
      n.curve = c; if (over) n.oversample = over; if (to) n.connect(to); return n;
    }
    function comp(thr, ratio, att, rel, knee, to) {
      var n = ctx.createDynamicsCompressor();
      n.threshold.value = thr; n.ratio.value = ratio; n.attack.value = att; n.release.value = rel; n.knee.value = knee;
      if (to) n.connect(to); return n;
    }
    function delay(t, to) { var n = ctx.createDelay(1.5); n.delayTime.value = t; if (to) n.connect(to); return n; }
    function lfo(f, depth, param) { var o = ctx.createOscillator(), g = gain(depth, param); o.frequency.value = f; o.connect(g); o.start(); return g; }
    function mono(n) { n.channelCount = 1; n.channelCountMode = 'explicit'; return n; }
    function buffer(ch, sec, fill) {
      var n = Math.floor(sec * SR), b = ctx.createBuffer(ch, n, SR);
      for (var c = 0; c < ch; c++) fill(b.getChannelData(c), n, c);
      return b;
    }
    function loop(buf, to) { var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(to); s.start(0, R() * buf.duration * .5); return s; }
    function cut(buf, sec) {             // crossfade the tail into the head so loops do not tick
      var n = buf.length, x = Math.floor(sec * SR), out = ctx.createBuffer(buf.numberOfChannels, n - x, SR);
      for (var c = 0; c < buf.numberOfChannels; c++) {
        var d = buf.getChannelData(c);
        for (var i = 0; i < x; i++) { var k = i / x; d[i] = d[i] * Math.sqrt(k) + d[n - x + i] * Math.sqrt(1 - k); }
        out.getChannelData(c).set(d.subarray(0, n - x));
      }
      return out;
    }
    function drop_(nodes) { nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }
    // Register a voice: sources sharing a stop time; everything disconnects when the last one ends.
    function voice(srcs, nodes, end, keep) {
      var left = srcs.length, rec = { s: srcs, end: end, keep: keep };
      reg.push(rec); if (reg.length > stats.maxVoices) stats.maxVoices = reg.length;
      srcs.forEach(function (s) {
        s.stop(end);
        s.onended = function () {
          if (--left) return;
          var i = reg.indexOf(rec); if (i >= 0) reg.splice(i, 1);
          drop_(srcs.concat(nodes));
        };
      });
    }
    function kill(t, all) {              // callers have faded these to silence first
      reg.forEach(function (r) { if ((all || !r.keep) && r.end > t) { r.end = t; r.s.forEach(function (s) { try { s.stop(t); } catch (e) {} }); } });
    }
    function room(pri) {                 // 0 = ornament, 1 = melody, 2 = essential
      if (reg.length < MAX_VOICES - (2 - pri) * 12) return true;
      stats.dropped++; return false;
    }

    // ---- master: sum > glue > limiter > soft ceiling > end fade > seek and pause fade
    var fade = gain(0, ctx.destination);
    fade.gain.setValueAtTime(0, ctx.currentTime); fade.gain.linearRampToValueAtTime(1, ctx.currentTime + .4);
    var endG = gain(1, fade);
    var ceiling = shaper(function (x) {
      var a = Math.abs(x), k = .72, y = a < k ? a : k + (.94 - k) * Math.tanh((a - k) / (.94 - k));
      return x < 0 ? -y : y;
    }, endG);
    var limiter = comp(-5, 20, .002, .12, 2, ceiling), trim = gain(.55, limiter), dcCut = filt('highpass', 28, .6, trim);
    var sum = comp(-18, 1.8, .03, .3, 10, dcCut);

    // ---- buses. Music is either the little cabin speaker or the whole sky; "score" is heard, not played in the cabin.
    var musicLevel = gain(1, sum), cabinLevel = gain(1, sum);
    var musGate = gain(1, musicLevel), duck = gain(1, musGate);
    var shadeLP = filt('lowpass', 15000, .5, duck), fullG = gain(0), score = gain(1, shadeLP);
    // full music is widened: each side gives up a little of the other (bass is mono, so it is untouched)
    var wIn = ctx.createChannelSplitter(2), wOut = ctx.createChannelMerger(2); fullG.channelCount = 2; fullG.channelCountMode = 'explicit';
    fullG.connect(wIn); wOut.connect(shadeLP);
    [0, 1].forEach(function (c) { var a = gain(1.45), b = gain(-.45); wIn.connect(a, c); wIn.connect(b, c); a.connect(wOut, 0, c); b.connect(wOut, 0, 1 - c); });
    var spkG = gain(0, duck), spkBite = shaper(function (x) { return Math.tanh(2.2 * x) / 1.6; }, spkG, '2x');
    var spkPeak = filt('peaking', 1150, 1, spkBite, 5), spkLP = filt('lowpass', 2300, .8, filt('lowpass', 2700, .7, spkPeak));
    var spkIn = mono(filt('highpass', 360, .8, filt('highpass', 300, .7, spkLP)));
    var mOut = gain(1, fullG); mOut.connect(spkIn);
    // outside the cabin wall, through the shade; inside (chimes, ice, captain) is not
    var cabinGate = gain(1, cabinLevel), hush = gain(1, cabinGate), wall2 = filt('lowpass', 14000, .5, hush), wall = filt('lowpass', 14000, .5, wall2);
    var inside = gain(1, cabinLevel);

    // the recorded radio: wow in turbulence, thin on the ground, muffled in the cloud, wide open above it
    var radio = opts.music || null, trkG = gain(.7, shadeLP), trkLP = filt('lowpass', 6500, .5, trkG), trkHP = filt('highpass', 60, .6, trkLP);
    var trkIn = delay(.03, trkHP), trkWow = lfo(.6, 0, trkIn.delayTime), cur = null;
    function spot() { return WS.music.where(st.t, st.sky); }
    function recorded() { return !!radio && radio.get(spot().i) !== false; }   // false = would not load; the generated score steps in
    function trackStop(t, tc) {
      if (!cur) return;
      var c = cur; cur = null;
      c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, tc);
      c.s.onended = function () { drop_([c.s, c.g]); }; c.s.stop(t + tc * 6);
    }
    function trackPlay(i, buf, t, off, tc) {
      var s = ctx.createBufferSource(), g = gain(0, trkIn);
      trackStop(t, Math.max(tc, .02)); s.buffer = buf; s.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(radio.list[i].gain, t, tc); s.start(t, off); cur = { i: i, s: s, g: g };
    }
    function radioPump() {
      if (!radio || done) return;
      var p = spot(), now = ctx.currentTime, b;
      b = radio.get(p.i); if (p.i === 0 || p.off > radio.list[p.i].dur - 45) radio.get((p.i + 1) % radio.list.length);
      if (cur && cur.i === p.i) return;
      if (b && now > dropAt + 1) trackPlay(p.i, b, now + .04, p.off + .04, p.off < 1 ? .05 : .5);
    }

    // tape: saturation > wow and flutter > tone
    var tapeTone = filt('lowpass', 7000, .5, mOut), tapeShelf = filt('highshelf', 3500, .7, tapeTone, 4), tapeWarm = filt('peaking', 290, .7, tapeShelf, 0);
    var tape = delay(.026, tapeWarm);
    var wow1 = lfo(.47, .00075, tape.delayTime), wow2 = lfo(.83, .0002, tape.delayTime), flut = lfo(6.1, .000035, tape.delayTime);
    lfo(.19, .0009, tape.delayTime);
    var sat = shaper(function (x) { return Math.tanh(1.35 * x + .06) / 1.25 - .0479; }, tape, '2x');
    var duckEq = filt('peaking', 1250, .55, sat, 0);   // opens the mids for the captain; bass and drums skip it

    // ---- reverbs: dark room, long bright hall, small cabin
    function ir(sec, decay, b0, b1, pre) {
      return buffer(2, sec, function (d, n) {
        var lp = 0, p = Math.floor(pre * SR);
        for (var i = p; i < n; i++) {
          var t = (i - p) / SR;
          lp += (b1 + (b0 - b1) * Math.exp(-t * 1.6)) * ((R() * 2 - 1) - lp);
          d[i] = lp * Math.exp(-t * decay) * Math.min(1, (i - p) / (.01 * SR)) * Math.min(1, (n - i) / (.2 * SR));
        }
      });
    }
    function conv(b) { var c = ctx.createConvolver(); c.buffer = b; return c; }
    var verb = conv(ir(2.4, 2.6, .5, .05, .012)), verbHP = filt('highpass', 220, .6, verb); verb.connect(gain(.85, duckEq));
    var hall = conv(ir(5, 1.15, .85, .22, .025)), hallHP = filt('highpass', 300, .6, hall), hallOut = gain(.9, score); hall.connect(hallOut);
    var hallIn = gain(0, hallHP);        // shut while the music is only a cabin speaker
    var cab = conv(ir(.7, 8, .5, .15, .004)), cabHP = filt('highpass', 250, .6, cab); cab.connect(gain(.8, inside));
    var echoIn = gain(1), eL = delay(S16 * 3), eLP = filt('lowpass', 1900, .5), eHP = filt('highpass', 350, .5), eFb = gain(.34);
    echoIn.connect(eL); eL.connect(eLP); eLP.connect(eHP); eHP.connect(eFb); eFb.connect(eL);
    eHP.connect(panner(-.5, duckEq)); var eR = delay(.021, panner(.55, duckEq)); eHP.connect(eR); eHP.connect(gain(.3, verbHP));

    // ---- instrument buses
    var pump_ = gain(1, duckEq);
    var rhPan = panner(0, pump_); if (rhPan.pan) lfo(BPM / 60 * 2, .22, rhPan.pan);
    var rhTrem = gain(.92, rhPan); lfo(BPM / 60 * 2, .05, rhTrem.gain);
    var rhTone = filt('lowpass', 2600, .4, rhTrem), rhLow = filt('peaking', 260, .8, rhTone, -4);
    var rhBark = shaper(function (x) { return Math.tanh(1.6 * x + .12 * x * x) / 1.45; }, rhLow, '2x'), rhodes = gain(1, rhBark);
    var chL = delay(.013), chR = delay(.017); lfo(.63, .0016, chL.delayTime); lfo(.51, .0019, chR.delayTime);
    rhTone.connect(chL); rhTone.connect(chR);
    var chG = gain(.75, pump_); chL.connect(panner(-.85, chG)); chR.connect(panner(.85, chG));
    rhTone.connect(gain(.2, verbHP)); rhTone.connect(gain(.05, hallIn));
    var pads = filt('lowpass', 1300, .4, pump_); pads.connect(gain(.3, verbHP)); pads.connect(gain(.3, hallIn));
    var melody = gain(1.65, duckEq);
    var bassOut = gain(1, sat), bassBus = filt('lowpass', 1100, .5, bassOut);
    var drumOut = gain(1, sat), drumLP = filt('lowpass', 12000, .6, drumOut);
    var drums = gain(1, shaper(function (x) { return Math.tanh(1.8 * x) / 1.6; }, drumLP, '2x')); drumLP.connect(gain(.09, verbHP));

    // ---- noise beds
    var noise = buffer(1, 2, function (d, n) { for (var i = 0; i < n; i++) d[i] = R() * 2 - 1; });
    function pinkFill(d, n, a) {
      var b0 = 0, b1 = 0, b2 = 0;
      for (var i = 0; i < n; i++) {
        var w = R() * 2 - 1; b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527;
        d[i] = (b0 + b1 + b2 + w * .18) * a;
      }
    }
    var pink = cut(buffer(2, 7, function (d, n) { pinkFill(d, n, .12); }), .6);
    var rainBuf = cut(buffer(2, 8, function (d, n) {
      pinkFill(d, n, .03);
      for (var k = 0; k < 8 * 100; k++) {
        var at = Math.floor(R() * (n - 2400)), f = 900 + R() * R() * 4200, a = .012 + .06 * Math.pow(R(), 5), dec = 60 + R() * 200;
        for (var i = 0; i < 1400; i++) d[at + i] += a * Math.exp(-i / dec) * Math.sin(TAU * f * i / SR);
      }
    }), .6);
    // murmur: a handful of buzzing throats with syllables, far too low to be words
    var murmurBuf = cut(buffer(2, 9, function (d, n, c) {
      for (var v = 0; v < 3; v++) {
        var f0 = [105, 150, 205][v] * rr(.93, 1.07), ph = R(), env = 0, tgt = 0, next = 0, y1 = 0, y2 = 0, F = 500, pit = 1;
        for (var i = 0; i < n; i++) {
          if (i >= next) {
            next = i + SR * (R() < .12 ? rr(.5, 1.6) : rr(.1, .24));
            tgt = R() < .2 ? 0 : rr(.4, 1); if (next - i > SR * .45) tgt = 0; F = rr(330, 720); pit = rr(.9, 1.15);
          }
          env += (tgt - env) * .0007; ph += f0 * pit / SR; if (ph > 1) ph--;
          var x = (ph - .5) * env * .05, w = TAU * F / SR, y = x + 1.94 * Math.cos(w) * y1 - .941 * y2; y2 = y1; y1 = y;
          d[i] += y * .012;
        }
      }
    }), .5);
    var crackle = cut(buffer(2, 9, function (d, n) {
      for (var k = 0; k < 9 * 5; k++) {
        var at = Math.floor(R() * (n - 400)), big = R() < .07, a = big ? rr(.25, .5) : rr(.03, .16), dec = rr(4, big ? 22 : 10);
        for (var i = 0; i < 160; i++) d[at + i] += a * Math.exp(-i / dec) * (R() * 2 - 1);
      }
    }), .2);
    // the dust sits after the gate, so it is the one thing left in the breath before the drop
    var vinylLP = filt('lowpass', 5200, .5, musicLevel), dust = gain(0, vinylLP); loop(crackle, dust);
    var hiss = gain(.0035, filt('highpass', 900, .5, filt('lowpass', 8000, .5, dust))); loop(noise, hiss);

    var rainG = gain(0, wall), rainLP = filt('lowpass', 3600, .4, rainG); loop(rainBuf, filt('highpass', 220, .5, rainLP)); lfo(.061, .12, rainLP.frequency).gain.value = 500;
    var murG = gain(0, wall); loop(murmurBuf, filt('lowpass', 900, .5, murG));
    var pinkL = gain(1); loop(pink, pinkL);
    var ventG = gain(0, wall), ventBP = filt('bandpass', 1300, .35, ventG); pinkL.connect(ventBP);
    var roarG = gain(0, wall), roarLP = filt('lowpass', 250, .5, roarG); pinkL.connect(roarLP);
    var bodyG = gain(0, wall), bodyBP = filt('bandpass', 150, .8, bodyG); pinkL.connect(bodyBP);
    var windG = gain(0, wall), windLP = filt('lowpass', 5200, .4, windG); pinkL.connect(filt('highpass', 1300, .5, windLP));
    var rumG = gain(0, wall), rumWob = gain(1, rumG), rumLP = filt('lowpass', 85, .8, rumWob); pinkL.connect(rumLP); lfo(3.1, .25, rumWob.gain); lfo(1.3, .25, rumWob.gain);
    // turbine: a hum that settles on D at cruise, and a fan whine far above it
    // the cabin itself: the broad rush of air and engines that a jet is full of, loudest where small speakers can play it
    var bedG = gain(0, wall), bedMod = gain(1, bedG), bedLP = filt('lowpass', 1500, .4, bedMod); lfo(.07, .07, bedMod.gain); lfo(.19, .04, bedMod.gain);
    pinkL.connect(filt('highpass', 75, .6, filt('peaking', 380, .6, bedLP, 5)));
    var humG = gain(0, wall), hums = [.5, 1, 1.5].map(function (r, i) { var o = ctx.createOscillator(); o.type = 'sine'; o.detune.value = [0, 4, -5][i]; o.connect(gain([1, .5, .22][i], humG)); o.start(); return { o: o, r: r }; });
    var whineG = gain(0, filt('lowpass', 3500, .5, wall)), whines = [4, 4.03, 6.02].map(function (r, i) { var o = ctx.createOscillator(); o.type = 'triangle'; o.connect(gain([1, .8, .35][i], whineG)); o.start(); return { o: o, r: r }; });

    // ---- the held chord inside the cloud: A13sus, bound for D
    var droneOut = gain(0, score), droneLP = filt('lowpass', 250, 1.1, droneOut); droneOut.connect(gain(.5, hallHP));
    var droneHi = gain(0, droneLP), drone = null;
    function droneStart() {
      if (drone) return;
      drone = [];
      [33, 45, 52, 55, 59, 62, 66, 76, 83].forEach(function (m, i) {
        var g = gain(i === 0 ? .8 : i > 6 ? .5 : .42, i > 6 ? droneHi : droneLP), n = [g];
        [-7, 7].forEach(function (dt) {
          var o = ctx.createOscillator(), p = panner(dt / 9 * (i % 2 ? 1 : -1), g); o.type = i < 2 ? 'triangle' : 'sawtooth'; o.frequency.value = hz(m); o.detune.value = dt;
          o.connect(p); o.start(); n.push(o, p);
        });
        drone.push(n);
      });
    }
    function droneStop(t) {
      if (!drone) return;
      drone.forEach(function (n) { n.forEach(function (q) { if (q.stop) { try { q.stop(t); } catch (e) {} q.onended = function () { drop_(n); }; } }); });
      drone = null;
    }

    // ------------------------------------------------------------- instruments
    function burst(t, dur, peak, type, f, q, to, att, pan) {   // filtered noise hit
      if (!room(0)) return;
      var s = ctx.createBufferSource(); s.buffer = noise; s.loop = true;
      var out = pan ? panner(pan, to) : to, g = gain(0, out), fl = filt(type, f, q, g);
      s.connect(fl);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + (att || .001)); g.gain.setTargetAtTime(0, t + (att || .001), dur / 4);
      s.start(t, R() * 1.5); voice([s], [g, fl].concat(pan ? [out] : []), t + (att || 0) + dur * 2 + .02);
      return fl;
    }
    function osc(type, f, t) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); return o; }
    function perc(g, t, a, peak, tau) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.setTargetAtTime(0, t + a, tau); }
    var ringing = [];
    function ep(m, t, dur, vel, to, o) { // FM electric piano
      o = o || {};
      if (!room(2)) return;
      var f = hz(m), end = t + dur, g = gain(0, to), car = osc('sine', f, t), mod = osc('sine', f, t), tine = osc('sine', f * (m > 76 ? 5 : m > 64 ? 8 : 12), t);
      car.detune.value = rr(-3, 3);
      var mg = gain(0, car.frequency), tg = gain(0, g), bark = f * (.45 + 1.5 * vel) * (m > 70 ? .6 : 1);
      mod.connect(mg); tine.connect(tg); car.connect(g);
      mg.gain.setValueAtTime(bark, t); mg.gain.setTargetAtTime(bark * .42, t, .32 + .15 * vel);
      perc(tg, t, .001, .08 + .14 * vel * vel, .06);
      perc(g, t, .005, .17 * (.35 + .65 * vel), o.tau || clamp(2.4 - (m - 48) * .035, .7, 2.4));
      g.gain.setTargetAtTime(0, end, o.rel || .11);
      voice([car, mod, tine], [g, mg, tg], end + (o.rel || .11) * 7);
      ringing.push({ g: g, t: t, end: end });
    }
    function damp(t) {
      ringing.forEach(function (r) { if (r.end > t && r.t < t) { r.g.gain.cancelScheduledValues(t); r.g.gain.setTargetAtTime(0, t, .1); } });
      ringing = ringing.filter(function (r) { return r.t >= t; });
    }
    function chordHit(notes, t, dur, vel, spread) {
      t += rr(.004, .016); spread = spread || .011;
      notes.forEach(function (m, i) { ep(m, t + i * spread + rr(0, .006), dur - i * spread, vel * (i === notes.length - 1 ? 1 : .86) * rr(.9, 1.05), rhodes); });
    }
    function pad(notes, t, dur, lvl) {
      notes.forEach(function (m, i) {
        if (!room(0)) return;
        var g = gain(0, pads), a = osc('triangle', hz(m), t), b = osc('triangle', hz(m), t), pa = panner(-.7, g), pb = panner(.7, g);
        a.detune.value = -6; b.detune.value = 6; a.connect(pa); b.connect(pb);
        g.gain.setValueAtTime(0, t); g.gain.setTargetAtTime(lvl, t, .4); g.gain.setTargetAtTime(0, t + dur, .4);
        voice([a, b], [g, pa, pb], t + dur + 2.6);
      });
    }
    function bass(m, t, dur, vel) {
      if (!room(2)) return;
      var f = hz(m), g = gain(0, bassBus), lp = filt('lowpass', 900, .8, g), a = osc('triangle', f, t), b = osc('sine', f, t), bg = gain(.45, lp);
      a.connect(lp); b.connect(bg);
      [a, b].forEach(function (o) { o.frequency.setValueAtTime(f * .97, t); o.frequency.exponentialRampToValueAtTime(f, t + .04); });
      lp.frequency.setValueAtTime(350 + 900 * vel, t); lp.frequency.setTargetAtTime(400, t, .12);
      perc(g, t, .009, .19 * vel, .8); g.gain.setTargetAtTime(0, t + dur, .05);
      voice([a, b], [g, lp, bg], t + dur + .4);
      burst(t, .025, .05 * vel, 'lowpass', 700, .5, bassBus, .002);
    }
    function sub(t, peak, tau, f) {
      var o = osc('sine', f || hz(26), t), g = gain(0, bassBus); o.connect(g); perc(g, t, .03, peak, tau); voice([o], [g], t + tau * 6);
    }
    function kick(t, v) {
      if (!room(2)) return;
      var o = osc('sine', 125, t), g = gain(0, drums);
      o.frequency.exponentialRampToValueAtTime(52, t + .075); o.frequency.exponentialRampToValueAtTime(44, t + .3);
      o.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.42 * v, t + .004); g.gain.setTargetAtTime(0, t + .05, .075);
      voice([o], [g], t + .65);
      burst(t, .018, .16 * v, 'lowpass', 1300, .5, drums, .001);
      pump_.gain.setTargetAtTime(1 - .2 * v, t, .008); pump_.gain.setTargetAtTime(1, t + .07, .11);
    }
    function snare(t, v) {
      t += .016 + rr(0, .005);
      burst(t, .16, .34 * v, 'bandpass', 1900, .5, drums, .002); burst(t, .07, .18 * v, 'highpass', 3200, .5, drums, .001);
      if (!room(1)) return;
      var o = osc('triangle', 215, t), g = gain(0, drums); o.frequency.exponentialRampToValueAtTime(168, t + .07);
      o.connect(g); perc(g, t, .001, .24 * v, .04); voice([o], [g], t + .4);
    }
    function rim(t, v) {
      t += .014; if (!room(1)) return;
      var o = osc('triangle', 1650, t), p = osc('sine', 520, t), g = gain(0, drums); o.connect(g); p.connect(g);
      perc(g, t, .0008, .2 * v, .014); voice([o, p], [g], t + .2); burst(t, .04, .12 * v, 'bandpass', 2400, 1.2, drums, .001);
    }
    function brush(t, v, len) { burst(t + .01, len || .22, .14 * v, 'bandpass', 2700, .45, drums, .05, rr(-.2, .2)); }
    function hat(t, v, len) { burst(t, len || .035, .27 * v, 'highpass', 5800, .6, drums, .001, .18); }

    function lead(kind, m, t, v, len, shim) {
      if (!room(1)) return;
      var pn = panner(clamp((m - 76) / 24, -.4, .4) + rr(-.08, .08), melody), inn = gain(1, pn), rv = gain(.28, verbHP), ec = gain(.2, echoIn), hl = gain(shim ? .5 : .16, hallIn);
      pn.connect(rv); pn.connect(ec); pn.connect(hl);
      var f = hz(m), g = gain(0, inn), x = [pn, inn, rv, ec, hl, g], a, b, c, bg, cg, lp;
      if (kind === 'mallet') {
        a = osc('sine', f / 2, t); b = osc('sine', f * 2, t); c = osc('triangle', f, t); bg = gain(0, inn); cg = gain(.2, g);
        b.connect(bg); a.connect(g); c.connect(cg); perc(g, t, .008, .3 * v, .5); perc(bg, t, .003, .05 * v, .05);
        voice([a, b, c], x.concat([bg, cg]), t + 3);
      } else if (kind === 'pluck') {     // muted guitar
        lp = filt('lowpass', 2000, 1.4, g); a = osc('triangle', f / 2, t); b = osc('sawtooth', f / 2, t); bg = gain(.22, lp); a.connect(lp); b.connect(bg);
        lp.frequency.setValueAtTime(Math.min(6000, f * 2 + 600), t); lp.frequency.setTargetAtTime(f * .7, t, .06);
        perc(g, t, .003, .24 * v, .18); voice([a, b], x.concat([lp, bg]), t + 1.5);
      } else {                           // bell-like Rhodes
        a = osc('sine', f, t); b = osc('sine', f, t); c = osc('sine', f * 4, t); bg = gain(0, a.frequency); cg = gain(0, inn);
        b.connect(bg); a.connect(g); c.connect(cg);
        bg.gain.setValueAtTime(f * .6 * (.4 + v * .6), t); bg.gain.setTargetAtTime(f * .1, t, .18);
        perc(cg, t, .001, .055 * v, .22); perc(g, t, .004, .2 * v, kind === 'bell' ? .8 : .6);
        if (len) g.gain.setTargetAtTime(0, t + len + .5, .35);
        voice([a, b, c], x.concat([bg, cg]), t + 4.2);
      }
      if (shim && room(0)) {             // the octaves above, blooming late and only in the hall
        [12, 19].forEach(function (iv, i) {
          var o = osc('sine', hz(m + iv), t), q = gain(0, hallIn); o.connect(q);
          q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime([.06, .025][i] * v, t + .5); q.gain.setTargetAtTime(0, t + .5, .4); voice([o], [q], t + 3);
        });
      }
    }

    // ----------------------------------------------------------------- harmony
    var bars = {}, sec = null, lastVoicing = [57, 59, 62, 66], lastProg = null, talkEnd = -1;
    var beatBase = 0, gapFrom = -1;
    function time(s) { return t0 + stepOffset(s); }
    function beatNow(lat) {
      var now = ctx.currentTime - (lat || 0);
      if (now >= t0) return beatBase + (now - t0) / BEAT;
      if (gapFrom < 0 || now < gapFrom) return Math.max(0, beatBase - 1);
      return Math.max(0, beatBase - 1) + (beatBase ? .999 * (now - gapFrom) / (t0 - gapFrom) : 0);
    }
    function restart(T) {
      var b = beatNow(0); gapFrom = ctx.currentTime; beatBase = Math.ceil((b + 1.5) / 4) * 4;
      t0 = T; nextStep = 0; bars = {}; sec = null;
    }
    function voicing(ch) {
      var best = ch.v[0], score_ = 1e9;
      ch.v.forEach(function (v) { var d = R() * 4; v.forEach(function (n, i) { d += Math.abs(n - (lastVoicing[i] || n)); }); if (d < score_) { score_ = d; best = v; } });
      lastVoicing = best; return best;
    }
    function modeFor(s) { return s.i < 3 ? 'cabin' : s.i === 3 ? 'cloud' : s.i === 10 ? 'coda' : 'full'; }

    // ---- every eight bars, a new arrangement
    var form = 0;
    function newSection(bar) {
      var dusk = st.sun > .42, n = form++, S = sec = { from: bar, kick: pick(KICKS), hats: rr(.08, .3), lead: '', inst: 'ep', brk: false };
      if (mode === 'cabin') { S.prog = CABIN; S.lead = 'motif'; S.kick = KICKS[0]; return; }
      if (mode === 'cloud') { S.prog = ['A']; return; }
      if (mode === 'coda') { S.prog = CODA; S.lead = 'slow'; S.inst = 'ep'; return; }
      if (n === 0) { S.prog = HOME; S.lead = 'drop'; S.inst = 'bell'; S.kick = KICKS[1]; lastProg = HOME; return; }
      var pool = (dusk ? DUSK : GOLD).concat([HOME]).filter(function (p) { return p !== lastProg; }), k = n % 6;
      S.prog = k === 4 ? HOME : pick(pool); lastProg = S.prog;
      S.lead = k === 4 ? 'motif' : k === 2 ? '' : k === 5 ? 'few' : 'phrase';
      S.inst = k === 4 ? pick(['mallet', 'ep']) : pick(dusk ? ['mallet', 'ep', 'mallet'] : ['ep', 'bell', 'pluck', 'mallet']);
      S.brk = k === 5 || k === 2 && R() < .5;
      if (S.lead === 'phrase' || S.lead === 'few') {
        var idx = Math.floor(rr(4, 8)), cell = pick(CELLS), walk = pick(WALKS);
        S.a = cell.map(function (s0, i) { idx = clamp(idx + (i ? walk[i % 5] : 0), 1, SCALE.length - 2); return [s0, idx]; });
        S.b = S.a.map(function (q, i) { return [q[0], clamp(q[1] + (i >= S.a.length - 2 ? pick([-2, -1, 1]) : 0), 0, SCALE.length - 1)]; });
      }
    }
    function drumLevel() {               // 1 = full kit, 0 = nothing
      if (mode === 'cabin') return .5;
      if (mode !== 'full') return 0;
      return st.i < 7 ? 1 : st.i === 7 ? .86 - .25 * clamp((st.sun - .4) / .15, 0, 1) * st.k : st.i === 8 ? mix(.6, .42, st.k) : .25;
    }
    function ensureBar(bar) {
      if (bars[bar]) return bars[bar];
      if (!sec || bar - sec.from >= 8) newSection(bar);
      var n = bar - sec.from, key = sec.prog[n % sec.prog.length], d = drumLevel(), t = time(bar * 16), soft = mode !== 'full' || d < .7 || (sec.brk && n < 4);
      var B = bars[bar] = { n: n, chord: C[key], next: C[sec.prog[(n + 1) % sec.prog.length]], d: d, sec: sec };
      delete bars[bar - 3];
      B.v = voicing(B.chord);
      // drums: 4 full kit, 3 rim, 2 brushes, 1 hats and kick, 0 none
      B.mode = sec.brk && n < 4 && d > .4 ? 1 : d > .7 ? 4 : d > .45 ? 3 : d > .15 ? 2 : 0;
      B.fill = n % 4 === 3 && B.mode >= 3 && mode === 'full' && R() < .6;
      B.gap = n === 7 && B.mode === 4 && !B.fill;
      B.comp = mode === 'coda' ? [[0, 15, .5, 0, .06]] : mode === 'cloud' ? [] : sec.lead === 'drop' && n === 0 ? [[0, 15, .9, 0, .02]] : pick(soft ? COMP_SOFT : COMP);
      B.bass = mode === 'cloud' ? [] : mode === 'coda' ? [[0, 'R', 14, .55]] : d < .45 ? [[0, 'R', 12, .75]] : sec.lead === 'drop' && n === 0 ? BASS[3] : soft ? pick([BASS[0], BASS[3]]) : pick(BASS);
      B.roll = mode === 'full' && st.sun > .5 ? .025 : 0;
      if (mode === 'full') {
        var warm = st.i >= 8 ? 1 : .55 + (sec.brk ? .3 : 0) + (sec.lead === 'drop' ? .45 : 0);
        pad([B.v[0], B.v[2], B.v[3]], t, BEAT * 3.7, .028 * warm);
      } else if (mode === 'coda') pad(B.v, t, BEAT * 3.7, .022);
      return B;
    }
    function talking(t) { return t < talkEnd; }

    // ---------------------------------------------------------------- one step
    function doStep(s) {
      if (recorded()) return;
      var bar = s >> 4, k = s % 16, B = ensureBar(bar), S = B.sec, t = time(s) + (s ? rr(-.003, .004) : 0), talk = talking(t), M = B.mode;
      if (mode === 'cloud') {            // only a heart, slow
        if (k === 0 || k === 8) thud(t, .5 + .4 * st.k); if (k === 1 || k === 9) thud(t + .1, .3 + .2 * st.k);
        return;
      }
      B.comp.forEach(function (c) {
        if (c[0] !== k) return;
        var notes = c[3] ? B.v.slice(-2) : B.v;
        if (!c[3] && c[2] > .45) damp(t);
        chordHit(notes, t, Math.max(.2, time(Math.min(s + c[1], bar * 16 + 16)) - t - .03), c[2] * rr(.9, 1.05) * (talk ? .75 : 1), c[4] || B.roll);
      });
      B.bass.forEach(function (n) {
        if (n[0] !== k) return;
        var m = B.chord.b, nx = B.next.b;
        if (n[1] === 'F') m = m + 7 > 50 ? m - 5 : m + 7;
        if (n[1] === 'O') m = m + 12 > 52 ? m - 12 < 33 ? m : m - 12 : m + 12;
        if (n[1] === 'A') { m = nx > m ? nx - 2 : nx + 2; if ([1, 2, 4, 6, 7, 9, 11].indexOf(m % 12) < 0) m += nx > m ? 1 : -1; }
        bass(m, t + .006, n[2] * S16 * .94, n[3] * rr(.92, 1.04));
      });
      // drums soften with the sun
      var hv = (k % 4 === 2 ? .85 : k % 4 === 0 ? .5 : .28) * rr(.8, 1.1) * (talk ? .7 : 1), late = B.gap && k >= 10;
      if (M === 1 || M >= 3) {
        if (k % 2 === 0 ? (M === 3 ? k % 4 === 2 || R() < .5 : true) : M === 4 && R() < (k === 7 || k === 15 ? .5 : S.hats)) hat(t, hv * (M === 3 ? .7 : 1), k === 14 && R() < .2 ? .16 : 0);
      }
      if (M && !late) S.kick.forEach(function (q) { if (q[0] === k && (M > 2 || k === 0)) kick(t, q[1] * rr(.94, 1) * [0, .7, .5, .75, 1][M]); });
      if (M === 4 && !late && (k === 4 || k === 12)) { snare(t, (.95 - .3 * st.sun) * rr(.92, 1.04)); if (R() < .3) rim(t, .5); }
      if (M === 4 && (k === 9 || k === 15) && R() < .22) snare(t, .16);
      if (M === 3 && (k === 4 || k === 12)) { rim(t, .8); brush(t, .6); }
      if (M === 2) { if (k === 4 || k === 12) brush(t, 1, .26); else if (k % 4 === 0 || (k % 4 === 3 && R() < .5)) brush(t, .45, .16); }
      if (B.fill && k >= 13) { if (M === 4) snare(t, [.2, .32, .46][k - 13]); else rim(t, .4); }
      // melody
      var at = B.n * 16 + k, v;
      if (S.lead === 'drop' || S.lead === 'motif') MOTIF.forEach(function (q) {
        if (q[0] !== at % 64 || (mode === 'cabin' && (at >= 64))) return;
        if (talk && S.lead !== 'drop' && mode !== 'cabin') return;
        v = (q[0] % 32 === 6 ? 1 : .88) * (S.lead === 'drop' ? .95 : mode === 'cabin' ? .8 : .7);
        lead(S.inst, q[1], t, v, q[2] * S16, S.lead === 'drop');
        if (S.lead === 'drop') { if (at >= 64) lead('bell', q[1] + 12, t + .012, .24, q[2] * S16); else lead('mallet', q[1], t + .008, .3, q[2] * S16); }
      });
      else if (S.lead === 'slow') MOTIF.forEach(function (q) { // half speed, unanswered: the last note waits for the gate
        if (q[0] < 32 && q[0] * 2 === at % 128) { lead('ep', q[1], t + rr(0, .03), .8, q[2] * S16 * 2, true); }
      });
      else if (S.a && !talk && st.i < 9) {
        var P = B.n < 2 ? S.a : B.n === 4 || B.n === 5 ? S.b : null;
        if (S.lead === 'few' && B.n >= 4) P = null;
        if (st.i === 8 && B.n >= 4) P = null;
        if (P) P.forEach(function (q) {
          if (q[0] !== at % 32) return;
          var m = SCALE[q[1]], av = B.chord.avoid || []; if (av.indexOf(m % 12) >= 0) m = SCALE[Math.max(0, q[1] - 1)]; if (av.indexOf(m % 12) >= 0) return;
          lead(S.inst, m, t, (q[0] % 4 ? .52 : .62) * rr(.85, 1.05), 1);
        });
        else if (S.lead === 'phrase' && B.n === 3 && k === 8) lead(S.inst, SCALE[S.a[0][1]] + 12 > 90 ? 78 : SCALE[S.a[0][1]] + 12, t, .28, 1);
      }
    }
    function thud(t, v) {
      if (!room(2)) return;
      var o = osc('sine', 66, t), g = gain(0, score); o.frequency.exponentialRampToValueAtTime(46, t + .16); o.connect(g);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.34 * v, t + .02); g.gain.setTargetAtTime(0, t + .06, .08); voice([o], [g], t + .7);
    }

    // ------------------------------------------------------------------ the drop
    var dropAt = -9;                     // when
    function drop() {
      var t = ctx.currentTime + .01, T = t + .82;
      dropAt = ctx.currentTime;
      musGate.gain.cancelScheduledValues(t); musGate.gain.setTargetAtTime(0, t, .1);
      cabinGate.gain.cancelScheduledValues(t); cabinGate.gain.setTargetAtTime(.012, t, .1);
      droneStop(T - .05); kill(T - .05);
      musGate.gain.setValueAtTime(0, T - .03); musGate.gain.linearRampToValueAtTime(1, T - .012);
      cabinGate.gain.setTargetAtTime(1, T + .1, 1.6);
      mode = 'full'; form = 0; restart(T); damp(T - .05);
      pump_.gain.cancelScheduledValues(t); pump_.gain.setTargetAtTime(1, t, .05);
      if (radio) {                       // Blue Skies: its beat comes in exactly here
        var hit = radio.get(1);
        if (hit) trackPlay(1, hit, T - .02, WS.music.beat - .02, .001);
      }
      // sunlight: root far below, wide warm pads, a bloom of air
      if (!radio || radio.get(1) === false) {
      sub(T, .15, 1.3); bass(38, T, BEAT * 3, .75);
      [50, 57, 64].forEach(function (m, i) { ep(m, T + .012 + i * .03, BEAT * 3.6, .62, rhodes, { tau: 2.4 }); });
      pad([57, 61, 66, 69, 76], T, BEAT * 7, .02);
      }
      if (room(0)) [-.8, .8].forEach(function (p) { burst(T, 2.6, .05, 'highpass', 5000, .4, hallIn, .01, p); burst(T, 2, .035, 'highpass', 6500, .4, melody, .006, p); });
    }

    // ------------------------------------------------------------------- foley
    function chime(t) {
      [[78, 0], [74, .52]].forEach(function (q) {
        var f = hz(q[0]), g = gain(0, inside), a = osc('sine', f, t + q[1]), b = osc('sine', f * 2, t + q[1]), bg = gain(.12, g), w = gain(.5, cabHP); a.connect(g); b.connect(bg); g.connect(w);
        perc(g, t + q[1], .012, .075, .42); voice([a, b], [g, bg, w], t + q[1] + 3);
      });
    }
    function ice(t) {
      var f = hz(pick([98, 100, 102, 105, 107])), p = panner(rr(.05, .45), inside), w = gain(.5, cabHP), L = rr(.35, 1); p.connect(w);
      [1, 2.72].forEach(function (r, i) { if (!room(0)) return; var o = osc('sine', Math.min(f * r, 11000), t), g = gain(0, p); o.connect(g); perc(g, t, .001, [.05, .018][i] * L, [.045, .02][i]); voice([o], i ? [g] : [g], t + .5); });
      var dead = osc('sine', 100, t); var dg = gain(0, p); dead.connect(dg); voice([dead], [dg, p, w], t + .6);
    }
    function bump(t, v) {
      if (!room(0)) return;
      var o = osc('sine', rr(62, 80), t), g = gain(0, wall); o.frequency.exponentialRampToValueAtTime(38, t + .1); o.connect(g); perc(g, t, .004, .22 * v, .045); voice([o], [g], t + .4);
      burst(t, .05, .12 * v, 'lowpass', 420, .6, wall, .003);
    }
    function gear(t, v) {
      var d = 2.7, o = osc('sawtooth', 88, t), p = osc('sawtooth', 132.5, t), g = gain(0, wall), bp = filt('bandpass', 420, .9, g), q = gain(.5, bp); o.connect(q); p.connect(q);
      [[o, 1], [p, 1.5]].forEach(function (x) { x[0].frequency.linearRampToValueAtTime(146.8 * x[1], t + .7); x[0].frequency.linearRampToValueAtTime(138 * x[1], t + d); x[0].frequency.linearRampToValueAtTime(70, t + d + .3); });
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1 * v, t + .5); g.gain.setValueAtTime(.1 * v, t + d); g.gain.linearRampToValueAtTime(0, t + d + .3); voice([o, p], [g, bp, q], t + d + .4);
      var h = burst(t, d * 1.6, .05 * v, 'bandpass', 700, .8, wall, .6); if (h) h.frequency.linearRampToValueAtTime(1100, t + d);
      bump(t + d + .05, 1.7 * v); bump(t + d + .31, 1.1 * v);
    }
    function chirps(t) {
      [[0, 1, .12], [.27, .7, -.15]].forEach(function (q) {
        var f = burst(t + q[0], .12, .32 * q[1], 'bandpass', 2300, 6, wall, .008, q[2]); if (f) f.frequency.exponentialRampToValueAtTime(1350, t + q[0] + .14);
        bump(t + q[0], 1.6 * q[1]);
      });
    }
    function reverse(t) {
      var s = ctx.createBufferSource(), g = gain(0, wall), lp = filt('lowpass', 250, .6, g); s.buffer = pink; s.loop = true; s.connect(lp); s.start(t, R());
      lp.frequency.setValueAtTime(250, t); lp.frequency.linearRampToValueAtTime(1300, t + 1.1); lp.frequency.linearRampToValueAtTime(200, t + 3);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 3.1); voice([s], [g, lp], t + 3.2);
    }

    // --------------------------------------------------------------- the captain
    var pa = gain(1, inside), paWet = gain(.16, cabHP), paG = gain(.72, pa); paG.connect(paWet);
    var paLP = filt('lowpass', 2900, .9, paG), paHP = filt('highpass', 420, .8, paLP), paSat = shaper(function (x) { return Math.tanh(1.9 * x) / Math.tanh(1.9) * .6; }, paHP, '2x');
    var paIn = filt('highpass', 380, .7, filt('lowpass', 3000, .7, filt('peaking', 1500, .8, comp(-26, 4, .004, .16, 8, paSat), 4)));
    var vBuf = null, vGain = 1;
    function setVoice(buf) {
      var d = buf.getChannelData(0), s = 0, n = 0;
      for (var i = 0; i < d.length; i += 5) { var a = d[i] * d[i]; if (a > 1e-5) { s += a; n++; } }
      vGain = n ? clamp(.15 / Math.sqrt(s / n), .2, 6) : 1; vBuf = buf;
    }
    function say(name, t) {
      var c = WS.voice && WS.voice.clips && WS.voice.clips[name];
      if (!vBuf || !c) return false;
      t = Math.max(t, talkEnd + .3);
      var v = t + .26, dur = clamp(num(c.dur, 3), .2, 20), end = v + dur + .1;
      burst(t, .016, .32, 'bandpass', 1500, .6, pa, .0015); burst(t + .03, .1, .06, 'bandpass', 1900, .5, pa, .005);
      var s = ctx.createBufferSource(), g = gain(0, paIn); s.buffer = vBuf; s.connect(g);
      g.gain.setValueAtTime(0, v); g.gain.linearRampToValueAtTime(vGain, v + .01);
      s.start(v, num(c.from, 0), dur); voice([s], [g], v + dur + .05, true);
      var air = ctx.createBufferSource(), ag = gain(0, pa), af = filt('bandpass', 1700, .5, ag); air.buffer = noise; air.loop = true; air.connect(af);
      ag.gain.setValueAtTime(0, t); ag.gain.linearRampToValueAtTime(.006, t + .05); ag.gain.setValueAtTime(.006, end); ag.gain.linearRampToValueAtTime(0, end + .03); air.start(t); voice([air], [ag, af], end + .1, true);
      burst(end, .03, .13, 'bandpass', 1300, .6, pa, .002);
      talkEnd = end;
      duck.gain.cancelScheduledValues(t); duck.gain.setTargetAtTime(.63, t, .2); duck.gain.setTargetAtTime(1, end, .5);
      duckEq.gain.cancelScheduledValues(t); duckEq.gain.setTargetAtTime(-3.5, t, .2); duckEq.gain.setTargetAtTime(0, end, .5);
      hush.gain.cancelScheduledValues(t); hush.gain.setTargetAtTime(.7, t, .25); hush.gain.setTargetAtTime(1, end, .5);
      return true;
    }

    // ------------------------------------------------------------------- finale
    var done = false;
    function finale() {
      if (done) return;
      var t = ctx.currentTime + .12;
      if (cur) { trackStop(t, .6); t += 1.6; }
      done = true;
      damp(t); mode = 'done';
      [38, 45, 50, 57, 61, 64, 66, 69, 74].forEach(function (m, i) { ep(m, t + i * .075 + i * i * .005, 8.6, .74 - i * .03, rhodes, { rel: .5, tau: 4.2 }); });
      bass(38, t, 4.5, .8); sub(t, .1, 2.2); pad([57, 61, 64, 69], t, 5.5, .024);
      lead('bell', 74, t + .85, .75, 4, true); lead('bell', 86, t + 1.5, .22, 4, true);
      chime(t + 2.3); say('arrive', t + 3.7);
      [rainG, murG, ventG, roarG, bodyG, windG, rumG, bedG, humG, whineG].forEach(function (g) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t + 1, 2); });
      dust.gain.setTargetAtTime(0, t + 3, 2);
      endG.gain.setValueAtTime(1, t + 7.2); endG.gain.linearRampToValueAtTime(.32, t + 9.4); endG.gain.linearRampToValueAtTime(0, t + 11.5);
    }

    // ---------------------------------------------------- the state, continuously
    var last = new Map();
    function to(p, v, tc, snap, t) {
      var l = last.get(p); if (!snap && l != null && Math.abs(l - v) <= Math.abs(v) * .004 + 1e-6) return;
      last.set(p, v); p.cancelScheduledValues(t);
      if (snap) p.setValueAtTime(v, t); else p.setTargetAtTime(v, t, tc);
    }
    var airborneBefore = null;
    function apply(snap, at) {
      var t = at || ctx.currentTime, e = st.engine, i = st.i, m = st.music, sh = smooth(st.shade), full = i >= 4;
      if (done) return;
      function p(x, v, tc) { to(x, v, tc || .25, snap, t); }
      // music: .3 is a small speaker, 1 is everything
      if (i === 4) m = 1;
      var open = full ? smooth((m - .3) / .4) : 0;
      p(fullG.gain, open * mix(.7, 1.12, m), full && i === 4 ? .12 : .5); p(spkG.gain, (1 - open) * Math.pow(clamp(m / .3, 0, 1), 1.2) * .36, .25);
      p(hallIn.gain, open, .15); p(dust.gain, (recorded() ? .3 : 1) * mix(.03, .2, open) * (i === 3 ? .3 : 1), .3);
      p(shadeLP.frequency, mix(15000, 2100, Math.pow(sh, .6)), .18);
      var mellow = full ? clamp((st.sun - .1) / .9, 0, 1) : .2;
      p(rhTone.frequency, mix(4600, 3000, mellow), 1.5); p(tapeTone.frequency, mix(13000, 7200, mellow), 1.5); p(tapeWarm.gain, mix(-3, -.5, mellow), 2);
      p(drumOut.gain, full ? mix(1.15, .8, mellow) : .85, 1); p(bassOut.gain, full ? mix(1.3, 1, mellow) : .9, .5);
      // tape
      p(trkG.gain, [.8, .8, mix(.8, .65, st.k), 1.1, 1, 1, 1, 1, 1, 1, .9][i], i === 4 ? .02 : .5); p(trkHP.frequency, full ? 20 : 60, i === 4 ? .02 : .5);
      p(trkLP.frequency, full ? mix(18000, 11000, mellow) : i === 3 ? mix(1200, 2600, st.k) : 6500, i === 4 ? .02 : .6); p(trkWow.gain, .002 * st.turb * (full ? 1 : 0), .5);
      var tb = i === 3 ? st.turb * .5 : st.turb;
      p(wow1.gain, .00075 + .0075 * tb, .5); p(wow2.gain, .0002 + .0036 * tb, .5); p(flut.gain, .000035 + .0002 * tb, .4);
      // the aeroplane. Above the clouds it is mostly a memory of itself.
      var air = st.alt > 0, q = full ? (i === 4 ? .28 : .34) : 1, gnd = !air && i !== 9 ? 1 : 0;
      p(roarLP.frequency, 150 + 1450 * Math.pow(e, 1.7) * mix(1, q, .6)); p(roarG.gain, (.05 + (i === 3 ? .6 : 1.5) * Math.pow(e, 2)) * q);
      p(bodyG.gain, (.1 + (i === 3 ? .3 : .75) * e * e) * (full ? .45 : 1));
      p(bedG.gain, [.3, .42, .2, .12, .4, .4, .4, .4, .4, .42, .42][i] * mix(.8, 1.15, e), .6);
      p(bodyBP.frequency, 90 + 110 * e);
      var hf = 146.83 * Math.pow(2, (e - .42) * 1.5); hums.forEach(function (h) { p(h.o.frequency, hf * h.r, .4); }); whines.forEach(function (h) { p(h.o.frequency, hf * h.r, .4); });
      p(humG.gain, (full ? .02 : .016 + .03 * e) * (1 + .6 * sh), .5); p(whineG.gain, (full ? .0012 : .0006) + (full ? .002 : .02) * Math.pow(e, 2.2), .4);
      p(windG.gain, .012 * st.speed + (i === 3 ? .16 : .05) * st.cloud + (i === 9 ? .03 : 0), .4); p(windLP.frequency, 3800 + 2600 * st.cloud, .5);
      p(rumG.gain, gnd * (st.speed > .005 ? .12 + 2.2 * st.speed : 0) * (i === 10 ? .55 : 1) + .9 * st.turb * (i === 3 ? .6 : 1) + (full ? .1 : 0), gnd ? .15 : .07);
      p(rainG.gain, .62 * st.rain * (i < 3 ? 1 : .6), .4); p(murG.gain, [.8, .6, .12, 0, .06, .14, .22, .14, .2, .12, .5][i], .8); p(ventG.gain, [.07, .07, .05, .03, .06, .06, .06, .06, .06, .06, .06][i], .6);
      p(wall.frequency, mix(14000, 240, Math.pow(sh, .4)), .18); p(wall2.frequency, mix(14000, 420, Math.pow(sh, .4)), .18);
      if (airborneBefore === false && air && i === 2) bump(t + .01, 1.2);
      airborneBefore = air;
      // the held chord
      if (i === 3 && t > dropAt + 3 && !recorded()) {
        droneStart();
        p(droneOut.gain, .008 + .014 * smooth(st.k / .4) + .012 * st.k, .5); p(droneLP.frequency, 220 * Math.pow(2, 3.1 * Math.pow(st.k, 1.4)), .4); p(droneHi.gain, smooth((st.k - .35) / .65), .5);
      } else if (drone) { p(droneOut.gain, 0, .12); droneStop(t + 1); }
    }
    var waitDrop = -1, touchAt = -9;
    function update(s) {
      var now = ctx.currentTime; st = clean(s);
      if (st.phase === 'final' && now < touchAt + 2) { st.phase = 'rollout'; st.i = 10; }
      if (st.phase === 'cloud' && now < dropAt + 2) { st.phase = 'climb'; st.i = 4; }
      if (done) return;
      var want = modeFor(st);
      if (want !== mode) {
        if (mode === 'cloud' && want === 'full') { // the event should be right behind this; if it never comes, drop anyway
          if (waitDrop < 0) waitDrop = now; else if (now > waitDrop + .3) { waitDrop = -1; drop(); }
        } else setMode(want);
      } else waitDrop = -1;
      if (mode === 'cloud' && want === 'full') st = Object.assign({}, st, { i: 3, phase: 'cloud', k: 1 });
      apply(false);
    }
    function setMode(m) {
      var t = ctx.currentTime; if (m === mode) return;
      if (m === 'coda') damp(t + .1);
      mode = m; bars = {}; sec = null; if (m === 'full') form = 1;
    }
    function reset(s, T) {               // everything from scratch at time T; the caller has faded out
      kill(ctx.currentTime, true); trackStop(ctx.currentTime, .01); ringing = []; talkEnd = -1; dropAt = touchAt = -9; waitDrop = -1; done = false; droneStop(ctx.currentTime); airborneBefore = null;
      var t = ctx.currentTime;
      [[musGate, 1], [cabinGate, 1], [hush, 1], [duck, 1], [endG, 1], [pump_, 1], [duckEq, 0]].forEach(function (x) { x[0].gain.cancelScheduledValues(t); x[0].gain.setValueAtTime(x[1], t); });
      [rainG, murG, ventG, roarG, bodyG, windG, rumG, bedG, humG, whineG, dust].forEach(function (g) { g.gain.cancelScheduledValues(t); });
      st = clean(s); mode = modeFor(st); form = st.phase === 'climb' ? 0 : 1; restart(T); apply(true, t); nextIce = nextBump = T;
    }
    function event(name) {
      var t = ctx.currentTime + .02;
      if (done && name !== 'arrive') return;
      switch (name) {
        case 'welcome': say('welcome', t); break;
        case 'chime': case 'smooth': chime(t); break;
        case 'turbulence': chime(t + .2); bump(t, 1.3); break;
        case 'liftoff': gear(t + 1.2, .5); break;
        case 'breakthrough': waitDrop = -1; drop(); break;
        case 'level': say('level', t); break;
        case 'descent': chime(t); say('descent', t + 1.5); break;
        case 'gear': gear(t, 1); break;
        case 'touchdown':
          chirps(t); reverse(t + .7);
          mode = 'coda'; form = 1; damp(t + .3); touchAt = t;
          restart(t + 3); break;
        case 'arrive': finale(); break;
      }
    }

    // -------------------------------------------------------------------- pump
    var nextBump = t0, nextIce = t0;
    function pump(horizon) {
      var now = ctx.currentTime, lim = now + horizon;
      ringing = ringing.filter(function (r) { return r.end > now; });
      if (done) return;
      radioPump();
      while (time(nextStep) < now - .01) nextStep++;         // fell behind (throttled tab): skip, never bunch up
      while (time(nextStep) < lim) doStep(nextStep++);
      var ground = (st.i < 3 || st.i === 10) && st.alt <= 0 && st.speed > .004, rough = st.i !== 3 ? st.turb : st.turb * .6;
      if (nextBump < now) nextBump = now + .02;
      while (nextBump < Math.min(lim, now + .3)) {
        if (ground) { bump(nextBump, clamp(.12 + 1.6 * st.speed, 0, .75) * rr(.6, 1) * (st.i === 10 ? .8 : 1)); if (R() < .6) bump(nextBump + .07, .1 + st.speed); nextBump += clamp(.95 - 2.1 * st.speed, .13, 1) * rr(.8, 1.25); }
        else if (rough > .12) { bump(nextBump, rough * rr(.2, .9)); nextBump += rr(.5, 1.6); }
        else nextBump += .2;
      }
      if (nextIce < now) nextIce = now + .02;
      while (nextIce < Math.min(lim, now + .3)) {
        var tt = st.i >= 5 ? st.turb : 0;
        if (tt > .14) { ice(nextIce); if (R() < .55) ice(nextIce + rr(.05, .12)); nextIce += rr(.18, 1.1) / (.4 + tt); } else nextIce += .25;
      }
    }

    mode = modeFor(st); form = st.phase === 'climb' ? 0 : 1; apply(true);
    return {
      ctx: ctx, pump: pump, update: update, event: event, reset: reset, finale: finale, beatNow: beatNow, stats: stats, fade: fade, setVoice: setVoice,
      live: function () { return reg.length; }, playing: function () { return cur && radio.list[cur.i]; }, score: function () { return cur ? 'recorded' : recorded() ? 'loading' : 'generated'; }, t0: function () { return t0; }, probe: { music: musGate, cabin: cabinLevel },
      setLevels: function (L) {          // .8 is nominal
        var t = ctx.currentTime;
        musicLevel.gain.setTargetAtTime(Math.pow(L.music / .8, 1.6), t, .06); cabinLevel.gain.setTargetAtTime(Math.pow(L.cabin / .8, 1.6), t, .06);
      }
    };
  }

  // --------------------------------------------------------------- public API
  WS.createSound = function () {
    var ctx = null, eng = null, starting = null, timer = null, paused = false, sleepT = null, seekT = null, state = null, lastBeat = 0, lat = null;
    var levels = { music: .8, cabin: .8 };
    function safe(fn, d) { return function (a) { try { var r = fn(a); return r === undefined ? d : r; } catch (e) { return d; } }; }
    function tick() {
      if (!eng || paused || seekT || ctx.state !== 'running') return;
      try { eng.pump(document.hidden ? 1.6 : .15); } catch (e) {}
    }
    function wake() {
      try { return Promise.race([Promise.resolve(ctx.resume()), new Promise(function (r) { setTimeout(r, 400); })]).catch(function () {}); } catch (e) { return Promise.resolve(); }
    }
    function loadVoice() {
      try {
        if (!WS.voice || !WS.voice.file) return;
        fetch(WS.voice.file).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(function (ab) {
          return new Promise(function (ok, no) { var q = ctx.decodeAudioData(ab, ok, no); if (q && q.then) q.then(ok, no); });
        }).then(function (b) { eng.setVoice(b); }).catch(function () {});
      } catch (e) {}
    }
    var bufs = {};                       // decoded tracks: undefined, null while loading, false if it failed
    function track(i) {
      if (bufs[i] !== undefined) return bufs[i];
      for (var k in bufs) if (+k !== i && +k !== i - 1 && !(i < 2 && +k < 2) && bufs[k]) delete bufs[k];   // they are large: keep two
      bufs[i] = null;
      fetched(i).then(function (ab) {
        return new Promise(function (ok, no) { var q = ctx.decodeAudioData(ab, ok, no); if (q && q.then) q.then(ok, no); });
      }).then(function (b) { bufs[i] = b; }, function () { bufs[i] = false; });
      return null;
    }
    function fetched(i) {
      var p = early[i]; early[i] = null;
      return p || fetch(WS.music.list[i].file).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); });
    }
    var early = [];
    if (WS.music) [0, 1].forEach(function (i) { var p = fetched(i); p.catch(function () {}); early[i] = p; });
    function beat() {
      if (!eng) return 0;
      var l = clamp(num(ctx.outputLatency, num(ctx.baseLatency, 0)), 0, .4);
      lat = lat == null ? l : lat + (l - lat) * .02;
      return lastBeat = Math.max(lastBeat, eng.beatNow(lat));   // never runs backwards
    }
    function fadeTo(v, tc) { var t = ctx.currentTime, g = eng.fade.gain; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tc); }
    function doSeek() {
      seekT = null;
      try { eng.reset(state, ctx.currentTime + .08); if (!paused) { tick(); fadeTo(1, .07); } } catch (e) {}
    }
    function resume() {
      if (!eng) return;
      paused = false; clearTimeout(sleepT);
      return wake().then(function () { if (paused) return; if (!seekT) fadeTo(1, .09); tick(); });
    }
    return {
      start: function (s) {
        if (s) state = s;
        if (eng) return Promise.resolve(resume());
        if (starting) { paused = false; return starting; }
        paused = false;
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return Promise.reject(new Error('no sound'));
        try { ctx = new AC({ latencyHint: 'interactive' }); } catch (e) { try { ctx = new AC(); } catch (e2) { return Promise.reject(e2); } }
        return starting = wake().then(function () {
          eng = Engine(ctx, { state: state, music: WS.music && { list: WS.music.list, get: track } }); eng.setLevels(levels); loadVoice();
          if (paused) { paused = false; pause(); }
          tick(); timer = setInterval(tick, 25);
          document.addEventListener('visibilitychange', tick);
        }).catch(function (e) { starting = eng = null; try { ctx.close(); } catch (_) {} throw e; });
      },
      pause: safe(pause),
      resume: safe(resume),
      beat: safe(beat, 0),
      update: safe(function (s) { if (!s) return; state = s; if (eng && !paused && !seekT) eng.update(s); }),
      event: safe(function (n) { if (eng && !paused && !seekT) eng.event(n); }),
      seek: safe(function (s) {
        if (s) state = s;
        if (!eng) return;
        if (ctx.state === 'running') fadeTo(0, .018);
        clearTimeout(seekT); seekT = setTimeout(doSeek, 110);
      }),
      playing: safe(function () { return eng && eng.playing(); }, null),
      score: safe(function () { return eng && eng.score(); }, null),   // recorded, loading or generated
      finish: safe(function () { if (eng && !seekT) eng.finale(); }),
      setLevels: safe(function (L) {
        for (var k in levels) if (L && L[k] != null) levels[k] = clamp(num(L[k], levels[k]), 0, 1);
        if (eng) eng.setLevels(levels);
      })
    };
    function pause() {
      if (!eng) { paused = true; return; }
      if (paused) return;
      paused = true; fadeTo(0, .045);
      clearTimeout(sleepT); sleepT = setTimeout(function () { if (paused) try { var p = ctx.suspend(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }, 260);
    }
  };
  WS._SoundEngine = Engine;              // for offline tests
})();
