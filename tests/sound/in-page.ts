import { createFlight } from '../../src/flight.ts';
import { drawPlaylist } from '../../src/music.ts';
/** Renders a flight's sound faster than real time, and measures it. Runs in the browser. */
import { must } from '../../src/must.ts';
import { RECORDINGS } from '../../src/sound/cabin.ts';
import { createEngine } from '../../src/sound/engine.ts';
import type { FlightKind, Levels } from '../../src/types.ts';
import { VOICES } from '../../src/voice.ts';

const RATE = 48_000;
const WINDOW = RATE / 100;

// K-weighting (ITU-R BS.1770, at 48 kHz): how loud people find each pitch
type Filter = [b0: number, b1: number, b2: number, a1: number, a2: number];
const SHELF: Filter = [
  1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585,
];
const HIGHPASS: Filter = [1, -2, 1, -1.99004745483398, 0.99007225036621];

export interface RenderOptions {
  kind: FlightKind;
  /** The gate's song and the breakthrough's, by slug. */
  songs: [gate: string, breakthrough: string];
  /** Seconds into the flight to start at. */
  from: number;
  seconds: number;
  levels: Levels;
  /** False is a browser that could not load the songs. */
  recordings: boolean;
  /** Whether the captain speaks. */
  captain: boolean;
}

export interface Rendered {
  /** The highest sample; clipping starts at 1. */
  peak: number;
  /** How many samples are not numbers. */
  broken: number;
  errors: Array<string>;
  /** Loudness power in each hundredth of a second. */
  power: Array<number>;
}

async function load(ctx: BaseAudioContext, file: string): Promise<AudioBuffer> {
  const response = await fetch(file);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

function filter(x: Float32Array, [b0, b1, b2, a1, a2]: Filter): Float32Array {
  const y = new Float32Array(x.length);
  let p = 0;
  let q = 0;
  for (const [i, v] of x.entries()) {
    const out = b0 * v + p;
    p = b1 * v - a1 * out + q;
    q = b2 * v - a2 * out;
    y[i] = out;
  }
  return y;
}

function measure(buffer: AudioBuffer, seconds: number): Omit<Rendered, 'errors'> {
  let peak = 0;
  let broken = 0;
  const power = Array.from({ length: seconds * 100 }, () => 0);
  for (const x of [buffer.getChannelData(0), buffer.getChannelData(1)]) {
    const heard = filter(filter(x, SHELF), HIGHPASS);
    for (const [i, v] of x.entries()) {
      if (Number.isFinite(v)) {
        peak = Math.max(peak, Math.abs(v));
      } else {
        broken++;
      }
      power[Math.floor(i / WINDOW)] =
        must(power[Math.floor(i / WINDOW)]) + must(heard[i]) ** 2 / WINDOW;
    }
  }
  return { peak, broken, power };
}

async function renderInPage(options: RenderOptions): Promise<Rendered> {
  const { kind, songs: wanted, from, seconds, levels, recordings, captain } = options;
  const ctx = new OfflineAudioContext(2, RATE * seconds, RATE);
  const playlist = drawPlaylist({ wanted });
  const files = recordings ? playlist.slice(0, 2).map((track) => track.file) : [];
  const songs = await Promise.all(files.map((file) => load(ctx, file)));
  const flight = createFlight(kind, 'savannah');
  const engine = createEngine(ctx, {
    seed: 7, // the same sound every time
    state: flight.at(from),
    playlist,
    tracks: { get: (i) => recordings && (songs[i] ?? null) },
  });
  engine.setLevels(levels);
  engine.addRecording('plane', await load(ctx, RECORDINGS.plane));
  engine.addRecording('people', await load(ctx, RECORDINGS.people));
  if (captain) {
    engine.setVoice(await load(ctx, VOICES.savannah.file));
  }

  // the app's loop, ten times a second
  const events = flight.events.filter((event) => event.t >= from);
  const errors: Array<string> = [];
  const step = (elapsed: number): void => {
    const t = from + elapsed;
    while (events[0] && events[0].t <= t) {
      engine.event(must(events.shift()).name);
    }
    engine.update(flight.at(t));
    engine.pump(0.25);
  };
  const stepAt = async (t: number): Promise<void> => {
    await ctx.suspend(t);
    try {
      step(t);
    } catch (error) {
      errors.push(error instanceof Error ? (error.stack ?? error.message) : String(error));
    }
    await ctx.resume();
  };
  step(0);
  const steps = Array.from({ length: seconds * 10 - 1 }, (_, n) => stepAt((n + 1) / 10));
  const buffer = await ctx.startRendering();
  await Promise.all(steps);
  return { ...measure(buffer, seconds), errors };
}

declare global {
  interface Window {
    renderFlight: typeof renderInPage;
  }
}

window.renderFlight = renderInPage;
