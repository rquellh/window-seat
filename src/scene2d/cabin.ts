/** The cabin: window panes, shade, wall, seat, tray and drink. */
import { clamp, mix, smoothstep } from '../math.ts';
import type { CabinArt } from './cabin-art.ts';
import type { Context } from './canvas.ts';
import {
  FULL_TURN,
  fillDisc,
  fillPolygon,
  linear,
  polygonPath,
  radial,
  roundedPath,
  strokeLine,
  tint,
  windowPath,
} from './canvas.ts';
import type { Rgb } from './color.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';

function drawGrain({ ctx, layout, grain }: Stage): void {
  const { cx, cy, unit, left, right, dpr } = layout;
  const x = Math.trunc((cx + left) * dpr);
  const y = Math.trunc((cy - unit / 2) * dpr);
  ctx.save();
  ctx.globalCompositeOperation = 'overlay';
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = grain;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillRect(x, y, (right - left) * dpr, unit * dpr);
  ctx.restore();
}

function drawPane({ ctx, layout }: Stage, x: number, vignette: number): void {
  const { cy, unit, halfW } = layout;
  ctx.save();
  ctx.translate(x, cy);
  ctx.scale(0.72, 1);
  ctx.fillStyle = radial(
    ctx,
    0,
    0,
    [unit * 0.3, unit * 0.6],
    [
      [0, 'rgba(30,18,30,0)'],
      [0.5, `rgba(30,18,30,${0.05 * vignette})`],
      [1, `rgba(30,18,30,${0.34 * vignette})`],
    ],
  );
  ctx.fillRect(-halfW * 1.45, -unit / 2, halfW * 2.9, unit);
  ctx.restore();
  // Reflections in the pane.
  ctx.fillStyle = linear(
    ctx,
    [x - halfW, cy - unit * 0.5, x + halfW * 0.3, cy + unit * 0.1],
    [
      [0, 'rgba(255,244,226,.07)'],
      [0.42, 'rgba(255,244,226,.025)'],
      [0.425, 'rgba(255,244,226,0)'],
      [0.6, 'rgba(255,244,226,0)'],
      [0.605, 'rgba(255,244,226,.02)'],
      [1, 'rgba(255,244,226,0)'],
    ],
  );
  ctx.fillRect(x - halfW, cy - unit / 2, halfW * 2, unit);
  // The breather hole.
  const holeY = cy + unit * 0.452;
  fillDisc(ctx, 'rgba(255,240,220,.14)', x, holeY, unit * 0.0085);
  fillDisc(ctx, 'rgba(20,16,24,.75)', x, holeY, unit * 0.0048);
  ctx.strokeStyle = 'rgba(255,245,230,.5)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.arc(x, holeY, unit * 0.0085, 0.4, 2.6);
  ctx.stroke();
}

/** The window panes; grain goes first, against banding. */
export function drawPanes(stage: Stage, { s, inRain, dawn, bloom }: Frame): void {
  drawGrain(stage);
  const vignette = 1 - 0.75 * Math.max(bloom, clamp(s.cloud) * (inRain ? dawn : 1));
  for (const x of stage.layout.windows) {
    drawPane(stage, x, vignette);
  }
}

/** Light getting in around the edges of the shade. */
function drawShadeEdges({ ctx, layout }: Stage, { light }: Frame, bottom: number): void {
  const { cx, cy, unit, halfW } = layout;
  const x = cx - halfW * 1.05;
  const w = halfW * 2.1;
  const top = cy - unit / 2;
  ctx.fillStyle = linear(
    ctx,
    [0, bottom - unit * 0.05, 0, bottom],
    [
      [0, css(light.color, 0)],
      [1, css(light.color, 0.38 * light.bright)],
    ],
  );
  ctx.fillRect(x, bottom - unit * 0.05, w, unit * 0.05);
  ctx.strokeStyle = css(light.color, 0.22 * light.bright);
  for (let i = 0; i < 4; i++) {
    ctx.lineWidth = unit * (0.006 + i * 0.01);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, top - 4, w, bottom - top + 4);
    ctx.clip();
    windowPath(ctx, cx, cy, halfW, unit / 2);
    ctx.stroke();
    ctx.restore();
  }
}

export function drawShade(stage: Stage, frame: Frame): void {
  const { ctx, layout, cabin } = stage;
  const { cx, cy, unit, halfW } = layout;
  const { s, inRain, palette, light, sunX, sunY, horizonY } = frame;
  const shade = clamp(s.shade);
  if (shade <= 0.002) {
    return;
  }
  const x = cx - halfW * 1.05;
  const w = halfW * 2.1;
  const h = unit * 1.06;
  const bottom = cy - unit / 2 + unit * shade * 1.002;
  const fill = (color: string | CanvasGradient): void => {
    ctx.fillStyle = color;
    ctx.fillRect(x, bottom - h, w, h);
  };
  ctx.drawImage(cabin.shade.canvas, x, bottom - h, w, h);
  fill(`rgba(22,16,22,${0.62 - 0.1 * light.bright})`);
  // Daylight through it.
  ctx.globalCompositeOperation = 'lighter';
  fill(css(light.color, 0.11 * light.bright));
  if (!inRain) {
    fill(
      radial(ctx, cx + sunX, horizonY + Math.min(sunY, 0), unit * 0.5, [
        [0, css(palette.horizon, 0.3 * light.bright)],
        [0.4, css(palette.glow, 0.12 * light.bright)],
        [1, css(palette.glow, 0)],
      ]),
    );
  }
  drawShadeEdges(stage, frame, bottom);
  ctx.globalCompositeOperation = 'source-over';
  if (bottom >= cy + unit / 2) {
    return;
  }
  ctx.fillStyle = linear(
    ctx,
    [0, bottom, 0, bottom + unit * 0.02],
    [
      [0, 'rgba(10,8,14,.35)'],
      [1, 'rgba(10,8,14,0)'],
    ],
  );
  ctx.fillRect(x, bottom, w, unit * 0.02);
}

/** How dark the cabin is. */
function darkness({ s, inRain, dawn, bloom }: Frame): number {
  if (s.phase === 'cloud') {
    return 0.24 - 0.12 * dawn;
  }
  const dark = inRain
    ? mix(0.1, 0.26, smoothstep(0, 1, s.p * 5))
    : smoothstep(0.4, 1, s.sun) * 0.3 + 0.1;
  const lamps = s.phase === 'rollout' ? 0.1 * s.k : 0;
  return clamp(dark + clamp(s.shade) * 0.2 - bloom * 0.1, 0, 0.75) - lamps;
}

/** How open the window is to the light. */
function openness({ s }: Frame): number {
  return 1 - clamp(s.shade) * 0.86;
}

/** How strong the light from the window is; can be over 1. */
function castStrength(frame: Frame): number {
  const { light, bloom, inRain } = frame;
  return clamp(light.bright * openness(frame) * (1 + 0.55 * bloom) * (inRain ? 0.85 : 1), 0, 1.5);
}

/** Recolors the light when its color has changed enough to see. */
function tintLight(cabin: CabinArt, color: Rgb): void {
  const key = color.map((v) => Math.round(v / 3)).join(',');
  if (key === cabin.lightKey) {
    return;
  }
  cabin.lightKey = key;
  const { ctx, canvas } = cabin.tintedLight;
  ctx.globalCompositeOperation = 'source-over';
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(cabin.light.canvas, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = css(color);
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

function tintedPatch(cabin: CabinArt, color: Rgb): HTMLCanvasElement {
  const key = color.map((v) => Math.floor(v / 4)).join(',');
  if (cabin.tintedPatch?.key !== key) {
    cabin.tintedPatch = { key, picture: tint(cabin.patch.canvas, color) };
  }
  return cabin.tintedPatch.picture;
}

/** How bright the patch of sunlight in the cabin is. */
function sunPatch(frame: Frame): number {
  const { s, inRain, sinceBreak } = frame;
  if (inRain || s.phase === 'rollout' || s.phase === 'final' || sinceBreak < 0) {
    return 0;
  }
  return smoothstep(0.8, 3.5, sinceBreak) * (1 - smoothstep(0.42, 0.66, s.sun)) * openness(frame);
}

/** A patch of sunlight that moves as the plane banks: on the wall, or below the window on a phone. */
function drawSunPatch({ ctx, layout, cabin }: Stage, frame: Frame, strength: number): void {
  const { w, h, cx, cy, unit, halfW, phone, tray } = layout;
  const { s, time, reduced, turb, shakeX, shakeY, palette, light } = frame;
  const picture = tintedPatch(cabin, blend(light.color, palette.horizon, 0.6));
  const patch = phone ? { w: unit * 0.34, h: unit * 0.24 } : { w: unit * 0.36, h: unit * 0.6 };
  let x = cx - unit * 0.12 + s.bank * unit * 0.01;
  let y = cy + unit * 0.8 - s.bank * unit * 0.008;
  ctx.save();
  ctx.beginPath();
  if (phone) {
    ctx.rect(0, cy + unit * 0.59, w, tray.y - cy - unit * 0.59);
  } else {
    const swayX = reduced ? 0 : Math.sin(time * 0.31) * 2 + shakeX * turb * 3;
    x = cx - halfW - unit * 0.5 + s.bank * unit * 0.01 + swayX;
    y = cy - unit * 0.12 + s.sun * unit * 0.12 - s.bank * unit * 0.016 + shakeY * turb * 4;
    ctx.rect(0, 0, cx - halfW - unit * 0.088, h);
  }
  ctx.clip();
  ctx.globalAlpha = strength * 0.3;
  ctx.transform(1, 0.13, -0.22, 1, x, y);
  ctx.drawImage(picture, -patch.w / 2, -patch.h / 2, patch.w, patch.h);
  ctx.restore();
}

function drawWall(stage: Stage, frame: Frame, cast: number): void {
  const { ctx, layout, cabin } = stage;
  const { w, h, phone, wide } = layout;
  ctx.imageSmoothingQuality = 'low';
  ctx.drawImage(cabin.wall.canvas, 0, 0, w, h);
  ctx.globalAlpha = darkness(frame);
  ctx.drawImage(cabin.dark.canvas, 0, 0, w, h);
  tintLight(cabin, frame.light.color);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, cast);
  ctx.drawImage(cabin.tintedLight.canvas, 0, 0, w, h);
  if (cast > 1) {
    ctx.globalAlpha = cast - 1;
    ctx.drawImage(cabin.tintedLight.canvas, 0, 0, w, h);
  }
  const patch = sunPatch(frame);
  if (patch > 0.01 && (phone || wide)) {
    drawSunPatch(stage, frame, patch);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

function drawProps({ ctx, layout, cabin }: Stage, { light }: Frame, cast: number): void {
  const { w, h, dpr, tray } = layout;
  const top = Math.trunc(cabin.propsTop * dpr);
  const pixelH = h * dpr - top;
  ctx.drawImage(cabin.props.canvas, 0, top, w * dpr, pixelH, 0, top / dpr, w, h - top / dpr);
  // Light on the tray.
  const { right, y } = tray;
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = radial(ctx, right, y, right * 0.7, [
    [0, css(light.color, 0.13 * cast)],
    [1, css(light.color, 0)],
  ]);
  ctx.save();
  polygonPath(ctx, [0, y, right - 34, y, right - 2, y + 32, 0, y + 34]);
  ctx.clip();
  ctx.fillRect(0, y, right, 36);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
}

interface Glass {
  ctx: Context;
  /** The middle of the bottom. */
  x: number;
  y: number;
  h: number;
  /** Half the width at the rim, and at the bottom. */
  rim: number;
  foot: number;
  /** The level of the drink, and how it tilts. */
  level: number;
  slope: number;
  /** How much light is on it. */
  lit: number;
}

function traceGlass({ ctx, x, y, h, rim, foot }: Glass): void {
  ctx.beginPath();
  ctx.moveTo(x - rim, y - h);
  ctx.lineTo(x - foot, y - 3);
  ctx.quadraticCurveTo(x - foot, y + 5, x, y + 5);
  ctx.quadraticCurveTo(x + foot, y + 5, x + foot, y - 3);
  ctx.lineTo(x + rim, y - h);
}

/** Its shadow on the tray, and the light that comes through the drink. */
function drawGlassShadow({ ctx, x, y, rim, lit }: Glass): void {
  ctx.fillStyle = 'rgba(0,0,0,.3)';
  ctx.beginPath();
  ctx.ellipse(x - 8, y + 1, rim * 1.35, 6, 0, 0, FULL_TURN);
  ctx.fill();
  const amber = radial(
    ctx,
    x - rim * 1.2,
    y + 1,
    [1, rim * 1.6],
    [
      [0, css('#ffb45c', 0.34 * lit)],
      [1, css('#ffb45c', 0)],
    ],
  );
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = amber;
  ctx.translate(0, y);
  ctx.scale(1, 0.22);
  ctx.translate(0, -y);
  ctx.fillRect(x - rim * 3, y - rim * 2, rim * 4, rim * 4);
  ctx.restore();
}

const ICE = [
  { x: -0.36, y: -0.02, turn: 0.25 },
  { x: 0.3, y: 0.06, turn: -0.3 },
  { x: -0.02, y: 0.3, turn: 0.5 },
];

function drawIce({ ctx, x, h, rim, level, slope }: Glass, { time, turb, light }: Frame): void {
  const size = rim * 0.68;
  for (const [i, cube] of ICE.entries()) {
    const bob = Math.sin(time * (7 + i * 2.3) + i) * turb * 1.6;
    const turn = Math.sin(time * (5 + i) + i * 2) * turb * 0.09;
    ctx.save();
    ctx.translate(x + cube.x * rim + slope * 6, level + cube.y * h + bob + slope * cube.x * rim);
    ctx.rotate(cube.turn + turn + slope * 0.6);
    roundedPath(ctx, { x: -size / 2, y: -size / 2, w: size, h: size }, size * 0.2);
    ctx.fillStyle = css(blend('#b9c4d0', light.color, 0.4), 0.26);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,246,230,.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    strokeLine(ctx, -size * 0.3, -size * 0.28, size * 0.16, -size * 0.3);
    ctx.restore();
  }
}

function drawDrink(glass: Glass, frame: Frame): void {
  const { ctx, x, y, rim, level, slope, lit } = glass;
  ctx.save();
  traceGlass(glass);
  ctx.closePath();
  ctx.fillStyle = 'rgba(210,220,232,.07)';
  ctx.fill();
  ctx.clip();
  const tea = linear(
    ctx,
    [x - rim, 0, x + rim, 0],
    [
      [0, css(blend('#5a2c14', '#a8531c', lit), 0.95)],
      [0.6, css(blend('#7d4318', '#e08a34', lit), 0.92)],
      [0.88, css(blend('#96602c', '#ffc873', lit), 0.95)],
      [1, css('#6d3a18', 0.95)],
    ],
  );
  const left = x - rim;
  const right = x + rim;
  const rise = slope * rim;
  fillPolygon(ctx, tea, [left, level - rise, right, level + rise, right, y + 8, left, y + 8]);
  drawIce(glass, frame);
  ctx.strokeStyle = css(blend('#e0a060', frame.light.color, 0.5), 0.6);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(x, level, rim * 0.93, rim * 0.13, slope * 0.9, 0, FULL_TURN);
  ctx.stroke();
  ctx.restore();
}

function drawGlass({ ctx, layout }: Stage, frame: Frame, lit: number): void {
  const { tray } = layout;
  const { s, motion, light } = frame;
  const h = tray.glassH;
  const x = tray.glassX;
  const y = tray.y + 26;
  const rim = h * 0.3;
  const foot = rim * 0.8;
  const slope = motion.slosh - s.pitch * 0.006;
  const glass: Glass = { ctx, x, y, h, rim, foot, level: y - h * 0.56, slope, lit };
  drawGlassShadow(glass);
  drawDrink(glass, frame);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = 'rgba(235,240,248,.34)';
  ctx.beginPath();
  ctx.ellipse(x, y - h, rim, rim * 0.14, 0, 0, FULL_TURN);
  ctx.stroke();
  traceGlass(glass);
  ctx.stroke();
  // Highlights.
  ctx.strokeStyle = css(blend('#ffffff', light.color, 0.5), 0.25 + 0.6 * lit);
  ctx.lineWidth = 2;
  strokeLine(ctx, x + rim * 0.8, y - h * 0.93, x + foot * 0.78, y - h * 0.1);
  ctx.strokeStyle = 'rgba(255,255,255,.16)';
  ctx.lineWidth = 3;
  strokeLine(ctx, x - rim * 0.7, y - h * 0.9, x - foot * 0.7, y - h * 0.2);
}

function drawBeltSign({ ctx, layout }: Stage, alpha: number): void {
  ctx.save();
  ctx.translate(layout.sign.x, layout.sign.y);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = radial(ctx, 0, 0, 46, [
    [0, css('#ffb560', 0.2 * alpha)],
    [1, css('#ffb560', 0)],
  ]);
  ctx.fillRect(-46, -46, 92, 92);
  ctx.globalCompositeOperation = 'source-over';
  roundedPath(ctx, { x: -17, y: -11, w: 34, h: 22 }, 6);
  ctx.fillStyle = 'rgba(20,14,14,.6)';
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = '#ffc27a';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  // The belt, its buckle, then a person.
  ctx.beginPath();
  ctx.moveTo(-11, 2);
  ctx.quadraticCurveTo(-7, 4, -3.5, 2.5);
  ctx.moveTo(11, 2);
  ctx.quadraticCurveTo(7, 4, 4.5, 2.5);
  ctx.stroke();
  roundedPath(ctx, { x: -3.5, y: -0.5, w: 7.5, h: 6 }, 1.4);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -5.6, 2, 0, FULL_TURN);
  ctx.moveTo(-5.5, 0.2);
  ctx.quadraticCurveTo(-4.5, -2.6, 0, -2.6);
  ctx.quadraticCurveTo(4.5, -2.6, 5.5, 0.2);
  ctx.stroke();
  ctx.restore();
}

export function drawCabin(stage: Stage, frame: Frame): void {
  const cast = castStrength(frame);
  drawWall(stage, frame, cast);
  drawProps(stage, frame, cast);
  drawGlass(stage, frame, Math.min(1, cast));
  if (frame.motion.belt > 0.01) {
    drawBeltSign(stage, frame.motion.belt);
  }
}
