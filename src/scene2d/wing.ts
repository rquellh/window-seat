/** The right wing, in units of the window's height from its middle. Distances along it run from 0 at the tip to 1. */
import { mix, smoothstep } from '../math.ts';
import type { SceneState } from '../types.ts';
import type { Context } from './canvas.ts';
import { fillPolygon, linear, strokeLine } from './canvas.ts';
import type { Rgb } from './color.ts';
import { blend, css, toRgb } from './color.ts';
import type { Frame, Stage } from './frame.ts';

type Point = [x: number, y: number];

interface Wing {
  ctx: Context;
  tipY: number;
  /** How much sun is on it. */
  lit: number;
  /** The sun catching an edge. */
  warm: Rgb;
  /** The skin toward the tip, and toward the body. */
  skin: Rgb;
  root: Rgb;
}

/** The back edge. */
function trailing({ tipY }: Wing, t: number): Point {
  const bow = Math.sin(t * Math.PI);
  return [mix(0.035, -0.365, t) + bow * 0.02, mix(tipY + 0.012, 0.5, t) - bow * 0.03];
}

/** The front edge. */
function leading({ tipY }: Wing, t: number): Point {
  return [mix(-0.012, -0.46, t), mix(tipY, 0.222, t) - Math.sin(t * Math.PI) * 0.012];
}

/** A place on the skin: `t` along the wing, `back` from the front edge to the back one. */
function skinPoint(wing: Wing, t: number, back: number): Point {
  const front = leading(wing, t);
  const rear = trailing(wing, t);
  return [mix(front[0], rear[0], back), mix(front[1], rear[1], back)];
}

function flapsAt({ phase, k }: SceneState): number {
  if (phase === 'final') {
    return smoothstep(0, 0.12, k);
  }
  if (phase === 'rollout') {
    return 1;
  }
  if (phase === 'boarding' || phase === 'taxi' || phase === 'roll') {
    return 0.45;
  }
  return phase === 'cloud' ? 0.45 * (1 - smoothstep(0, 0.3, k)) : 0;
}

/** How far the tip droops, on the ground. */
function droopAt({ phase, k }: SceneState): number {
  if (phase === 'boarding' || phase === 'taxi') {
    return 0.016;
  }
  if (phase === 'roll') {
    return 0.016 * (1 - smoothstep(0.7, 1, k));
  }
  return phase === 'rollout' ? 0.016 * smoothstep(0, 0.15, k) : 0;
}

function flexAt({ time, turb, reduced }: Frame): number {
  if (reduced) {
    return 0;
  }
  const shake =
    Math.sin(time * 5.1) * 0.5 + Math.sin(time * 8.3) * 0.3 + Math.sin(time * 13.7) * 0.2;
  return shake * turb * 0.01 + Math.sin(time * 0.8) * 0.0015;
}

function makeWing(ctx: Context, frame: Frame): Wing {
  const { s, palette, inRain, motion } = frame;
  const tipY = 0.112 + droopAt(s) + flexAt(frame) - motion.jolt * 0.012;
  const lit = 1 - smoothstep(0.55, 0.95, s.sun);
  if (inRain) {
    return {
      ctx,
      tipY,
      lit,
      warm: toRgb('#e9d3ae'),
      skin: toRgb('#6d7378'),
      root: toRgb('#3e444c'),
    };
  }
  return {
    ctx,
    tipY,
    lit,
    warm: palette.lit,
    skin: blend(blend(palette.upper, palette.shadow, 0.55), '#2a3048', 0.3),
    root: blend(blend(palette.deep, '#20263c', 0.45), palette.zenith, 0.25),
  };
}

/** The canoe-shaped pods under the back edge, which hold the flap tracks. */
function drawPod(wing: Wing, t: number): void {
  const { ctx, warm, lit, root } = wing;
  const [x, y] = trailing(wing, t);
  const size = 0.28 + t * 1.25;
  const endX = x + 0.075 * size;
  const endY = y + 0.024 * size;
  ctx.fillStyle = css(blend(root, '#10121c', 0.45));
  ctx.beginPath();
  ctx.moveTo(x - 0.05 * size, y - 0.004 * size);
  ctx.quadraticCurveTo(x + 0.01 * size, y + 0.034 * size, endX, endY);
  ctx.quadraticCurveTo(x + 0.05 * size, y - 0.006 * size, x - 0.01 * size, y - 0.012 * size);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = css(warm, 0.12 + 0.5 * lit);
  ctx.lineWidth = 0.0016 + 0.001 * t;
  ctx.beginPath();
  ctx.moveTo(x + 0.005 * size, y);
  ctx.quadraticCurveTo(x + 0.045 * size, y + 0.004 * size, endX, endY);
  ctx.stroke();
}

function drawFlap(wing: Wing, from: number, to: number, down: number): void {
  const { ctx, warm, lit, skin, root } = wing;
  const [x0, y0] = trailing(wing, from);
  const [x1, y1] = trailing(wing, to);
  const drop0 = (0.3 + from) * down;
  const drop1 = (0.3 + to) * down;
  const edge0: Point = [x0 + 0.06 * drop0, y0 + 0.048 * drop0];
  const edge1: Point = [x1 + 0.06 * drop1, y1 + 0.052 * drop1];
  const fill = linear(
    ctx,
    [x0, y0, x0 + 0.05, y0 + 0.09],
    [
      [0, css(blend(skin, warm, 0.12))],
      [1, css(blend(root, '#0c0e18', 0.3))],
    ],
  );
  fillPolygon(ctx, fill, [x0 - 0.008, y0, x1 - 0.01, y1, ...edge1, ...edge0]);
  ctx.strokeStyle = css(warm, 0.2 + 0.5 * lit);
  ctx.lineWidth = 0.0018;
  strokeLine(ctx, ...edge0, ...edge1);
}

/** Starts a path along an edge, from the tip. */
function traceEdge(wing: Wing, edge: typeof leading): void {
  wing.ctx.beginPath();
  for (let i = 0; i <= 10; i++) {
    wing.ctx.lineTo(...edge(wing, i / 10));
  }
}

function drawSeams(wing: Wing): void {
  const { ctx, warm } = wing;
  const along = (back: number, color: string, width: number, from: number): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      ctx.lineTo(...skinPoint(wing, mix(from, 1, i / 8), back));
    }
    ctx.stroke();
  };
  const across = (t: number, from: number, to: number): void => {
    strokeLine(ctx, ...skinPoint(wing, t, from), ...skinPoint(wing, t, to));
  };
  along(0.16, 'rgba(14,16,30,.30)', 0.0022, 0);
  along(0.64, 'rgba(14,16,30,.45)', 0.0024, 0.02);
  along(0.655, css(warm, 0.16), 0.0014, 0.02);
  along(0.8, 'rgba(14,16,30,.35)', 0.0018, 0.2);
  along(0.4, 'rgba(14,16,30,.16)', 0.0016, 0);
  for (const t of [0.12, 0.2, 0.31, 0.42, 0.52, 0.66, 0.8]) {
    ctx.strokeStyle = 'rgba(14,16,30,.15)';
    ctx.lineWidth = 0.0014;
    across(t, 0.16, 0.64);
    ctx.strokeStyle = 'rgba(14,16,30,.4)';
    ctx.lineWidth = 0.002;
    across(t, 0.64, 1);
  }
}

function drawSkin(wing: Wing, { palette, inRain }: Frame): void {
  const { ctx, tipY, lit, warm, skin, root } = wing;
  traceEdge(wing, leading);
  ctx.lineTo(-0.46, 0.62);
  for (let i = 10; i >= 0; i--) {
    ctx.lineTo(...trailing(wing, i / 10));
  }
  ctx.closePath();
  ctx.fillStyle = linear(
    ctx,
    [0.04, tipY, -0.4, 0.44],
    [
      [0, css(blend(skin, warm, 0.22 * lit + 0.08))],
      [0.25, css(skin)],
      [0.65, css(blend(skin, root, 0.6))],
      [1, css(root)],
    ],
  );
  ctx.fill();
  ctx.save();
  ctx.clip();
  // The sky lying along the skin.
  const sunlight = inRain ? 0 : lit;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = linear(
    ctx,
    [-0.2, 0.14, -0.06, 0.42],
    [
      [0, css(warm, 0)],
      [0.3, css(blend(palette.glow, warm, 0.5), 0.05 + 0.15 * sunlight)],
      [0.42, css(warm, 0.1 + 0.16 * sunlight)],
      [0.55, css(palette.lower, 0.05)],
      [1, css(warm, 0)],
    ],
  );
  ctx.fillRect(-0.5, 0, 0.6, 0.6);
  ctx.globalCompositeOperation = 'source-over';
  drawSeams(wing);
  ctx.restore();
}

/** One of the panels that stand up after touchdown. */
function drawSpoiler(wing: Wing, t: number, up: number): void {
  const { ctx, warm, skin } = wing;
  const [x0, y0] = skinPoint(wing, t, 0.66);
  const [x1, y1] = skinPoint(wing, t + 0.085, 0.66);
  const h = (0.03 + 0.05 * t) * up;
  const lean = 0.02 * up;
  const fill = css(blend(skin, '#ffffff', 0.12));
  fillPolygon(ctx, fill, [x0, y0, x1, y1, x1 + lean, y1 - h * 1.1, x0 + lean, y0 - h]);
  ctx.strokeStyle = css(warm, 0.4);
  ctx.lineWidth = 0.0014;
  ctx.stroke();
}

/** The edges, which catch the sun. */
function drawEdges(wing: Wing, { palette }: Frame): void {
  const { ctx, tipY, lit, warm } = wing;
  ctx.lineCap = 'round';
  ctx.strokeStyle = linear(
    ctx,
    [0.04, tipY, -0.37, 0.5],
    [
      [0, css(warm, 0.95 * lit + 0.15)],
      [0.35, css(blend(warm, palette.glow, 0.5), 0.75 * lit + 0.1)],
      [1, css(palette.glow, 0.12)],
    ],
  );
  ctx.lineWidth = 0.0034;
  traceEdge(wing, trailing);
  ctx.stroke();
  ctx.strokeStyle = linear(
    ctx,
    [0, tipY, -0.4, 0.22],
    [
      [0, css(warm, 0.85 * lit + 0.2)],
      [1, css(warm, 0.25 * lit + 0.1)],
    ],
  );
  ctx.lineWidth = 0.003;
  traceEdge(wing, leading);
  ctx.stroke();
}

function drawWinglet(wing: Wing, { palette }: Frame): void {
  const { ctx, tipY, lit, warm, skin, root } = wing;
  const [frontX, frontY] = leading(wing, 0);
  const rear = trailing(wing, 0);
  const traceBack = (): void => {
    ctx.bezierCurveTo(0.063, tipY - 0.07, 0.06, tipY - 0.02, ...rear);
  };
  ctx.beginPath();
  ctx.moveTo(frontX - 0.012, frontY + 0.002);
  ctx.bezierCurveTo(
    frontX + 0.022,
    frontY - 0.004,
    frontX + 0.032,
    tipY - 0.05,
    0.052,
    tipY - 0.128,
  );
  ctx.lineTo(0.069, tipY - 0.131);
  traceBack();
  ctx.closePath();
  ctx.fillStyle = linear(
    ctx,
    [0, tipY - 0.13, 0.06, tipY],
    [
      [0, css(blend(skin, palette.zenith, 0.3))],
      [1, css(root)],
    ],
  );
  ctx.fill();
  ctx.strokeStyle = css(warm, 0.9 * lit + 0.12);
  ctx.lineWidth = 0.0026;
  ctx.beginPath();
  ctx.moveTo(0.069, tipY - 0.131);
  traceBack();
  ctx.stroke();
}

/** The right wing carries the green light. */
function drawTipLight(wing: Wing, glow: HTMLCanvasElement, { time, reduced }: Frame): void {
  const { ctx, lit } = wing;
  const [x, y] = leading(wing, 0);
  const pulse = 0.5 + 0.5 * Math.sin(time * 4.2);
  const bright = reduced ? 0.8 : 0.28 + 0.72 * pulse * pulse;
  const r = 0.034 + 0.02 * (1 - lit);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = bright;
  ctx.drawImage(glow, x - r + 0.004, y - r, r * 2, r * 2);
  ctx.globalAlpha = bright * 0.25;
  ctx.drawImage(glow, x - r * 1.8, y - r * 1.8, r * 3.6, r * 3.6);
}

export function drawWing({ ctx, layout, art }: Stage, frame: Frame): void {
  const { s } = frame;
  const wing = makeWing(ctx, frame);
  const flaps = flapsAt(s);
  const spoilers = s.phase === 'rollout' ? smoothstep(0, 0.08, s.k) : 0;
  ctx.save();
  ctx.translate(layout.cx, layout.cy);
  ctx.scale(layout.unit, layout.unit);
  for (const t of [0.17, 0.36, 0.58]) {
    drawPod(wing, t);
  }
  if (flaps > 0.01) {
    drawFlap(wing, 0.21, 0.5, flaps);
    drawFlap(wing, 0.53, 0.99, flaps);
  }
  drawSkin(wing, frame);
  if (spoilers > 0.01) {
    for (const t of [0.34, 0.44, 0.54, 0.66]) {
      drawSpoiler(wing, t, spoilers);
    }
  }
  drawEdges(wing, frame);
  drawWinglet(wing, frame);
  drawTipLight(wing, art.glows.green, frame);
  ctx.restore();
}
