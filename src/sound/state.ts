import type { FlightState, Phase, SceneState } from '../types.ts';

/** A flight state, which may say where the window shade is. */
export type SoundState = FlightState & Partial<Pick<SceneState, 'shade'>>;

const ORDER: Record<Phase, number> = {
  boarding: 0,
  taxi: 1,
  roll: 2,
  cloud: 3,
  climb: 4,
  cruise: 5,
  turbulence: 6,
  cruise2: 7,
  descent: 8,
  final: 9,
  rollout: 10,
};

/** Whether the flight is in this phase or past it. */
export function reached(state: FlightState, phase: Phase): boolean {
  return ORDER[state.phase] >= ORDER[phase];
}
