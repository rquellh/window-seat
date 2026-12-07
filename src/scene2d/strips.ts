/** Strips of scenery standing on the ground, and what they are made of. Their unit is the window's height. */
import type { Context } from './canvas.ts';
import { FULL_TURN, fillDisc, fillPolygon, linear, makeSprite } from './canvas.ts';
import type { Random } from './noise.ts';
import { createRandom, noise } from './noise.ts';

/** A piece of scenery. */
export interface Strip {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

/** Paints with the ground at y 0; `scale` is the pixels in a unit. */
export function makeStrip(
  scale: number,
  w: number,
  h: number,
  paint: (ctx: Context) => void,
): Strip {
  const { canvas, ctx } = makeSprite(w * scale, h * scale);
  ctx.scale(scale, scale);
  ctx.translate(0, h);
  paint(ctx);
  return { canvas, w, h };
}

export interface Bumps {
  /** How long the strip is. */
  w: number;
  /** The flat part below. */
  base: number;
  height: number;
  seed: number;
  /** About how far apart they are. */
  step: number;
}

/** Fills a row of treetops. */
export function fillBumps(
  ctx: Context,
  fill: string,
  { w, base, height, seed, step }: Bumps,
): void {
  const random = createRandom(seed);
  const bumps: Array<{ x: number; h: number; r: number }> = [];
  for (let x = 0; x < w; x += step * (0.5 + random())) {
    const h = height * (0.45 + 0.55 * noise((x / w) * 256, seed) + 0.25 * (random() - 0.5));
    bumps.push({ x, h, r: step * (0.6 + random() * 0.9) });
  }
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.rect(0, -base, w, base + 0.01);
  for (const shift of [-w, 0, w]) {
    for (const { x, h, r } of bumps) {
      const middle = x + shift;
      const top = -base - h;
      ctx.moveTo(middle + r, top);
      ctx.ellipse(middle, top + r * 0.6, r, r, 0, 0, FULL_TURN);
      ctx.rect(middle - r, top + r * 0.5, r * 2, h + base);
    }
  }
  ctx.fill();
}

export interface WindowRow {
  from: number;
  to: number;
  y: number;
  size: number;
  gap: number;
  color: string;
  /** How many are lit, 0 to 1. */
  lit: number;
}

export function paintWindows(ctx: Context, random: Random, row: WindowRow): void {
  ctx.fillStyle = row.color;
  for (let x = row.from; x < row.to; x += row.gap) {
    if (random() < row.lit) {
      ctx.fillRect(x, row.y, row.size, row.size * 1.2);
    }
  }
}

/** A parked jet, nose to the left. */
export function paintJet(ctx: Context, x: number, scale: number, tail: string): void {
  ctx.save();
  ctx.translate(x, 0);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(28,32,40,.9)';
  ctx.fillRect(0.17, -0.035, 0.006, 0.035);
  ctx.fillRect(0.5, -0.04, 0.012, 0.04);
  fillPolygon(ctx, tail, [0.74, -0.1, 0.84, -0.255, 0.905, -0.255, 0.885, -0.1]);
  fillDisc(ctx, 'rgba(255,240,215,.22)', 0.845, -0.185, 0.026);
  ctx.fillStyle = linear(
    ctx,
    [0, -0.115, 0, -0.03],
    [
      [0, '#d9d2c4'],
      [0.45, '#aeaba6'],
      [1, '#5b6069'],
    ],
  );
  ctx.beginPath();
  ctx.moveTo(0.05, -0.062);
  ctx.quadraticCurveTo(0.09, -0.112, 0.18, -0.113);
  ctx.lineTo(0.72, -0.113);
  ctx.quadraticCurveTo(0.84, -0.112, 0.93, -0.095);
  ctx.quadraticCurveTo(0.86, -0.06, 0.7, -0.035);
  ctx.lineTo(0.17, -0.035);
  ctx.quadraticCurveTo(0.07, -0.04, 0.05, -0.062);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,214,150,.9)';
  for (let i = 0; i < 24; i++) {
    ctx.fillRect(0.19 + i * 0.0215, -0.088, 0.009, 0.011);
  }
  // Cockpit, wing, engine, tailplane.
  fillPolygon(ctx, '#2b3038', [0.082, -0.095, 0.1, -0.103, 0.125, -0.103, 0.122, -0.09]);
  fillPolygon(ctx, '#6d737b', [0.36, -0.05, 0.56, -0.05, 0.7, -0.028, 0.66, -0.024]);
  ctx.fillStyle = '#868a90';
  ctx.beginPath();
  ctx.ellipse(0.42, -0.03, 0.062, 0.021, 0, 0, FULL_TURN);
  ctx.fill();
  ctx.fillStyle = '#23272e';
  ctx.beginPath();
  ctx.ellipse(0.365, -0.03, 0.009, 0.018, 0, 0, FULL_TURN);
  ctx.fill();
  fillPolygon(ctx, '#7a7f86', [0.8, -0.095, 0.95, -0.12, 0.975, -0.12, 0.9, -0.09]);
  ctx.restore();
}

export interface Palm {
  x: number;
  h: number;
  seed: number;
  color: string;
}

export function paintPalm(ctx: Context, { x, h, seed, color }: Palm): void {
  const random = createRandom(seed);
  const bend = (random() - 0.5) * h * 0.3;
  const topX = x + bend;
  const topY = -h;
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = h * 0.045;
  ctx.beginPath();
  ctx.moveTo(x, 0.01);
  ctx.quadraticCurveTo(x - bend * 0.2, -h * 0.5, topX, topY);
  ctx.stroke();
  for (let i = 0; i < 17; i++) {
    const angle = -Math.PI * (0.5 + (i / 16 - 0.5) * 1.75) + (random() - 0.5) * 0.15;
    const length = h * (0.3 + random() * 0.13);
    paintFrond(ctx, { x: topX, y: topY, angle, length, h });
  }
  fillDisc(ctx, color, topX, topY + h * 0.02, h * 0.04);
}

/** A place on the curve from `a` to `c` by way of `b`. */
function curveAt(a: number, b: number, c: number, k: number): number {
  return (1 - k) * (1 - k) * a + 2 * k * (1 - k) * b + k * k * c;
}

interface Frond {
  x: number;
  y: number;
  angle: number;
  length: number;
  /** The height of the palm. */
  h: number;
}

function paintFrond(ctx: Context, { x, y, angle, length, h }: Frond): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const endX = x + cos * length;
  const endY = y + sin * length * 0.8 + length * 0.42;
  const midX = x + cos * length * 0.62;
  const midY = y + sin * length * 0.95 - length * 0.06;
  ctx.lineWidth = h * 0.011;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(midX, midY, endX, endY);
  ctx.stroke();
  ctx.lineWidth = h * 0.007;
  for (let k = 0.2; k < 1; k += 0.075) {
    const leafX = curveAt(x, midX, endX, k);
    const leafY = curveAt(y, midY, endY, k);
    const leaf = length * 0.24 * (1 - k * 0.55);
    ctx.beginPath();
    ctx.moveTo(leafX, leafY);
    ctx.lineTo(leafX + cos * leaf * 0.5 + leaf * 0.25, leafY + leaf * 0.9);
    ctx.moveTo(leafX, leafY);
    ctx.lineTo(leafX + cos * leaf * 0.5 - leaf * 0.25, leafY + leaf * 0.8);
    ctx.stroke();
  }
}
