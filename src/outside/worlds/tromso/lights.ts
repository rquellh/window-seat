/** Lights that only this flight has. */
import { mix } from '../../../math.ts';
import { PALE, RED, RUNWAY_REPEAT, WARM } from '../../lights.ts';
import type { Lamp } from '../../lights.ts';
import { createRandom } from '../../random.ts';
import { shoreSpot } from './fjords.ts';
import { BRIDGE, CATHEDRAL, coastAt, deckAt } from './models/city.ts';
import { BEACONS, MASTS, MAST_Z } from './models/oslo.ts';

const AMBER: Lamp['color'] = [1, 0.58, 0.16];

/** Villages on the fjords, seen from high above. */
export function villageLights(): Array<Lamp> {
  const random = createRandom(61);
  return Array.from({ length: 90 }, () => {
    const [x, z] = shoreSpot(random);
    const spread = 160 + random() * 420;
    return Array.from({ length: Math.floor(6 + random() ** 2 * 44) }, (): Lamp => {
      const out = random() ** 1.4 * spread;
      const angle = random() * 6.28;
      return {
        at: [x + Math.cos(angle) * out, 6, z + Math.sin(angle) * out * 0.6],
        color: random() < 0.8 ? WARM : PALE,
        strength: 0.3 + random() * 0.5,
        size: 6 + random() * 5,
      };
    });
  }).flat();
}

/** Along the fjord on the way in: a road, and here and there a house. x is from the city. */
export function shoreLights(): Array<Lamp> {
  const random = createRandom(29);
  const lamps: Array<Lamp> = [];
  for (let i = 0; i < 900; i++) {
    const inTown = i < 400;
    const x = inTown ? -1500 + random() * 3300 : -20_000 + random() * 24_000;
    const inland = inTown ? random() ** 1.5 * 380 : 15 + random() * 50;
    lamps.push({
      at: [x, 12 + inland * 0.06, coastAt(x) + inland],
      color: random() < 0.78 ? WARM : PALE,
      strength: 0.45 + random() * 0.5,
      size: 1.7 + random() * 1.7,
    });
  }
  for (let x = -1500; x < 1800; x += 34) {
    lamps.push({ at: [x, 9, coastAt(x) - 8], color: WARM, strength: 0.85, size: 2.6 });
  }
  return lamps;
}

export function bridgeLights(): Array<Lamp> {
  const lamps: Array<Lamp> = [];
  for (let x = -BRIDGE.reach; x <= BRIDGE.reach; x += 30) {
    lamps.push({ at: [x, deckAt(x) + 7, 0], color: PALE, strength: 0.95, size: 2.6 });
  }
  lamps.push(
    { at: [-50, 18, -8], color: RED, strength: 0.9, size: 2.6 },
    { at: [50, 18, -8], color: [0.3, 1, 0.5], strength: 0.9, size: 2.6 },
  );
  return lamps;
}

export function cathedralLights(): Array<Lamp> {
  const [x, y, z] = CATHEDRAL;
  return [
    { at: [x - 40, y + 4, z - 20], color: WARM, strength: 0.8, size: 4 },
    { at: [x + 44, y + 4, z - 20], color: WARM, strength: 0.8, size: 4 },
  ];
}

/** Along the runway, every 1200 m. They are closer together than in life, for the dark. */
export function runwayLamps(): Array<Lamp> {
  const lamps: Array<Lamp> = [];
  for (let x = 0; x < RUNWAY_REPEAT; x += 24) {
    lamps.push({ at: [x, 0.6, 25.4], color: [1, 0.93, 0.76], strength: 1, size: 0.42 });
  }
  for (let x = 0; x < RUNWAY_REPEAT; x += 20) {
    lamps.push(
      { at: [x, 0.5, 49], color: [0.35, 0.52, 1], strength: 1, size: 0.34 },
      { at: [x + 9, 0.5, 71], color: [0.35, 0.52, 1], strength: 0.9, size: 0.34 },
    );
  }
  return lamps;
}

/** At the gate in Oslo. */
export function rampLights(): Array<Lamp> {
  const masts = MASTS.map((x): Lamp => ({
    at: [x, 19.5, MAST_Z - 1.2],
    color: [1, 0.86, 0.6],
    strength: 0.8,
    size: 4.6,
  }));
  const hall = Array.from({ length: 22 }, (_, i): Lamp => ({
    at: [-66 + i * 11, 4.2, 97],
    color: WARM,
    strength: 0.6,
    size: 1.1,
  }));
  return [
    ...masts,
    ...hall,
    { at: [104, 60, 196], color: RED, strength: 0.8, size: 1 },
    { at: [19, 12.4, 56], color: RED, strength: 0.7, size: 0.5 },
  ];
}

export function beaconLights(): Array<Lamp> {
  return BEACONS.map((at): Lamp => ({ at, color: AMBER, strength: 1, size: 1.5 }));
}

/** At the terminal in Tromsø. */
export function terminalLights(): Array<Lamp> {
  const front = Array.from({ length: 7 }, (_, i): Lamp => ({
    at: [mix(-27, 27, i / 6), 4.6, -9],
    color: [1, 0.76, 0.42],
    strength: 0.24,
    size: 4,
  }));
  return [
    ...front,
    { at: [-58, 7, 2], color: PALE, strength: 0.9, size: 0.8 },
    { at: [58, 7, 6], color: PALE, strength: 0.9, size: 0.8 },
    { at: [46, 26, 14], color: RED, strength: 0.9, size: 0.7 },
  ];
}
