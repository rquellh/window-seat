import { clamp, mix, mod, smoothstep } from '../math.ts';
/** Clouds, painted as white masks: spheres piled on spheres, tinted later. */
import { must } from '../must.ts';
import { makeMask } from './canvas.ts';
import type { Random } from './noise.ts';
import { NOISE_SIZE, createRandom, noise } from './noise.ts';

/** One sphere of cloud. */
interface Lobe {
  x: number;
  y: number;
  r: number;
  /** Larger is nearer. */
  z: number;
  /** Dims a buried lobe. */
  light: number;
}

export interface CloudMask {
  body: HTMLCanvasElement;
  /** Where the sun falls on it. */
  light: HTMLCanvasElement;
}

interface Size {
  w: number;
  h: number;
}

function lobeLight(dx: number, dy: number, nz: number, grain: number): number {
  const facing = dx * 0.34 - dy * 0.74 + nz * 0.34 + (grain - 0.5) * 0.3;
  const rim = (1 - nz) ** 2 * Math.max(0, -dy) * 0.9;
  return smoothstep(-0.05, 0.95, facing) * 0.85 + rim;
}

/** The bottom fades out between `fade[0]` and `fade[1]` of the height. */
function renderCloud({ w, h }: Size, lobes: Array<Lobe>, fade: [number, number]): CloudMask {
  const cover = new Float32Array(w * h);
  const light = new Float32Array(w * h);
  // Whole repeats of the noise, so that the picture tiles.
  const coarse = (NOISE_SIZE * Math.round(w / 150)) / w;
  const fine = (NOISE_SIZE * Math.round(w / 60)) / w;

  function renderLobe(lobe: Lobe, i: number): void {
    const { r } = lobe;
    const reach = r * 1.25;
    const top = Math.max(0, Math.floor(lobe.y - reach));
    const bottom = Math.min(h - 1, Math.ceil(lobe.y + reach));
    for (let y = top; y <= bottom; y++) {
      for (let column = Math.floor(lobe.x - reach); column <= lobe.x + reach; column++) {
        const x = mod(column, w);
        const warpX = noise(x * coarse, y * coarse + i * 3) - 0.5;
        const warpY = noise(x * coarse + 90, y * coarse + 40 + i * 5) - 0.5;
        const grain = noise(x * fine, y * fine);
        const dx = (column + warpX * r * 0.55 + (grain - 0.5) * 9 - lobe.x) / r;
        const dy = (y + warpY * r * 0.55 + (grain - 0.5) * 9 - lobe.y) / r;
        const distance = dx * dx + dy * dy;
        if (distance >= 1) {
          continue;
        }
        const nz = Math.sqrt(1 - distance);
        const alpha = smoothstep(0, 0.55, nz);
        const value = clamp(lobeLight(dx, dy, nz, grain) * lobe.light);
        const at = y * w + x;
        light[at] = must(light[at]) + (value - must(light[at])) * alpha;
        cover[at] = must(cover[at]) + (1 - must(cover[at])) * alpha;
      }
    }
  }

  for (const [i, lobe] of lobes.toSorted((a, b) => a.z - b.z).entries()) {
    renderLobe(lobe, i);
  }

  const mask = (valueAt: (at: number) => number): HTMLCanvasElement =>
    makeMask(w, h, (x, y) => {
      const ragged = (noise(x * coarse, y * coarse + 9) - 0.5) * 0.22;
      const fading = 1 - smoothstep(fade[0], fade[1], y / h + ragged);
      return 255 * clamp(valueAt(y * w + x) * fading) + Math.random() * 0.9;
    });
  return {
    body: mask((at) => must(cover[at])),
    light: mask((at) => must(cover[at]) * must(light[at])),
  };
}

/** Adds a lobe, smaller ones over its top, and so on for `levels`. */
function heap(lobes: Array<Lobe>, random: Random, lobe: Lobe, levels: number): void {
  lobes.push(lobe);
  if (!levels || lobe.r < 7) {
    return;
  }
  const count = levels > 1 ? 8 : 6;
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI * (0.02 + (0.96 * (i + random())) / count);
    const distance = lobe.r * (0.62 + random() * 0.28);
    const r = lobe.r * (0.36 + random() * 0.24);
    const child = {
      x: lobe.x + Math.cos(angle) * distance,
      y: lobe.y + Math.sin(angle) * distance * 0.85,
      r,
      z: lobe.z + (random() - 0.4) * lobe.r * 0.3 + 1,
      light: lobe.light,
    };
    heap(lobes, random, child, levels - 1);
  }
}

export interface SeaOptions {
  count: number;
  /** The radii of the smallest and largest clouds. */
  radius: [number, number];
}

/** A row of the sea of cloud. */
export function makeSea(seed: number, size: Size, { count, radius }: SeaOptions): CloudMask {
  const { w, h } = size;
  const [small, large] = radius;
  const random = createRandom(seed);
  const lobes: Array<Lobe> = [];
  for (let i = 0; i < count; i++) {
    const x = ((i + random() * 0.9) / count) * w;
    const r = mix(small, large, random() ** 1.6);
    const y = h * 0.6 + (random() - 0.5) * h * 0.16;
    heap(lobes, random, { x, y, r, z: y, light: 1 }, 2);
    heap(lobes, random, { x: x + r, y: y + r * 0.3, r: r * 0.6, z: y + 8, light: 0.85 }, 1);
  }
  for (let i = 0; i < count * 1.6; i++) {
    lobes.push({
      x: random() * w,
      y: h * 0.72 + random() * h * 0.14,
      r: large * (0.7 + random() * 0.6),
      z: h * 0.7 + random() * 60,
      light: 0.42,
    });
  }
  return renderCloud(size, lobes, [0.66, 0.95]);
}

/** Towering clouds, far away. */
export function makeTowers(seed: number, size: Size): CloudMask {
  const { w, h } = size;
  const random = createRandom(seed);
  const lobes: Array<Lobe> = [];

  function addTower(at: number, height: number): void {
    const top = h * (1 - height) + 70;
    let x = at * w;
    let y = h * 0.9;
    let r = 100 + height * 60;
    while (y > top) {
      const rise = (h - y) / h;
      const core = {
        x: x + (random() - 0.5) * r * 1.1,
        y,
        r: r * (0.75 + random() * 0.4),
        z: y * 0.3 + random() * 60,
        light: mix(0.5, 1.05, rise),
      };
      heap(lobes, random, core, 2);
      if (random() < 0.6) {
        const side = {
          x: x + (random() < 0.5 ? -1 : 1) * r * (0.9 + random() * 0.7),
          y: y + 20,
          r: r * 0.55,
          z: y * 0.3 + 40 + random() * 40,
          light: mix(0.45, 1, rise),
        };
        heap(lobes, random, side, 2);
      }
      y -= r * (0.5 + random() * 0.2);
      r *= 0.93;
      x += (random() - 0.42) * 26;
    }
  }

  addTower(0.1, 0.6);
  addTower(0.36, 0.36);
  addTower(0.55, 0.74);
  addTower(0.84, 0.48);
  for (let i = 0; i < 46; i++) {
    const base = {
      x: random() * w,
      y: h * 0.9 + random() * 30,
      r: 34 + random() * 60,
      z: h + random() * 30,
      light: 0.8,
    };
    heap(lobes, random, base, 1);
  }
  return renderCloud(size, lobes, [0.86, 1]);
}

/** Scattered clouds with gaps between. */
export function makeIslands(seed: number, size: Size, count: number): CloudMask {
  const { w, h } = size;
  const random = createRandom(seed);
  const lobes: Array<Lobe> = [];
  const base = h * 0.62;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.2 + random() * 0.6) / count) * w;
    const heaps = Math.trunc(3 + random() * 5);
    const scale = 22 + random() * 30;
    for (let j = 0; j < heaps; j++) {
      const across = ((j + 0.5) / heaps) * 2 - 1;
      const lobe = {
        x: x + across * scale * heaps * 0.55,
        y: base - scale * 0.2 + random() * 8,
        r: scale * (1.05 - 0.55 * across * across) * (0.7 + random() * 0.5),
        z: base + random() * 20,
        light: 1,
      };
      heap(lobes, random, lobe, 2);
    }
  }
  return renderCloud(size, lobes, [0.6, 0.8]);
}

/** A wisp of cloud, stretched by `stretchX` and `stretchY`. */
export function makeWisp(seed: number, stretchX: number, stretchY: number): HTMLCanvasElement {
  const size = 320;
  return makeMask(size, size, (x, y) => {
    const u = (x / size) * 2 - 1;
    const v = (y / size) * 2 - 1;
    const warp = noise(x * 0.25 * stretchX + seed, y * 0.25 * stretchY) - 0.5;
    const density = noise(
      x * 0.42 * stretchX + warp * 50 + seed * 7,
      y * 0.42 * stretchY + warp * 34,
    );
    const inside = 1 - Math.sqrt(u * u + v * v);
    const alpha =
      smoothstep(0.22, 1, density * 0.9 + inside * 0.75 - 0.3) * smoothstep(0, 0.45, inside);
    return alpha * 255 + (alpha > 0 ? Math.random() * 0.9 : 0);
  });
}

export function makeCirrus(w: number, h: number): HTMLCanvasElement {
  const scale = (NOISE_SIZE * 2) / w;
  return makeMask(w, h, (x, y) => {
    const v = y / h;
    const warp = noise(x * scale, y * 0.22) - 0.5;
    const sway = noise(x * scale * 2, y * 0.3 + 120) - 0.5;
    const streaks = noise(x * scale + 20 + sway * 10, y * 0.95 + warp * 70);
    const patches = noise(x * scale + 140, y * 0.25 + 60);
    const fibers = noise(x * scale * 4, y * 2.4 + warp * 90);
    const density = streaks * 0.62 + patches * 0.5 + fibers * 0.16 - 0.1;
    const edges = smoothstep(0, 0.25, v) * (1 - smoothstep(0.65, 1, v));
    return smoothstep(0.42, 0.95, density) * edges * 235 + Math.random() * 0.9;
  });
}
