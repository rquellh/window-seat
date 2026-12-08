import { describe, expect, it } from 'vitest';
import { createFlight } from '../../src/flight.ts';
import { ROUTE_IDS, ROUTES } from '../../src/routes.ts';
import type { EventName, FlightKind, FlightState, Phase, RouteId } from '../../src/types.ts';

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
// every name the sound or the picture answers to
const EVENTS: Array<EventName> = [
  'welcome',
  'chime',
  'takeoff',
  'liftoff',
  'breakthrough',
  'level',
  'turbulence',
  'smooth',
  'descent',
  'gear',
  'touchdown',
  'arrive',
];
type Range = [low: number, high: number];
const RANGES = {
  p: [0, 1],
  k: [0, 1],
  alt: [0, 27_000],
  speed: [0, 1],
  pitch: [-5, 12],
  bank: [-15, 15],
  engine: [0, 1],
  rain: [0, 1],
  sun: [0, 1],
  music: [0, 1],
  cloud: [0, 1],
  above: [0, 1],
  deckOpen: [0, 1],
  turb: [0, 1],
  lights: [0, 1],
} satisfies Partial<Record<keyof FlightState, Range>>;
type Name = keyof typeof RANGES;
const isName = (key: string): key is Name => key in RANGES;
const NAMES = Object.keys(RANGES).filter(isName);
// k starts again in each phase, and turb steps a little at each end of the final approach
const SMOOTH = NAMES.filter((name) => name !== 'k' && name !== 'turb');

const FLIGHTS = ROUTE_IDS.flatMap((route): Array<[FlightKind, RouteId, number]> => [
  ['preview', route, 180],
  ['full', route, ROUTES[route].minutes * 60],
]);

describe.each(FLIGHTS)('the %s flight to %s', (kind, route, duration) => {
  const flight = createFlight(kind, route);
  const STEP = 0.01;
  const samples = Array.from({ length: duration / STEP + 1 }, (_, i) => flight.at(i * STEP));
  it('lasts as long as it should', () => {
    expect(flight.duration).toBe(duration);
  });

  it('goes through every phase, in order', () => {
    const phases = samples.map((s) => s.phase);
    expect(phases.filter((phase, i) => phase !== phases[i - 1])).toEqual(PHASES);
  });

  it('has every event, in order, ending on arrival', () => {
    const times = flight.events.map((e) => e.t);
    expect(flight.events.map((e) => e.name)).toEqual(EVENTS);
    expect(times).toEqual([...new Set(times)].sort((a, b) => a - b));
    expect(times[0]).toBeGreaterThanOrEqual(0);
    expect(times.at(-1)).toBe(duration);
  });

  it.each(NAMES.map((name): [Name, Range] => [name, RANGES[name]]))(
    'keeps %s within %j',
    (name, [low, high]) => {
      expect(
        samples.filter((s) => !(s[name] >= low && s[name] <= high)).map((s) => [s.t, s[name]]),
      ).toEqual([]);
    },
  );

  it.each(SMOOTH)('never jumps in %s', (name) => {
    const [low, high] = RANGES[name];
    const jump = (high - low) / 100; // 1% of its range in a hundredth of a second
    const jumps = samples.slice(1).filter((s, i) => Math.abs(s[name] - samples[i]![name]) > jump);
    expect(jumps.map((s) => [s.t, s[name]])).toEqual([]);
  });

  it('starts and ends stopped on the ground, with the wheels down', () => {
    const parked = { alt: 0, speed: 0, pitch: 0, bank: 0, gear: true, belt: true };
    expect(flight.at(0)).toMatchObject(parked);
    expect(flight.at(duration)).toMatchObject(parked);
  });

  it('stays at its gates outside the flight', () => {
    expect(flight.at(-5)).toEqual(flight.at(0));
    expect(flight.at(duration + 5)).toEqual(flight.at(duration));
  });

  it('breaks through the cloud when sky is 0', () => {
    const { t } = flight.events.find((e) => e.name === 'breakthrough')!;
    expect(flight.at(t)).toMatchObject({ sky: 0, phase: 'climb', cloud: 1 });
  });
});
