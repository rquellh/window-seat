import { mix, smoothstep } from '../math.ts';
/** Layers of cloud, sized for the page and tinted for where the sun is. */
import { must } from '../must.ts';
import type { Art } from './art.ts';
import type { Context, Sprite } from './canvas.ts';
import { linear, makeSprite } from './canvas.ts';
import type { CloudMask } from './clouds.ts';
import type { Palette } from './color.ts';
import { blend, css, paletteAt } from './color.ts';
import type { Layout } from './layout.ts';

/** One layer, painted as a tile. Sizes are in windows high. */
export interface Tile {
  w: number;
  h: number;
  sprite: Sprite;
  /** The sprite is four pixels wider than the tile, so that its edge does not show. */
  pixelW: number;
  /** The step of the sun it is painted for; -1 before it is painted. */
  step: number;
}

export interface Deck {
  kind: 'towers' | 'sea' | 'islands';
  mask: CloudMask;
  tile: Tile;
  /** How far away. */
  z: number;
  /** How much it is lost in haze. */
  haze: number;
  /** How far down its top goes. */
  top: number;
  offset: number;
  /** Counts from the farthest of its kind. */
  index: number;
}

export interface Layers {
  cirrus: Tile;
  /** Far to near. */
  decks: Array<Deck>;
  scratch: Sprite;
}

const SEA_Z = [23, 15.5, 10.4, 7, 4.8, 3.25, 2.25, 1.55, 1.05, 0.74];
const SEA_MASKS = [1, 0, 2, 1, 0, 2, 1, 2, 0, 2];
const ISLAND_Z = [9, 5, 3, 1.9];
const ISLAND_HAZE = [0.6, 0.4, 0.2, 0.06];
/** How many times the clouds are tinted as the sun goes down. */
const SUN_STEPS = 160;

export function makeLayers({ unit, dpr }: Layout, art: Art): Layers {
  const tile = (w: number, h: number, detail: number): Tile => {
    const pixelW = Math.round(Math.min(2400, w * unit * dpr * detail));
    const pixelH = Math.round(h * unit * dpr * 0.9) + 2;
    return { w, h, pixelW, step: -1, sprite: makeSprite(pixelW + 4, pixelH) };
  };
  const towers: Deck = {
    kind: 'towers',
    mask: art.towers,
    tile: tile(1.95, 0.5, 0.8),
    z: 60,
    haze: 0.46,
    top: 0.88,
    offset: 0,
    index: 0,
  };
  const seas = SEA_Z.map((z, index): Deck => {
    const w = mix(1.75, 2.7, (1 / z) ** 0.4) + ((index * 37) % 11) * 0.03;
    return {
      kind: 'sea',
      mask: must(art.seas[must(SEA_MASKS[index])]),
      tile: tile(w, 0.5 * z ** -0.72, z > 8 ? 0.8 : 0.75),
      z,
      haze: (Math.max(0, 8 - index) / 8) ** 1.5 * 0.8,
      top: 0.6,
      offset: index * 0.61,
      index,
    };
  });
  const islands = ISLAND_Z.map((z, index): Deck => ({
    kind: 'islands',
    mask: must(art.islands[index % 2]),
    tile: tile(1.9 + index * 0.33, 0.36 * z ** -0.7, z > 8 ? 0.8 : 0.75),
    z,
    haze: must(ISLAND_HAZE[index]),
    top: 0.62,
    offset: index * 0.77 + 0.3,
    index,
  }));
  const cirrus = tile(2.5, 0.62, 0.8);
  const decks = [towers, ...seas, ...islands].toSorted((a, b) => b.z - a.z);
  const heights = [cirrus, ...decks.map((deck) => deck.tile)].map((t) => t.sprite.canvas.height);
  return { cirrus, decks, scratch: makeSprite(2410, Math.max(...heights)) };
}

/** Replaces what the tile holds with the mask, going around at the right edge. */
function stampMask(ctx: Context, mask: HTMLCanvasElement, pixelW: number, h: number): void {
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(mask, 0, 0, pixelW, h);
  ctx.drawImage(mask, 0, 0, (mask.width * 4) / pixelW, mask.height, pixelW, 0, 4, h);
  ctx.globalCompositeOperation = 'source-in';
}

function paintCirrus(tile: Tile, mask: HTMLCanvasElement, sun: number, palette: Palette): void {
  const { ctx, canvas } = tile.sprite;
  const color = smoothstep(0.12, 0.6, sun);
  const white = blend(palette.upper, '#ffffff', 0.7);
  stampMask(ctx, mask, tile.pixelW, canvas.height);
  ctx.fillStyle = linear(
    ctx,
    [0, 0, 0, canvas.height],
    [
      [0, css(blend(white, palette.lit, color), 0.75)],
      [0.55, css(blend(palette.lit, palette.glow, 0.35 * color), 0.9)],
      [1, css(blend(palette.horizon, palette.lit, 0.4), 0.9)],
    ],
  );
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function paintDeck({ tile, mask, haze, top }: Deck, palette: Palette, scratch: Sprite): void {
  const { ctx, canvas } = tile.sprite;
  const { width: w, height: h } = canvas;
  const { lit, mid, shadow, deep } = palette;
  stampMask(ctx, mask.body, tile.pixelW, h);
  ctx.fillStyle = linear(
    ctx,
    [0, 0, 0, h],
    [
      [0, css(blend(blend(mid, shadow, 0.25), palette.haze, haze))],
      [top * 0.55, css(blend(blend(shadow, mid, 0.28), palette.haze, haze * 0.9))],
      [top, css(blend(shadow, palette.haze, haze * 0.82))],
      [1, css(blend(deep, palette.haze, haze * 0.85))],
    ],
  );
  ctx.fillRect(0, 0, w, h);

  stampMask(scratch.ctx, mask.light, tile.pixelW, h);
  scratch.ctx.fillStyle = linear(
    scratch.ctx,
    [0, 0, 0, h],
    [
      [0, css(blend(lit, palette.haze, haze * 0.45))],
      [top * 0.8, css(blend(blend(lit, mid, 0.3), palette.haze, haze * 0.5))],
      [1, css(mid)],
    ],
  );
  scratch.ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-atop';
  ctx.drawImage(scratch.canvas, 0, 0, w, h, 0, 0, w, h);
}

/** Retints the layers as the sun goes down: one a frame, unless they are far off or `all` is set. */
export function tintLayers(layers: Layers, art: Art, sunNow: number, all: boolean): void {
  // Clouds are first seen at the breakthrough, so they never need to be tinted for earlier.
  const step = Math.round(Math.max(0.09, sunNow) * SUN_STEPS);
  const sun = step / SUN_STEPS;
  let painted = 0;
  const isDue = (tile: Tile): boolean => {
    if (tile.step === step) {
      return false;
    }
    const due = painted < 1 || all || tile.step < 0 || Math.abs(tile.step - step) > 4;
    if (due) {
      tile.step = step;
      painted++;
    }
    return due;
  };
  if (isDue(layers.cirrus)) {
    paintCirrus(layers.cirrus, art.cirrus, sun, paletteAt(sun));
  }
  for (const deck of layers.decks) {
    if (isDue(deck.tile)) {
      paintDeck(deck, paletteAt(sun), layers.scratch);
    }
  }
}
