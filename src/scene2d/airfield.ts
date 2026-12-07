import { createFlight } from '../flight.ts';
/** The ground at either airport. Distances out from the window are in `z`, where 1 is close. */
import { mod, smoothstep } from '../math.ts';
import { must } from '../must.ts';
import type { FlightKind, SceneState } from '../types.ts';
import type { Stop } from './canvas.ts';
import { FULL_TURN } from './canvas.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';
import { drawReflection, drawStrip, fillBand } from './scenery.ts';

/** Where the ground is. */
interface Field {
  alpha: number;
  /** In Atlanta, where it is raining; otherwise it is dusk in Savannah. */
  wet: boolean;
  /** The bottom of what is filled. */
  bottom: number;
  /** How far below the horizon the ground at `z` is. */
  y(z: number): number;
  /** How far it has gone by. */
  offset(z: number): number;
}

function placeField({ layout }: Stage, { s, motion, inRain }: Frame, alpha: number): Field {
  const { unit } = layout;
  const eye = 0.9 + Math.max(0, s.alt) * 0.011;
  return {
    alpha,
    wet: inRain,
    bottom: unit,
    y: (z) => (unit * eye) / z,
    offset: (z) => (motion.field * unit) / z,
  };
}

function landColors({ palette }: Frame, wet: boolean): Array<Stop> {
  if (wet) {
    return [
      [0, css('#b09c80')],
      [0.12, css('#8c8778')],
      [0.4, css('#6b7072')],
      [1, css('#4a5056')],
    ];
  }
  return [
    [0, css(blend(palette.haze, palette.deep, 0.55))],
    [0.1, css(blend(palette.deep, '#1a2444', 0.4))],
    [0.5, css(blend(palette.deep, '#10182c', 0.55))],
    [1, css('#0d1428')],
  ];
}

/** Trees, and the suburbs of Atlanta; more of them from higher up. */
function drawTrees(stage: Stage, { s }: Frame, field: Field): void {
  const { ctx, atlanta, savannah } = stage;
  const trees = field.wet ? atlanta.trees : savannah.trees;
  const { suburbs } = atlanta;
  if (s.alt > 8) {
    const rows = field.wet ? [trees, trees, ...suburbs] : [trees, trees, trees, trees];
    for (const [i, z] of [190, 120, 78, 54].entries()) {
      ctx.globalAlpha = field.alpha * smoothstep(8, 120, s.alt) * (0.45 + i * 0.16);
      drawStrip(stage, must(rows[i]), field.offset(z) + i * 130, field.y(z), 0.45 + i * 0.12);
    }
  }
  ctx.globalAlpha = field.alpha;
  drawStrip(stage, trees, field.offset(36), field.y(36));
  if (field.wet && s.alt > 8) {
    drawStrip(stage, suburbs[0], field.offset(24) + 80, field.y(24));
  }
}

/** How much the plane is still at the gate. */
function atGate({ phase, k }: SceneState): number {
  if (phase === 'boarding') {
    return 1;
  }
  return phase === 'taxi' ? 1 - smoothstep(0.62, 1, k) : 0;
}

/** Painted lines and puddles. */
function drawPavement({ ctx, layout }: Stage, field: Field): void {
  const { unit, viewLeft } = layout;
  const viewW = layout.viewRight - viewLeft;
  ctx.fillStyle = 'rgba(226,190,120,.35)';
  ctx.fillRect(viewLeft, field.y(5.6), viewW, 1.4);
  ctx.fillRect(viewLeft, field.y(3.3), viewW, 2.4);
  for (let i = 0; i < 26; i++) {
    const z = 2.3 + (((i * 7) % 26) / 26) * 6;
    const x = viewLeft + mod(field.offset(z) + i * 211.7, viewW);
    const rx = ((unit * 0.5) / z) * (0.5 + (i % 4) * 0.35);
    const ry = ((unit * 0.028) / z) * (1 + (i % 3));
    ctx.fillStyle = i % 3 ? 'rgba(245,225,190,.10)' : 'rgba(40,46,56,.14)';
    ctx.beginPath();
    ctx.ellipse(x, field.y(z), rx, ry, 0, 0, FULL_TURN);
    ctx.fill();
  }
}

/** Rings where raindrops land. */
function drawSplashes({ ctx, layout }: Stage, field: Field, time: number, alpha: number): void {
  const { unit, viewLeft } = layout;
  const viewW = layout.viewRight - viewLeft;
  ctx.strokeStyle = 'rgba(255,244,222,.22)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 22; i++) {
    const age = time * 1.1 + i * 0.37;
    const k = mod(age, 1);
    const z = 2.4 + (i % 11) * 0.55;
    const x = viewLeft + mod(i * 173.3 + field.offset(z) + Math.floor(age) * 97, viewW);
    const rx = ((k * unit * 0.04) / z) * 2;
    const ry = ((k * unit * 0.012) / z) * 2;
    ctx.globalAlpha = alpha * (1 - k) * 0.8;
    ctx.beginPath();
    ctx.ellipse(x, field.y(z) + 4, rx, ry, 0, 0, FULL_TURN);
    ctx.stroke();
  }
}

/** The concourse in the rain, and the carts in front of it. */
function drawGate(stage: Stage, frame: Frame, field: Field, alpha: number): void {
  const { ctx, layout, atlanta } = stage;
  const { unit } = layout;
  const top = field.y(9);
  ctx.globalAlpha = alpha;
  fillBand(stage, { from: top, to: field.y(1.9), y: top, h: field.bottom }, [
    [0, css('#c9ab7e', 0.75)],
    [0.15, css('#8f8a7e', 0.85)],
    [0.5, css('#6c7276', 0.9)],
    [1, css('#515860', 0.95)],
  ]);
  if (alpha <= 0.01) {
    return;
  }
  const ramp = { offset: field.offset(9) - unit * 1.1, y: top, scale: 1, squash: 1 };
  drawStrip(stage, atlanta.ramp, ramp.offset, ramp.y);
  drawReflection(stage, atlanta.ramp, ramp, alpha * 0.34);
  ctx.globalAlpha = alpha;
  drawPavement(stage, field);
  if (!frame.reduced) {
    drawSplashes(stage, field, frame.time, alpha);
  }
  ctx.globalAlpha = alpha;
  const carts = {
    offset: field.offset(4.4) - unit * 0.75,
    y: field.y(4.4),
    scale: 0.9,
    squash: 0.8,
  };
  drawStrip(stage, atlanta.equipment, carts.offset, carts.y, carts.scale);
  drawReflection(stage, atlanta.equipment, carts, alpha * 0.28);
}

/** The taxiway, a paler ribbon beyond the grass, and the shoulder of the runway closer in. */
function drawRunway(stage: Stage, frame: Frame, field: Field): void {
  const { ctx, layout } = stage;
  const { unit, viewLeft } = layout;
  const viewW = layout.viewRight - viewLeft;
  const { s, palette, reduced } = frame;
  const { wet } = field;
  const fill = (color: string, top: number, h: number): void => {
    ctx.fillStyle = color;
    ctx.fillRect(viewLeft, top, viewW, h);
  };
  const taxiway = wet
    ? 'rgba(150,146,136,.75)'
    : css(blend(palette.deep, palette.lower, 0.28), 0.7);
  fill(taxiway, field.y(9.5), field.y(7.6) - field.y(9.5));
  const shoulder = { from: field.y(3), to: field.y(1.9), y: field.y(3.05), h: field.bottom };
  fillBand(stage, shoulder, [
    [0, wet ? '#7f8080' : css(blend(palette.deep, '#3b4062', 0.7))],
    [1, wet ? '#5a6066' : '#20263e'],
  ]);
  const line = wet ? 'rgba(236,228,210,.75)' : 'rgba(226,214,220,.5)';
  fill(line, field.y(2.75), field.y(2.66) - field.y(2.75));
  if (field.y(2.2) >= unit * 0.8) {
    return;
  }
  // Marks streaking by.
  const length = unit * (0.14 + (reduced ? 0 : s.speed * 0.9));
  ctx.fillStyle = wet ? 'rgba(60,70,60,.28)' : 'rgba(10,16,34,.35)';
  for (let i = -1; i < 14; i++) {
    const z = 3.3 + (i % 4) * 0.9;
    const x = viewLeft + mod(field.offset(z) + i * 157, viewW);
    ctx.fillRect(x - length / 2, field.y(z), length, 2.5);
  }
}

interface LightRow {
  z: number;
  gap: number;
  glow: HTMLCanvasElement;
  radius: number;
  /** How high they stand. */
  up: number;
}

function drawLights(stage: Stage, frame: Frame, field: Field, row: LightRow, alpha: number): void {
  const { ctx, layout } = stage;
  const { unit, viewLeft, viewRight } = layout;
  const { z, glow } = row;
  const { wet } = field;
  const stretch = frame.reduced ? 1 : 1 + frame.s.speed * 13;
  const gap = (row.gap * unit) / z;
  const r = (row.radius * unit) / z;
  const y = field.y(z) - (row.up * unit) / z;
  if (y > unit * 0.75) {
    return;
  }
  ctx.globalCompositeOperation = 'lighter';
  const start = viewLeft + mod(field.offset(z) - viewLeft, gap) - gap;
  for (let x = start; x < viewRight + gap; x += gap) {
    ctx.globalAlpha = alpha * (stretch > 2 ? 0.55 : 0.95);
    ctx.drawImage(glow, x - r * stretch, y - r, r * 2 * stretch, r * 2);
    if (wet || z < 3) {
      ctx.globalAlpha = alpha * 0.2;
      ctx.drawImage(glow, x - r * stretch, y - r * 0.2, r * 2 * stretch, r * (wet ? 4 : 2));
    }
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function drawAirfield(stage: Stage, frame: Frame, alpha: number): void {
  const { ctx, layout, art } = stage;
  const { glows } = art;
  const field = placeField(stage, frame, alpha);
  ctx.globalAlpha = alpha;
  const land = { from: 0, to: layout.unit * 0.5, y: 0, h: field.bottom };
  fillBand(stage, land, landColors(frame, field.wet));
  drawTrees(stage, frame, field);
  const gate = atGate(frame.s);
  if (gate > 0) {
    drawGate(stage, frame, field, alpha * gate);
  }
  const runway = (1 - gate) * alpha;
  if (runway > 0.01) {
    ctx.globalAlpha = runway;
    drawRunway(stage, frame, field);
    const rows: Array<LightRow> = [
      { z: 8.8, gap: 2.3, glow: glows.blue, radius: 0.16, up: 0.02 },
      { z: 2.9, gap: 2.6, glow: glows.white, radius: 0.16, up: 0.1 },
    ];
    if (!field.wet) {
      rows.push({ z: 22, gap: 5.1, glow: glows.amber, radius: 0.3, up: 0.5 });
    }
    for (const row of rows) {
      drawLights(stage, frame, field, row, runway);
    }
  }
  ctx.globalAlpha = 1;
}

/** Seconds from touchdown to the end. */
function rolloutSeconds(kind: FlightKind): number {
  const { events, duration } = createFlight(kind);
  return duration - must(events.find((event) => event.name === 'touchdown')).t;
}

const ROLLOUT: Record<FlightKind, number> = {
  preview: rolloutSeconds('preview'),
  full: rolloutSeconds('full'),
};

/** How much farther the plane rolls; it stops in front of the terminal. */
function distanceLeft({ t, p, phase, k }: SceneState): number {
  const kind = p > 0 && t / p > 500 ? 'full' : 'preview';
  const length = 0.35 * ROLLOUT[kind];
  if (phase === 'rollout') {
    return length * (0.5 - (k - k * k * k + (k * k * k * k) / 2));
  }
  return length * 0.5 + (1 - k) * 8;
}

/** Savannah's palms and its small terminal. */
export function drawTerminal(stage: Stage, { s, reduced }: Frame): void {
  const { ctx, layout, savannah } = stage;
  const { unit } = layout;
  const { terminal } = savannah;
  const eye = 0.9 + s.alt * 0.011;
  const ahead = distanceLeft(s) * 15 * (reduced ? 0.5 : 1);
  drawStrip(stage, savannah.palms, (-ahead * unit) / 14 + unit * 0.9, (unit * eye) / 14 + 1, 0.52);
  const w = terminal.w * unit * 0.78;
  const h = terminal.h * unit * 0.78;
  const x = -unit * 0.27 - (ahead * unit) / 11;
  ctx.drawImage(terminal.canvas, x, (unit * eye) / 11 - h, w, h);
}
