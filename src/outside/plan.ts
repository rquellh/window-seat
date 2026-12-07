import { createFlight } from '../flight.ts';
import { clamp, mix, smoothstep } from '../math.ts';
/** Where the plane is along its flight: distance flown is a pure function of time. */
import { must } from '../must.ts';
import type { EventName, FlightKind, FlightState } from '../types.ts';

export interface Plan {
  /** When the plane breaks out of the cloud, in seconds. */
  breakthrough: number;
  /** Meters flown on passing the bridge, on touching down, and at the end. */
  bridge: number;
  touchdown: number;
  end: number;
  distanceAt(t: number): number;
}

const STEP = 0.25;

/** Meters a second. Slower than life up high, where real speed would race the clouds past. */
function speedOf({ speed, alt }: FlightState): number {
  return speed * mix(180, 65, smoothstep(2500, 9000, alt));
}

function createPlan(kind: FlightKind): Plan {
  const flight = createFlight(kind);
  const timeOf = (name: EventName): number =>
    must(flight.events.find((event) => event.name === name)).t;

  const distances = [0];
  let distance = 0;
  let speed = speedOf(flight.at(0));
  for (let t = STEP; t <= flight.duration + 1; t += STEP) {
    const next = speedOf(flight.at(t));
    distance += (speed + next) * 0.5 * STEP;
    speed = next;
    distances.push(distance);
  }

  function distanceAt(t: number): number {
    const at = clamp(t / STEP, 0, distances.length - 1.001);
    const i = Math.floor(at);
    return mix(must(distances[i]), must(distances[i + 1]), at - i);
  }

  const touchdown = timeOf('touchdown');
  return {
    breakthrough: timeOf('breakthrough'),
    bridge: distanceAt(mix(timeOf('gear'), touchdown, 0.47)),
    touchdown: distanceAt(touchdown),
    end: distanceAt(flight.duration),
    distanceAt,
  };
}

const plans = new Map<FlightKind, Plan>();

/** The plan of the flight this moment belongs to. */
export function planFor({ t, p }: FlightState): Plan {
  const kind = t > 600 * p ? 'full' : 'preview'; // t / p is how long the flight is
  const plan = plans.get(kind) ?? createPlan(kind);
  plans.set(kind, plan);
  return plan;
}
