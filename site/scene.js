// Puts the two halves together: the world outside, then the cabin in front of it. Same API as the 2D scene.
(function () {
  var WS = window.WS = window.WS || {};
  var flat = WS.createScene; // the painted 2D version, for browsers without WebGL
  WS.createScene = function (canvas) {
    try { return create(canvas); } catch (e) { if (!flat) throw e; return flat(canvas); }
  };
  function create(canvas) {
    var r = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; r.autoClear = false;
    var view = WS.createView(), out = WS.createOutside(r, view), cabin = WS.createCabin(r, view);
    return {
      resize: function (w, h, dpr, inset) {
        r.setPixelRatio(Math.min(2, dpr)); r.setSize(w, h, false); view.resize(w, h);
        out.resize(w, h, dpr); cabin.resize(w, h, dpr, inset);
      },
      draw: function (s, env) {
        out.prerender(s, env);
        env.light = out.light(); env.outside = out.texture();
        cabin.update(s, env);
        r.setRenderTarget(null); r.clear();
        r.render(out.scene, view.camera); r.clearDepth(); r.render(cabin.scene, view.camera);
      },
      event: function (n) { out.event(n); cabin.event(n); },
      seek: function (s) { out.seek(s); cabin.seek(s); },
      songShown: cabin.songShown,
      card: function () { return cabin.card(); },
      shadeRect: function () { return view.rect(0); }
    };
  }
})();
