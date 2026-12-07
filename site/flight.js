// The flight as a pure function of time, shared by picture and sound.
(function () {
  var WS = window.WS = window.WS || {};
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var NAMES = ['boarding', 'taxi', 'roll', 'cloud', 'climb', 'cruise', 'turbulence', 'cruise2', 'descent', 'final', 'rollout'];
  // start time of each phase, in seconds, then the end
  var PLANS = {
    preview: [0, 18, 27, 39, 56, 66, 84, 96, 120, 148, 168, 180],
    full: [0, 60, 110, 132, 175, 300, 1200, 1250, 2100, 2500, 2662, 2700]
  };
  // value at the START of each phase, then at the end; eased between
  var K = {
    alt:    [0, 0, 0, 600, 9000, 16000, 27000, 27000, 27000, 4500, 0, 0],   // feet
    speed:  [0, 0, .08, .4, .6, .8, 1, 1, 1, .6, .35, 0],                   // ground speed, 1 = cruise
    pitch:  [0, 0, 0, 10, 8, 5, 1, 1, 1, -2, 3, 0],                         // nose up, degrees
    engine: [.12, .15, .3, 1, .8, .6, .42, .42, .42, .28, .3, .08],
    rain:   [1, 1, 1, .9, 0, 0, 0, 0, 0, 0, 0, 0],
    sun:    [0, .02, .04, .06, .1, .16, .35, .4, .55, .8, .95, 1],          // 0 = golden hour, 1 = blue afterglow
    music:  [.3, .3, .3, .05, .12, 1, 1, 1, 1, .9, .85, .6]                 // how open the music is; .05 = drowned out
  };
  WS.createFlight = function (kind) {
    var T = PLANS[kind] || PLANS.preview, end = T[T.length - 1];
    var ev = [['welcome', T[0] + 5], ['chime', T[1]], ['takeoff', T[2]], ['liftoff', T[3]], ['breakthrough', T[4]], ['level', T[5] + (T[6] - T[5]) * .3],
      ['turbulence', T[6]], ['smooth', T[7]], ['descent', T[8]], ['gear', T[9]], ['touchdown', T[10]], ['arrive', end]];
    return {
      duration: end,
      events: ev.map(function (e) { return { name: e[0], t: e[1] }; }),
      at: function (t) {
        t = Math.max(0, Math.min(end, t));
        var i = 0; while (i < NAMES.length - 1 && t >= T[i + 1]) i++;
        var k = clamp((t - T[i]) / (T[i + 1] - T[i])), s = k * k * (3 - 2 * k), o = { t: t, p: t / end, phase: NAMES[i], k: k };
        for (var n in K) o[n] = K[n][i] + (K[n][i + 1] - K[n][i]) * s;
        if (o.phase === 'roll') { o.speed = .08 + .32 * k; o.alt = 0; o.pitch = 0; if (k > .8) { o.alt = 600 * Math.pow((k - .8) / .2, 2); o.pitch = 10 * (k - .8) / .2; } o.engine = .3 + .7 * clamp(k * 3); o.music = .3 - .25 * clamp(k * 2); }
        if (o.phase === 'climb') o.music = .12 + .88 * clamp((t - T[4]) / 1.8);
        // the deck lies between 3000 and 9000 ft leaving Atlanta; it has thinned to scattered wisps by Savannah
        o.cloud = o.phase === 'cloud' ? clamp(k / .25) : o.phase === 'climb' ? clamp(1 - (t - T[4]) / 1.8) : o.phase === 'descent' ? .35 * Math.pow(Math.sin(Math.PI * k), 4) : 0;
        o.above = o.phase === 'climb' ? clamp((t - T[4]) / 1.8) : /cruise|turb/.test(o.phase) ? 1 : o.phase === 'descent' ? clamp(1 - k * 2) : 0; // 1 = over a cloud sea
        o.deckOpen = i < 7 ? 0 : i === 7 ? k : 1;                                  // 0 = solid deck, 1 = broken, coast visible
        o.turb = o.phase === 'turbulence' ? Math.sin(Math.PI * k) : o.phase === 'cloud' ? .35 * Math.sin(Math.PI * k) : o.phase === 'final' ? .12 : 0;
        o.bank = o.phase === 'climb' ? 9 * Math.sin(Math.PI * k) : o.phase === 'final' ? 11 * Math.pow(Math.sin(Math.PI * clamp(k * 1.6)), 2) : 0; // + = right wing down, window looks lower
        o.sky = t - T[4];                                                            // seconds since the breakthrough
        o.gear = (o.phase === 'final' && k > .02) || i === 10 || i < 3;
        o.belt = i < 5 || i === 6 || i >= 8;
        o.lights = o.sun > .4 ? clamp((o.sun - .4) / .4) : 0;                     // towns switching on
        return o;
      }
    };
  };
})();
