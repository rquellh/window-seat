import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFlight } from '../../src/flight.ts';
import { ROUTE_IDS } from '../../src/routes.ts';
import { VOICES } from '../../src/voice.ts';

// the routes whose captain has been recorded
const RECORDED = ROUTE_IDS.filter((route) => Object.keys(VOICES[route].clips).length > 0);

/** The length of a plain WAV in seconds: the size of its data chunk over its bytes per second. */
function wavSeconds(bytes: Buffer): number {
  const data = bytes.indexOf('data');
  const size = Math.min(bytes.readUInt32LE(data + 4), bytes.length - data - 8);
  return size / bytes.readUInt32LE(28);
}

describe.each(RECORDED)("the captain's announcements on the way to %s", (route) => {
  const { file, clips: byName } = VOICES[route];
  const clips = Object.entries(byName);
  const length = wavSeconds(readFileSync(new URL(`../../public/${file}`, import.meta.url)));
  const events = createFlight('preview', route).events.map((e) => e.name);

  it.each(clips)(
    '"%s" is inside the recording, has captions in order, and has its moment in the flight',
    (name, clip) => {
      expect(clip.from).toBeGreaterThanOrEqual(0);
      expect(clip.dur).toBeGreaterThan(0);
      expect(clip.from + clip.dur).toBeLessThanOrEqual(length);
      const times = clip.lines.map(([at]) => at);
      expect(times[0]).toBe(0);
      expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
      expect(Math.max(...times)).toBeLessThan(clip.dur);
      expect(events).toContain(name);
    },
  );

  it('do not overlap in the recording', () => {
    const inOrder = clips.map(([, clip]) => clip).sort((a, b) => a.from - b.from);
    expect(
      inOrder.slice(1).filter((clip, i) => clip.from < inOrder[i]!.from + inOrder[i]!.dur),
    ).toEqual([]);
  });
});
