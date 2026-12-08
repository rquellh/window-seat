import { mix } from '../math.ts';
import { ROUTES } from '../routes.ts';
import type { Phase, FlightState } from '../types.ts';
import type { Turn } from './dials.ts';
import { makeLoop } from './samples.ts';
import { reached } from './state.ts';
import type { Studio } from './studio.ts';

/** Recorded on real flights. Both are CC0: freesound.org/s/447825 and freesound.org/s/453710. */
export const RECORDINGS = {
  plane: 'cabin/plane.m4a',
  people: 'cabin/people.m4a',
};

export type RecordingName = keyof typeof RECORDINGS;

/** How loud each recording is. */
const LEVELS: Record<Phase, Record<RecordingName, number>> = {
  boarding: { plane: 0.3, people: 2.6 },
  taxi: { plane: 0.4, people: 2 },
  roll: { plane: 0.8, people: 0.5 },
  cloud: { plane: 0.35, people: 0 },
  climb: { plane: 0.45, people: 0.8 },
  cruise: { plane: 0.5, people: 1.5 },
  turbulence: { plane: 0.45, people: 1.3 },
  cruise2: { plane: 0.5, people: 1.5 },
  descent: { plane: 0.5, people: 1.5 },
  final: { plane: 0.5, people: 0.9 },
  rollout: { plane: 0.4, people: 2 },
};

/** One note of the engines. */
interface EngineTone {
  oscillator: OscillatorNode;
  /** Times the engine's pitch. */
  ratio: number;
}

/** What comes through the wall that changes with the flight: rain, thrust and wind. */
function createNoise(studio: Studio, wall: AudioNode) {
  const rain = studio.gain(0, wall);
  const rainTone = studio.filter('lowpass', 3600, 0.4, rain);
  studio.wobble(0.061, 500, rainTone.frequency);
  studio.loop(studio.samples.rain, studio.filter('highpass', 220, 0.5, rainTone));

  const pink = studio.gain(1);
  studio.loop(studio.samples.pink, pink);
  const roar = studio.gain(0, wall);
  const roarTone = studio.filter('lowpass', 250, 0.5, roar);
  pink.connect(roarTone);
  const wind = studio.gain(0, wall);
  const windTone = studio.filter('lowpass', 5200, 0.4, wind);
  pink.connect(studio.filter('highpass', 1300, 0.5, windTone));

  const rumble = studio.gain(0, wall);
  const rumbleWobble = studio.gain(1, rumble);
  studio.wobble(3.1, 0.25, rumbleWobble.gain);
  studio.wobble(1.3, 0.25, rumbleWobble.gain);
  pink.connect(studio.filter('lowpass', 85, 0.8, rumbleWobble));

  return { levels: { rain, roar, wind, rumble }, roarTone, windTone };
}

/** A way in for each recording. */
function createRecorded(studio: Studio, wall: AudioNode, people: AudioNode) {
  const planeLevel = studio.gain(0, wall);
  const peopleLevel = studio.gain(0, people);
  return {
    levels: { plane: planeLevel, people: peopleLevel },
    inputs: {
      plane: studio.filter('lowpass', 900, 0.5, planeLevel),
      // without the recording's own engines
      people: studio.filter('highpass', 300, 0.6, peopleLevel),
    },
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
  /** The way in for the airplane's own sounds. */
  readonly wall: GainNode;
  /** The way in for sounds inside: chimes and ice. */
  readonly inside: GainNode;
  readonly reverb: BiquadFilterNode;
  private readonly studio: Studio;
  private readonly people: GainNode;
  private readonly recorded: ReturnType<typeof createRecorded>;
  private planeSource: AudioBufferSourceNode | null = null;
  private readonly noise: ReturnType<typeof createNoise>;
  private readonly engines: ReturnType<typeof createEngines>;

  constructor(studio: Studio, to: AudioNode) {
    this.studio = studio;
    this.gate = studio.gain(1, to);
    this.hush = studio.gain(1, this.gate);
    this.wall = studio.gain(1, this.hush);
    this.people = studio.gain(1, this.hush);
    this.recorded = createRecorded(studio, this.wall, this.people);
    this.inside = studio.gain(1, to);
    const reverb = studio.reverb(studio.samples.cabin);
    reverb.connect(studio.gain(0.8, this.inside));
    this.reverb = studio.filter('highpass', 250, 0.6, reverb);
    this.noise = createNoise(studio, this.wall);
    this.engines = createEngines(studio, this.wall);
  }

  setVolumes(plane: number, people: number): void {
    const { now } = this.studio;
    this.wall.gain.setTargetAtTime(plane, now, 0.06);
    this.inside.gain.setTargetAtTime(plane, now, 0.06);
    this.people.gain.setTargetAtTime(people, now, 0.06);
  }

  /** Fades a recording in, once it has loaded. */
  addRecording(name: RecordingName, recording: AudioBuffer): void {
    const { studio } = this;
    const { now } = studio;
    const fade = studio.gain(0, this.recorded.inputs[name]);
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 1.5);
    const source = studio.loop(makeLoop(studio.ctx, recording, 2), fade);
    if (name === 'plane') {
      this.planeSource = source;
    }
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
  mixFor(state: FlightState, turn: Turn): void {
    const { phase, engine, speed, cloud } = state;
    const { levels, roarTone, windTone } = this.noise;
    const aboveClouds = reached(state, 'climb');
    const inCloud = phase === 'cloud';
    // up there, the recording is enough
    const distance = aboveClouds ? 0.12 : 1;

    turn(roarTone.frequency, 150 + 750 * engine ** 1.7 * mix(1, distance, 0.6));
    turn(levels.roar.gain, (0.05 + (inCloud ? 0.45 : 0.9) * engine ** 2) * distance);
    const wind = 0.003 * speed + (inCloud ? 0.1 : 0.03) * cloud;
    turn(levels.wind.gain, wind + (phase === 'final' ? 0.015 : 0), 0.4);
    turn(windTone.frequency, 3800 + 2600 * cloud, 0.5);
    const rain = ROUTES[state.route].weather === 'rain' ? state.rain : 0; // snow makes no sound
    turn(levels.rain.gain, 0.62 * rain * (reached(state, 'cloud') ? 0.6 : 1), 0.4);
    this.mixRecorded(state, turn);
    this.mixRumble(state, turn);

    const { hum, whine, tones } = this.engines;
    const pitch = 146.83 * 2 ** ((engine - 0.42) * 1.5);
    for (const { oscillator, ratio } of tones) {
      turn(oscillator.frequency, pitch * ratio, 0.4);
    }
    turn(hum.gain, aboveClouds ? 0.02 : 0.016 + 0.03 * engine, 0.5);
    const whineLevel = aboveClouds ? 0.0012 + 0.002 * engine ** 2.2 : 0.0006 + 0.02 * engine ** 2.2;
    turn(whine.gain, whineLevel, 0.4);
  }

  /** The recorded engines are muffled on the ground, and rise and fall in pitch with the real ones. */
  private mixRecorded(state: FlightState, turn: Turn): void {
    const { levels, inputs } = this.recorded;
    const { plane, people } = LEVELS[state.phase];
    turn(levels.plane.gain, plane, 0.8);
    turn(levels.people.gain, people, 0.8);
    turn(inputs.plane.frequency, mix(900, 8000, state.speed ** 2), 0.6);
    if (this.planeSource) {
      turn(this.planeSource.playbackRate, 2 ** ((state.engine - 0.42) * 0.35), 0.4);
    }
  }

  /** The wheels on the runway, and turbulence. */
  private mixRumble(state: FlightState, turn: Turn): void {
    const { phase, speed, turb } = state;
    const onGround = state.alt <= 0 && phase !== 'final';
    const wheels = onGround && speed > 0.005 ? 0.12 + 2.2 * speed : 0;
    const shake = 0.9 * turb * (phase === 'cloud' ? 0.6 : 1);
    const air = reached(state, 'climb') ? 0.1 : 0;
    const level = wheels * (phase === 'rollout' ? 0.55 : 1) + shake + air;
    turn(this.noise.levels.rumble.gain, level, onGround ? 0.15 : 0.07);
  }

  private levels(): Array<GainNode> {
    return [
      ...Object.values(this.noise.levels),
      ...Object.values(this.recorded.levels),
      this.engines.hum,
      this.engines.whine,
    ];
  }
}
