import { clamp, mix, smoothstep } from '../math.ts';
import type { FrameInfo, Phase, SceneState } from '../types.ts';
import { planFor } from './plan.ts';
import type { Plan } from './plan.ts';

/** A flight state, with what only the outside needs to know. */
export interface Moment extends SceneState {
  time: number;
  reduced: boolean;
  plan: Plan;
  /** Meters flown. */
  flown: number;
  /** On the ground before takeoff, or on the way up to the top of the cloud. Rainy or snowy. */
  wet: boolean;
  /** Drawn as a sea of cloud from above, rather than as the ground nearby. */
  aloft: boolean;
  /** Meters above the ground, as drawn. */
  height: number;
  /** Meters above the tops of the clouds, as drawn, when aloft. */
  aboveClouds: number;
  /** Seconds since breaking out of the cloud; negative before it. */
  sinceBreakthrough: number;
}

const WET_PHASES = new Set<Phase>(['boarding', 'taxi', 'roll', 'cloud']);
const HIGH_PHASES = new Set<Phase>(['climb', 'cruise', 'turbulence', 'cruise2']);

function isAloft({ phase, k, t }: SceneState, plan: Plan): boolean {
  if (phase === 'cloud') {
    return k > 0.4;
  }
  if (phase === 'descent') {
    return t < plan.layer;
  }
  return HIGH_PHASES.has(phase);
}

/** Meters before touchdown at which the plane starts to level off. */
const FLARE = 250;

const heightAt = (alt: number): number => 3 + 0.035 * alt + 4e-6 * alt * alt;

/** Meters above the ground on the way in to land, with `left` meters to fly to the runway. */
function approachHeight(left: number, slope: number): number {
  if (left > FLARE) {
    return 3 + slope * (left - FLARE / 2);
  }
  return 3 + (slope * Math.max(0, left) ** 2) / (2 * FLARE);
}

/**
 * Meters above the ground, as drawn. The plane glides down at the slope of a real approach. That is too gentle to come
 * all the way down from cruise in, so the rest is skipped while the cloud hides everything.
 */
function heightOf({ phase, t, alt }: SceneState, plan: Plan, flown: number): number {
  if (phase !== 'descent' && phase !== 'final' && phase !== 'rollout') {
    return heightAt(alt);
  }
  const high = heightAt(27_000) - plan.slope * (flown - plan.descent);
  const low = approachHeight(plan.touchdown - flown, plan.slope);
  return mix(high, low, smoothstep(-0.7, 0.7, t - plan.layer));
}

/** Meters above the clouds on breaking out of them, and meters the plane sinks toward them on the way down. */
const SKIM = 90;
const SINK = 90;

/** Climbs as steadily as an airliner, by how far it has flown, leveling off little by little. */
function aboveCloudsAt({ phase, above }: SceneState, plan: Plan, flown: number): number {
  const done = clamp((flown - plan.climb) / plan.climbLength);
  const climbed = plan.climbSlope * plan.climbLength * (done - done ** 3 / 3);
  const sunk = phase === 'descent' ? SINK * (1 - smoothstep(0, 1, above)) : 0;
  return SKIM + climbed - sunk;
}

export function momentOf(s: SceneState, { time, reduced }: FrameInfo): Moment {
  const plan = planFor(s);
  const flown = plan.distanceAt(s.t);
  return {
    ...s,
    turb: reduced ? 0 : s.turb,
    time,
    reduced,
    plan,
    flown,
    wet: WET_PHASES.has(s.phase),
    aloft: isAloft(s, plan),
    height: heightOf(s, plan, flown),
    aboveClouds: aboveCloudsAt(s, plan, flown),
    sinceBreakthrough: s.t - plan.breakthrough,
  };
}
