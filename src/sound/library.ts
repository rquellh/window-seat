import { TRACKS } from '../music.ts';
import { must } from '../must.ts';

export async function fetchAudio(file: string): Promise<ArrayBuffer> {
  const response = await fetch(file);
  if (!response.ok) {
    throw new Error(`${file}: ${response.status}`);
  }
  return response.arrayBuffer();
}

/** Loads the recordings as they are needed. */
export class Library {
  /** Null while one loads, false if it failed. */
  private readonly buffers = new Map<number, AudioBuffer | null | false>();
  /** The first two songs, downloaded while the visitor reads the start card. */
  private readonly early = new Map<number, Promise<ArrayBuffer>>();

  constructor() {
    for (const i of [0, 1]) {
      const download = fetchAudio(must(TRACKS[i]).file);
      download.catch(() => {}); // load() deals with it
      this.early.set(i, download);
    }
  }

  get(i: number, ctx: BaseAudioContext): AudioBuffer | null | false {
    const known = this.buffers.get(i);
    if (known !== undefined) {
      return known;
    }
    this.makeSpace(i);
    this.buffers.set(i, null);
    void this.load(i, ctx);
    return null;
  }

  /** Decoded songs are large, so it keeps two. */
  private makeSpace(i: number): void {
    for (const [k, buffer] of this.buffers) {
      const keep = k === i || k === i - 1 || (k < 2 && i < 2);
      if (buffer && !keep) {
        this.buffers.delete(k);
      }
    }
  }

  private async load(i: number, ctx: BaseAudioContext): Promise<void> {
    const download = this.early.get(i) ?? fetchAudio(must(TRACKS[i]).file);
    this.early.delete(i);
    try {
      this.buffers.set(i, await ctx.decodeAudioData(await download));
    } catch {
      this.buffers.set(i, false); // the generated score steps in
    }
  }
}
