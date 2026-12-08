import { must } from '../must.ts';
import type { Playlist } from '../types.ts';

export async function fetchAudio(file: string): Promise<ArrayBuffer> {
  const response = await fetch(file);
  if (!response.ok) {
    throw new Error(`${file}: ${response.status}`);
  }
  return response.arrayBuffer();
}

type Decoder = Pick<BaseAudioContext, 'decodeAudioData'>;

/** Loads a flight's songs as they are needed. Decoded ones are large, so it keeps only the two last asked for. */
export class Library {
  private readonly playlist: Playlist;
  /** Null while one loads, false if it failed. */
  private readonly buffers = new Map<number, AudioBuffer | null | false>();
  /** The gate's song, downloaded while the visitor reads the start card. */
  private early: Promise<ArrayBuffer> | null;
  /** The two songs last asked for. */
  private recent: Array<number> = [];

  constructor(playlist: Playlist) {
    this.playlist = playlist;
    this.early = this.download(0);
    this.early.catch(() => {}); // load() deals with it
  }

  get(i: number, ctx: Decoder): AudioBuffer | null | false {
    if (this.recent[0] !== i) {
      this.recent = [i, ...this.recent.filter((k) => k !== i)].slice(0, 2);
    }
    const known = this.buffers.get(i);
    if (known !== undefined) {
      return known;
    }
    this.buffers.set(i, null);
    this.makeSpace();
    void this.load(i, ctx);
    return null;
  }

  clear(): void {
    this.recent = [];
    this.makeSpace();
    this.early = null;
  }

  private makeSpace(): void {
    for (const [k, buffer] of this.buffers) {
      if (buffer && !this.recent.includes(k)) {
        this.buffers.delete(k);
      }
    }
  }

  private download(i: number): Promise<ArrayBuffer> {
    return fetchAudio(must(this.playlist[i]).file);
  }

  private async load(i: number, ctx: Decoder): Promise<void> {
    const download = (i === 0 && this.early) || this.download(i);
    if (i === 0) {
      this.early = null;
    }
    try {
      this.buffers.set(i, await ctx.decodeAudioData(await download));
      this.makeSpace(); // the visitor may have jumped on meanwhile
    } catch {
      this.buffers.set(i, false); // the generated score steps in
    }
  }
}
