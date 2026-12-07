/** The pictures that do not depend on the size of the page. They take a while to paint. */
import { fillDisc, makeSprite, radial, tint } from './canvas.ts';
import type { CloudMask } from './clouds.ts';
import { makeCirrus, makeIslands, makeSea, makeTowers, makeWisp } from './clouds.ts';
import { blend, css } from './color.ts';
import type { LandMap, TownLight } from './land.ts';
import { makeCountry, makeMarsh, makeTowns } from './land.ts';
import { createRandom } from './noise.ts';

type Picture = HTMLCanvasElement;

/** Round lights. */
export interface Glows {
  white: Picture;
  green: Picture;
  blue: Picture;
  amber: Picture;
  red: Picture;
}

/** The same three wisps of cloud in each color. */
export interface Wisps {
  white: Array<Picture>;
  gray: Array<Picture>;
  yellow: Array<Picture>;
  dusk: Array<Picture>;
}

export interface Art {
  seas: Array<CloudMask>;
  towers: CloudMask;
  islands: Array<CloudMask>;
  cirrus: Picture;
  wisps: Wisps;
  marsh: LandMap;
  country: LandMap;
  marshTowns: Array<TownLight>;
  countryTowns: Array<TownLight>;
  grain: Picture;
  drop: Picture;
  glows: Glows;
}

/** How far the land goes before it repeats. */
export const COUNTRY_PERIOD = 14;
export const MARSH_PERIOD = 7;

function makeGrain(): Picture {
  const size = 192;
  const { canvas, ctx } = makeSprite(size, size);
  const image = ctx.createImageData(size, size);
  for (let i = 0; i < image.data.length; i += 4) {
    image.data.fill(Math.random() * 255, i, i + 3);
    image.data[i + 3] = 255;
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** A raindrop on the window. */
function makeDrop(): Picture {
  const { canvas, ctx } = makeSprite(48, 48);
  ctx.fillStyle = radial(
    ctx,
    24,
    24,
    [2, 22],
    [
      [0, 'rgba(150,145,138,.18)'],
      [0.7, 'rgba(60,60,66,.32)'],
      [0.93, 'rgba(26,28,34,.55)'],
      [1, 'rgba(26,28,34,0)'],
    ],
  );
  ctx.fillRect(0, 0, 48, 48);
  const sky = ctx.createRadialGradient(24, 36, 1, 24, 32, 15);
  sky.addColorStop(0, 'rgba(255,240,214,.95)');
  sky.addColorStop(0.5, 'rgba(248,222,180,.45)');
  sky.addColorStop(1, 'rgba(248,222,180,0)');
  fillDisc(ctx, sky, 24, 24, 20);
  fillDisc(ctx, 'rgba(255,255,255,.85)', 18, 14, 2.4);
  return canvas;
}

function makeGlow(color: string): Picture {
  const { canvas, ctx } = makeSprite(64, 64);
  ctx.fillStyle = radial(ctx, 32, 32, 32, [
    [0, css('#ffffff')],
    [0.09, css(blend(color, '#ffffff', 0.5), 0.9)],
    [0.22, css(color, 0.38)],
    [0.5, css(color, 0.1)],
    [1, css(color, 0)],
  ]);
  ctx.fillRect(0, 0, 64, 64);
  return canvas;
}

function makeWisps(): Wisps {
  const white = [makeWisp(3, 1, 1), makeWisp(40, 0.6, 1.5), makeWisp(90, 0.8, 1.2)];
  const inColor = (color: string): Array<Picture> => white.map((wisp) => tint(wisp, color));
  return {
    white,
    gray: inColor('#8d959e'),
    yellow: inColor('#ffdcae'),
    dusk: inColor('#a78bab'),
  };
}

export function paintArt(): Art {
  return {
    seas: [
      makeSea(21, { w: 2048, h: 400 }, { count: 17, radius: [30, 92] }),
      makeSea(48, { w: 2048, h: 400 }, { count: 24, radius: [22, 70] }),
      makeSea(91, { w: 1792, h: 400 }, { count: 13, radius: [40, 112] }),
    ],
    towers: makeTowers(8, { w: 2048, h: 640 }),
    islands: [makeIslands(5, { w: 2048, h: 300 }, 7), makeIslands(15, { w: 1792, h: 300 }, 9)],
    cirrus: makeCirrus(1280, 420),
    wisps: makeWisps(),
    marsh: makeMarsh(),
    country: makeCountry(),
    countryTowns: makeTowns(4, 26, COUNTRY_PERIOD),
    marshTowns: makeTowns(9, 3, MARSH_PERIOD),
    grain: makeGrain(),
    drop: makeDrop(),
    glows: {
      white: makeGlow('#ffe2ac'),
      green: makeGlow('#12e85c'),
      blue: makeGlow('#5b8cff'),
      amber: makeGlow('#ff9a3c'),
      red: makeGlow('#ff4a3a'),
    },
  };
}

export interface Raindrop {
  u: number;
  v: number;
  size: number;
  /** Below .86 it sticks; above, it runs. A higher one also needs heavier rain. */
  rank: number;
  phase: number;
}

export interface Star {
  x: number;
  y: number;
  size: number;
  phase: number;
}

/** One wisp streaming past the window. */
export interface Streamer {
  x: number;
  y: number;
  size: number;
  speed: number;
  shape: number;
  /** How late it goes, 0 to 1. */
  late: number;
}

/** Where the small things are, always the same. */
export interface Scatter {
  drops: Array<Raindrop>;
  stars: Array<Star>;
  streamers: Array<Streamer>;
}

export function makeScatter(): Scatter {
  const random = createRandom(3);
  const drops = Array.from({ length: 250 }, () => ({
    u: random(),
    v: random(),
    size: 0.9 + random() ** 2.6 * 4.2,
    rank: random(),
    phase: random() * 9,
  }));
  const stars = Array.from({ length: 110 }, () => ({
    x: random() * 2 - 0.7,
    y: random(),
    size: 0.4 + random() ** 3 * 1.1,
    phase: random() * 9,
  }));
  const streamers = Array.from({ length: 16 }, (_, i) => ({
    x: random(),
    y: random(),
    size: 0.7 + random() * 0.9,
    speed: 0.7 + random() * 0.9,
    shape: i % 3,
    late: random(),
  }));
  return { drops, stars, streamers };
}
