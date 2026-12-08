// The fakes at the page's edges: the picture, the sound, and the screen's clock.
// A test reads what the page asked of them, and sets what they would do on their own.
import { vi } from 'vitest';
import type {
  EventName,
  FlightState,
  FrameInfo,
  Levels,
  Playlist,
  Rect,
  Scene,
  SceneState,
  ScoreSource,
  SongCard,
  Sound,
  Track,
} from '../../src/types.ts';

/** The picture. */
export class FakeScene implements Scene {
  readonly picture = '3d';
  /** Seconds into the flight of the last jump. */
  soughtTo: number | null = null;
  /** Names of the flight events it was told of. */
  events: Array<EventName> = [];
  /** Where the window is on the screen, in pixels. */
  window: Rect = { x: 400, y: 100, w: 200, h: 400 };
  /** Whether the card that names the song can be seen. */
  cardInView = true;
  #frame: { drawn: SceneState; info: FrameInfo } | null = null;

  /** The flight state last drawn: t, p, phase, shade... */
  get drawn(): SceneState {
    return this.#lastFrame().drawn;
  }

  /** What came with it: song, reduced, time... */
  get info(): FrameInfo {
    return this.#lastFrame().info;
  }

  #lastFrame() {
    if (!this.#frame) {
      throw new Error('Nothing has been drawn yet.');
    }
    return this.#frame;
  }

  resize(): void {}

  draw(drawn: SceneState, info: FrameInfo): void {
    this.#frame = { drawn, info };
  }

  seek(s: SceneState): void {
    this.soughtTo = s.t;
  }

  event(name: EventName): void {
    this.events.push(name);
  }

  card(): SongCard {
    return {
      song: this.#frame?.info.song?.title ?? null,
      shown: this.cardInView,
      rect: { x: 40, y: 262, w: 174, h: 80 },
    };
  }

  shadeRect(): Rect {
    return this.window;
  }
}

/** The sound. The page makes a new one for each flight: here that is renew(). */
export class FakeSound implements Sound {
  /** Set to make start() fail. */
  broken = false;
  /** The songs the page drew for this flight. */
  playlist: Playlist = [];
  /** The song playing, from TRACKS, or null. */
  song: Track | null = null;
  status: 'silent' | 'playing' | 'paused' | 'finished' = 'silent';
  levels: Partial<Levels> | null = null;
  soughtTo: number | null = null;
  events: Array<EventName> = [];

  renew(playlist: Playlist): void {
    this.playlist = playlist;
    this.status = 'silent';
    this.song = null;
    this.levels = null;
    this.soughtTo = null;
    this.events = [];
  }

  async start(): Promise<void> {
    if (this.broken) {
      throw new Error('No sound');
    }
    // as in the real one, a finished sound stays finished
    if (this.status !== 'finished') {
      this.status = 'playing';
    }
  }

  pause(): void {
    if (this.status === 'playing') {
      this.status = 'paused';
    }
  }

  resume(): void {
    if (this.status === 'paused') {
      this.status = 'playing';
    }
  }

  finish(): void {
    this.status = 'finished';
  }

  close(): void {
    this.status = 'finished';
  }

  seek(s: FlightState): void {
    this.soughtTo = s.t;
  }

  event(name: EventName): void {
    this.events.push(name);
  }

  setLevels(levels: Partial<Levels>): void {
    this.levels = levels;
  }

  playing(): Track | null {
    return this.song;
  }

  update(): void {}

  score(): ScoreSource | null {
    if (this.status === 'silent') {
      return null;
    }
    return this.song ? 'recorded' : 'loading';
  }
}

/** The screen and the clock: time, and the page's timeouts with it, moves only when a test says. */
export class FakeFrames {
  #now = 0;
  #waiting: Array<FrameRequestCallback> = [];
  #worker = new EventTarget();

  install(): void {
    const worker = this.#worker;
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('performance', { now: () => this.#now });
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) =>
      this.#waiting.push(callback),
    );
    vi.stubGlobal(
      'Worker',
      class {
        addEventListener = worker.addEventListener.bind(worker);
      },
    );
    vi.stubGlobal(
      'URL',
      class extends URL {
        static override createObjectURL() {
          return 'blob:timer';
        }
      },
    );
  }

  /** Draw a frame every 100 ms for this many seconds. (The page counts at most 2 s a frame.) */
  advance(seconds: number): void {
    this.#pass(seconds, () => {
      for (const callback of this.#waiting.splice(0)) {
        callback(this.#now);
      }
    });
  }

  /** This many seconds in a hidden tab: nothing is drawn, only the worker's timer goes off. */
  advanceHidden(seconds: number): void {
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
    this.#pass(seconds, () => this.#worker.dispatchEvent(new MessageEvent('message', { data: 0 })));
    hidden.mockRestore();
  }

  #pass(seconds: number, step: () => void): void {
    for (let i = 0; i < Math.round(seconds * 10); i++) {
      this.#now += 100;
      vi.advanceTimersByTime(100);
      step();
    }
  }
}
