/** The page: the start card, the controls, and the loop that runs the flight, picture and sound together. */
import { createFlight } from './flight.ts';
import { clamp } from './math.ts';
import { TRACKS } from './music.ts';
import type {
  EventName,
  FlightKind,
  License,
  Mode,
  Scene,
  SceneState,
  Sound,
  Track,
} from './types.ts';
import { CLIPS } from './voice.ts';

/** The app's edges, which tests replace. */
export interface Edges {
  createScene(canvas: HTMLCanvasElement): Scene;
  createSound(): Sound;
}

const LICENSES: Record<License, string> = {
  CC0: 'publicdomain/zero/1.0/',
  'CC BY 3.0': 'licenses/by/3.0/',
  'CC BY 4.0': 'licenses/by/4.0/',
};

/** An element the page must have. */
function find<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`The page has no ${type.name} #${id}.`);
  return element;
}

function creditsLink(text: string, href: string): HTMLAnchorElement {
  const a = document.createElement('a');
  a.textContent = text;
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener';
  return a;
}

function listCredits(list: HTMLElement): void {
  for (const { title, url, artist, license } of TRACKS) {
    const item = document.createElement('li');
    const terms = creditsLink(license, `https://creativecommons.org/${LICENSES[license]}`);
    item.append(creditsLink(title, url), ` by ${artist}, `, terms);
    list.append(item);
  }
}

export function startApp({ createScene, createSound }: Edges): void {
  const canvas = find('c', HTMLCanvasElement);
  const pass = find('pass', HTMLElement);
  const form = find('form', HTMLFormElement);
  const full = find('p45', HTMLInputElement);
  const boardButton = find('board', HTMLButtonElement);
  const after = find('after', HTMLElement);
  const bar = find('bar', HTMLElement);
  const play = find('play', HTMLButtonElement);
  const way = find('way', HTMLInputElement);
  const shadeSlider = find('shade', HTMLInputElement);
  const musicSlider = find('music', HTMLInputElement);
  const cabinSlider = find('cabin', HTMLInputElement);
  const caption = find('cap', HTMLElement);
  const songName = find('song', HTMLElement);

  // ?flight=preview or full picks the flight, and ?at=seconds starts the first one part way along
  const link = new URLSearchParams(location.search);
  let startAt = Number(link.get('at')) || 0;
  if (link.get('flight') === 'full') full.checked = true;
  listCredits(find('credit-list', HTMLElement));

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = createScene(canvas);
  let sound = createSound();
  let kind: FlightKind = 'preview';
  let flight = createFlight(kind);
  let mode: Mode = 'gate';
  let t = 0;
  let nextEvent = 0;
  let shade = 0;
  let drag: { y: number; shade: number } | null = null;
  let song: Track | null = null;
  let time = 0; // seconds the picture has been running
  let last = performance.now();
  let sinceUpdate = 0;
  let captionLeft = 0;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;
  let songTimer: ReturnType<typeof setTimeout> | undefined;

  const state = (): SceneState => ({ ...flight.at(t), shade });

  function resize(): void {
    const inset = bar.hidden ? 64 : bar.offsetHeight;
    scene.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1), inset);
  }

  function setLevels(): void {
    sound.setLevels({ music: Number(musicSlider.value), cabin: Number(cabinSlider.value) });
  }

  function say(name: EventName): void {
    const clip = CLIPS[name];
    if (!clip) return;
    caption.textContent = clip.text;
    caption.classList.add('on');
    captionLeft = clip.dur + 1.5;
  }

  function hush(): void {
    captionLeft = 0;
    caption.classList.remove('on');
  }

  /** The card in the seat pocket names the song; if it is out of view, name it on screen for a while. */
  function nameSong(): void {
    const playing = sound.playing();
    if (playing === song) return;
    song = playing;
    clearTimeout(songTimer);
    songName.classList.remove('on');
    if (!song || scene.card()?.shown) return;
    songName.textContent = `${song.title} by ${song.artist}`;
    songName.classList.add('on');
    songTimer = setTimeout(() => songName.classList.remove('on'), 7000);
  }

  /** Show the controls, until the visitor has done nothing for a while. */
  function wake(): void {
    document.body.classList.remove('idle');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (mode === 'fly') document.body.classList.add('idle');
    }, 5000);
  }

  function showPlay(): void {
    play.textContent = mode === 'pause' ? 'Resume' : 'Pause';
    wake();
  }

  function seekTo(to: number): void {
    t = to;
    const next = flight.events.findIndex((event) => event.t > t);
    nextEvent = next < 0 ? flight.events.length : next;
    hush();
    scene.seek(state());
    sound.seek(state());
  }

  async function board(): Promise<void> {
    if (mode !== 'gate') return;
    mode = 'boarding';
    kind = full.checked ? 'full' : 'preview';
    flight = createFlight(kind);
    t = 0;
    nextEvent = 0;
    shade = 0;
    shadeSlider.value = '0';
    try {
      await sound.start(state());
    } catch {
      mode = 'gate';
      boardButton.textContent = 'Sound could not start. Try again';
      return;
    }
    boardButton.textContent = 'Board';
    setLevels();
    if (startAt > 0) seekTo(Math.min(startAt, flight.duration - 1));
    else scene.seek(state());
    startAt = 0;
    last = performance.now();
    mode = 'fly';
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    pass.classList.add('away');
    bar.hidden = false;
    resize();
    showPlay();
  }

  function arrive(): void {
    mode = 'landed';
    sound.finish();
    wake();
    form.hidden = true;
    after.hidden = false;
    bar.hidden = true;
    resize();
    setTimeout(() => pass.classList.remove('away'), 1800);
  }

  function backToGate(): void {
    form.hidden = false;
    after.hidden = true;
    sound.pause();
    sound = createSound();
    song = null;
    t = 0;
    shade = 0;
    scene.seek(state());
    mode = 'gate';
  }

  function togglePause(): void {
    if (mode === 'fly') {
      mode = 'pause';
      sound.pause();
    } else if (mode === 'pause') {
      mode = 'fly';
      sound.resume();
      last = performance.now();
    }
    showPlay();
  }

  function onWindow({ clientX, clientY }: PointerEvent): boolean {
    const { x, y, w, h } = scene.shadeRect();
    return clientX > x && clientX < x + w && clientY > y && clientY < y + h;
  }

  function announceEvents(): void {
    while (mode === 'fly') {
      const event = flight.events[nextEvent];
      if (!event || event.t > t) return;
      nextEvent++;
      scene.event(event.name);
      sound.event(event.name);
      say(event.name);
      if (event.name === 'arrive') arrive();
    }
  }

  /** Everything but the picture, so that it also runs in a hidden tab. Returns the seconds that passed. */
  function tick(): number {
    const now = performance.now();
    const dt = clamp((now - last) / 1000, 0, 2);
    last = now;
    if (mode === 'pause') return 0;
    time += dt;
    if (captionLeft > 0) {
      captionLeft -= dt;
      if (captionLeft <= 0) hush();
    }
    if (mode !== 'fly') return dt;
    t = Math.min(flight.duration, t + dt);
    announceEvents();
    sinceUpdate += dt;
    if (sinceUpdate > 0.1) {
      sinceUpdate = 0;
      sound.update(state());
      nameSong();
      way.value = String(t / flight.duration);
    }
    return dt;
  }

  function frame(): void {
    requestAnimationFrame(frame); // first, so that one bad frame cannot stop the rest
    const dt = Math.min(tick(), 0.1);
    scene.draw(state(), { time, dt, reduced, song });
  }

  /** Browsers slow the timers of a hidden tab, but not a worker's. */
  function tickWhenHidden(): void {
    const code = 'setInterval(() => postMessage(0), 100)';
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    worker.addEventListener('message', () => {
      if (document.hidden && mode === 'fly') tick();
    });
  }

  function listen(): void {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      void board();
    });
    find('again', HTMLButtonElement).addEventListener('click', backToGate);
    play.addEventListener('click', togglePause);
    way.addEventListener('input', () => {
      if (mode !== 'fly' && mode !== 'pause') return;
      seekTo(Math.min(Number(way.value) * flight.duration, flight.duration - 3));
    });
    shadeSlider.addEventListener('input', () => {
      shade = Number(shadeSlider.value);
    });
    musicSlider.addEventListener('input', setLevels);
    cabinSlider.addEventListener('input', setLevels);

    canvas.addEventListener('pointerdown', (e) => {
      if (!onWindow(e)) return;
      drag = { y: e.clientY, shade };
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      canvas.style.cursor = onWindow(e) ? 'ns-resize' : 'default';
      if (!drag) return;
      shade = clamp(drag.shade + (e.clientY - drag.y) / scene.shadeRect().h);
      shadeSlider.value = String(shade);
    });
    for (const type of ['pointerup', 'pointercancel']) {
      canvas.addEventListener(type, () => {
        drag = null;
      });
    }

    window.addEventListener('keydown', (e) => {
      wake();
      if (e.code !== 'Space' || e.target !== document.body) return;
      e.preventDefault();
      togglePause();
    });
    for (const type of ['pointermove', 'pointerdown', 'focusin'])
      window.addEventListener(type, wake);
    window.addEventListener('resize', resize);
  }

  window.flightReport = () => ({
    mode,
    kind,
    t,
    duration: flight.duration,
    phase: flight.at(t).phase,
    shade,
    song: song?.title ?? null,
    score: sound.score(),
    picture: scene.picture,
    card: scene.card(),
    window: scene.shadeRect(),
  });

  listen();
  tickWhenHidden();
  resize();
  scene.seek(state());
  requestAnimationFrame(frame);
}
