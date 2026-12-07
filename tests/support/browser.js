// The fakes at the page's edges: the picture, the sound, and the screen's clock.
// A test reads what the page asked of them, and sets what they would do on their own.
import { vi } from 'vitest';

/** The picture. Same API as WS.createScene in site/scene.js. */
export class FakeScene {
  /** The flight state last drawn: t, p, phase, shade... */
  drawn = null;
  /** What came with it: song, reduced, time... */
  env = null;
  /** Seconds into the flight of the last jump. */
  soughtTo = null;
  /** Names of the flight events it was told of. */
  events = [];
  /** Where the window is on the screen, in pixels. */
  window = { x: 400, y: 100, w: 200, h: 400 };
  /** Whether the card that names the song can be seen. */
  cardInView = true;

  resize() {}
  draw(s, env) { this.drawn = s; this.env = env; }
  seek(s) { this.soughtTo = s.t; }
  event(name) { this.events.push(name); }
  songShown() { return this.cardInView; }
  card() { return { song: this.env?.song?.title ?? null, shown: this.cardInView }; }
  shadeRect() { return this.window; }
}

/** The sound. Same API as WS.createSound in site/sound.js; each createSound() makes it new again. */
export class FakeSound {
  /** Set to make start() fail. */
  broken = false;
  /** The song playing, from WS.music.list, or null. */
  song = null;
  /** silent, playing, paused or finished. */
  status = 'silent';
  levels = null;
  soughtTo = null;
  events = [];

  renew() { this.status = 'silent'; this.song = null; this.levels = null; this.soughtTo = null; this.events = []; }

  async start() {
    if (this.broken) throw new Error('No sound');
    if (this.status !== 'finished') this.status = 'playing'; // as in the real one, a finished sound stays finished
  }
  pause() { if (this.status === 'playing') this.status = 'paused'; }
  resume() { if (this.status === 'paused') this.status = 'playing'; }
  finish() { this.status = 'finished'; }
  seek(s) { this.soughtTo = s.t; }
  event(name) { this.events.push(name); }
  setLevels(levels) { this.levels = levels; }
  playing() { return this.song; }
  update() {}
  beat() { return 0; }
  score() { return this.song ? 'recorded' : 'loading'; }
}

/** The screen and the clock: time, and the page's timeouts with it, moves only when a test says. */
export class FakeFrames {
  #now = 0;
  #waiting = [];
  #worker = null;

  install() {
    const frames = this;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('performance', { now: () => this.#now });
    vi.stubGlobal('requestAnimationFrame', callback => this.#waiting.push(callback));
    vi.stubGlobal('Worker', class { constructor() { frames.#worker = this; } });
    vi.stubGlobal('URL', class extends URL { static createObjectURL() { return 'blob:timer'; } });
  }

  /** Draw a frame every 100 ms for this many seconds. (The page counts at most 2 s a frame.) */
  advance(seconds) {
    this.#pass(seconds, () => this.#waiting.splice(0).forEach(callback => callback(this.#now)));
  }

  /** This many seconds in a hidden tab: nothing is drawn, only the worker's timer goes off. */
  advanceHidden(seconds) {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    this.#pass(seconds, () => this.#worker.onmessage({ data: 0 }));
    hidden.mockRestore();
  }

  #pass(seconds, step) {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      this.#now += 100;
      vi.advanceTimersByTime(100);
      step();
    }
  }
}
