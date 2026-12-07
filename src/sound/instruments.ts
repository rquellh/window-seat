import { clamp } from '../math.ts';
import type { Mixer } from './mixer.ts';
import { hz, strike } from './studio.ts';
import type { Studio } from './studio.ts';

/** What plays the melody. */
export type LeadInstrument = 'rhodes' | 'bell' | 'mallet' | 'pluck';

interface LeadNote {
  note: number;
  t: number;
  velocity: number;
  /** Seconds. */
  length: number;
  /** Adds the octaves above, blooming late and only in the hall. */
  shimmer?: boolean;
}

/** Where a melody note is plugged in. */
interface LeadVoice {
  /** Shaped by the instrument. */
  level: GainNode;
  /** Past the level. */
  out: GainNode;
  nodes: Array<AudioNode>;
}

interface Ringing {
  level: AudioParam;
  start: number;
  end: number;
}

interface PianoOptions {
  /** Time constants, in seconds. */
  decay?: number;
  release?: number;
}

/** The instruments other than drums. Notes are MIDI numbers; times are in seconds. */
export class Instruments {
  private readonly studio: Studio;
  private readonly mixer: Mixer;
  /** Electric piano notes. */
  private ringing: Array<Ringing> = [];

  constructor(studio: Studio, mixer: Mixer) {
    this.studio = studio;
    this.mixer = mixer;
  }

  /** Forgets notes that have ended. */
  tidy(now: number): void {
    this.ringing = this.ringing.filter((note) => note.end > now);
  }

  forget(): void {
    this.ringing = [];
  }

  /** One note of an FM electric piano. */
  piano(
    note: number,
    t: number,
    length: number,
    velocity: number,
    options: PianoOptions = {},
  ): void {
    const { studio } = this;
    if (!studio.hasRoom('essential')) {
      return;
    }
    const { decay = clamp(2.4 - (note - 48) * 0.035, 0.7, 2.4), release = 0.11 } = options;
    const frequency = hz(note);
    const end = t + length;
    let tineRatio = 12;
    if (note > 76) {
      tineRatio = 5;
    } else if (note > 64) {
      tineRatio = 8;
    }

    const level = studio.gain(0, this.mixer.rhodes);
    const carrier = studio.tone('sine', frequency, t);
    carrier.detune.value = studio.random.between(-3, 3);
    carrier.connect(level);
    const modulator = studio.tone('sine', frequency, t);
    const depth = studio.gain(0, carrier.frequency);
    modulator.connect(depth);
    const tine = studio.tone('sine', frequency * tineRatio, t);
    const tineLevel = studio.gain(0, level);
    tine.connect(tineLevel);

    const bark = frequency * (0.45 + 1.5 * velocity) * (note > 70 ? 0.6 : 1);
    depth.gain.setValueAtTime(bark, t);
    depth.gain.setTargetAtTime(bark * 0.42, t, 0.32 + 0.15 * velocity);
    strike(tineLevel.gain, t, 0.001, 0.08 + 0.14 * velocity * velocity, 0.06);
    strike(level.gain, t, 0.005, 0.17 * (0.35 + 0.65 * velocity), decay);
    level.gain.setTargetAtTime(0, end, release);
    studio.addVoice([carrier, modulator, tine], [level, depth, tineLevel], end + release * 7);
    this.ringing.push({ level: level.gain, start: t, end });
  }

  /** Lets go of the piano notes ringing at `t`. */
  damp(t: number): void {
    for (const note of this.ringing) {
      if (note.end <= t || note.start >= t) {
        continue;
      }
      note.level.cancelScheduledValues(t);
      note.level.setTargetAtTime(0, t, 0.1);
    }
    this.ringing = this.ringing.filter((note) => note.start >= t);
  }

  /** A piano chord, its notes `spread` seconds apart. */
  chord(notes: Array<number>, t: number, length: number, velocity: number, spread: number): void {
    const { random } = this.studio;
    const start = t + random.between(0.004, 0.016);
    for (const [i, note] of notes.entries()) {
      const at = start + i * spread + random.between(0, 0.006);
      const accent = i === notes.length - 1 ? 1 : 0.86;
      const touch = velocity * accent * random.between(0.9, 1.05);
      this.piano(note, at, length - i * spread, touch);
    }
  }

  pad(notes: Array<number>, t: number, length: number, peak: number): void {
    const { studio } = this;
    for (const note of notes) {
      if (!studio.hasRoom('ornament')) {
        return;
      }
      const level = studio.gain(0, this.mixer.pads);
      const left = studio.tone('triangle', hz(note), t);
      const right = studio.tone('triangle', hz(note), t);
      const panLeft = studio.panner(-0.7, level);
      const panRight = studio.panner(0.7, level);
      left.detune.value = -6;
      right.detune.value = 6;
      left.connect(panLeft);
      right.connect(panRight);
      level.gain.setValueAtTime(0, t);
      level.gain.setTargetAtTime(peak, t, 0.4);
      level.gain.setTargetAtTime(0, t + length, 0.4);
      studio.addVoice([left, right], [level, panLeft, panRight], t + length + 2.6);
    }
  }

  bass(note: number, t: number, length: number, velocity: number): void {
    const { studio } = this;
    if (!studio.hasRoom('essential')) {
      return;
    }
    const frequency = hz(note);
    const level = studio.gain(0, this.mixer.bass);
    const tone = studio.filter('lowpass', 900, 0.8, level);
    const body = studio.gain(0.45, tone);
    // slides up to the note
    const string = studio.tone('triangle', frequency * 0.97, t);
    const sine = studio.tone('sine', frequency * 0.97, t);
    string.frequency.exponentialRampToValueAtTime(frequency, t + 0.04);
    sine.frequency.exponentialRampToValueAtTime(frequency, t + 0.04);
    string.connect(tone);
    sine.connect(body);
    tone.frequency.setValueAtTime(350 + 900 * velocity, t);
    tone.frequency.setTargetAtTime(400, t, 0.12);
    strike(level.gain, t, 0.009, 0.19 * velocity, 0.8);
    level.gain.setTargetAtTime(0, t + length, 0.05);
    studio.addVoice([string, sine], [level, tone, body], t + length + 0.4);
    studio.burst(t, this.mixer.bass, {
      length: 0.025,
      peak: 0.05 * velocity,
      type: 'lowpass',
      frequency: 700,
      q: 0.5,
      attack: 0.002,
    });
  }

  /** The lowest D, felt more than heard. */
  sub(t: number, peak: number, decay: number): void {
    const { studio } = this;
    const tone = studio.tone('sine', hz(26), t);
    const level = studio.gain(0, this.mixer.bass);
    tone.connect(level);
    strike(level.gain, t, 0.03, peak, decay);
    studio.addVoice([tone], [level], t + decay * 6);
  }

  /** One note of the melody. */
  lead(instrument: LeadInstrument, note: LeadNote): void {
    const { studio, mixer } = this;
    if (!studio.hasRoom('melody')) {
      return;
    }
    const pan = clamp((note.note - 76) / 24, -0.4, 0.4) + studio.random.between(-0.08, 0.08);
    const panner = studio.panner(pan, mixer.melody);
    const room = studio.gain(0.28, mixer.room);
    const echo = studio.gain(0.2, mixer.echo);
    const hall = studio.gain(note.shimmer ? 0.5 : 0.16, mixer.openHall);
    panner.connect(room);
    panner.connect(echo);
    panner.connect(hall);
    const out = studio.gain(1, panner);
    const level = studio.gain(0, out);
    const voice = { level, out, nodes: [panner, out, room, echo, hall, level] };
    if (instrument === 'mallet') {
      this.mallet(note, voice);
    } else if (instrument === 'pluck') {
      this.pluck(note, voice);
    } else {
      this.bell(note, voice, instrument === 'bell' ? 0.8 : 0.6);
    }
    if (note.shimmer && studio.hasRoom('ornament')) {
      this.shimmer(note, 12, 0.06);
      this.shimmer(note, 19, 0.025);
    }
  }

  private mallet({ note, t, velocity }: LeadNote, { level, out, nodes }: LeadVoice): void {
    const { studio } = this;
    const frequency = hz(note);
    const body = studio.tone('sine', frequency / 2, t);
    body.connect(level);
    const tap = studio.tone('sine', frequency * 2, t);
    const tapLevel = studio.gain(0, out);
    tap.connect(tapLevel);
    const wood = studio.tone('triangle', frequency, t);
    const woodLevel = studio.gain(0.2, level);
    wood.connect(woodLevel);
    strike(level.gain, t, 0.008, 0.3 * velocity, 0.5);
    strike(tapLevel.gain, t, 0.003, 0.05 * velocity, 0.05);
    studio.addVoice([body, tap, wood], [...nodes, tapLevel, woodLevel], t + 3);
  }

  /** A muted guitar. */
  private pluck({ note, t, velocity }: LeadNote, { level, nodes }: LeadVoice): void {
    const { studio } = this;
    const frequency = hz(note);
    const tone = studio.filter('lowpass', 2000, 1.4, level);
    const body = studio.tone('triangle', frequency / 2, t);
    body.connect(tone);
    const string = studio.tone('sawtooth', frequency / 2, t);
    const stringLevel = studio.gain(0.22, tone);
    string.connect(stringLevel);
    tone.frequency.setValueAtTime(Math.min(6000, frequency * 2 + 600), t);
    tone.frequency.setTargetAtTime(frequency * 0.7, t, 0.06);
    strike(level.gain, t, 0.003, 0.24 * velocity, 0.18);
    studio.addVoice([body, string], [...nodes, tone, stringLevel], t + 1.5);
  }

  /** A bell-like electric piano. */
  private bell(
    { note, t, velocity, length }: LeadNote,
    { level, out, nodes }: LeadVoice,
    decay: number,
  ): void {
    const { studio } = this;
    const frequency = hz(note);
    const carrier = studio.tone('sine', frequency, t);
    carrier.connect(level);
    const modulator = studio.tone('sine', frequency, t);
    const depth = studio.gain(0, carrier.frequency);
    modulator.connect(depth);
    const ting = studio.tone('sine', frequency * 4, t);
    const tingLevel = studio.gain(0, out);
    ting.connect(tingLevel);
    depth.gain.setValueAtTime(frequency * 0.6 * (0.4 + velocity * 0.6), t);
    depth.gain.setTargetAtTime(frequency * 0.1, t, 0.18);
    strike(tingLevel.gain, t, 0.001, 0.055 * velocity, 0.22);
    strike(level.gain, t, 0.004, 0.2 * velocity, decay);
    level.gain.setTargetAtTime(0, t + length + 0.5, 0.35);
    studio.addVoice([carrier, modulator, ting], [...nodes, depth, tingLevel], t + 4.2);
  }

  private shimmer({ note, t, velocity }: LeadNote, interval: number, peak: number): void {
    const { studio } = this;
    const tone = studio.tone('sine', hz(note + interval), t);
    const level = studio.gain(0, this.mixer.openHall);
    tone.connect(level);
    strike(level.gain, t, 0.5, peak * velocity, 0.4);
    studio.addVoice([tone], [level], t + 3);
  }
}
