import { mix, smoothstep } from '../math.ts';
/** The land from above. Water is left out, so that the sky reflected beneath shows through. */
import { must } from '../must.ts';
import type { Context } from './canvas.ts';
import { FULL_TURN, fillDisc, makeSprite } from './canvas.ts';
import { toRgb } from './color.ts';
import type { Random } from './noise.ts';
import { NOISE_SIZE, createRandom, noise } from './noise.ts';

/** One size of a map, with its top rows repeated below for strips that run off the end. */
export interface LandTile {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
}

/** The map at full size, then each half the last. */
export type LandMap = Array<LandTile>;

const SIZE = 2048;

/** Draws nine times over, so that what hangs off one edge comes in at the other. */
function wrapped(ctx: Context, paint: () => void): void {
  for (let i = -1; i <= 1; i++) {
    for (let j = -1; j <= 1; j++) {
      ctx.save();
      ctx.translate(i * SIZE, j * SIZE);
      paint();
      ctx.restore();
    }
  }
}

interface Mottle {
  dark: string;
  pale: string;
  scale: number;
  from: number;
  to: number;
}

function paintMottle(ctx: Context, mottle: Mottle): void {
  const size = SIZE / 2;
  const sprite = makeSprite(size, size);
  const image = sprite.ctx.createImageData(size, size);
  const scale = (NOISE_SIZE * mottle.scale) / size;
  const dark = toRgb(mottle.dark);
  const pale = toRgb(mottle.pale);
  let at = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const broad = noise(x * scale, y * scale);
      const detail = noise(x * scale * 4, y * scale * 4);
      const k = smoothstep(mottle.from, mottle.to, broad * 0.6 + detail * 0.4);
      const grain = (Math.random() - 0.5) * 10;
      image.data[at++] = mix(dark[0], pale[0], k) + grain;
      image.data[at++] = mix(dark[1], pale[1], k) + grain;
      image.data[at++] = mix(dark[2], pale[2], k) + grain;
      image.data[at++] = 255;
    }
  }
  sprite.ctx.putImageData(image, 0, 0);
  ctx.drawImage(sprite.canvas, 0, 0, SIZE, SIZE);
}

interface CreekPoint {
  x: number;
  y: number;
  width: number;
}

interface Source extends CreekPoint {
  angle: number;
  length: number;
  /** 0 for a river, 1 for its branches, and so on. */
  depth: number;
  /** How much it winds. */
  swing?: number;
}

const CREEK_STEP = 4;

/** Adds a winding creek and its branches to `creeks`. */
function addCreek(creeks: Array<Array<CreekPoint>>, random: Random, source: Source): void {
  const { angle, length, width, depth, swing = 1.15 } = source;
  let { x, y } = source;
  const bend = (0.42 + random() * 0.2) / Math.max(6, width * 1.15 + 5);
  const phase = random() * 9;
  const amount = swing + random() * 0.35;
  const points: Array<CreekPoint> = [];
  let nextBranch = 90 + random() * 170;
  for (let along = 0; along < length; along += CREEK_STEP) {
    const heading =
      angle +
      amount * Math.sin(along * bend + phase) +
      0.35 * Math.sin(along * bend * 0.37 + phase * 2);
    const left = 1 - along / length;
    points.push({ x, y, width: width * (depth ? 0.25 + 0.75 * left : 1) });
    x += Math.cos(heading) * CREEK_STEP;
    y += Math.sin(heading) * CREEK_STEP;
    if (along > nextBranch && depth < 2 && width > 3) {
      nextBranch = along + 130 + random() * 260;
      addCreek(creeks, random, {
        x,
        y,
        angle: heading + (random() < 0.5 ? -1 : 1) * (0.8 + random() * 0.7),
        length: length * (0.22 + random() * 0.3) + 40,
        width: width * (0.36 + random() * 0.2),
        depth: depth + 1,
      });
    }
  }
  creeks.push(points);
}

function strokeCreeks(
  ctx: Context,
  color: string,
  creeks: Array<Array<CreekPoint>>,
  widen: { by: number; times: number },
): void {
  ctx.strokeStyle = color;
  wrapped(ctx, () => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const points of creeks) {
      for (let i = 0; i + 4 < points.length; i += 4) {
        ctx.lineWidth = Math.max(1, must(points[i]).width * widen.times + widen.by);
        ctx.beginPath();
        for (const point of points.slice(i, i + 5)) {
          ctx.lineTo(point.x, point.y);
        }
        ctx.stroke();
      }
    }
  });
}

function fillEllipse(ctx: Context, x: number, y: number, rx: number, ry: number, turn: number) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, turn, 0, FULL_TURN);
  ctx.fill();
}

const EXTRA_ROWS = 48;

function makeLandMap(full: HTMLCanvasElement): LandMap {
  const sizes = [full];
  for (let i = 1; i < 4; i++) {
    const larger = must(sizes[i - 1]);
    const { canvas, ctx } = makeSprite(larger.width / 2, larger.height / 2);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(larger, 0, 0, canvas.width, canvas.height);
    sizes.push(canvas);
  }
  return sizes.map((source) => {
    const { canvas, ctx } = makeSprite(source.width, source.height + EXTRA_ROWS);
    ctx.drawImage(source, 0, 0);
    ctx.drawImage(source, 0, source.height);
    return { canvas, w: source.width, h: source.height };
  });
}

/** An island of live oak. */
function paintHammock(ctx: Context, random: Random): void {
  const x = random() * SIZE;
  const y = random() * SIZE;
  const count = Math.trunc(40 + random() * 70);
  const trees = Array.from({ length: count }, () => ({
    x: x + (random() + random() - 1) * 90,
    y: y + (random() + random() - 1) * 40,
    r: 2 + random() * 5.5,
  }));
  wrapped(ctx, () => {
    for (const tree of trees) {
      fillDisc(ctx, '#10161f', tree.x, tree.y + 3, tree.r);
    }
    for (const tree of trees) {
      fillDisc(ctx, 'rgba(58,58,62,.5)', tree.x, tree.y - 1.5, tree.r * 0.55);
    }
  });
}

/** The tidal marsh around Savannah. */
export function makeMarsh(): LandMap {
  const { canvas, ctx } = makeSprite(SIZE, SIZE);
  const random = createRandom(5);
  const creeks: Array<Array<CreekPoint>> = [];
  paintMottle(ctx, { dark: '#1d2430', pale: '#4a4340', scale: 5, from: 0.3, to: 0.72 });
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = random() < 0.5 ? 'rgba(120,96,74,.07)' : 'rgba(10,14,24,.12)';
    ctx.fillRect(random() * SIZE, random() * SIZE, 14 + random() * 50, 2 + random() * 4);
  }
  for (let i = 0; i < 6; i++) {
    addCreek(creeks, random, {
      x: random() * SIZE,
      y: ((i + random() * 0.5) / 6) * SIZE,
      angle: (random() < 0.5 ? 0 : Math.PI) + (random() - 0.5) * 0.9,
      length: 1500 + random() * 900,
      width: 15 + random() * 24,
      depth: 0,
      swing: 1.25,
    });
  }
  for (let i = 0; i < 7; i++) {
    addCreek(creeks, random, {
      x: random() * SIZE,
      y: random() * SIZE,
      angle: random() * 6.3,
      length: 300 + random() * 420,
      width: 5 + random() * 7,
      depth: 1,
    });
  }
  strokeCreeks(ctx, 'rgba(16,18,28,.17)', creeks, { by: 22, times: 1.35 });
  strokeCreeks(ctx, 'rgba(104,78,66,.45)', creeks, { by: 5, times: 1.08 });
  ctx.globalCompositeOperation = 'destination-out';
  strokeCreeks(ctx, '#000', creeks, { by: 0.6, times: 1 });
  for (let i = 0; i < 16; i++) {
    const x = random() * SIZE;
    const y = random() * SIZE;
    const r = 2 + random() * 7;
    wrapped(ctx, () => fillEllipse(ctx, x, y, r * 1.5, r * 0.8, random() * 3));
  }
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 26; i++) {
    paintHammock(ctx, random);
  }
  return makeLandMap(canvas);
}

const FIELD_COLORS = ['#4c4a4c', '#5d534c', '#39443f', '#665848', '#434b55', '#2f3b3d'];

function paintField(ctx: Context, random: Random): void {
  const x = random() * SIZE;
  const y = random() * SIZE;
  if (noise(x / 8, y / 8) < 0.46) {
    return;
  }
  const w = 18 + random() * 46;
  const h = w * (0.5 + random() * 0.7);
  const turn = Math.round(random() * 3) * 0.5 + 0.2;
  const color = must(FIELD_COLORS[Math.trunc(random() * FIELD_COLORS.length)]);
  const alpha = 0.35 + random() * 0.5;
  const round = random() < 0.2;
  wrapped(ctx, () => {
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.globalAlpha = alpha;
    if (round) {
      fillDisc(ctx, color, 0, 0, w * 0.5);
      return;
    }
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.globalAlpha = 0.15;
    ctx.fillStyle = '#0c1422';
    for (let furrow = -w / 2; furrow < w / 2; furrow += 5) {
      ctx.fillRect(furrow, -h / 2, 1.5, h);
    }
  });
}

/** One road across the map and one down it. */
function paintRoads(ctx: Context, random: Random): void {
  const y = random() * SIZE;
  const x = random() * SIZE;
  const bend = random() * 300 - 150;
  const near = SIZE * 0.3;
  const far = SIZE * 0.7;
  wrapped(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(near, y + bend, far, y - bend, SIZE, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.bezierCurveTo(x + bend, near, x - bend, far, x, SIZE);
    ctx.stroke();
  });
}

function cutPond(ctx: Context, random: Random): void {
  const x = random() * SIZE;
  const y = random() * SIZE;
  const r = 3 + random() * 13;
  const turn = random() * 3;
  wrapped(ctx, () => {
    fillEllipse(ctx, x, y, r * 1.7, r * 0.8, turn);
    fillEllipse(ctx, x + r, y + r * 0.5, r, r * 0.5, turn + 1);
  });
}

/** Georgia between the cities: fields, roads, rivers and ponds. */
export function makeCountry(): LandMap {
  const { canvas, ctx } = makeSprite(SIZE, SIZE);
  const random = createRandom(11);
  const creeks: Array<Array<CreekPoint>> = [];
  paintMottle(ctx, { dark: '#1a2638', pale: '#2f3a48', scale: 6, from: 0.3, to: 0.7 });
  for (let i = 0; i < 520; i++) {
    paintField(ctx, random);
  }
  ctx.strokeStyle = 'rgba(150,130,120,.20)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    paintRoads(ctx, random);
  }
  for (let i = 0; i < 4; i++) {
    addCreek(creeks, random, {
      x: random() * SIZE,
      y: ((i + random() * 0.6) / 4) * SIZE,
      angle: (random() - 0.5) * 0.9,
      length: 1900,
      width: 5 + random() * 6,
      depth: 0,
      swing: 0.7,
    });
  }
  for (const by of [70, 54, 40, 28, 18]) {
    strokeCreeks(ctx, 'rgba(12,20,32,.035)', creeks, { by, times: 1 });
  }
  ctx.globalCompositeOperation = 'destination-out';
  strokeCreeks(ctx, '#000', creeks, { by: 0, times: 1 });
  for (let i = 0; i < 46; i++) {
    cutPond(ctx, random);
  }
  return makeLandMap(canvas);
}

export interface TownLight {
  x: number;
  z: number;
  /** How late it comes on, 0 to 1. */
  on: number;
  white: boolean;
  size: number;
  phase: number;
}

/** Towns scattered over a square of land `period` wide. */
export function makeTowns(seed: number, count: number, period: number): Array<TownLight> {
  const random = createRandom(seed);
  const scatter = (spread: number): number => (random() + random() + random() - 1.5) * spread;
  const lights: Array<TownLight> = [];
  for (let i = 0; i < count; i++) {
    const townX = random() * period;
    const townZ = random() * period;
    const lightCount = Math.trunc(12 + random() ** 2 * 70);
    const spread = 0.1 + lightCount * 0.006;
    const angle = random() * 3;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let j = 0; j < lightCount; j++) {
      const u = scatter(spread);
      // Every third light stands along the main street.
      const v = scatter(spread) * (j % 3 === 0 ? 0.06 : 1);
      lights.push({
        x: townX + u * cos - v * sin,
        z: townZ + (u * sin + v * cos) * 1.5,
        on: random(),
        white: random() >= 0.72,
        size: 0.6 + random() * 0.9,
        phase: random() * 9,
      });
    }
  }
  return lights;
}
