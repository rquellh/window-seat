import type { Glows } from './art.ts';
/** The scenery in the rain at Atlanta. */
import type { Context } from './canvas.ts';
import { drawGlow, fillDisc, fillPolygon, linear } from './canvas.ts';
import { blend, css } from './color.ts';
import { createRandom } from './noise.ts';
import type { Strip } from './strips.ts';
import { fillBumps, makeStrip, paintJet, paintWindows } from './strips.ts';

export interface AtlantaStrips {
  ramp: Strip;
  equipment: Strip;
  suburbs: [Strip, Strip];
  trees: Strip;
}

function paintConcourse(ctx: Context, w: number): void {
  ctx.fillStyle = '#4b4f56';
  ctx.fillRect(0, -0.125, w, 0.125);
  ctx.fillStyle = '#3d4148';
  ctx.fillRect(0, -0.135, w, 0.014);
  ctx.fillStyle = linear(
    ctx,
    [0, -0.11, 0, -0.02],
    [
      [0, '#e2b272'],
      [1, '#a9825a'],
    ],
  );
  ctx.fillRect(0, -0.105, w, 0.048);
  ctx.fillStyle = '#3a3e46';
  for (let x = 0; x < w; x += 0.05) {
    ctx.fillRect(x, -0.105, x % 0.2 < 0.05 ? 0.018 : 0.005, 0.05);
  }
  ctx.fillStyle = 'rgba(58,62,70,.55)';
  ctx.fillRect(0, -0.083, w, 0.004);
  paintWindows(ctx, createRandom(4), {
    from: 0,
    to: w,
    y: -0.035,
    size: 0.012,
    gap: 0.042,
    color: 'rgba(255,214,150,.8)',
    lit: 0.5,
  });
}

function paintControlTower(ctx: Context): void {
  fillPolygon(ctx, '#565b62', [2.84, 0, 2.852, -0.3, 2.898, -0.3, 2.91, 0]);
  fillPolygon(ctx, '#e9bd7c', [2.83, -0.345, 2.92, -0.345, 2.905, -0.3, 2.845, -0.3]);
  ctx.fillStyle = '#42474e';
  ctx.fillRect(2.825, -0.357, 0.1, 0.014);
  ctx.fillRect(2.873, -0.4, 0.003, 0.05);
}

function paintRamp(ctx: Context, w: number, glows: Glows): void {
  fillBumps(ctx, '#6d6f70', { w, base: 0.03, height: 0.05, seed: 8, step: 0.05 });
  paintConcourse(ctx, w);
  paintControlTower(ctx);
  // Jet bridges.
  for (const x of [0.42, 1.56, 2.6]) {
    const far = x + 0.16;
    fillPolygon(ctx, '#7b7d7f', [x - 0.03, -0.1, far, -0.115, far, -0.07, x - 0.03, -0.055]);
    ctx.fillStyle = '#4a4e55';
    ctx.fillRect(x + 0.12, -0.07, 0.012, 0.07);
  }
  paintJet(ctx, 0.5, 0.94, '#2d6d76');
  paintJet(ctx, 1.6, 0.9, '#b2553a');
  paintJet(ctx, 2.58, 0.8, '#42507f');
  // Floodlights.
  for (const x of [0.18, 1.48, 2.52, 3.5]) {
    ctx.fillStyle = '#494d54';
    ctx.fillRect(x, -0.24, 0.006, 0.24);
    ctx.fillRect(x - 0.025, -0.244, 0.056, 0.008);
    drawGlow(ctx, glows.white, x + 0.003, -0.238, 0.11, 0.9);
  }
}

function paintCart(ctx: Context, x: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, -0.075, 0.13, 0.05);
  ctx.fillStyle = '#22252b';
  ctx.fillRect(x - 0.02, -0.028, 0.17, 0.007);
  ctx.fillRect(x + 0.004, -0.09, 0.004, 0.05);
  ctx.fillRect(x + 0.122, -0.09, 0.004, 0.05);
  ctx.fillRect(x - 0.003, -0.095, 0.136, 0.008);
  fillDisc(ctx, '#22252b', x + 0.02, -0.012, 0.013);
  fillDisc(ctx, '#22252b', x + 0.11, -0.012, 0.013);
  ctx.fillStyle = 'rgba(160,96,70,.8)';
  ctx.fillRect(x + 0.02, -0.068, 0.04, 0.03);
  ctx.fillStyle = 'rgba(70,96,120,.8)';
  ctx.fillRect(x + 0.065, -0.06, 0.045, 0.025);
}

function paintTug(ctx: Context, x: number, glows: Glows): void {
  const body = [0, -0.02, 0, -0.06, 0.05, -0.066, 0.058, -0.1, 0.1, -0.1, 0.115, -0.06];
  const cab = [0.063, -0.066, 0.068, -0.093, 0.096, -0.093, 0.104, -0.066];
  const at = (points: Array<number>): Array<number> => points.map((v, i) => (i % 2 ? v : x + v));
  fillPolygon(ctx, '#c9a24a', at([...body, 0.14, -0.055, 0.14, -0.02]));
  fillPolygon(ctx, '#2a2e36', at(cab));
  fillDisc(ctx, '#1d2026', x + 0.03, -0.016, 0.018);
  fillDisc(ctx, '#1d2026', x + 0.112, -0.016, 0.018);
  drawGlow(ctx, glows.amber, x + 0.08, -0.108, 0.09);
  drawGlow(ctx, glows.white, x - 0.002, -0.04, 0.07);
}

function paintCone(ctx: Context, x: number): void {
  fillPolygon(ctx, '#c96a38', [x - 0.014, 0, x, -0.045, x + 0.014, 0]);
  ctx.fillStyle = 'rgba(255,240,220,.7)';
  ctx.fillRect(x - 0.007, -0.024, 0.014, 0.008);
}

function paintStairs(ctx: Context, glows: Glows): void {
  fillPolygon(ctx, '#8b8f92', [2, 0, 2.3, -0.16, 2.33, -0.16, 2.33, 0]);
  ctx.fillStyle = '#3f444b';
  for (let i = 0; i < 9; i++) {
    ctx.fillRect(2.03 + i * 0.031, -0.02 - i * 0.0165, 0.03, 0.004);
  }
  drawGlow(ctx, glows.white, 2.31, -0.165, 0.06, 0.7);
}

function paintEquipment(ctx: Context, glows: Glows): void {
  paintTug(ctx, 0.55, glows);
  for (const x of [0.73, 0.92, 1.11]) {
    paintCart(ctx, x, '#585d66');
  }
  for (const x of [0.18, 0.34, 1.5, 1.62]) {
    paintCone(ctx, x);
  }
  paintStairs(ctx, glows);
  paintTug(ctx, 3, glows);
  paintCart(ctx, 3.2, '#4f5a66');
  for (const x of [2.6, 2.72, 3.6]) {
    paintCone(ctx, x);
  }
}

interface Suburb {
  seed: number;
  w: number;
  near: string;
  far: string;
  /** How many windows are lit, 0 to 1. */
  lit: number;
}

function paintSuburb(ctx: Context, { seed, w, near, far, lit }: Suburb): void {
  const random = createRandom(seed);
  fillBumps(ctx, far, { w, base: 0.012, height: 0.055, seed, step: 0.02 });
  for (let x = 0.06; x < w - 0.08; x += 0.06 + random() * 0.14) {
    if (random() >= 0.6) {
      continue;
    }
    const houseW = 0.03 + random() * 0.03;
    const houseH = 0.016 + random() * 0.012;
    ctx.fillStyle = css(blend(near, '#8a8078', 0.3 + random() * 0.3));
    ctx.fillRect(x, -houseH, houseW, houseH);
    fillPolygon(ctx, css(blend(near, '#3a3c42', 0.6)), [
      x - 0.005,
      -houseH,
      x + houseW * 0.5,
      -houseH - 0.018,
      x + houseW + 0.005,
      -houseH,
    ]);
    ctx.fillStyle = '#ffd08a';
    for (let i = 0; i < 3; i++) {
      if (random() < lit) {
        ctx.fillRect(x + houseW * (0.15 + i * 0.28), -houseH * 0.7, 0.006, 0.007);
      }
    }
  }
  fillBumps(ctx, near, { w, base: 0, height: 0.026, seed: seed + 3, step: 0.016 });
}

export function makeAtlanta(scale: number, glows: Glows): AtlantaStrips {
  const suburb = (options: Suburb): Strip =>
    makeStrip(scale, options.w, 0.13, (ctx) => paintSuburb(ctx, options));
  return {
    ramp: makeStrip(scale, 3.6, 0.42, (ctx) => paintRamp(ctx, 3.6, glows)),
    equipment: makeStrip(scale, 4.3, 0.2, (ctx) => paintEquipment(ctx, glows)),
    suburbs: [
      suburb({ seed: 5, w: 2.1, near: '#3f463f', far: '#555a52', lit: 0.6 }),
      suburb({ seed: 9, w: 2.7, near: '#4a5049', far: '#636760', lit: 0.5 }),
    ],
    trees: makeStrip(scale, 2.9, 0.1, (ctx) => {
      fillBumps(ctx, '#666a66', { w: 2.9, base: 0.012, height: 0.04, seed: 31, step: 0.022 });
      fillBumps(ctx, '#4c514d', { w: 2.9, base: 0.004, height: 0.024, seed: 33, step: 0.016 });
    }),
  };
}
