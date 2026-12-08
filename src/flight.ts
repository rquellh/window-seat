import { clamp, mix, smoothstep } from './math.ts';
/** The flight as a pure function of time, shared by picture and sound. */
import { must } from './must.ts';
import { ROUTES } from './routes.ts';
import type {
  Flight,
  FlightEvent,
  FlightKeys,
  FlightKind,
  FlightState,
  Phase,
  RouteId,
} from './types.ts';

const PHASES: Array<Phase> = [
  'boarding',
  'taxi',
  'roll',
  'cloud',
  'climb',
  'cruise',
  'turbulence',
  'cruise2',
  'descent',
  'final',
  'rollout',
];

/** When each phase of the preview starts, in seconds, then the end. It is the same on every route. */
const PREVIEW = [0, 18, 27, 39, 56, 66, 84, 96, 120, 148, 168, 180];

/** The value at the start of each phase, then at the end; eased between. A route may have its own. */
const KEYS: FlightKeys = {
  alt: [0, 0, 0, 600, 9000, 16_000, 27_000, 27_000, 27_000, 4500, 0, 0],
  speed: [0, 0, 0.08, 0.4, 0.6, 0.8, 1, 1, 1, 0.6, 0.35, 0],
  pitch: [0, 0, 0, 8, 8, 5, 1, 1, 1, 1.5, 3, 0],
  engine: [0.12, 0.15, 0.3, 1, 0.8, 0.6, 0.42, 0.42, 0.42, 0.28, 0.3, 0.08],
  rain: [1, 1, 1, 0.9, 0, 0, 0, 0, 0, 0, 0, 0],
  sun: [0, 0.02, 0.04, 0.06, 0.1, 0.16, 0.35, 0.4, 0.55, 0.8, 0.95, 1],
  music: [0.3, 0.3, 0.3, 0.05, 0.12, 1, 1, 1, 1, 0.9, 0.85, 0.6],
};

/** Seconds it takes to come out of the top of the cloud. */
const EMERGE = 1.8;

/** The most seconds that the turn above the clouds takes. */
const CLIMB_TURN = 60;

/** How far through the descent the plane is in the middle of the cloud on the way down. */
export const LAYER = 0.54;

/** How far through the takeoff roll the nose starts up, the wheels leave the ground, and the nose stops. */
const NOSE_UP = 0.58;
export const WHEELS_UP = 0.76;
const NOSE_SET = 1.12;

/** The takeoff roll. */
function roll(k: number) {
  return {
    speed: 0.08 + 0.32 * k,
    engine: 0.3 + 0.7 * clamp(k * 3),
    music: 0.3 - 0.25 * clamp(k * 2),
  };
}

/** One smooth rise, `rolled` of the way through the takeoff roll and `risen` of the way from there to the top of the cloud. */
function takeoff(rolled: number, risen: number) {
  return {
    alt: 9000 * smoothstep(0, 1, risen),
    pitch: 8 * smoothstep(NOSE_UP, NOSE_SET, rolled),
  };
}

/**
 * How deep in cloud. The deck lies between 3000 and 9000 ft on the way up. The soft layer on the way down is `fromLayer`
 * seconds away: for a moment it hides everything, as the view from up high gives way to the ground nearby.
 */
function cloudAt(phase: Phase, k: number, sky: number, fromLayer: number): number {
  if (phase === 'cloud') {
    return clamp((k - 0.02) / 0.26);
  }
  if (phase === 'climb') {
    return clamp(1 - sky / EMERGE);
  }
  if (phase === 'descent') {
    return 1 - smoothstep(0.8, 7.5, Math.abs(fromLayer));
  }
  return 0;
}

function aboveAt(phase: Phase, k: number, sky: number): number {
  if (phase === 'climb') {
    return clamp(sky / EMERGE);
  }
  if (phase === 'cruise' || phase === 'turbulence' || phase === 'cruise2') {
    return 1;
  }
  if (phase === 'descent') {
    return clamp(1 - k * 2);
  }
  return 0;
}

function turbulenceAt(phase: Phase, k: number): number {
  if (phase === 'turbulence') {
    return Math.sin(Math.PI * k);
  }
  if (phase === 'cloud') {
    return 0.35 * Math.sin(Math.PI * k);
  }
  return phase === 'final' ? 0.12 : 0;
}

/** The bank in a slow turn that the plane is `turn` of the way through. `most` is the steepest it gets. */
function bankAt(turn: number, most: number): number {
  return turn > 0 && turn < 1 ? most * Math.sin(Math.PI * turn) ** 2 : 0;
}

export function createFlight(kind: FlightKind, route: RouteId): Flight {
  const { plan, keys: own, climbBank = 6 } = ROUTES[route];
  const starts = kind === 'full' ? plan : PREVIEW;
  const keys = { ...KEYS, ...own };
  const startOf = (phase: Phase): number => must(starts[PHASES.indexOf(phase)]);
  const duration = must(starts.at(-1));
  const breakthrough = startOf('climb');
  const rolled = (t: number) => (t - startOf('roll')) / (startOf('cloud') - startOf('roll'));
  const wheelsUp = mix(startOf('roll'), startOf('cloud'), WHEELS_UP);
  const layer = mix(startOf('descent'), startOf('final'), LAYER);
  const climbTurn = Math.min(startOf('turbulence') - breakthrough, CLIMB_TURN);
  const turnEnd = mix(startOf('final'), startOf('rollout'), 0.6);
  const events: Array<FlightEvent> = [
    { name: 'welcome', t: 5 },
    { name: 'chime', t: startOf('taxi') },
    { name: 'takeoff', t: startOf('roll') },
    { name: 'liftoff', t: startOf('cloud') },
    { name: 'breakthrough', t: breakthrough },
    { name: 'level', t: mix(startOf('cruise'), startOf('turbulence'), 0.3) },
    { name: 'turbulence', t: startOf('turbulence') },
    { name: 'smooth', t: startOf('cruise2') },
    { name: 'descent', t: startOf('descent') },
    { name: 'gear', t: startOf('final') },
    { name: 'touchdown', t: startOf('rollout') },
    { name: 'arrive', t: duration },
  ];

  function at(time: number): FlightState {
    const t = clamp(time, 0, duration);
    let i = 0;
    while (i < PHASES.length - 1 && t >= must(starts[i + 1])) {
      i++;
    }
    const phase = must(PHASES[i]);
    const k = clamp((t - must(starts[i])) / (must(starts[i + 1]) - must(starts[i])));
    const sky = t - breakthrough;
    const key = (values: Array<number>): number =>
      mix(must(values[i]), must(values[i + 1]), smoothstep(0, 1, k));
    const sun = key(keys.sun);
    return {
      route,
      kind,
      t,
      p: t / duration,
      phase,
      k,
      alt: key(keys.alt),
      speed: key(keys.speed),
      pitch: key(keys.pitch),
      engine: key(keys.engine),
      rain: key(keys.rain),
      sun,
      music: phase === 'climb' ? 0.12 + 0.88 * clamp(sky / EMERGE) : key(keys.music),
      ...(phase === 'roll' && roll(k)),
      ...((phase === 'roll' || phase === 'cloud') &&
        takeoff(rolled(t), (t - wheelsUp) / (breakthrough - wheelsUp))),
      cloud: cloudAt(phase, k, sky, t - layer),
      above: aboveAt(phase, k, sky),
      deckOpen: phase === 'cruise2' ? k : Number(t >= startOf('descent')),
      turb: turbulenceAt(phase, k),
      bank: bankAt(sky / climbTurn, climbBank) + bankAt((t - layer) / (turnEnd - layer), 6),
      sky,
      gear: phase === 'final' ? k > 0.02 : t < startOf('cloud') || phase === 'rollout',
      belt: t < startOf('cruise') || phase === 'turbulence' || t >= startOf('descent'),
      lights: clamp((sun - 0.4) / 0.4),
    };
  }

  return { duration, events, at };
}
