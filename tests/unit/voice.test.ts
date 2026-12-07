import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createFlight } from '../../src/flight.ts';
import { CLIPS, VOICE_FILE } from '../../src/voice.ts';

const RECORDING = new URL(`../../public/${VOICE_FILE}`, import.meta.url);
const clips = Object.entries(CLIPS);

/** The length of a plain WAV in seconds: the size of its data chunk over its bytes per second. */
function wavSeconds(bytes: Buffer): number {
  const data = bytes.indexOf('data');
  const size = Math.min(bytes.readUInt32LE(data + 4), bytes.length - data - 8);
  return size / bytes.readUInt32LE(28);
}

describe("the captain's announcements", () => {
  const length = wavSeconds(readFileSync(RECORDING));
  const events = createFlight('preview').events.map((e) => e.name);

  it.each(clips)(
    '"%s" is inside the recording, has a caption, and has its moment in the flight',
    (name, clip) => {
      expect(clip.from).toBeGreaterThanOrEqual(0);
      expect(clip.dur).toBeGreaterThan(0);
      expect(clip.from + clip.dur).toBeLessThanOrEqual(length);
      expect(clip.text).toMatch(/\S/);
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
