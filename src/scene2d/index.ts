import { clamp } from '../math.ts';
/** The picture for browsers without WebGL: the same flight, painted on a 2D canvas. */
import { must } from '../must.ts';
import type { EventName, Scene, SceneState } from '../types.ts';
import type { Art } from './art.ts';
import { makeScatter, paintArt } from './art.ts';
import { makeAtlanta } from './atlanta.ts';
import { makeCabin } from './cabin-art.ts';
import { drawCabin, drawPanes, drawShade } from './cabin.ts';
import type { Context } from './canvas.ts';
import type { Frame, FrameTiming, Stage } from './frame.ts';
import { advance, jumpTo, makeFrame } from './frame.ts';
import { makeLayers, tintLayers } from './layers.ts';
import { computeLayout } from './layout.ts';
import { buildNoise } from './noise.ts';
import { drawOutside } from './outside.ts';
import { makeSavannah } from './savannah.ts';

/** Stands in when there is no 2D canvas either. */
const BLANK: Scene = {
  picture: '2d',
  resize() {},
  draw() {},
  event() {},
  seek() {},
  shadeRect: () => ({ x: 0, y: 0, w: 0, h: 0 }),
  card: () => null,
};

function drawFrame(stage: Stage, frame: Frame): void {
  const { ctx, layout } = stage;
  const { w, h, dpr, cx, cy, unit, left, right } = layout;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingQuality = 'medium';
  ctx.fillStyle = '#0c0a10';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(cx + left, cy - unit / 2 - 2, right - left, unit + 4);
  ctx.clip();
  drawOutside(stage, frame);
  drawPanes(stage, frame);
  drawShade(stage, frame);
  ctx.restore();
  drawCabin(stage, frame);
}

class Scene2d implements Scene {
  readonly picture = '2d';
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: Context;
  private readonly scatter = makeScatter();
  private art: Art | null = null;
  private stage: Stage | null = null;
  private last: SceneState | null = null;
  private motion = { air: 0, land: 0, field: 0, rain: 0, slosh: 0, jolt: 0, belt: 0 };
  private jumped = true;
  private time = 0;

  constructor(canvas: HTMLCanvasElement, ctx: Context) {
    this.canvas = canvas;
    this.ctx = ctx;
    buildNoise();
  }

  resize(width: number, height: number, dpr: number, inset: number): void {
    // A page that is not laid out yet has no size.
    const w = width || this.canvas.clientWidth || 800;
    const h = height || this.canvas.clientHeight || 600;
    const layout = computeLayout(w, h, dpr, inset);
    const scale = layout.unit * layout.dpr;
    this.canvas.width = Math.round(w * layout.dpr);
    this.canvas.height = Math.round(h * layout.dpr);
    this.art ??= paintArt();
    const { art, ctx, scatter } = this;
    this.stage = {
      ctx,
      layout,
      art,
      scatter,
      grain: must(ctx.createPattern(art.grain, 'repeat')),
      atlanta: makeAtlanta(scale, art.glows),
      savannah: makeSavannah(scale, art.glows),
      layers: makeLayers(layout, art),
      cabin: makeCabin(layout, art.grain),
    };
    if (this.last) {
      this.redraw(this.last);
    }
  }

  draw(s: SceneState, { time, dt, reduced }: FrameTiming): void {
    const { stage } = this;
    if (!stage) {
      return;
    }
    this.time = time;
    this.last = s;
    if (this.jumped) {
      this.motion = jumpTo(s);
      stage.cabin.lightKey = '';
    }
    const timing = { time, dt: clamp(dt, 0, 0.1), reduced };
    advance(this.motion, s, timing);
    tintLayers(stage.layers, stage.art, s.sun, this.jumped);
    this.jumped = false;
    drawFrame(stage, makeFrame(s, timing, this.motion, stage.layout));
  }

  event(name: EventName): void {
    if (name === 'touchdown') {
      this.motion.jolt = 1;
    }
    if (name === 'gear') {
      this.motion.jolt = 0.22;
    }
  }

  seek(s: SceneState): void {
    this.jumped = true;
    this.redraw(s);
  }

  shadeRect() {
    const { cx = 0, cy = 0, halfW = 210, unit = 600 } = this.stage?.layout ?? {};
    return { x: cx - halfW, y: cy - unit / 2, w: halfW * 2, h: unit };
  }

  card(): null {
    return null;
  }

  private redraw(s: SceneState): void {
    this.draw(s, { time: this.time, dt: 0, reduced: false });
  }
}

export function createScene2d(canvas: HTMLCanvasElement): Scene {
  const ctx = canvas.getContext('2d');
  return ctx ? new Scene2d(canvas, ctx) : BLANK;
}
