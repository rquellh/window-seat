// The way up from the clouds, as seen from the window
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

describe.each(FLIGHTS)('climbing above the clouds in the %s flight to %s', (kind, route) => {
  const flight = createFlight(kind, route);
  const timeOf = (name: string) => flight.events.find((e) => e.name === name)!.t;
  const start = timeOf('breakthrough');
  const moments = Array.from({ length: Math.round((timeOf('descent') - start) / STEP) }, (_, i) => {
    const t = start + i * STEP;
    return momentOf(
      { ...flight.at(t), shade: 0 },
      { time: t, dt: STEP, reduced: false, song: null },
    );
  });
  const steps = moments.slice(1).map((now, i) => {
    const before = moments[i]!;
    return {
      now,
      before,
      slope: (now.aboveClouds - before.aboveClouds) / (now.flown - before.flown),
    };
  });

  it('climbs no more steeply than an airliner, and never sinks', () => {
    const odd = steps.filter((s) => s.slope < 0 || s.slope > 0.13);
    expect(odd.map((s) => [s.now.t, s.slope])).toEqual([]);
  });

  it('levels off little by little, without stopping on the way', () => {
    const steeper = steps.slice(1).filter((s, i) => s.slope > steps[i]!.slope + 0.0001);
    expect(steeper.map((s) => [s.now.t, s.slope])).toEqual([]);
    expect(steps[0]!.slope).toBeGreaterThan(0.05);
    expect(steps.at(-1)!.slope).toBe(0);
  });

  it('turns and tilts slowly', () => {
    const turns = steps.filter(
      ({ now, before }) =>
        Math.abs(now.bank - before.bank) > STEP || Math.abs(now.pitch - before.pitch) > STEP,
    );
    expect(turns.map((s) => s.now.t)).toEqual([]);
  });

  it('starts down from the height it cruised at', () => {
    const cruising = moments.at(-1)!;
    const t = timeOf('descent');
    const down = momentOf(
      { ...flight.at(t), shade: 0 },
      { time: t, dt: STEP, reduced: false, song: null },
    );
    expect(down.aboveClouds).toBeCloseTo(cruising.aboveClouds);
  });
});
