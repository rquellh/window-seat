/** The page: the start card, the controls, and the loop that runs the flight, picture and sound together. */
import { createFlight } from './flight.ts';
import { Heard } from './heard.ts';
import { clamp } from './math.ts';
import { drawPlaylist } from './music.ts';
import { must } from './must.ts';
import type {
  EventName,
  FlightKind,
  FlightReport,
  Mode,
  Playlist,
  Scene,
  SceneState,
  Sound,
  Track,
} from './types.ts';
import { CLIPS } from './voice.ts';

/** The app's edges, which tests replace. */
export interface Edges {
  createScene: (canvas: HTMLCanvasElement) => Scene;
  createSound: (playlist: Playlist) => Sound;
}

/** An element the page must have. */
function find<T extends HTMLElement = HTMLElement>(id: string): T {
  return must(document.querySelector<T>(`#${id}`));
}

class App {
  readonly #canvas = find<HTMLCanvasElement>('c');
  readonly #pass = find('pass');
  readonly #form = find<HTMLFormElement>('form');
  readonly #full = find<HTMLInputElement>('p45');
  readonly #boardButton = find('board');
  readonly #after = find('after');
  readonly #bar = find('bar');
  readonly #play = find('play');
  readonly #way = find<HTMLInputElement>('way');
  readonly #shadeSlider = find<HTMLInputElement>('shade');
  readonly #musicSlider = find<HTMLInputElement>('music');
  readonly #planeSlider = find<HTMLInputElement>('plane');
  readonly #peopleSlider = find<HTMLInputElement>('people');
  readonly #captainSlider = find<HTMLInputElement>('captain');
  readonly #caption = find('cap');
  readonly #songName = find<HTMLAnchorElement>('song');
  readonly #cardLink = find<HTMLAnchorElement>('card');

  readonly #reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  readonly #edges: Edges;
  readonly #scene: Scene;
  readonly #heard = new Heard();
  /** ?flight=preview or full picks the flight; ?at=seconds and ?songs=slug,slug are for the first one only. */
  readonly #link = new URLSearchParams(location.search);
  #playlist: Playlist;
  #sound: Sound;

  #mode: Mode = 'gate';
  #kind: FlightKind = 'preview';
  #flight = createFlight(this.#kind);
  /** Seconds into the flight. */
  #t = 0;
  /** Where the first flight starts. */
  #startAt = 0;
  #nextEvent = 0;
  #shade = 0;
  #drag: { y: number; shade: number } | null = null;
  #song: Track | null = null;
  /** Seconds the picture has been running. */
  #time = 0;
  #last = performance.now();
  #sinceUpdate = 0;
  /** Seconds until the caption goes away. */
  #captionLeft = 0;
  #idleTimer: ReturnType<typeof setTimeout> | undefined;
  #songTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(edges: Edges) {
    this.#edges = edges;
    this.#scene = edges.createScene(this.#canvas);
    const wanted = this.#link.get('songs')?.split(',') ?? [];
    this.#playlist = drawPlaylist({ heard: this.#heard.titles, wanted });
    this.#sound = edges.createSound(this.#playlist);
  }

  start(): void {
    this.#readLink();
    this.#listenToCard();
    this.#listenToControls();
    this.#listenToWindow();
    this.#listenToVisitor();
    this.#tickWhenHidden();
    this.#resize();
    this.#scene.seek(this.#state());
    requestAnimationFrame(this.#frame);
  }

  report(): FlightReport {
    return {
      mode: this.#mode,
      kind: this.#kind,
      t: this.#t,
      duration: this.#flight.duration,
      phase: this.#flight.at(this.#t).phase,
      shade: this.#shade,
      song: this.#song?.title ?? null,
      playlist: this.#playlist.map(({ title }) => title),
      score: this.#sound.score(),
      picture: this.#scene.picture,
      card: this.#scene.card(),
      window: this.#scene.shadeRect(),
    };
  }

  #readLink(): void {
    this.#startAt = Number(this.#link.get('at')) || 0;
    if (this.#link.get('flight') === 'full') {
      this.#full.checked = true;
    }
  }

  #listenToCard(): void {
    this.#form.addEventListener('submit', (e) => {
      e.preventDefault();
      void this.#board();
    });
    find('again').addEventListener('click', () => this.#backToGate());
  }

  #listenToControls(): void {
    this.#play.addEventListener('click', () => this.#togglePause());
    this.#way.addEventListener('input', () => {
      if (this.#mode === 'fly' || this.#mode === 'pause') {
        const { duration } = this.#flight;
        this.#seekTo(Math.min(Number(this.#way.value) * duration, duration - 3));
      }
    });
    this.#shadeSlider.addEventListener('input', () => {
      this.#shade = Number(this.#shadeSlider.value);
    });
    const sliders = [this.#musicSlider, this.#planeSlider, this.#peopleSlider, this.#captainSlider];
    for (const slider of sliders) {
      slider.addEventListener('input', () => this.#setLevels());
    }
  }

  /** Dragging on the window moves its shade. */
  #listenToWindow(): void {
    const canvas = this.#canvas;
    canvas.addEventListener('pointerdown', (e) => {
      if (!this.#onWindow(e)) {
        return;
      }
      this.#drag = { y: e.clientY, shade: this.#shade };
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      canvas.style.cursor = this.#onWindow(e) ? 'ns-resize' : 'default';
      if (!this.#drag) {
        return;
      }
      const moved = (e.clientY - this.#drag.y) / this.#scene.shadeRect().h;
      this.#shade = clamp(this.#drag.shade + moved);
      this.#shadeSlider.value = String(this.#shade);
    });
    for (const type of ['pointerup', 'pointercancel']) {
      canvas.addEventListener(type, () => {
        this.#drag = null;
      });
    }
  }

  #listenToVisitor(): void {
    window.addEventListener('keydown', (e) => {
      this.#wake();
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        this.#togglePause();
      }
    });
    for (const link of [this.#songName, this.#cardLink]) {
      link.addEventListener('click', () => link.blur()); // so that the space bar pauses
    }
    for (const type of ['pointermove', 'pointerdown', 'focusin']) {
      window.addEventListener(type, () => this.#wake());
    }
    window.addEventListener('resize', () => this.#resize());
  }

  #onWindow({ clientX, clientY }: PointerEvent): boolean {
    const { x, y, w, h } = this.#scene.shadeRect();
    return clientX > x && clientX < x + w && clientY > y && clientY < y + h;
  }

  #state(): SceneState {
    return { ...this.#flight.at(this.#t), shade: this.#shade };
  }

  #resize(): void {
    const inset = this.#bar.hidden ? 64 : this.#bar.offsetHeight;
    this.#scene.resize(innerWidth, innerHeight, Math.min(2, devicePixelRatio || 1), inset);
    this.#linkSong();
  }

  #setLevels(): void {
    this.#sound.setLevels({
      music: Number(this.#musicSlider.value),
      plane: Number(this.#planeSlider.value),
      people: Number(this.#peopleSlider.value),
      captain: Number(this.#captainSlider.value),
    });
    if (this.#captainIsOff()) {
      this.#hush();
    }
  }

  #captainIsOff(): boolean {
    return Number(this.#captainSlider.value) === 0;
  }

  #say(name: EventName): void {
    const clip = CLIPS[name];
    if (!clip || this.#captainIsOff()) {
      return;
    }
    this.#caption.textContent = clip.text;
    this.#caption.classList.add('on');
    this.#captionLeft = clip.dur + 1.5;
  }

  #hush(): void {
    this.#captionLeft = 0;
    this.#caption.classList.remove('on');
  }

  /** Links to the song's own page: from its card in the seat pocket or, if that is out of view, from its name on screen. */
  #linkSong(): void {
    const song = this.#song;
    const card = this.#scene.card();
    const name = this.#songName;
    const link = this.#cardLink;
    link.hidden = !song || !card?.shown;
    name.hidden = !song || !link.hidden;
    if (!song) {
      return;
    }
    name.href = song.url;
    name.textContent = name.hidden ? '' : `${song.title} by ${song.artist}`;
    link.href = song.url;
    link.title = `${song.title} by ${song.artist} (${song.license})`;
    if (card) {
      const { x, y, w, h } = card.rect;
      Object.assign(link.style, {
        left: `${x}px`,
        top: `${y}px`,
        width: `${w}px`,
        height: `${h}px`,
      });
    }
  }

  /** When the song changes. If its name is on screen, it stays a while, then comes and goes with the controls. */
  #nameSong(): void {
    const playing = this.#sound.playing();
    if (playing === this.#song) {
      return;
    }
    const name = this.#songName;
    this.#song = playing;
    clearTimeout(this.#songTimer);
    name.classList.remove('on');
    if (playing) {
      this.#heard.add(playing.title);
    }
    this.#linkSong();
    name.classList.add('on');
    this.#songTimer = setTimeout(() => name.classList.remove('on'), 7000);
  }

  /** Show the controls, until the visitor has done nothing for a while. */
  #wake(): void {
    document.body.classList.remove('idle');
    clearTimeout(this.#idleTimer);
    this.#idleTimer = setTimeout(() => {
      if (this.#mode === 'fly') {
        document.body.classList.add('idle');
      }
    }, 5000);
  }

  #showPlay(): void {
    this.#play.textContent = this.#mode === 'pause' ? 'Resume' : 'Pause';
    this.#wake();
  }

  #seekTo(t: number): void {
    this.#t = t;
    const next = this.#flight.events.findIndex((event) => event.t > t);
    this.#nextEvent = next < 0 ? this.#flight.events.length : next;
    this.#hush();
    this.#scene.seek(this.#state());
    this.#sound.seek(this.#state());
  }

  async #board(): Promise<void> {
    if (this.#mode !== 'gate') {
      return;
    }
    this.#mode = 'boarding';
    this.#kind = this.#full.checked ? 'full' : 'preview';
    this.#flight = createFlight(this.#kind);
    this.#t = 0;
    this.#nextEvent = 0;
    this.#shade = 0;
    this.#shadeSlider.value = '0';
    try {
      await this.#sound.start(this.#state());
    } catch {
      this.#mode = 'gate';
      this.#boardButton.textContent = 'Sound could not start. Try again';
      return;
    }
    this.#boardButton.textContent = 'Board';
    this.#setLevels();
    if (this.#startAt > 0) {
      this.#seekTo(Math.min(this.#startAt, this.#flight.duration - 1));
    } else {
      this.#scene.seek(this.#state());
    }
    this.#startAt = 0;
    this.#last = performance.now();
    this.#mode = 'fly';
    document.querySelector<HTMLElement>(':focus')?.blur(); // so that the space bar pauses
    this.#pass.classList.add('away');
    this.#bar.hidden = false;
    this.#resize();
    this.#showPlay();
  }

  #arrive(): void {
    this.#mode = 'landed';
    this.#sound.finish();
    this.#wake();
    this.#form.hidden = true;
    this.#after.hidden = false;
    this.#bar.hidden = true;
    this.#resize();
    setTimeout(() => this.#pass.classList.remove('away'), 1800);
  }

  #backToGate(): void {
    this.#form.hidden = false;
    this.#after.hidden = true;
    this.#sound.close();
    this.#playlist = drawPlaylist({ heard: this.#heard.titles });
    this.#sound = this.#edges.createSound(this.#playlist);
    this.#song = null;
    this.#linkSong();
    this.#t = 0;
    this.#shade = 0;
    this.#scene.seek(this.#state());
    this.#mode = 'gate';
  }

  #togglePause(): void {
    if (this.#mode === 'fly') {
      this.#mode = 'pause';
      this.#sound.pause();
    } else if (this.#mode === 'pause') {
      this.#mode = 'fly';
      this.#sound.resume();
      this.#last = performance.now();
    }
    this.#showPlay();
  }

  #announceEvents(): void {
    const { events } = this.#flight;
    for (
      let event = events[this.#nextEvent];
      event && event.t <= this.#t;
      event = events[this.#nextEvent]
    ) {
      this.#nextEvent++;
      this.#scene.event(event.name);
      this.#sound.event(event.name);
      this.#say(event.name);
      if (event.name === 'arrive') {
        this.#arrive();
      }
    }
  }

  /** Everything but the picture, so that it also runs in a hidden tab. Returns the seconds that passed. */
  #tick(): number {
    const now = performance.now();
    const dt = clamp((now - this.#last) / 1000, 0, 2);
    this.#last = now;
    if (this.#mode === 'pause') {
      return 0;
    }
    this.#time += dt;
    if (this.#captionLeft > 0) {
      this.#captionLeft -= dt;
      if (this.#captionLeft <= 0) {
        this.#hush();
      }
    }
    if (this.#mode === 'fly') {
      this.#fly(dt);
    }
    return dt;
  }

  #fly(dt: number): void {
    const { duration } = this.#flight;
    this.#t = Math.min(duration, this.#t + dt);
    this.#announceEvents();
    this.#sinceUpdate += dt;
    if (this.#sinceUpdate > 0.1) {
      this.#sinceUpdate = 0;
      this.#sound.update(this.#state());
      this.#nameSong();
      this.#way.value = String(this.#t / duration);
    }
  }

  readonly #frame = (): void => {
    requestAnimationFrame(this.#frame); // first, so that one bad frame cannot stop the rest
    const dt = Math.min(this.#tick(), 0.1);
    this.#scene.draw(this.#state(), {
      time: this.#time,
      dt,
      reduced: this.#reduced,
      song: this.#song,
    });
  };

  /** Browsers slow the timers of a hidden tab, but not a worker's. */
  #tickWhenHidden(): void {
    const code = 'setInterval(() => postMessage(0), 100)';
    const worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
    worker.addEventListener('message', () => {
      if (document.hidden && this.#mode === 'fly') {
        this.#tick();
      }
    });
  }
}

export function startApp(edges: Edges): void {
  const app = new App(edges);
  app.start();
  window.flightReport = () => app.report();
}
