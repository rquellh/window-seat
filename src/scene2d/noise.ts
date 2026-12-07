import { mix } from '../math.ts';
/** Repeatable random numbers, and smooth noise that tiles every 256 units. */
import { must } from '../must.ts';

export type Random = () => number;

/** Random numbers from 0 to 1, always the same ones for the same seed. */
export function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

export const NOISE_SIZE = 256;

let table = new Float32Array(0);

function addOctave(period: number, strength: number, random: Random): void {
  const grid = new Float32Array(period * period).map(() => random());
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const gridX = (x * period) / NOISE_SIZE;
      const gridY = (y * period) / NOISE_SIZE;
      const left = Math.trunc(gridX);
      const top = Math.trunc(gridY);
      const right = (left + 1) % period;
      const bottom = (top + 1) % period;
      let kx = gridX - left;
      let ky = gridY - top;
      kx = kx * kx * (3 - 2 * kx);
      ky = ky * ky * (3 - 2 * ky);
      const above = mix(must(grid[top * period + left]), must(grid[top * period + right]), kx);
      const below = mix(
        must(grid[bottom * period + left]),
        must(grid[bottom * period + right]),
        kx,
      );
      table[y * NOISE_SIZE + x] =
        must(table[y * NOISE_SIZE + x]) + strength * mix(above, below, ky);
    }
  }
}

/** Call before `noise`; kept off the module's load because the picture is only a fallback. */
export function buildNoise(): void {
  if (table.length) {
    return;
  }
  table = new Float32Array(NOISE_SIZE * NOISE_SIZE);
  const random = createRandom(77);
  let strength = 0.5;
  for (let period = 4; period <= 128; period *= 2) {
    addOctave(period, strength, random);
    strength *= 0.55;
  }
  let low = Infinity;
  let high = -Infinity;
  for (const value of table) {
    low = Math.min(low, value);
    high = Math.max(high, value);
  }
  for (let i = 0; i < table.length; i++) {
    table[i] = (must(table[i]) - low) / (high - low);
  }
}

export function noise(x: number, y: number): number {
  const floorX = Math.floor(x);
  const floorY = Math.floor(y);
  const kx = x - floorX;
  const ky = y - floorY;
  const left = floorX & 255;
  const top = floorY & 255;
  const right = (left + 1) & 255;
  const bottom = (top + 1) & 255;
  const a = must(table[top * NOISE_SIZE + left]);
  const b = must(table[top * NOISE_SIZE + right]);
  const c = must(table[bottom * NOISE_SIZE + left]);
  const d = must(table[bottom * NOISE_SIZE + right]);
  return a + (b - a) * kx + (c - a) * ky + (a - b - c + d) * kx * ky;
}
