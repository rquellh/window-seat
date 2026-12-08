/** Lights at the gate in Seattle. */
import { RED, WARM } from '../../lights.ts';
import type { Lamp } from '../../lights.ts';
import { MASTS } from './models/seattle.ts';

export function rampLights(): Array<Lamp> {
  const masts = MASTS.map((x): Lamp => ({
    at: [x, 15.2, 96],
    color: [1, 0.9, 0.72],
    strength: 0.75,
    size: 2.6,
  }));
  const doors = Array.from({ length: 25 }, (_, i): Lamp => ({
    at: [-87 + i * 12, 3.6, 99],
    color: WARM,
    strength: 0.4,
    size: 0.6,
  }));
  return [
    ...masts,
    ...doors,
    { at: [13.9, 3.3, 44], color: [1, 0.6, 0.2], strength: 0.9, size: 0.5 },
    { at: [12.4, 1.3, 43.2], color: [1, 0.94, 0.8], strength: 0.8, size: 0.5 },
    { at: [128, 48, 205], color: RED, strength: 0.8, size: 0.9 },
    { at: [28.5, 12.4, 60], color: RED, strength: 0.6, size: 0.4 },
  ];
}
