// The way down, as seen from the window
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

describe.each(FLIGHTS)('coming down in the %s flight to %s', (kind, route) => {
  const flight = createFlight(kind, route);
  const timeOf = (name: string) => flight.events.find((e) => e.name === name)!.t;
  const start = timeOf('descent');
  const moments = Array.from(
    { length: Math.round((timeOf('touchdown') - start) / STEP) + 1 },
    (_, i) => {
      const t = start + i * STEP;
      return momentOf(
        { ...flight.at(t), shade: 0 },
        { time: t, dt: STEP, reduced: false, song: null },
      );
    },
  );
  const steps = moments.slice(1).map((now, i) => {
    const before = moments[i]!;
    return {
      now,
      before,
      sunk: before.height - now.height,
      ahead: now.flown - before.flown,
      inCloud: before.cloud === 1 && now.cloud === 1,
    };
  });

  it('glides down gently whenever anything can be seen, and never climbs', () => {
    const steep = steps.filter((s) => !s.inCloud && (s.sunk < 0 || s.sunk > 0.1 * s.ahead));
    expect(steep.map((s) => [s.now.t, s.sunk, s.ahead])).toEqual([]);
  });

  it('lands softly', () => {
    const last = steps.at(-1)!;
    expect(last.now.height).toBeCloseTo(3); // how high the window is when parked
    expect(last.sunk / STEP).toBeLessThan(1);
  });

  it('never speeds up', () => {
    const faster = steps.slice(1).filter((s, i) => s.ahead > steps[i]!.ahead + 0.001);
    expect(faster.map((s) => [s.now.t, s.ahead])).toEqual([]);
  });

  it('turns and tilts slowly', () => {
    const turns = steps.filter(
      ({ now, before }) =>
        Math.abs(now.bank - before.bank) > STEP || Math.abs(now.pitch - before.pitch) > STEP,
    );
    expect(turns.map((s) => s.now.t)).toEqual([]);
  });

  it('swaps the clouds below for the ground where the cloud hides it', () => {
    const swaps = steps.filter((s) => s.now.aloft !== s.before.aloft);
    expect(swaps.map((s) => s.inCloud)).toEqual([true]);
  });
});
