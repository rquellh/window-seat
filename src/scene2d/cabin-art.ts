import { mix } from '../math.ts';
/** The cabin, painted once for each size of the page. */
import { must } from '../must.ts';
import type { Context, Sprite } from './canvas.ts';
import {
  FULL_TURN,
  fillPolygon,
  linear,
  makeSprite,
  radial,
  roundedPath,
  strokeLine,
  windowPath,
} from './canvas.ts';
import { blend, css } from './color.ts';
import type { Layout } from './layout.ts';

export interface CabinArt {
  /** With holes for the windows. */
  wall: Sprite;
  /** The shape of the cabin in near black, to darken it. */
  dark: Sprite;
  /** Where the light from the windows falls, in white. */
  light: Sprite;
  /** The same in the color of the light. */
  tintedLight: Sprite;
  /** The color `tintedLight` holds, to the nearest few shades; '' if none yet. */
  lightKey: string;
  /** A patch of sunlight, in white. */
  patch: Sprite;
  tintedPatch: { key: string; picture: HTMLCanvasElement } | null;
  shade: Sprite;
  /** The seat, the tray and the notebook. */
  props: Sprite;
  /** Nothing is painted on `props` above this. */
  propsTop: number;
}

interface RibShape {
  w: number;
  h: number;
  rib: number;
}

function traceWindow(ctx: Context, layout: Layout, x: number, grow: number): void {
  windowPath(ctx, x, layout.cy, layout.halfW + grow, layout.unit / 2 + grow);
}

function cutWindow(ctx: Context, layout: Layout, x: number, grow: number): void {
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = '#000';
  traceWindow(ctx, layout, x, grow);
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
}

function paintWall(ctx: Context, { w, h, cx }: Layout): void {
  ctx.fillStyle = linear(
    ctx,
    [0, 0, 0, h],
    [
      [0, '#453934'],
      [0.12, '#58463f'],
      [0.55, '#4a3a37'],
      [0.86, '#2e2628'],
      [1, '#1e191d'],
    ],
  );
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = radial(
    ctx,
    cx,
    -h * 0.1,
    [10, Math.max(w, h) * 0.8],
    [
      [0, 'rgba(255,214,160,.17)'],
      [0.5, 'rgba(255,200,140,.05)'],
      [1, 'rgba(255,200,140,0)'],
    ],
  );
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = linear(
    ctx,
    [0, 0, w, 0],
    [
      [0, 'rgba(12,9,14,.42)'],
      [0.3, 'rgba(12,9,14,.06)'],
      [0.75, 'rgba(12,9,14,.0)'],
      [1, 'rgba(12,9,14,.34)'],
    ],
  );
  ctx.fillRect(0, 0, w, h);
}

function paintSeams(ctx: Context, { w, h, cx, pitch, phone, clearH }: Layout): void {
  for (let x = cx + pitch / 2 - pitch * 4; x < w + 10; x += pitch) {
    if (x < 0 || phone) {
      continue;
    }
    ctx.fillStyle = linear(
      ctx,
      [x - 16, 0, x + 16, 0],
      [
        [0, 'rgba(0,0,0,0)'],
        [0.46, 'rgba(0,0,0,.16)'],
        [0.5, 'rgba(0,0,0,.42)'],
        [0.54, 'rgba(255,230,200,.10)'],
        [1, 'rgba(255,230,200,0)'],
      ],
    );
    ctx.fillRect(x - 16, 0, 32, h);
  }
  const y = Math.min(h - 10, clearH * 0.965);
  ctx.fillStyle = linear(
    ctx,
    [0, y - 3, 0, y + 30],
    [
      [0, 'rgba(0,0,0,0)'],
      [0.1, 'rgba(0,0,0,.4)'],
      [0.16, 'rgba(255,226,196,.10)'],
      [1, 'rgba(0,0,0,.2)'],
    ],
  );
  ctx.fillRect(0, y - 3, w, h - y + 3);
}

function paintFrame(ctx: Context, layout: Layout, x: number): void {
  const { unit, cy, halfW } = layout;
  const half = unit / 2;
  ctx.fillStyle = 'rgba(0,0,0,.022)';
  for (let i = 0; i < 14; i++) {
    const grow = unit * (0.092 + i * 0.0035);
    windowPath(ctx, x, cy + unit * 0.012, halfW + grow, half + grow);
    ctx.fill();
  }
  ctx.fillStyle = linear(
    ctx,
    [0, cy - half, 0, cy + half],
    [
      [0, '#6b5b52'],
      [0.5, '#5d4f48'],
      [1, '#63554d'],
    ],
  );
  traceWindow(ctx, layout, x, unit * 0.088);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,232,204,.16)';
  ctx.lineWidth = 1.2;
  traceWindow(ctx, layout, x, unit * 0.086);
  ctx.stroke();
  // The molded slope.
  for (let i = 0; i < 30; i++) {
    const k = i / 29;
    ctx.fillStyle = linear(
      ctx,
      [x - halfW, cy - half, x + halfW * 0.6, cy + half],
      [
        [0, css(blend('#5f5149', '#241d20', k * 0.85))],
        [0.5, css(blend('#594c45', '#2c2425', k * 0.8))],
        [1, css(blend('#67584f', '#473b38', k))],
      ],
    );
    traceWindow(ctx, layout, x, unit * mix(0.078, 0.026, k));
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 1.5;
  traceWindow(ctx, layout, x, unit * 0.026);
  ctx.stroke();
  ctx.fillStyle = linear(
    ctx,
    [0, cy - half, 0, cy + half],
    [
      [0, '#2b2426'],
      [1, '#5e5049'],
    ],
  );
  traceWindow(ctx, layout, x, unit * 0.023);
  ctx.fill();
  ctx.fillStyle = '#17131a';
  traceWindow(ctx, layout, x, unit * 0.009);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,230,200,.12)';
  ctx.lineWidth = 1;
  traceWindow(ctx, layout, x, unit * 0.021);
  ctx.stroke();
}

function makeWall(layout: Layout, grain: HTMLCanvasElement): Sprite {
  const { w, h, dpr, windows } = layout;
  const wall = makeSprite(w * dpr, h * dpr);
  const { ctx } = wall;
  ctx.scale(dpr, dpr);
  paintWall(ctx, layout);
  paintSeams(ctx, layout);
  for (const x of windows) {
    paintFrame(ctx, layout, x);
  }
  for (const x of windows) {
    cutWindow(ctx, layout, x, 0);
  }
  ctx.save();
  ctx.globalCompositeOperation = 'source-atop';
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = must(ctx.createPattern(grain, 'repeat'));
  ctx.scale(1 / dpr, 1 / dpr);
  ctx.fillRect(0, 0, w * dpr, h * dpr);
  ctx.restore();
  return wall;
}

/** At half the detail: it is soft. */
function makeHalfSprite({ w, h, dpr }: Layout): Sprite {
  const sprite = makeSprite((w * dpr) / 2, (h * dpr) / 2);
  sprite.ctx.scale(dpr / 2, dpr / 2);
  return sprite;
}

function makeDark(layout: Layout): Sprite {
  const dark = makeHalfSprite(layout);
  dark.ctx.fillStyle = '#0b0a12';
  dark.ctx.fillRect(0, 0, layout.w, layout.h);
  for (const x of layout.windows) {
    cutWindow(dark.ctx, layout, x, 0);
  }
  return dark;
}

const white = (alpha: number): string => `rgba(255,255,255,${alpha})`;

/** The sun is low and to the right, so it lies on the left of the frame, and on the sill. */
function paintFrameLight(ctx: Context, layout: Layout, x: number): void {
  const { unit, cy, halfW } = layout;
  const half = unit / 2;
  cutWindow(ctx, layout, x, unit * 0.08);
  for (let i = 0; i < 16; i++) {
    const k = i / 15;
    const grow = unit * mix(0.08, 0.024, k);
    cutWindow(ctx, layout, x, grow);
    ctx.fillStyle = linear(
      ctx,
      [x - halfW, cy - half * 0.1, x + halfW, cy + half * 0.35],
      [
        [0, white(0.26 + 0.34 * k)],
        [0.35, white(0.2 + 0.2 * k)],
        [0.7, white(0.12 + 0.14 * k)],
        [1, white(0.2 + 0.26 * k)],
      ],
    );
    traceWindow(ctx, layout, x, grow);
    ctx.fill();
    ctx.fillStyle = linear(
      ctx,
      [0, cy + half * 0.55, 0, cy + half + grow],
      [
        [0, white(0)],
        [1, white(0.14 + 0.46 * k)],
      ],
    );
    traceWindow(ctx, layout, x, grow);
    ctx.fill();
  }
  ctx.strokeStyle = white(0.5);
  ctx.lineWidth = 1.4;
  traceWindow(ctx, layout, x, unit * 0.012);
  ctx.stroke();
  cutWindow(ctx, layout, x, 0);
}

function makeLight(layout: Layout): Sprite {
  const { unit, cy, windows } = layout;
  const light = makeHalfSprite(layout);
  const { ctx } = light;
  for (const x of windows) {
    ctx.save();
    ctx.translate(x, cy + unit * 0.06);
    ctx.scale(0.86, 1);
    ctx.fillStyle = radial(
      ctx,
      0,
      0,
      [unit * 0.35, unit * 0.98],
      [
        [0, 'rgba(255,255,255,.30)'],
        [0.35, 'rgba(255,255,255,.125)'],
        [0.7, 'rgba(255,255,255,.04)'],
        [1, 'rgba(255,255,255,0)'],
      ],
    );
    ctx.fillRect(-unit * 1.3, -unit * 1.2, unit * 2.6, unit * 2.4);
    ctx.restore();
  }
  for (const x of windows) {
    paintFrameLight(ctx, layout, x);
  }
  return light;
}

function makePatch(): Sprite {
  const patch = makeSprite(220, 320);
  patch.ctx.fillStyle = 'rgba(255,255,255,.05)';
  for (let i = 0; i < 26; i++) {
    windowPath(patch.ctx, 110, 160, 78 + i * 1.15, 126 + i * 1.15);
    patch.ctx.fill();
  }
  return patch;
}

function paintShadeHandle(ctx: Context, unit: number, { w, h, rib }: RibShape): void {
  const y = h - rib * 1.9;
  const handle = { x: w / 2 - unit * 0.075, y, w: unit * 0.15, h: rib * 1.1 };
  roundedPath(ctx, handle, rib * 0.5);
  ctx.fillStyle = '#c9b8a8';
  ctx.fill();
  const shine = { x: w / 2 - unit * 0.072, y, w: unit * 0.144, h: rib * 0.5 };
  roundedPath(ctx, shine, rib * 0.25);
  ctx.fillStyle = 'rgba(255,244,228,.35)';
  ctx.fill();
}

function makeShade({ unit, halfW, dpr }: Layout): Sprite {
  const w = halfW * 2.1;
  const h = unit * 1.06;
  const rib = unit * 0.026;
  const shade = makeSprite(w * dpr, h * dpr);
  const { ctx } = shade;
  ctx.scale(dpr, dpr);
  ctx.fillStyle = linear(
    ctx,
    [0, 0, w, 0],
    [
      [0, '#7f7063'],
      [0.12, '#a8978a'],
      [0.5, '#b3a294'],
      [0.88, '#a08f83'],
      [1, '#75675c'],
    ],
  );
  ctx.fillRect(0, 0, w, h);
  const hem = h - rib * 2.6;
  for (let y = hem; y > -rib; y -= rib) {
    ctx.fillStyle = linear(
      ctx,
      [0, y - rib, 0, y],
      [
        [0, 'rgba(255,245,230,.13)'],
        [0.6, 'rgba(0,0,0,0)'],
        [0.9, 'rgba(30,18,14,.22)'],
        [1, 'rgba(255,245,230,.16)'],
      ],
    );
    ctx.fillRect(0, y - rib, w, rib);
  }
  ctx.fillStyle = linear(
    ctx,
    [0, hem, 0, h],
    [
      [0, 'rgba(40,26,20,.35)'],
      [0.1, 'rgba(255,245,230,.2)'],
      [0.85, 'rgba(255,245,230,.05)'],
      [1, 'rgba(20,12,10,.5)'],
    ],
  );
  ctx.fillRect(0, hem, w, rib * 2.6);
  paintShadeHandle(ctx, unit, { w, h, rib });
  return shade;
}

/** The back of the seat in front. */
function paintSeat(ctx: Context, { h, clearH, wide, seatX: x }: Layout): void {
  const y = clearH * (wide ? 0.3 : 0.52);
  ctx.beginPath();
  ctx.moveTo(-20, y);
  ctx.bezierCurveTo(x * 0.5, y - 6, x * 0.72, y + 8, x * 0.78, y + 46);
  ctx.bezierCurveTo(x * 0.86, y + 120, x * 0.8, y + 150, x * 0.86, y + 190);
  ctx.bezierCurveTo(x, y + 300, x * 1.06, clearH * 0.9, x * 1.16, h + 20);
  ctx.lineTo(-20, h + 20);
  ctx.closePath();
  ctx.fillStyle = linear(
    ctx,
    [0, 0, x * 1.1, 0],
    [
      [0, '#1b1720'],
      [0.7, '#2a232d'],
      [0.9, '#3a3038'],
      [1, '#4b3d3f'],
    ],
  );
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,214,170,.16)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-10, y + 168);
  ctx.quadraticCurveTo(x * 0.5, y + 180, x * 0.84, y + 172);
  ctx.stroke();
}

const TRAY_LEFT = -20;

function trayDepth(phone: boolean): number {
  return phone ? 30 : 36;
}

function paintTray(ctx: Context, { tray, phone }: Layout): void {
  const { y, right } = tray;
  const depth = trayDepth(phone);
  const bottom = y + depth;
  const corner = right - depth * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.ellipse(right * 0.5, bottom + 22, right * 0.48, 13, 0, 0, FULL_TURN);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(TRAY_LEFT, y);
  ctx.lineTo(corner - 14, y);
  ctx.quadraticCurveTo(corner, y, corner + 10, y + 8);
  ctx.lineTo(right, bottom - 8);
  ctx.quadraticCurveTo(right + 6, bottom, right - 8, bottom);
  ctx.lineTo(TRAY_LEFT, bottom);
  ctx.closePath();
  ctx.fillStyle = linear(
    ctx,
    [0, y, right, bottom],
    [
      [0, '#3a3032'],
      [0.6, '#65554d'],
      [1, '#8a7465'],
    ],
  );
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,226,190,.22)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // Its edge.
  ctx.fillStyle = '#241d20';
  ctx.beginPath();
  ctx.moveTo(TRAY_LEFT, bottom);
  ctx.lineTo(right - 8, bottom);
  ctx.quadraticCurveTo(right + 3, bottom, right, bottom - 5);
  ctx.lineTo(right - 2, bottom + 6);
  ctx.quadraticCurveTo(right - 6, bottom + 11, right - 16, bottom + 11);
  ctx.lineTo(TRAY_LEFT, bottom + 11);
  ctx.closePath();
  ctx.fill();
}

interface Notebook {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The crease. */
  middle: number;
}

/** How much wider each page is at the bottom. */
const PAGE_SPREAD = 14;

function paintPage(
  ctx: Context,
  { x, y, w, h, middle }: Notebook,
  side: 'left' | 'right',
  [from, to]: [string, string],
): void {
  const top = side === 'left' ? x : x + w;
  const bottom = side === 'left' ? x - PAGE_SPREAD : x + w + PAGE_SPREAD;
  ctx.fillStyle = linear(
    ctx,
    [Math.min(bottom, middle), 0, Math.max(bottom, middle), 0],
    [
      [0, from],
      [1, to],
    ],
  );
  ctx.beginPath();
  ctx.moveTo(middle, y + 1);
  ctx.quadraticCurveTo(mix(middle, top, 0.4), y - 5, top, y);
  ctx.lineTo(bottom, y + h);
  ctx.quadraticCurveTo(mix(middle, bottom, 0.4), y + h - 7, middle, y + h + 1);
  ctx.closePath();
  ctx.fill();
}

function paintWriting(ctx: Context, { x, y, w, h, middle }: Notebook): void {
  ctx.strokeStyle = 'rgba(60,40,40,.30)';
  ctx.lineWidth = 0.8;
  for (let i = 1; i < 6; i++) {
    const k = i / 6;
    const lineY = y + h * k - 1;
    const left = x - PAGE_SPREAD * k;
    const right = x + w + PAGE_SPREAD * k;
    ctx.beginPath();
    ctx.moveTo(left + 10, lineY);
    ctx.quadraticCurveTo(mix(left, middle, 0.6), lineY - 5, middle - 8, lineY);
    ctx.stroke();
    if (i >= 4) {
      continue;
    }
    ctx.beginPath();
    ctx.moveTo(middle + 8, lineY);
    ctx.quadraticCurveTo(mix(middle, right, 0.4), lineY - 5, right - 30 - i * 9, lineY - 1);
    ctx.stroke();
  }
}

function paintNotebook(ctx: Context, { tray, phone }: Layout): void {
  const w = phone ? 120 : Math.min(200, tray.right * 0.34);
  const x = tray.glassX - w - (phone ? 20 : 46);
  const y = tray.y + 5;
  const h = trayDepth(phone) - 10;
  const middle = x + w / 2;
  const notebook = { x, y, w, h, middle };
  const bottom = y + h;
  fillPolygon(ctx, 'rgba(0,0,0,.35)', [
    x - PAGE_SPREAD,
    bottom + 4,
    x + 2,
    y + 2,
    x + w + 2,
    y + 2,
    x + w + PAGE_SPREAD + 6,
    bottom + 4,
  ]);
  paintPage(ctx, notebook, 'left', ['#b8a084', '#8f7a68']);
  paintPage(ctx, notebook, 'right', ['#8c7764', '#cbb293']);
  paintWriting(ctx, notebook);
  ctx.strokeStyle = 'rgba(50,30,30,.5)';
  strokeLine(ctx, middle, y, middle, bottom);
  // The pencil.
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#a8623c';
  ctx.lineWidth = 3;
  strokeLine(ctx, middle + w * 0.16, bottom - 5, middle + w * 0.44, y + 7);
  ctx.strokeStyle = 'rgba(255,220,170,.6)';
  ctx.lineWidth = 0.8;
  ctx.stroke();
}

function makeProps(layout: Layout): Sprite {
  const { w, h, dpr, seatX } = layout;
  const props = makeSprite(w * dpr, h * dpr);
  props.ctx.scale(dpr, dpr);
  if (seatX) {
    paintSeat(props.ctx, layout);
  }
  paintTray(props.ctx, layout);
  paintNotebook(props.ctx, layout);
  return props;
}

export function makeCabin(layout: Layout, grain: HTMLCanvasElement): CabinArt {
  const light = makeLight(layout);
  return {
    wall: makeWall(layout, grain),
    dark: makeDark(layout),
    light,
    tintedLight: makeSprite(light.canvas.width, light.canvas.height),
    lightKey: '',
    patch: makePatch(),
    tintedPatch: null,
    shade: makeShade(layout),
    props: makeProps(layout),
    propsTop: Math.min(layout.h, layout.seatX ? layout.clearH * 0.28 : layout.tray.y - 20),
  };
}
