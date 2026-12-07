import { clamp, mod, smoothstep } from '../math.ts';
/** The land far below, its water and the lights of its towns. */
import { must } from '../must.ts';
import { COUNTRY_PERIOD, MARSH_PERIOD } from './art.ts';
import { radial } from './canvas.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';
import type { LandMap, TownLight } from './land.ts';
import { fillBand } from './scenery.ts';

/** A map as seen from a height. */
interface View {
  /** How far the map goes before it repeats. */
  period: number;
  height: number;
  alpha: number;
}

/** Which size of the map suits a row where a pixel covers this many of its own. */
function sizeFor(texels: number): number {
  if (texels > 5) {
    return 3;
  }
  if (texels > 2.4) {
    return 2;
  }
  return texels > 1.25 ? 1 : 0;
}

/** Draws the map flat on the ground, a thin row at a time. */
function drawMap({ ctx, layout }: Stage, map: LandMap, view: View, frame: Frame): void {
  const { unit, dpr, viewLeft, viewRight } = layout;
  const { period, height, alpha } = view;
  const base = must(map[0]).w / period;
  ctx.globalAlpha = alpha;
  let y = unit * 0.01;
  while (y < frame.bottom) {
    const rowH = y < unit * 0.06 ? 0.9 : 0.65;
    /** Land to a pixel. */
    const scale = height / y;
    const tile = must(map[sizeFor((scale * base) / dpr)]);
    const texels = tile.w / period;
    const near = (unit * height) / (y + rowH);
    const far = (unit * height) / y;
    const sourceY = mod(-far * texels, tile.h);
    const sourceH = Math.max(0.5, Math.min(40, (far - near) * texels));
    const w = period / scale;
    const start = viewLeft + mod(frame.motion.land / scale - viewLeft, w) - w;
    // When one tile fills the view, only the part in view is drawn.
    const magnified = w > viewRight - viewLeft;
    for (let x = start; x < viewRight; x += w) {
      const left = magnified ? Math.max(x, viewLeft) : x;
      const right = magnified ? Math.min(x + w, viewRight) : x + w;
      if (right <= left || x + w <= viewLeft) {
        continue;
      }
      const sourceX = magnified ? (left - x) * scale * texels : 0;
      const sourceW = magnified ? Math.max(0.5, (right - left) * scale * texels) : tile.w;
      const drawnW = magnified ? right - left : w + 0.3;
      ctx.drawImage(tile.canvas, sourceX, sourceY, sourceW, sourceH, left, y, drawnW, rowH + 0.35);
    }
    y += rowH;
  }
  ctx.globalAlpha = 1;
}

function drawTownLight(stage: Stage, light: TownLight, view: View, frame: Frame): void {
  const { ctx, layout, art } = stage;
  const { unit, viewLeft, viewRight } = layout;
  const { period, height, alpha } = view;
  const glow = light.white ? art.glows.white : art.glows.amber;
  const twinkle = 0.5 + 0.35 * Math.sin(frame.time * 2.3 + light.phase);
  for (let repeat = 0; repeat < 3; repeat++) {
    const z = mod(light.z, period) + repeat * period + 0.6 * height;
    const y = (unit * height) / z;
    if (y > frame.bottom || y < unit * 0.02) {
      continue;
    }
    const scale = y / height;
    const step = period * scale;
    const first = viewLeft + mod((light.x + frame.motion.land) * scale - viewLeft, step);
    const size = light.size * (0.8 + (y / unit) * 2.2);
    for (let x = first; x < viewRight; x += step) {
      ctx.globalAlpha =
        Math.min(1, (alpha - light.on) * 4) * twinkle * clamp(y / (unit * 0.07), 0.25, 1);
      ctx.fillRect(x, y, size, size * 0.8);
      if (light.size > 1.2) {
        ctx.globalAlpha *= 0.3;
        ctx.drawImage(glow, x - 5 * size, y - 4 * size, 10 * size, 8 * size);
      }
    }
  }
}

function drawTowns(stage: Stage, lights: Array<TownLight>, view: View, frame: Frame): void {
  const { ctx } = stage;
  if (view.alpha <= 0) {
    return;
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const white of [false, true]) {
    ctx.fillStyle = white ? '#ffe9c9' : '#ffb35e';
    for (const light of lights) {
      if (light.white === white && light.on <= view.alpha) {
        drawTownLight(stage, light, view, frame);
      }
    }
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

/** The sky again, upside down, for the water. */
function drawWater(stage: Stage, { palette, sunX }: Frame): void {
  const { ctx, layout } = stage;
  const { unit } = layout;
  fillBand(stage, { from: 0, to: unit * 0.56, y: -1, h: unit * 1.1 }, [
    [0, css(blend(palette.horizon, '#ffffff', 0.12))],
    [0.12, css(blend(palette.horizon, palette.glow, 0.5))],
    [0.34, css(blend(palette.glow, palette.lower, 0.4))],
    [0.66, css(blend(blend(palette.lower, palette.glow, 0.3), '#ffffff', 0.06))],
    [1, css(blend(palette.lower, palette.middle, 0.55))],
  ]);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.translate(sunX, 0);
  ctx.scale(0.42, 1);
  ctx.fillStyle = radial(ctx, 0, unit * 0.05, unit * 0.6, [
    [0, css(palette.sun, 0.55)],
    [0.4, css(palette.horizon, 0.25)],
    [1, css(palette.horizon, 0)],
  ]);
  ctx.fillRect(-unit * 0.6, 0, unit * 1.2, unit * 0.7);
  ctx.restore();
}

/** Dusk lies over the land, and the distance turns to light. */
function drawDusk(stage: Stage, { palette, bottom }: Frame): void {
  const { unit } = stage.layout;
  const { shadow } = palette;
  const far = blend(palette.haze, palette.horizon, 0.3);
  fillBand(stage, { from: 0, to: unit * 0.5, y: 0, h: bottom }, [
    [0, css(palette.deep, 0)],
    [0.25, css(shadow, 0.2)],
    [1, css(shadow, 0.12)],
  ]);
  fillBand(stage, { from: -2, to: unit * 0.34, y: -1, h: unit * 0.36 }, [
    [0, css(far)],
    [0.05, css(far, 0.88)],
    [0.16, css(blend(far, shadow, 0.3), 0.6)],
    [0.45, css(blend(far, shadow, 0.6), 0.24)],
    [1, css(shadow, 0)],
  ]);
}

/** How much of the land is marsh rather than country. */
function marshAt({ phase, k }: Frame['s']): number {
  if (phase === 'final') {
    return 1;
  }
  return phase === 'descent' ? smoothstep(0.4, 0.6, k) : 0;
}

export function drawLand(stage: Stage, frame: Frame): void {
  const { art } = stage;
  const { s } = frame;
  const marsh = marshAt(s);
  const landing = s.phase === 'final' ? smoothstep(0.2, 0.5, s.k) : 0;
  const overCountry = { period: COUNTRY_PERIOD, height: clamp(s.alt / 27_000, 0.3, 1) };
  const overMarsh = { period: MARSH_PERIOD, height: clamp(s.alt / 4500, 0.16, 1.7) };
  drawWater(stage, frame);
  if (marsh < 1) {
    drawMap(stage, art.country, { ...overCountry, alpha: 1 }, frame);
  }
  if (marsh > 0) {
    drawMap(stage, art.marsh, { ...overMarsh, alpha: marsh }, frame);
  }
  drawDusk(stage, frame);
  const countryLights = s.lights * (1 - marsh);
  const marshLights = s.lights * marsh * (1 - landing);
  drawTowns(stage, art.countryTowns, { ...overCountry, alpha: countryLights }, frame);
  drawTowns(stage, art.marshTowns, { ...overMarsh, alpha: marshLights }, frame);
}
