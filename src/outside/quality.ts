/** Draws less when frames come too slowly. */
import { must } from '../must.ts';
interface Settings {
  /** Resolution of each frame, then of the smooth picture they build up; 1 is one CSS pixel. */
  frameScale: number;
  pictureScale: number;
  /** Steps taken through the cloud. */
  steps: number;
}

const LEVELS: Array<Settings> = [
  { frameScale: 1, pictureScale: 1.6, steps: 72 },
  { frameScale: 0.78, pictureScale: 1.4, steps: 60 },
  { frameScale: 0.6, pictureScale: 1, steps: 46 },
  { frameScale: 0.45, pictureScale: 1, steps: 34 },
];

/** Milliseconds. */
const TARGET = 16;
const TOO_SLOW = 22;

export class Quality {
  #level = 0;
  #frames = 0;
  #slowFrames = 0;
  #average = TARGET;
  #last = 0;

  get settings(): Settings {
    return must(LEVELS[this.#level]);
  }

  /** Call every frame. True if the settings have just changed. */
  tick(): boolean {
    const now = performance.now();
    const gap = now - this.#last;
    this.#last = now;
    const warmedUp = this.#frames++ > 90;
    const paused = gap <= 1 || gap >= 120; // or the tab was hidden
    if (!warmedUp || paused) {
      return false;
    }

    this.#average += (gap - this.#average) * 0.05;
    if (this.#average <= TOO_SLOW) {
      this.#slowFrames = Math.max(0, this.#slowFrames - 2);
      return false;
    }
    this.#slowFrames++;
    if (this.#slowFrames <= 70 || this.#level === LEVELS.length - 1) {
      return false;
    }
    this.#level++;
    this.#slowFrames = 0;
    this.#average = TARGET;
    return true;
  }
}
