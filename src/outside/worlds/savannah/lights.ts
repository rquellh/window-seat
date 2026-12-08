/** Lights that only this flight has. */
import { PALE, RED, WARM } from '../../lights.ts';
import type { Lamp } from '../../lights.ts';
import { createRandom } from '../../random.ts';
import { MASTS } from './models/atlanta.ts';

/** Along the river at Savannah. */
export function waterfrontLights(): Array<Lamp> {
  const random = createRandom(12);
  return Array.from({ length: 180 }, (_, i): Lamp => ({
    at: [-1500 + i * 18 + random() * 8, 5 + random() * 2, -34],
    color: random() < 0.8 ? WARM : PALE,
    strength: 0.9,
    size: 2.6,
  }));
}

/** At the gate in Atlanta. */
export function rampLights(): Array<Lamp> {
  const masts = MASTS.map((x): Lamp => ({
    at: [x, 19.3, 91],
    color: [1, 0.9, 0.7],
    strength: 0.85,
    size: 3.2,
  }));
  const terminal = Array.from({ length: 20 }, (_, i): Lamp => ({
    at: [-60 + i * 12, 4.6, 94],
    color: WARM,
    strength: 0.5,
    size: 0.6,
  }));
  return [
    ...masts,
    ...terminal,
    { at: [20.9, 2.2, 27], color: [1, 0.6, 0.2], strength: 0.9, size: 0.5 },
    { at: [99, 53, 190], color: RED, strength: 0.8, size: 0.9 },
    { at: [17, 12.4, 50], color: RED, strength: 0.6, size: 0.4 },
  ];
}

/** At the terminal in Savannah. */
export function terminalLights(): Array<Lamp> {
  const front = Array.from({ length: 6 }, (_, i): Lamp => ({
    at: [-24 + i * 9.5, 4, -9],
    color: [1, 0.8, 0.45],
    strength: 0.3,
    size: 4,
  }));
  return [
    ...front,
    { at: [-58, 6, 2], color: PALE, strength: 0.9, size: 0.7 },
    { at: [48, 6, 6], color: PALE, strength: 0.9, size: 0.7 },
  ];
}
