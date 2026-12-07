import { smoothstep } from '../math.ts';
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

function isAloft(phase: Phase, k: number): boolean {
  if (phase === 'cloud') {
    return k > 0.4;
  }
  if (phase === 'descent') {
    return k < 0.54;
  }
  return HIGH_PHASES.has(phase);
}

export function momentOf(s: SceneState, { time, reduced }: FrameInfo): Moment {
  const plan = planFor(s);
  return {
    ...s,
    turb: reduced ? 0 : s.turb,
    time,
    reduced,
    plan,
    flown: plan.distanceAt(s.t),
    wet: WET_PHASES.has(s.phase),
    aloft: isAloft(s.phase, s.k),
    height: 3 + 0.035 * s.alt + 4e-6 * s.alt * s.alt,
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
