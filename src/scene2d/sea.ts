/** The sea of cloud below, once the plane is above it. */
import { mix, smoothstep } from '../math.ts';
import { radial } from './canvas.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';
import type { Deck } from './layers.ts';
import type { Placement } from './scenery.ts';
import { drawTile, fillBand } from './scenery.ts';

/** Solid cloud, under the layers. */
function drawFloor(stage: Stage, { s, palette, bottom }: Frame): void {
  const { ctx, layout } = stage;
  const { unit } = layout;
  const alpha = 1 - smoothstep(0.1, 0.75, s.deckOpen);
  if (alpha <= 0) {
    return;
  }
  ctx.globalAlpha = alpha;
  fillBand(stage, { from: -unit * 0.004, to: unit * 0.5, y: -1, h: bottom + unit * 0.2 }, [
    [0, css(blend(palette.haze, palette.lit, 0.3))],
    [0.08, css(blend(palette.haze, palette.mid, 0.5))],
    [0.3, css(blend(palette.mid, palette.shadow, 0.55))],
    [1, css(blend(palette.shadow, palette.deep, 0.6))],
  ]);
  ctx.globalAlpha = 1;
}

/** Haze lying on a layer of the sea. */
function drawMist(stage: Stage, { palette }: Frame, alpha: number): void {
  const { ctx, layout } = stage;
  const { unit } = layout;
  ctx.globalAlpha = alpha;
  fillBand(stage, { from: -unit * 0.05, to: unit * 0.13, y: -unit * 0.05, h: unit * 0.18 }, [
    [0, css(palette.haze, 0)],
    [0.34, css(blend(palette.haze, palette.lit, 0.35), 0.95)],
    [1, css(palette.haze, 0)],
  ]);
}

/** How much the far clouds still show. */
function farAlpha({ phase, above }: Frame['s']): number {
  return phase === 'descent' ? above : 1;
}

function deckAlpha({ kind, index }: Deck, { s }: Frame): number {
  const far = farAlpha(s);
  const open = s.deckOpen;
  if (kind === 'towers') {
    return far * (1 - 0.3 * open);
  }
  if (kind === 'islands') {
    return smoothstep(0.06, 0.5, open) * far;
  }
  if (s.phase === 'descent') {
    return index === 0 ? far * 0.8 : 0;
  }
  // The near rows break up first.
  return index === 0 ? far : 1 - smoothstep(0, 0.5, open * 1.25 - (8 - index) * 0.085);
}

/** Where a layer's base is, and its height. Clouds look bigger from low down. */
function placeDeck(
  { kind, tile, z, offset }: Deck,
  { unit }: Stage['layout'],
  { s, motion }: Frame,
): Placement {
  const height = 0.5 + 0.5 * smoothstep(9000, 25_000, s.alt);
  const h = tile.h * unit;
  const y = (unit * 0.6 * height) / z;
  const along = (motion.air * unit) / z + offset * unit;
  if (kind === 'towers') {
    const farAlong = motion.air * unit * 0.022 + unit * 1.4;
    return { offset: farAlong, y: unit * 0.012, h: h * mix(1.15, 0.8, height) };
  }
  if (kind === 'sea') {
    return { offset: along, y, h: h * (1 + (1 - height) * 1.5) };
  }
  return { offset: along, y: y * 0.86, h };
}

function drawDeck(stage: Stage, frame: Frame, deck: Deck): void {
  const { ctx, layout } = stage;
  const { kind, index, tile } = deck;
  const open = frame.s.deckOpen;
  const alpha = deckAlpha(deck, frame);
  const { offset, y, h } = placeDeck(deck, layout, frame);
  if (alpha <= 0.01) {
    return;
  }
  if (kind === 'islands' && open > 0.3) {
    // Its shadow on the land.
    ctx.globalAlpha = alpha * 0.3 * smoothstep(0.3, 0.7, open);
    ctx.globalCompositeOperation = 'multiply';
    drawTile(stage, tile, { offset, y: y * 1.75 + h * 0.1, h: h * 0.45 });
    ctx.globalCompositeOperation = 'source-over';
  }
  if (y - h * 0.6 > frame.bottom) {
    return;
  }
  ctx.globalAlpha = alpha;
  drawTile(stage, tile, { offset, y: y - h * (kind === 'towers' ? 0.9 : 0.6), h });
  if (kind === 'sea' && alpha > 0.2) {
    if (index === 1) {
      drawMist(stage, frame, alpha * 0.6);
    }
    if (index === 3) {
      drawMist(stage, frame, alpha * 0.34);
    }
  }
}

/** Gold lying along the tops, beneath the sun. */
function drawGold({ ctx, layout }: Stage, { s, sunX }: Frame): void {
  const { unit } = layout;
  const alpha = (1 - smoothstep(0.45, 0.8, s.sun)) * (1 - 0.7 * s.deckOpen);
  if (alpha <= 0.01) {
    return;
  }
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.translate(sunX, 0);
  ctx.scale(0.62, 1);
  ctx.fillStyle = radial(ctx, 0, unit * 0.02, unit * 0.55, [
    [0, css('#ffc470', 0.55 * alpha)],
    [0.35, css('#ffa860', 0.32 * alpha)],
    [1, css('#ff9a50', 0)],
  ]);
  ctx.fillRect(-unit, -unit * 0.5, unit * 2, unit * 1.1);
  ctx.restore();
}

export function drawSea(stage: Stage, frame: Frame): void {
  drawFloor(stage, frame);
  for (const deck of stage.layers.decks) {
    drawDeck(stage, frame, deck);
  }
  stage.ctx.globalAlpha = 1;
  drawGold(stage, frame);
}
