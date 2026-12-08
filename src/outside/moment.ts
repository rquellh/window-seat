import { mix, smoothstep } from '../math.ts';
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
  /** Under the rain clouds at Atlanta, or in them. */
  wet: boolean;
  /** Drawn as a sea of cloud from above, rather than as the ground nearby. */
  aloft: boolean;
  /** Meters above the ground, as drawn. */
  height: number;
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
    sinceBreakthrough: s.t - plan.breakthrough,
  };
}

/** How strong the flood of gold is on the way out of the cloud. */
export function goldAt({ phase, sinceBreakthrough, reduced }: Moment): number {
  if (phase !== 'cloud' && phase !== 'climb') {
    return 0;
  }
  if (phase === 'cloud' && sinceBreakthrough < -12) {
    return 0;
  }
  return (1 - smoothstep(0.8, 6, sinceBreakthrough)) * (reduced ? 0.5 : 1);
}
