/** Remembers, also between visits, which songs the visitor has heard, so that the next flight starts with others. */
import { TRACKS } from './music.ts';

const KEY = 'window-seat-heard';

function recall(): Array<string> {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter((title) => typeof title === 'string') : [];
  } catch {
    return []; // storage is blocked, or holds something else
  }
}

export class Heard {
  /** The latest last. */
  #titles = recall();

  get titles(): ReadonlyArray<string> {
    return this.#titles;
  }

  add(title: string): void {
    const before = this.#titles.filter((other) => other !== title);
    this.#titles = [...before, title].slice(-TRACKS.length);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.#titles));
    } catch {
      // storage is blocked or full: remembered until the page closes
    }
  }
}
