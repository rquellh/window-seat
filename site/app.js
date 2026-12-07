// The page: start card, controls, and the loop that runs the flight, picture and sound together.
(function () {
const WS = window.WS = window.WS || {};
WS.startApp = function () {
const $ = id => document.getElementById(id), cv = $('c');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let kind = 'preview', flight = WS.createFlight(kind), mode = 'gate', t = 0, time = 0, last = performance.now(), next = 0, upd = 0, shade = 0, drag = null, idleT, capLeft = 0, song = null, songT;
const scene = WS.createScene(cv);
// ?flight=preview or full picks the flight, and ?at=seconds starts it part way along
const link = new URLSearchParams(location.search);
let startAt = Number(link.get('at')) || 0;
if (link.get('flight') === 'full') $('p45').checked = true;
let sound = WS.createSound();
const LICENSES = { 'CC0': 'publicdomain/zero/1.0/', 'CC BY 3.0': 'licenses/by/3.0/', 'CC BY 4.0': 'licenses/by/4.0/' };
for (const m of WS.music.list) {
  const li = document.createElement('li'), link = (text, href) => { const a = document.createElement('a'); a.textContent = text; a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
  li.append(link(m.title, m.url), ' by ' + m.artist + ', ', link(m.license, 'https://creativecommons.org/' + LICENSES[m.license])); $('credits').querySelector('ul').append(li);
}

const state = () => Object.assign(flight.at(t), { shade });
const resize = () => scene.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1), $('bar').hidden ? 64 : $('bar').offsetHeight);
const levels = () => sound.setLevels({ music: +$('music').value, cabin: +$('cabin').value });
function say(name) {
  const c = WS.voice && WS.voice.clips && WS.voice.clips[name]; if (!c) return;
  $('cap').textContent = c.text; $('cap').classList.add('on'); capLeft = c.dur + 1.5;
}
const hush = () => { capLeft = 0; $('cap').classList.remove('on'); };
function nowPlaying() { // the booklet in the seat pocket shows the song; if it is out of view, show it briefly on screen
  const p = sound.playing(); if (p === song) return;
  song = p; clearTimeout(songT); $('song').classList.remove('on');
  if (!p || (scene.songShown && scene.songShown())) return;
  $('song').textContent = p.title + ' by ' + p.artist; $('song').classList.add('on'); songT = setTimeout(() => $('song').classList.remove('on'), 7000);
}
function wake() {
  document.body.classList.remove('idle'); clearTimeout(idleT);
  idleT = setTimeout(() => { if (mode === 'fly') document.body.classList.add('idle'); }, 5000);
}
function setPlay() { $('play').textContent = mode === 'pause' ? 'Resume' : 'Pause'; wake(); }
function seekTo(v) {
  t = v; next = flight.events.findIndex(e => e.t > t); if (next < 0) next = flight.events.length;
  hush(); const s = state(); scene.seek(s); sound.seek(s);
}
async function board(e) {
  e.preventDefault(); if (mode !== 'gate') return;
  mode = 'boarding'; kind = $('p45').checked ? 'full' : 'preview'; flight = WS.createFlight(kind); t = 0; next = 0; shade = 0; $('shade').value = 0;
  try { await sound.start(state()); } catch (x) { mode = 'gate'; $('board').textContent = 'Sound could not start. Try again'; return; }
  $('board').textContent = 'Board'; levels(); if (startAt > 0) seekTo(Math.min(startAt, flight.duration - 1)); else scene.seek(state()); startAt = 0; last = performance.now(); mode = 'fly';
  document.activeElement.blur(); $('pass').classList.add('away'); $('bar').hidden = false;
  resize(); setPlay();
}
function arrive() {
  mode = 'landed'; sound.finish(); wake();
  $('form').hidden = true; $('after').hidden = false; $('bar').hidden = true; resize();
  setTimeout(() => $('pass').classList.remove('away'), 1800);
}
function toggle() {
  if (mode === 'fly') { mode = 'pause'; sound.pause(); } else if (mode === 'pause') { mode = 'fly'; sound.resume(); last = performance.now(); }
  setPlay();
}
$('form').onsubmit = board;
$('again').onclick = () => { $('form').hidden = false; $('after').hidden = true; sound.pause(); sound = WS.createSound(); song = null; t = 0; shade = 0; scene.seek(state()); mode = 'gate'; };
$('play').onclick = toggle;
$('way').oninput = e => { if (mode === 'fly' || mode === 'pause') seekTo(Math.min(e.target.value * flight.duration, flight.duration - 3)); };
$('shade').oninput = e => { shade = +e.target.value; };
$('music').oninput = $('cabin').oninput = levels;
const inWin = e => { const r = scene.shadeRect(); return e.clientX > r.x && e.clientX < r.x + r.w && e.clientY > r.y && e.clientY < r.y + r.h; };
cv.addEventListener('pointerdown', e => { if (inWin(e)) { drag = { y: e.clientY, s: shade }; try { cv.setPointerCapture(e.pointerId); } catch (_) {} } });
cv.addEventListener('pointermove', e => {
  cv.style.cursor = inWin(e) ? 'ns-resize' : 'default';
  if (drag) { shade = Math.min(1, Math.max(0, drag.s + (e.clientY - drag.y) / scene.shadeRect().h)); $('shade').value = shade; }
});
for (const ev of ['pointerup', 'pointercancel']) cv.addEventListener(ev, () => { drag = null; });
addEventListener('keydown', e => { wake(); if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); toggle(); } });
for (const ev of ['pointermove', 'pointerdown', 'focusin']) addEventListener(ev, wake);
addEventListener('resize', resize);

function tick() { // everything but the picture, so it also runs in a hidden tab
  const now = performance.now(), dt = Math.min(2, Math.max(0, (now - last) / 1000)); last = now;
  if (mode !== 'pause') { time += dt; if (capLeft > 0 && (capLeft -= dt) <= 0) hush(); }
  if (mode === 'fly') {
    t = Math.min(flight.duration, t + dt);
    while (mode === 'fly' && next < flight.events.length && flight.events[next].t <= t) {
      const n = flight.events[next++].name; scene.event(n); sound.event(n); say(n); if (n === 'arrive') arrive();
    }
    if ((upd += dt) > .1) { upd = 0; sound.update(state()); nowPlaying(); $('way').value = t / flight.duration; }
  }
  return mode === 'pause' ? 0 : dt;
}
function frame() {
  const dt = tick();
  scene.draw(state(), { time, dt: Math.min(dt, .1), beat: sound.beat(), reduced, song });
  requestAnimationFrame(frame);
}
try { // worker timers are not throttled in background tabs
  const w = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 100)'], { type: 'text/javascript' })));
  w.onmessage = () => { if (document.hidden && mode === 'fly') tick(); };
} catch (e) {}
resize(); scene.seek(state()); requestAnimationFrame(frame);
// what is going on, for tests: most of it is drawn or heard, so it is not in the page
window.flightReport = () => ({
  mode, kind, t, duration: flight.duration, phase: flight.at(t).phase, shade, song: song && song.title, score: sound.score ? sound.score() : null,
  picture: scene.card ? '3d' : '2d', card: scene.card ? scene.card() : null, window: scene.shadeRect()
});
};
})();
