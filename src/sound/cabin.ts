import { mix, smoothstep } from '../math.ts';
import type { Phase, SceneState } from '../types.ts';
import type { Turn } from './dials.ts';
import { reached } from './state.ts';
import type { Studio } from './studio.ts';

interface PhaseLevels {
  /** The air and engines. */
  bed: number;
  /** Passengers talking. */
  murmur: number;
  vents: number;
}

const LEVELS: Record<Phase, PhaseLevels> = {
  boarding: { bed: 0.3, murmur: 0.8, vents: 0.07 },
  taxi: { bed: 0.42, murmur: 0.6, vents: 0.07 },
  roll: { bed: 0.2, murmur: 0.12, vents: 0.05 },
  cloud: { bed: 0.12, murmur: 0, vents: 0.03 },
  climb: { bed: 0.4, murmur: 0.06, vents: 0.06 },
  cruise: { bed: 0.4, murmur: 0.14, vents: 0.06 },
  turbulence: { bed: 0.4, murmur: 0.22, vents: 0.06 },
  cruise2: { bed: 0.4, murmur: 0.14, vents: 0.06 },
  descent: { bed: 0.4, murmur: 0.2, vents: 0.06 },
  final: { bed: 0.42, murmur: 0.12, vents: 0.06 },
  rollout: { bed: 0.42, murmur: 0.5, vents: 0.06 },
};

/** One note of the engines. */
interface EngineTone {
  oscillator: OscillatorNode;
  /** Times the engine's pitch. */
  ratio: number;
}

/** What comes through the wall: rain, air, and the passengers. */
function createNoise(studio: Studio, wall: AudioNode) {
  const rain = studio.gain(0, wall);
  const rainTone = studio.filter('lowpass', 3600, 0.4, rain);
  studio.wobble(0.061, 500, rainTone.frequency);
  studio.loop(studio.samples.rain, studio.filter('highpass', 220, 0.5, rainTone));

  const murmur = studio.gain(0, wall);
  studio.loop(studio.samples.murmur, studio.filter('lowpass', 900, 0.5, murmur));

  const pink = studio.gain(1);
  studio.loop(studio.samples.pink, pink);
  const vents = studio.gain(0, wall);
  pink.connect(studio.filter('bandpass', 1300, 0.35, vents));
  const roar = studio.gain(0, wall);
  const roarTone = studio.filter('lowpass', 250, 0.5, roar);
  pink.connect(roarTone);
  const body = studio.gain(0, wall);
  const bodyTone = studio.filter('bandpass', 150, 0.8, body);
  pink.connect(bodyTone);
  const wind = studio.gain(0, wall);
  const windTone = studio.filter('lowpass', 5200, 0.4, wind);
  pink.connect(studio.filter('highpass', 1300, 0.5, windTone));

  const rumble = studio.gain(0, wall);
  const rumbleWobble = studio.gain(1, rumble);
  studio.wobble(3.1, 0.25, rumbleWobble.gain);
  studio.wobble(1.3, 0.25, rumbleWobble.gain);
  pink.connect(studio.filter('lowpass', 85, 0.8, rumbleWobble));

  // the broad rush that a jet is full of, loudest where small speakers can play it
  const bed = studio.gain(0, wall);
  const bedSwell = studio.gain(1, bed);
  studio.wobble(0.07, 0.07, bedSwell.gain);
  studio.wobble(0.19, 0.04, bedSwell.gain);
  const bedTone = studio.filter('lowpass', 1500, 0.4, bedSwell);
  pink.connect(studio.filter('highpass', 75, 0.6, studio.filter('peaking', 380, 0.6, bedTone, 5)));

  return {
    levels: { rain, murmur, vents, roar, body, wind, rumble, bed },
    roarTone,
    bodyTone,
    windTone,
  };
}

/** A hum that settles on D at cruise, and a fan whine far above it. */
function createEngines(studio: Studio, wall: AudioNode) {
  const hum = studio.gain(0, wall);
  const whine = studio.gain(0, studio.filter('lowpass', 3500, 0.5, wall));
  const tones: Array<EngineTone> = [];
  function addTone(
    type: OscillatorType,
    ratio: number,
    level: number,
    to: AudioNode,
    detune = 0,
  ): void {
    const oscillator = new OscillatorNode(studio.ctx, { type, detune });
    oscillator.connect(studio.gain(level, to));
    oscillator.start();
    tones.push({ oscillator, ratio });
  }
  addTone('sine', 0.5, 1, hum);
  addTone('sine', 1, 0.5, hum, 4);
  addTone('sine', 1.5, 0.22, hum, -5);
  addTone('triangle', 4, 1, whine);
  addTone('triangle', 4.03, 0.8, whine);
  addTone('triangle', 6.02, 0.35, whine);
  return { hum, whine, tones };
}

/** The sound of the airplane. */
export class Cabin {
  /** Shut for the breakthrough. */
  readonly gate: GainNode;
  /** Quiets the airplane while the captain talks. */
  readonly hush: GainNode;
  /** The way in for sounds from outside, which the shade muffles. */
  readonly wall: BiquadFilterNode;
  /** The way in for sounds inside: chimes, ice, the captain. */
  readonly inside: GainNode;
  readonly reverb: BiquadFilterNode;
  private readonly wall2: BiquadFilterNode;
  private readonly noise: ReturnType<typeof createNoise>;
  private readonly engines: ReturnType<typeof createEngines>;

  constructor(studio: Studio, to: AudioNode) {
    this.gate = studio.gain(1, to);
    this.hush = studio.gain(1, this.gate);
    this.wall2 = studio.filter('lowpass', 14_000, 0.5, this.hush);
    this.wall = studio.filter('lowpass', 14_000, 0.5, this.wall2);
    this.inside = studio.gain(1, to);
    const reverb = studio.reverb(studio.samples.cabin);
    reverb.connect(studio.gain(0.8, this.inside));
    this.reverb = studio.filter('highpass', 250, 0.6, reverb);
    this.noise = createNoise(studio, this.wall);
    this.engines = createEngines(studio, this.wall);
  }

  /** Forgets planned changes to the levels from `t` on. */
  cancel(t: number): void {
    for (const { gain } of this.levels()) {
      gain.cancelScheduledValues(t);
    }
  }

  fadeOut(t: number): void {
    this.cancel(t);
    for (const { gain } of this.levels()) {
      gain.setTargetAtTime(0, t + 1, 2);
    }
  }

  /** Sets the sound for this moment of the flight. Above the clouds, the airplane is mostly a memory of itself. */
  mixFor(state: SceneState, turn: Turn): void {
    const { phase, engine, speed, cloud } = state;
    const { levels, roarTone, bodyTone, windTone } = this.noise;
    const aboveClouds = reached(state, 'climb');
    const inCloud = phase === 'cloud';
    let distance = 1;
    if (aboveClouds) {
      distance = phase === 'climb' ? 0.28 : 0.34;
    }

    turn(roarTone.frequency, 150 + 1450 * engine ** 1.7 * mix(1, distance, 0.6));
    turn(levels.roar.gain, (0.05 + (inCloud ? 0.6 : 1.5) * engine ** 2) * distance);
    const body = 0.1 + (inCloud ? 0.3 : 0.75) * engine * engine;
    turn(levels.body.gain, body * (aboveClouds ? 0.45 : 1));
    turn(bodyTone.frequency, 90 + 110 * engine);
    turn(levels.bed.gain, LEVELS[phase].bed * mix(0.8, 1.15, engine), 0.6);
    const wind = 0.012 * speed + (inCloud ? 0.16 : 0.05) * cloud;
    turn(levels.wind.gain, wind + (phase === 'final' ? 0.03 : 0), 0.4);
    turn(windTone.frequency, 3800 + 2600 * cloud, 0.5);
    turn(levels.rain.gain, 0.62 * state.rain * (reached(state, 'cloud') ? 0.6 : 1), 0.4);
    turn(levels.murmur.gain, LEVELS[phase].murmur, 0.8);
    turn(levels.vents.gain, LEVELS[phase].vents, 0.6);
    this.mixRumble(state, turn);

    const shade = smoothstep(0, 1, state.shade);
    const { hum, whine, tones } = this.engines;
    const pitch = 146.83 * 2 ** ((engine - 0.42) * 1.5);
    for (const { oscillator, ratio } of tones) {
      turn(oscillator.frequency, pitch * ratio, 0.4);
    }
    turn(hum.gain, (aboveClouds ? 0.02 : 0.016 + 0.03 * engine) * (1 + 0.6 * shade), 0.5);
    const whineLevel = aboveClouds ? 0.0012 + 0.002 * engine ** 2.2 : 0.0006 + 0.02 * engine ** 2.2;
    turn(whine.gain, whineLevel, 0.4);
    turn(this.wall.frequency, mix(14_000, 240, shade ** 0.4), 0.18);
    turn(this.wall2.frequency, mix(14_000, 420, shade ** 0.4), 0.18);
  }

  /** The wheels on the runway, and turbulence. */
  private mixRumble(state: SceneState, turn: Turn): void {
    const { phase, speed, turb } = state;
    const onGround = state.alt <= 0 && phase !== 'final';
    const wheels = onGround && speed > 0.005 ? 0.12 + 2.2 * speed : 0;
    const shake = 0.9 * turb * (phase === 'cloud' ? 0.6 : 1);
    const air = reached(state, 'climb') ? 0.1 : 0;
    const level = wheels * (phase === 'rollout' ? 0.55 : 1) + shake + air;
    turn(this.noise.levels.rumble.gain, level, onGround ? 0.15 : 0.07);
  }

  private levels(): Array<GainNode> {
    return [...Object.values(this.noise.levels), this.engines.hum, this.engines.whine];
  }
}
