import { LAYER, WHEELS_UP, createFlight } from '../flight.ts';
import { clamp, mix, smoothstep } from '../math.ts';
/** Where the plane is along its flight: distance flown is a pure function of time. */
import { must } from '../must.ts';
import type { EventName, FlightKind, FlightState, RouteId } from '../types.ts';

export interface Plan {
  /** When the plane breaks out of the cloud, in seconds. */
  breakthrough: number;
  /** When it is in the middle of the cloud on the way down. */
  layer: number;
  /** Meters flown on leaving the ground. */
  liftoff: number;
  /** Meters flown on breaking out of the cloud. */
  climb: number;
  /** Meters flown from there to leveling off, and meters climbed for each meter flown at the start of that. */
  climbLength: number;
  climbSlope: number;
  /** Meters the plane sinks for each meter flown, coming down. */
  slope: number;
  /** Meters flown on starting down, on passing the landmark near the end, on touching down, and at the end. */
  descent: number;
  landmark: number;
  touchdown: number;
  end: number;
  distanceAt(t: number): number;
}

const STEP = 0.25;

/** `speed` at cruise and on touching down, and meters a second for each 1 of it, up high and near the ground. */
const CRUISE_SPEED = 1;
const LANDING_SPEED = 0.35;
const HIGH_PACE = 65;
const LOW_PACE = 180;

/** `speed` on breaking out of the cloud, and meters a second then: fast, for the climb to be a gentle one. */
const CLIMB_SPEED = 0.6;
const CLIMB_PACE = 80;

/** Meters above the clouds that the plane climbs, if there is time to. */
const MOST_CLIMBED = 360;

/** Meters a second. Slower than life up high, where real speed would race the clouds past. */
function speedOf({ phase, speed, alt }: FlightState): number {
  if (phase === 'descent' || phase === 'final') {
    const slowed = (CRUISE_SPEED - speed) / (CRUISE_SPEED - LANDING_SPEED);
    return mix(CRUISE_SPEED * HIGH_PACE, LANDING_SPEED * LOW_PACE, slowed);
  }
  if (phase === 'climb' || phase === 'cruise') {
    const gained = (speed - CLIMB_SPEED) / (CRUISE_SPEED - CLIMB_SPEED);
    return mix(CLIMB_PACE, CRUISE_SPEED * HIGH_PACE, gained);
  }
  return speed * mix(LOW_PACE, HIGH_PACE, smoothstep(2500, 9000, alt));
}

function createPlan(kind: FlightKind, route: RouteId): Plan {
  const flight = createFlight(kind, route);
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
  const climb = distanceAt(timeOf('breakthrough'));
  const climbSlope = kind === 'full' ? 0.08 : 0.12;
  return {
    breakthrough: timeOf('breakthrough'),
    layer: mix(timeOf('descent'), timeOf('gear'), LAYER),
    liftoff: distanceAt(mix(timeOf('takeoff'), timeOf('liftoff'), WHEELS_UP)),
    climb,
    // the slope eases off to none, so two thirds of it on average
    climbLength: Math.min(distanceAt(timeOf('smooth')) - climb, (MOST_CLIMBED * 1.5) / climbSlope),
    climbSlope,
    slope: kind === 'full' ? 0.052 : 0.085,
    descent: distanceAt(timeOf('descent')),
    // late enough in either flight to be low, with a landmark's top against the sky
    landmark: distanceAt(Math.max(mix(timeOf('gear'), touchdown, 0.47), touchdown - 22)),
    touchdown: distanceAt(touchdown),
    end: distanceAt(flight.duration),
    distanceAt,
  };
}

const plans = new Map<string, Plan>();

/** The plan of the flight this moment belongs to. */
export function planFor({ kind, route }: FlightState): Plan {
  const name = `${route} ${kind}`;
  const plan = plans.get(name) ?? createPlan(kind, route);
  plans.set(name, plan);
  return plan;
}
