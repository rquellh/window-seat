import { clamp } from '../math.ts';
import type { FlightState } from '../types.ts';
import type { Cabin } from './cabin.ts';
import { reached } from './state.ts';
import { hz, strike } from './studio.ts';
import type { Studio } from './studio.ts';

/** The ping of a glass; MIDI notes. */
const GLASS = [98, 100, 102, 105, 107];

/** The airplane's knocks, chimes and rattles. */
export class Foley {
  private readonly studio: Studio;
  private readonly cabin: Cabin;
  private nextBump: number;
  private nextIce: number;

  constructor(studio: Studio, cabin: Cabin, start: number) {
    this.studio = studio;
    this.cabin = cabin;
    this.nextBump = start;
    this.nextIce = start;
  }

  restart(t: number): void {
    this.nextBump = t;
    this.nextIce = t;
  }

  /** Plans the bumps and rattles up to `limit`. */
  pump(state: FlightState, limit: number): void {
    const { now } = this.studio;
    const until = Math.min(limit, now + 0.3);
    if (this.nextBump < now) {
      this.nextBump = now + 0.02;
    }
    while (this.nextBump < until) {
      this.nextBump += this.roll(state, this.nextBump);
    }
    if (this.nextIce < now) {
      this.nextIce = now + 0.02;
    }
    while (this.nextIce < until) {
      this.nextIce += this.rattle(state, this.nextIce);
    }
  }

  /** The seat belt chime. */
  chime(t: number): void {
    this.chimeNote(78, t);
    this.chimeNote(74, t + 0.52);
  }

  bump(t: number, velocity: number): void {
    const { studio } = this;
    const { wall } = this.cabin;
    if (!studio.hasRoom('ornament')) {
      return;
    }
    const tone = studio.tone('sine', studio.random.between(62, 80), t);
    tone.frequency.exponentialRampToValueAtTime(38, t + 0.1);
    const level = studio.gain(0, wall);
    tone.connect(level);
    strike(level.gain, t, 0.004, 0.22 * velocity, 0.045);
    studio.addVoice([tone], [level], t + 0.4);
    studio.burst(t, wall, {
      length: 0.05,
      peak: 0.12 * velocity,
      type: 'lowpass',
      frequency: 420,
      q: 0.6,
      attack: 0.003,
    });
  }

  /** The wheels going up or down: a motor, then two clunks. */
  gear(t: number, velocity: number): void {
    const { studio } = this;
    const { wall } = this.cabin;
    const end = t + 2.7;
    const level = studio.gain(0, wall);
    const tone = studio.filter('bandpass', 420, 0.9, level);
    const motorLevel = studio.gain(0.5, tone);
    const low = studio.tone('sawtooth', 88, t);
    const high = studio.tone('sawtooth', 132.5, t);
    for (const [motor, ratio] of [
      [low, 1],
      [high, 1.5],
    ] as const) {
      motor.connect(motorLevel);
      motor.frequency.linearRampToValueAtTime(146.8 * ratio, t + 0.7);
      motor.frequency.linearRampToValueAtTime(138 * ratio, end);
      motor.frequency.linearRampToValueAtTime(70, end + 0.3);
    }
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.1 * velocity, t + 0.5);
    level.gain.setValueAtTime(0.1 * velocity, end);
    level.gain.linearRampToValueAtTime(0, end + 0.3);
    studio.addVoice([low, high], [level, tone, motorLevel], end + 0.4);
    const rush = studio.burst(t, wall, {
      length: 2.7 * 1.6,
      peak: 0.05 * velocity,
      type: 'bandpass',
      frequency: 700,
      q: 0.8,
      attack: 0.6,
    });
    rush?.frequency.linearRampToValueAtTime(1100, end);
    this.bump(end + 0.05, 1.7 * velocity);
    this.bump(end + 0.31, 1.1 * velocity);
  }

  /** The tires touching down. */
  chirps(t: number): void {
    this.chirp(t, 1, 0.12);
    this.chirp(t + 0.27, 0.7, -0.15);
  }

  /** Reverse thrust. */
  reverse(t: number): void {
    const { studio } = this;
    const source = new AudioBufferSourceNode(studio.ctx, {
      buffer: studio.samples.pink,
      loop: true,
    });
    const level = studio.gain(0, this.cabin.wall);
    const tone = studio.filter('lowpass', 250, 0.6, level);
    source.connect(tone);
    source.start(t, studio.random.next());
    tone.frequency.setValueAtTime(250, t);
    tone.frequency.linearRampToValueAtTime(1300, t + 1.1);
    tone.frequency.linearRampToValueAtTime(200, t + 3);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.5, t + 1.1);
    level.gain.linearRampToValueAtTime(0, t + 3.1);
    studio.addVoice([source], [level, tone], t + 3.2);
  }

  /** Bumps from the runway or rough air. Returns the seconds until the next. */
  private roll(state: FlightState, t: number): number {
    const { random } = this.studio;
    const { phase, speed, turb } = state;
    const rollout = phase === 'rollout';
    const rough = phase === 'cloud' ? turb * 0.6 : turb;
    if ((!reached(state, 'cloud') || rollout) && state.alt <= 0 && speed > 0.004) {
      const velocity = clamp(0.12 + 1.6 * speed, 0, 0.75) * random.between(0.6, 1);
      this.bump(t, velocity * (rollout ? 0.8 : 1));
      if (random.chance(0.6)) {
        this.bump(t + 0.07, 0.1 + speed);
      }
      return clamp(0.95 - 2.1 * speed, 0.13, 1) * random.between(0.8, 1.25);
    }
    if (rough > 0.12) {
      this.bump(t, rough * random.between(0.2, 0.9));
      return random.between(0.5, 1.6);
    }
    return 0.2;
  }

  /** Ice in glasses, in turbulence. Returns the seconds until the next. */
  private rattle(state: FlightState, t: number): number {
    const { random } = this.studio;
    const shake = reached(state, 'cruise') ? state.turb : 0;
    if (shake <= 0.14) {
      return 0.25;
    }
    this.ice(t);
    if (random.chance(0.55)) {
      this.ice(t + random.between(0.05, 0.12));
    }
    return random.between(0.18, 1.1) / (0.4 + shake);
  }

  private chimeNote(note: number, t: number): void {
    const { studio, cabin } = this;
    const level = studio.gain(0, cabin.inside);
    const echo = studio.gain(0.5, cabin.reverb);
    level.connect(echo);
    const tone = studio.tone('sine', hz(note), t);
    tone.connect(level);
    const octave = studio.tone('sine', hz(note) * 2, t);
    const octaveLevel = studio.gain(0.12, level);
    octave.connect(octaveLevel);
    strike(level.gain, t, 0.012, 0.075, 0.42);
    studio.addVoice([tone, octave], [level, octaveLevel, echo], t + 3);
  }

  private ice(t: number): void {
    const { studio, cabin } = this;
    const { random } = studio;
    const frequency = hz(random.pick(GLASS));
    const panner = studio.panner(random.between(0.05, 0.45), cabin.inside);
    const echo = studio.gain(0.5, cabin.reverb);
    panner.connect(echo);
    const velocity = random.between(0.35, 1);
    const partials = [
      { ratio: 1, peak: 0.05, decay: 0.045 },
      { ratio: 2.72, peak: 0.018, decay: 0.02 },
    ];
    for (const { ratio, peak, decay } of partials) {
      if (!studio.hasRoom('ornament')) {
        break;
      }
      const tone = studio.tone('sine', Math.min(frequency * ratio, 11_000), t);
      const level = studio.gain(0, panner);
      tone.connect(level);
      strike(level.gain, t, 0.001, peak * velocity, decay);
      studio.addVoice([tone], [level], t + 0.5);
    }
    // a silent voice that outlasts the others, to let go of the nodes they share
    const silence = studio.tone('sine', 100, t);
    const mute = studio.gain(0, panner);
    silence.connect(mute);
    studio.addVoice([silence], [mute, panner, echo], t + 0.6);
  }

  private chirp(t: number, velocity: number, pan: number): void {
    const squeal = this.studio.burst(t, this.cabin.wall, {
      length: 0.12,
      peak: 0.32 * velocity,
      type: 'bandpass',
      frequency: 2300,
      q: 6,
      attack: 0.008,
      pan,
    });
    squeal?.frequency.exponentialRampToValueAtTime(1350, t + 0.14);
    this.bump(t, 1.6 * velocity);
  }
}
