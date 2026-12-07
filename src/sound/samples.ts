/** Noise and echoes, made once when the sound starts. */
import { must } from '../must.ts';
import type { Random } from './random.ts';

const TAU = Math.PI * 2;

type Fill = (data: Float32Array, rate: number) => void;

function makeBuffer(
  ctx: BaseAudioContext,
  channels: number,
  seconds: number,
  fill: Fill,
): AudioBuffer {
  const rate = ctx.sampleRate;
  const buffer = ctx.createBuffer(channels, Math.floor(seconds * rate), rate);
  for (let c = 0; c < channels; c++) {
    fill(buffer.getChannelData(c), rate);
  }
  return buffer;
}

/** Crossfades the end into the start, so that a loop does not tick. */
function makeLoop(ctx: BaseAudioContext, buffer: AudioBuffer, seconds: number): AudioBuffer {
  const overlap = Math.floor(seconds * ctx.sampleRate);
  const length = buffer.length - overlap;
  const loop = ctx.createBuffer(buffer.numberOfChannels, length, ctx.sampleRate);
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < overlap; i++) {
      const k = i / overlap;
      data[i] = must(data[i]) * Math.sqrt(k) + must(data[length + i]) * Math.sqrt(1 - k);
    }
    loop.getChannelData(c).set(data.subarray(0, length));
  }
  return loop;
}

interface Space {
  decay: number;
  /** How bright the echo starts and ends. */
  bright: number;
  dark: number;
  /** Seconds before the first echo. */
  gap: number;
}

function echo(random: Random, { decay, bright, dark, gap }: Space): Fill {
  return (data, rate) => {
    const start = Math.floor(gap * rate);
    let low = 0;
    for (let i = start; i < data.length; i++) {
      const t = (i - start) / rate;
      low += (dark + (bright - dark) * Math.exp(-t * 1.6)) * (random.noise() - low);
      const fadeIn = Math.min(1, (i - start) / (0.01 * rate));
      const fadeOut = Math.min(1, (data.length - i) / (0.2 * rate));
      data[i] = low * Math.exp(-t * decay) * fadeIn * fadeOut;
    }
  };
}

function pinkNoise(random: Random, level: number): Fill {
  return (data) => {
    let low = 0;
    let mid = 0;
    let high = 0;
    for (let i = 0; i < data.length; i++) {
      const white = random.noise();
      low = 0.99765 * low + white * 0.099;
      mid = 0.963 * mid + white * 0.2965;
      high = 0.57 * high + white * 1.0527;
      data[i] = (low + mid + high + white * 0.18) * level;
    }
  };
}

/** Pink noise with 100 drops a second over it. */
function rainfall(random: Random, seconds: number): Fill {
  return (data, rate) => {
    pinkNoise(random, 0.03)(data, rate);
    for (let drop = 0; drop < seconds * 100; drop++) {
      const start = Math.floor(random.next() * (data.length - 2400));
      const pitch = 900 + random.next() * random.next() * 4200;
      const level = 0.012 + 0.06 * random.next() ** 5;
      const decay = 60 + random.next() * 200;
      for (let i = 0; i < 1400; i++) {
        data[start + i] =
          must(data[start + i]) + level * Math.exp(-i / decay) * Math.sin((TAU * pitch * i) / rate);
      }
    }
  };
}

/** One buzzing throat with syllables, far too muffled to be words. */
function addThroat(random: Random, basePitch: number, data: Float32Array, rate: number): void {
  const pitch = basePitch * random.between(0.93, 1.07);
  let wave = random.next();
  let level = 0;
  let target = 0;
  let nextSyllable = 0;
  let bend = 1;
  let resonance = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i++) {
    if (i >= nextSyllable) {
      nextSyllable =
        i + rate * (random.chance(0.12) ? random.between(0.5, 1.6) : random.between(0.1, 0.24));
      target = random.chance(0.2) ? 0 : random.between(0.4, 1);
      if (nextSyllable - i > rate * 0.45) {
        target = 0;
      }
      const vowel = random.between(330, 720);
      resonance = 1.94 * Math.cos((TAU * vowel) / rate);
      bend = random.between(0.9, 1.15);
    }
    level += (target - level) * 0.0007;
    wave += (pitch * bend) / rate;
    if (wave > 1) {
      wave--;
    }
    const y = (wave - 0.5) * level * 0.05 + resonance * y1 - 0.941 * y2;
    y2 = y1;
    y1 = y;
    data[i] = must(data[i]) + y * 0.012;
  }
}

/** Dust on a record: five ticks a second, a few of them loud. */
function recordDust(random: Random, seconds: number): Fill {
  return (data) => {
    for (let tick = 0; tick < seconds * 5; tick++) {
      const start = Math.floor(random.next() * (data.length - 400));
      const loud = random.chance(0.07);
      const level = loud ? random.between(0.25, 0.5) : random.between(0.03, 0.16);
      const decay = random.between(4, loud ? 22 : 10);
      for (let i = 0; i < 160; i++) {
        data[start + i] = must(data[start + i]) + level * Math.exp(-i / decay) * random.noise();
      }
    }
  };
}

export type Samples = ReturnType<typeof createSamples>;

/** All draw on the same random numbers, so the order matters. */
export function createSamples(ctx: BaseAudioContext, random: Random) {
  const room = echo(random, { decay: 2.6, bright: 0.5, dark: 0.05, gap: 0.012 });
  const hall = echo(random, { decay: 1.15, bright: 0.85, dark: 0.22, gap: 0.025 });
  const cabin = echo(random, { decay: 8, bright: 0.5, dark: 0.15, gap: 0.004 });
  const white: Fill = (data) => {
    for (let i = 0; i < data.length; i++) {
      data[i] = random.noise();
    }
  };
  const murmur: Fill = (data, rate) => {
    for (const pitch of [105, 150, 205]) {
      addThroat(random, pitch, data, rate);
    }
  };
  return {
    /** Echoes of a dark room, a long bright hall, and the cabin. */
    room: makeBuffer(ctx, 2, 2.4, room),
    hall: makeBuffer(ctx, 2, 5, hall),
    cabin: makeBuffer(ctx, 2, 0.7, cabin),
    white: makeBuffer(ctx, 1, 2, white),
    pink: makeLoop(ctx, makeBuffer(ctx, 2, 7, pinkNoise(random, 0.12)), 0.6),
    rain: makeLoop(ctx, makeBuffer(ctx, 2, 8, rainfall(random, 8)), 0.6),
    murmur: makeLoop(ctx, makeBuffer(ctx, 2, 9, murmur), 0.5),
    crackle: makeLoop(ctx, makeBuffer(ctx, 2, 9, recordDust(random, 9)), 0.2),
  };
}
