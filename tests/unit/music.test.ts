import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFlight } from '../../src/flight.ts';
import { drawPlaylist, LULL, slug, songAt, TRACKS } from '../../src/music.ts';
import { Random } from '../../src/sound/random.ts';
import type { FlightKind, Playlist } from '../../src/types.ts';

const PUBLIC = new URL('../../public/', import.meta.url);
const FLIGHTS: Array<FlightKind> = ['preview', 'full'];
const WITH_BEATS = TRACKS.filter((track) => track.beat !== undefined);
const titles = (playlist: Playlist) => playlist.map((track) => track.title);

/** Many flights' playlists, the same ones every time. */
function draws(count: number): Array<Playlist> {
  const random = new Random(1);
  return Array.from({ length: count }, () => drawPlaylist({ random: () => random.next() }));
}

/** The real length of an MP3 in seconds: walks its MPEG-1 Layer III frames, 1152 samples each. */
function mp3Seconds(bytes: Buffer): number {
  const KBPS = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const HZ = [44_100, 48_000, 32_000];
  const id3 = bytes.toString('latin1', 0, 3) === 'ID3';
  let at = id3 ? 10 + bytes.subarray(6, 10).reduce((size, b) => size * 128 + b, 0) : 0;
  let seconds = 0;
  while (at + 4 <= bytes.length && bytes[at] === 0xff && (bytes[at + 1]! & 0xfe) === 0xfa) {
    const hz = HZ[(bytes[at + 2]! >> 2) & 3]!;
    seconds += 1152 / hz;
    at += Math.floor((144_000 * KBPS[bytes[at + 2]! >> 4]!) / hz) + ((bytes[at + 2]! >> 1) & 1);
  }
  return seconds;
}

describe('the songs', () => {
  it('lists exactly the files in public/music', () => {
    const files = readdirSync(new URL('music/', PUBLIC)).filter((name) => name !== '.DS_Store');
    expect(TRACKS.map((track) => track.file).sort()).toEqual(
      files.map((name) => `music/${name}`).sort(),
    );
  });

  it('has no song twice', () => {
    expect(new Set(TRACKS.map((track) => track.title)).size).toBe(TRACKS.length);
  });

  describe.each(TRACKS)('$title', (track) => {
    it('is as long as the list says', () => {
      const seconds = mp3Seconds(readFileSync(new URL(track.file, PUBLIC)));
      expect(
        Math.abs(seconds - track.dur),
        `the file lasts ${seconds} s, the list says ${track.dur}`,
      ).toBeLessThan(0.15);
    });

    it('can be credited', () => {
      expect(track.title).toMatch(/\S/);
      expect(track.artist).toMatch(/\S/);
      expect(track.url).toMatch(/^https:\/\/\S+$/);
      expect(['CC0', 'CC BY 3.0', 'CC BY 4.0']).toContain(track.license); // the ones app.ts can link
    });

    it('has room for its beat, if it has one', () => {
      const { beat = 10, dur } = track;
      expect(beat).toBeGreaterThan(3);
      expect(dur - beat).toBeGreaterThan(60);
    });

    it('has a sane gain', () => {
      expect(track.gain).toBeGreaterThan(0.25);
      expect(track.gain).toBeLessThan(2.5);
    });
  });
});

describe('the playlist', () => {
  it('has every song once, with one that has a beat second', () => {
    for (const playlist of draws(200)) {
      expect(titles(playlist).sort()).toEqual(titles(TRACKS).sort());
      expect(WITH_BEATS).toContain(playlist[1]);
    }
  });

  it('never has the same artist twice in a row', () => {
    const repeats = draws(200).flatMap((playlist) =>
      playlist.filter((track, n) => track.artist === playlist[n + 1]?.artist),
    );
    expect(repeats).toEqual([]);
  });

  it('still has every song when one artist made most of them', () => {
    const tracks = TRACKS.map((track, n) => ({ ...track, artist: n < 12 ? 'One' : 'Other' }));
    expect(titles(drawPlaylist({ tracks })).sort()).toEqual(titles(TRACKS).sort());
  });

  it('starts every visit with other songs, until each has had its turn', () => {
    const random = new Random(2);
    const heard: Array<string> = [];
    const atBreakthrough = new Set<string>();
    const atGate = new Set<string>();
    for (let visit = 0; visit < 120; visit++) {
      const playlist = drawPlaylist({ heard, random: () => random.next() });
      const gate = playlist[0]!.title;
      const breakthrough = playlist[1]!.title;
      expect(heard.slice(-2)).not.toContain(gate);
      expect(heard.slice(-2)).not.toContain(breakthrough);
      heard.push(gate, breakthrough);
      atGate.add(gate);
      atBreakthrough.add(breakthrough);
    }
    expect([...atBreakthrough].sort()).toEqual(titles(WITH_BEATS).sort());
    expect(atGate.size).toBeGreaterThan(8);
  });

  it('starts with the songs a link asks for, but only breaks through to one with a beat', () => {
    const wanted = ['good-night', 'foggy-window', 'no-such-song', 'glory-hotel'];
    expect(titles(drawPlaylist({ wanted })).slice(0, 3)).toEqual([
      'Good Night',
      'Glory Hotel',
      'Foggy Window',
    ]);
  });
});

describe.each(FLIGHTS)('what plays on the %s flight', (kind) => {
  const flight = createFlight(kind, 'savannah');
  const breakthrough = flight.events.find((e) => e.name === 'breakthrough')!.t;
  const STEP = 0.1;

  describe.each(WITH_BEATS)('when $title is the breakthrough song', (track) => {
    const random = new Random(3);
    const gate = TRACKS.find((other) => other.dur > 176 && other !== track)!;
    const wanted = [slug(gate), slug(track)];
    const playlist = drawPlaylist({ wanted, random: () => random.next() });

    it('lands its beat just after the breakthrough', () => {
      const { i, off } = songAt(playlist, breakthrough + LULL, LULL);
      expect(playlist[i]).toBe(track);
      expect(off).toBeCloseTo(track.beat!, 6);
    });

    it('starts it inside the cloud, at most 12 seconds before its beat', () => {
      const lead = Math.min(12, track.beat!);
      const start = breakthrough + LULL - lead;
      const at = (t: number) => songAt(playlist, t, t - breakthrough);
      expect(at(start - 0.01).i).toBe(0);
      expect(at(start + 0.01).i).toBe(1);
      expect(at(start + 0.01).off).toBeCloseTo(track.beat! - lead + 0.01, 6);
      expect(flight.at(start).phase).toBe('cloud');
    });
  });

  describe.each(draws(12).map((playlist, n) => ({ n, playlist })))(
    'playlist $n',
    ({ playlist }) => {
      const times = Array.from({ length: flight.duration / STEP + 1 }, (_, n) => n * STEP);
      const at = (t: number) => ({ t, ...songAt(playlist, t, t - breakthrough) });
      const plays = times.map(at);
      const steps = plays.slice(1).map((now, n) => ({ before: plays[n]!, now }));
      const changes = steps.filter(({ before, now }) => now.i !== before.i);

      it('opens with the start of the first song', () => {
        expect(plays[0]).toMatchObject({ i: 0, off: 0 });
      });

      it('plays the songs in order and never repeats one', () => {
        const order = [plays[0]!.i, ...changes.map(({ now }) => now.i)];
        expect(order).toEqual(order.map((_, n) => n));
        expect(order.length).toBeLessThanOrEqual(TRACKS.length);
      });

      it('plays the same at each moment however you get there', () => {
        expect(times.toReversed().map(at).reverse()).toEqual(plays);
      });

      it('is always somewhere inside a song', () => {
        expect(plays.filter(({ i, off }) => !(off >= 0 && off < playlist[i]!.dur))).toEqual([]);
      });

      it('never skips within a song', () => {
        const within = steps.filter(({ before, now }) => now.i === before.i);
        expect(
          within.filter(({ before, now }) => Math.abs(now.off - before.off - STEP) > 1e-6),
        ).toEqual([]);
      });

      it('starts each song after the breakthrough at its beginning, as the one before is ending', () => {
        const radio = changes.filter(({ now }) => now.i > 1);
        expect(radio.filter(({ now }) => now.off > STEP + 1e-6)).toEqual([]);
        expect(radio.filter(({ before }) => playlist[before.i]!.dur - before.off > 5)).toEqual([]);
      });
    },
  );
});
