// The takeoff, as seen from the window
import { describe, expect, it } from 'vitest';
import { createFlight } from '../../src/flight.ts';
import { momentOf } from '../../src/outside/moment.ts';
import { ROUTE_IDS } from '../../src/routes.ts';
import type { FlightKind, RouteId } from '../../src/types.ts';

const FLIGHTS = ROUTE_IDS.flatMap((route): Array<[FlightKind, RouteId]> => [
  ['preview', route],
  ['full', route],
]);
const STEP = 0.1;

describe.each(FLIGHTS)('taking off in the %s flight to %s', (kind, route) => {
  const flight = createFlight(kind, route);
  const timeOf = (name: string) => flight.events.find((e) => e.name === name)!.t;
  const start = timeOf('takeoff');
  const moments = Array.from(
    { length: Math.round((timeOf('breakthrough') - start) / STEP) },
    (_, i) => {
      const t = start + i * STEP;
      return momentOf(
        { ...flight.at(t), shade: 0 },
        { time: t, dt: STEP, reduced: false, song: null },
      );
    },
  );
  const seen = moments.filter((m) => m.cloud < 1);
  const steps = seen.slice(1).map((now, i) => {
    const before = seen[i]!;
    return { now, before, slope: (now.height - before.height) / (now.flown - before.flown) };
  });

  it('climbs more and more steeply, up to a gentle slope, without sinking on the way', () => {
    const odd = steps.slice(1).filter((s, i) => s.slope < steps[i]!.slope - 0.001);
    expect(odd.map((s) => [s.now.t, s.slope])).toEqual([]);
    expect(steps[0]!.slope).toBe(0);
    expect(steps.at(-1)!.slope).toBeCloseTo(0.14);
  });

  it('raises the nose slowly, before the wheels leave the ground, and keeps it up', () => {
    const rises = steps.map((s) => s.now.pitch - s.before.pitch);
    expect(Math.min(...rises)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...rises) / STEP).toBeLessThan(2.5);
    expect(seen.find((m) => m.height > 3)!.pitch).toBeGreaterThan(1);
  });

  it('is above the trees before the cloud hides everything', () => {
    expect(seen.at(-1)!.height).toBeGreaterThan(40);
  });

  it('swaps the ground for the clouds below, and the colors, where the cloud hides it', () => {
    const colors = timeOf('breakthrough') - 12; // when Savannah and Juneau turn to theirs
    const hidden = moments.filter((m) => m.aloft || m.t >= colors);
    expect(hidden.filter((m) => m.cloud < 1).map((m) => m.t)).toEqual([]);
  });
});
