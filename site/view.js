// One viewpoint for everything. Metres, origin = the passenger's eye. +X forward (nose), +Y up, +Z right (out of the window).
(function () {
  var WS = window.WS = window.WS || {};
  WS.geo = {
    wallZ: .5,                                             // inner face of the pane
    win: { x: .27, y: -.04, w: .27, h: .37 },              // your window: centre and size
    pitch: .51,                                            // window spacing; the next one FORWARD is at x + pitch
    seatX: .70                                             // back of the seat ahead
  };
  // yaw is measured from forward (+X) toward the window (+Z); 90 would be square to the wall
  WS.aim = function (aspect) {
    var narrow = Math.max(0, Math.min(1, (1.25 - aspect) / .7));   // 0 desktop .. 1 phone
    return { yaw: 47 + 11.5 * narrow, tilt: -7.5 - 6.5 * narrow, fov: 58.5 + 17 * narrow };
  };
  WS.createView = function () {
    var cam = new THREE.PerspectiveCamera(52, 1.6, .02, 60000), w = 1, h = 1, v = new THREE.Vector3();
    return {
      camera: cam,
      resize: function (W, H) {
        w = W; h = H; var a = WS.aim(W / H), y = a.yaw * Math.PI / 180, t = a.tilt * Math.PI / 180;
        cam.aspect = W / H; cam.fov = a.fov; cam.updateProjectionMatrix();
        cam.position.set(0, 0, 0); cam.up.set(0, 1, 0);
        cam.lookAt(Math.cos(y) * Math.cos(t), Math.sin(t), Math.sin(y) * Math.cos(t)); cam.updateMatrixWorld(true);
      },
      // CSS-pixel bounding box of window n (0 = yours, 1 = the next forward)
      rect: function (n) {
        var G = WS.geo, g = G.win, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
        [-1, 1].forEach(function (i) { [-1, 1].forEach(function (j) {
          v.set(g.x + (n || 0) * G.pitch + i * g.w / 2, g.y + j * g.h / 2, G.wallZ).project(cam);
          var px = (v.x + 1) / 2 * w, py = (1 - v.y) / 2 * h;
          x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        }); });
        return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
      }
    };
  };
})();
