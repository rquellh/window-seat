import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { loadSite, SITE } from '../support/load.js';

const WS = loadSite('flight', 'music');
const { list, where, beat } = WS.music;
const LULL = 0.83; // the silence sound.js leaves after the breakthrough

/** The real length of an MP3 in seconds: walks its MPEG-1 Layer III frames, 1152 samples each. */
function mp3Seconds(bytes) {
  const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const HZ = [44100, 48000, 32000];
  const id3 = bytes.toString('latin1', 0, 3) === 'ID3';
  let at = id3 ? 10 + bytes.subarray(6, 10).reduce((size, b) => size * 128 + b, 0) : 0;
  let seconds = 0;
  while (at + 4 <= bytes.length && bytes[at] === 0xff && (bytes[at + 1] & 0xfe) === 0xfa) {
    const hz = HZ[(bytes[at + 2] >> 2) & 3];
    seconds += 1152 / hz;
    at += Math.floor((144000 * KBPS[bytes[at + 2] >> 4]) / hz) + ((bytes[at + 2] >> 1) & 1);
  }
  return seconds;
}

describe('the playlist', () => {
  it('lists exactly the files in site/music', () => {
    const files = readdirSync(new URL('music/', SITE)).filter((name) => name !== '.DS_Store');
    expect(list.map((track) => track.file).sort()).toEqual(files.map((name) => `music/${name}`).sort());
  });

  it('has no song twice', () => {
    expect(new Set(list.map((track) => track.title)).size).toBe(list.length);
  });

  describe.each(list)('$title', (track) => {
    it('is as long as the list says', () => {
      const seconds = mp3Seconds(readFileSync(new URL(track.file, SITE)));
      expect(Math.abs(seconds - track.dur), `the file lasts ${seconds} s, the list says ${track.dur}`).toBeLessThan(0.15);
    });

    it('can be credited', () => {
      expect(track.title).toMatch(/\S/);
      expect(track.artist).toMatch(/\S/);
      expect(track.url).toMatch(/^https:\/\/\S+$/);
      expect(['CC0', 'CC BY 3.0', 'CC BY 4.0']).toContain(track.license); // the ones app.js can link
    });

    it('has a sane gain', () => {
      expect(track.gain).toBeGreaterThan(0.25);
      expect(track.gain).toBeLessThan(2.5);
    });
  });
});

describe.each(['preview', 'full'])('what plays on the %s flight', (kind) => {
  const flight = WS.createFlight(kind);
  const breakthrough = flight.events.find((e) => e.name === 'breakthrough').t;
  const STEP = 0.1;
  const plays = Array.from({ length: flight.duration / STEP + 1 }, (_, n) => ({ t: n * STEP, ...where(n * STEP, n * STEP - breakthrough) }));
  const steps = plays.slice(1).map((now, n) => ({ before: plays[n], now }));
  const changes = steps.filter(({ before, now }) => now.i !== before.i);

  it('opens with the start of the first track', () => {
    expect(plays[0]).toMatchObject({ i: 0, off: 0 });
  });

  it("lands the second track's beat just after the breakthrough", () => {
    const { i, off } = where(breakthrough + LULL, LULL);
    expect(i).toBe(1);
    expect(off).toBeCloseTo(beat, 6);
  });

  it('plays the tracks in order and never repeats one', () => {
    const order = [plays[0].i, ...changes.map(({ now }) => now.i)];
    expect(order).toEqual(order.map((_, n) => n));
    expect(order.length).toBeLessThanOrEqual(list.length);
  });

  it('is always somewhere inside a track', () => {
    expect(plays.filter(({ i, off }) => !(off >= 0 && off < list[i].dur))).toEqual([]);
  });

  it('never skips within a track', () => {
    const within = steps.filter(({ before, now }) => now.i === before.i);
    expect(within.filter(({ before, now }) => Math.abs(now.off - before.off - STEP) > 1e-6)).toEqual([]);
  });

  it('starts each track at its beginning, as the one before is ending', () => {
    expect(changes.filter(({ now }) => now.off > STEP + 1e-6)).toEqual([]);
    const radio = changes.filter(({ before }) => before.i > 0); // the gate's track gives way early, in the cloud
    expect(radio.filter(({ before }) => list[before.i].dur - before.off > 5)).toEqual([]);
  });
});
