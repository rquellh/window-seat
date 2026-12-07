/** Draws strips and tiles of scenery across the view. */
import { mod } from '../math.ts';
import type { Stop } from './canvas.ts';
import { linear } from './canvas.ts';
import type { Stage } from './frame.ts';
import type { Tile } from './layers.ts';
import type { Strip } from './strips.ts';

/** A strip standing on `y`, repeated across the view. */
export function drawStrip(
  { ctx, layout }: Stage,
  strip: Strip,
  offset: number,
  y: number,
  scale = 1,
): void {
  const { unit, viewLeft, viewRight } = layout;
  const w = strip.w * unit * scale;
  const h = strip.h * unit * scale;
  for (let x = viewLeft + mod(offset - viewLeft, w) - w; x < viewRight; x += w) {
    if (x + w > viewLeft) {
      ctx.drawImage(strip.canvas, x, y - h, w, h);
    }
  }
}

/** A strip reflected in the ground at `y`. */
export function drawReflection(
  stage: Stage,
  strip: Strip,
  at: { offset: number; y: number; scale: number; squash: number },
  alpha: number,
): void {
  const { ctx } = stage;
  ctx.save();
  ctx.translate(0, at.y);
  ctx.scale(1, -at.squash);
  ctx.globalAlpha = alpha;
  drawStrip(stage, strip, at.offset, 0, at.scale);
  ctx.restore();
}

export interface Placement {
  /** How far it has gone by. */
  offset: number;
  y: number;
  h: number;
}

/** A layer of cloud, repeated across the view. */
export function drawTile({ ctx, layout }: Stage, tile: Tile, { offset, y, h }: Placement): void {
  const { unit, dpr, viewLeft, viewRight } = layout;
  const { canvas } = tile.sprite;
  const w = tile.w * unit;
  const start = Math.round((viewLeft + mod(offset - viewLeft, w) - w) * dpr) / dpr;
  for (let x = start; x < viewRight; x += w) {
    if (x + w <= viewLeft) {
      continue;
    }
    ctx.drawImage(canvas, 0, 0, canvas.width - 4, canvas.height, x, y, w + 0.35 / dpr, h);
  }
}

export interface Band {
  /** Where the colors run, top to bottom. */
  from: number;
  to: number;
  /** What is filled. */
  y: number;
  h: number;
}

/** A band of color all the way across the view. */
export function fillBand(
  { ctx, layout }: Stage,
  { from, to, y, h }: Band,
  stops: Array<Stop>,
): void {
  ctx.fillStyle = linear(ctx, [0, from, 0, to], stops);
  ctx.fillRect(layout.viewLeft, y, layout.viewRight - layout.viewLeft, h);
}
