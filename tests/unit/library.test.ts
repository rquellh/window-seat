// Loading the songs: only what is needed, and only two decoded at a time, since they are large.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TRACKS } from '../../src/music.ts';
import { Library } from '../../src/sound/library.ts';

/** Lets every download and decoding under way finish. */
const settle = () => new Promise(setImmediate);

/** A network that has every song, and a browser that can decode them. */
function open() {
  const fetched: Array<string> = [];
  vi.stubGlobal('fetch', async (file: string) => {
    fetched.push(file);
    return new Response('sound');
  });
  const decoded: AudioBuffer = {
    duration: 0,
    length: 0,
    numberOfChannels: 2,
    sampleRate: 48_000,
    copyFromChannel: () => {},
    copyToChannel: () => {},
    getChannelData: () => new Float32Array(),
  };
  const ctx = { decodeAudioData: async () => decoded };
  const library = new Library(TRACKS);
  return { fetched, get: (i: number) => library.get(i, ctx) };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('loading the songs', () => {
  it('downloads only the first before it is asked for any, and only once', async () => {
    const { fetched, get } = open();
    expect(fetched).toEqual([TRACKS[0]!.file]);

    get(0);
    await settle();

    expect(get(0)).toBeTruthy();
    expect(fetched).toEqual([TRACKS[0]!.file]);
  });

  it('keeps the two last asked for', async () => {
    const { get } = open();
    for (const i of [0, 1, 2]) {
      get(i);
      await settle();
    }

    expect(get(2)).toBeTruthy();
    expect(get(1)).toBeTruthy();
    expect(get(0)).toBeNull();
  });

  it('keeps only two when many are asked for before any is ready', async () => {
    const { get } = open();
    for (const i of [0, 1, 2, 3, 4]) {
      get(i);
    }
    await settle();

    expect(get(4)).toBeTruthy();
    expect(get(3)).toBeTruthy();
    expect([get(0), get(1), get(2)]).toEqual([null, null, null]);
  });
});
