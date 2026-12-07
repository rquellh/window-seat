/** Small helpers for drawing on a canvas. */
import { must } from '../must.ts';
import type { Paint } from './color.ts';
import { css } from './color.ts';

export type Context = CanvasRenderingContext2D;

/** A picture painted once, to be drawn many times. */
export interface Sprite {
  canvas: HTMLCanvasElement;
  ctx: Context;
}

export const FULL_TURN = Math.PI * 2;

export function makeSprite(w: number, h: number): Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w));
  canvas.height = Math.max(1, Math.round(h));
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No 2D canvas');
  }
  return { canvas, ctx };
}

/** A white picture whose opacity, up to 255, is `alpha(x, y)`. */
export function makeMask(
  w: number,
  h: number,
  alpha: (x: number, y: number) => number,
): HTMLCanvasElement {
  const { canvas, ctx } = makeSprite(w, h);
  const image = ctx.createImageData(w, h);
  image.data.fill(255);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      image.data[(y * w + x) * 4 + 3] = alpha(x, y);
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** A copy of a mask in one color. */
export function tint(mask: HTMLCanvasElement, color: Paint): HTMLCanvasElement {
  const { canvas, ctx } = makeSprite(mask.width, mask.height);
  ctx.drawImage(mask, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = css(color);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** A place along a gradient, 0 to 1, and its color. */
export type Stop = readonly [at: number, color: string];

function addStops(gradient: CanvasGradient, stops: Array<Stop>): CanvasGradient {
  for (const [at, color] of stops) {
    gradient.addColorStop(at, color);
  }
  return gradient;
}

export function linear(
  ctx: Context,
  [x0, y0, x1, y1]: readonly [number, number, number, number],
  stops: Array<Stop>,
): CanvasGradient {
  return addStops(ctx.createLinearGradient(x0, y0, x1, y1), stops);
}

/** `radius` is the outer one, or the inner and the outer. */
export function radial(
  ctx: Context,
  x: number,
  y: number,
  radius: number | readonly [number, number],
  stops: Array<Stop>,
): CanvasGradient {
  const [inner, outer] = typeof radius === 'number' ? [0, radius] : radius;
  return addStops(ctx.createRadialGradient(x, y, inner, x, y, outer), stops);
}

type Fill = Context['fillStyle'];

/** The points are x and y in turn. */
export function polygonPath(ctx: Context, points: Array<number>): void {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) {
    ctx.lineTo(must(points[i]), must(points[i + 1]));
  }
  ctx.closePath();
}

export function fillPolygon(ctx: Context, fill: Fill, points: Array<number>): void {
  ctx.fillStyle = fill;
  polygonPath(ctx, points);
  ctx.fill();
}

export function fillDisc(ctx: Context, fill: Fill, x: number, y: number, radius: number): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, FULL_TURN);
  ctx.fill();
}

export function strokeLine(ctx: Context, x0: number, y0: number, x1: number, y1: number): void {
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();
}

export function roundedPath(
  ctx: Context,
  { x, y, w, h }: { x: number; y: number; w: number; h: number },
  radius: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

const WINDOW_EXPONENT = 2 / 3.1;
const WINDOW_STEPS = 96;

const reach = (v: number): number => Math.sign(v) * Math.abs(v) ** WINDOW_EXPONENT;

/** The shape of an airplane window: between an ellipse and a box. */
export function windowPath(ctx: Context, x: number, y: number, rx: number, ry: number): void {
  ctx.beginPath();
  for (let i = 0; i <= WINDOW_STEPS; i++) {
    const angle = (i / WINDOW_STEPS) * FULL_TURN;
    ctx.lineTo(x + rx * reach(Math.cos(angle)), y + ry * reach(Math.sin(angle)));
  }
  ctx.closePath();
}

/** Adds a soft round light to the picture. */
export function drawGlow(
  ctx: Context,
  glow: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
  alpha = 1,
): void {
  ctx.globalAlpha = alpha;
  ctx.globalCompositeOperation = 'lighter';
  ctx.drawImage(glow, x - radius, y - radius, radius * 2, radius * 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
