import { clamp, mix, mod, smoothstep } from '../math.ts';
/** What the plane flies through, and the rain on the window. */
import { must } from '../must.ts';
import type { Raindrop, Streamer } from './art.ts';
import { linear, radial } from './canvas.ts';
import type { Rgb } from './color.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';

/** Fills everything seen through the windows. */
function fillView({ ctx, layout }: Stage, fill: CanvasGradient): void {
  const { cx, cy, unit, left, right } = layout;
  ctx.fillStyle = fill;
  ctx.fillRect(cx + left, cy - unit / 2, right - left, unit);
}

/** The colors inside the cloud, top and bottom. */
function cloudColors({ s, palette, sinceBreak }: Frame, bright: number): [Rgb, Rgb] {
  if (s.phase === 'descent') {
    return [blend(palette.mid, palette.upper, 0.3), blend(palette.shadow, palette.deep, 0.4)];
  }
  const top = blend('#979fa6', '#fff0dc', bright);
  const bottom = blend('#7c858e', '#f6cba2', bright);
  if (sinceBreak < 0) {
    return [top, bottom];
  }
  const out = smoothstep(0, 1, sinceBreak);
  return [blend(top, '#fff6df', 0.6 * out), blend(bottom, '#ffc488', out)];
}

function fogAt({ phase }: Frame['s'], cloud: number): number {
  if (phase === 'climb') {
    return smoothstep(0.08, 0.96, cloud);
  }
  if (phase === 'descent') {
    return smoothstep(0, 1, cloud) * 0.55;
  }
  return smoothstep(0, 0.9, cloud) * 0.985;
}

function drawFog(stage: Stage, frame: Frame, fog: number, bright: number): void {
  const { ctx, layout } = stage;
  const { cx, cy, unit, left, right } = layout;
  const [top, bottom] = cloudColors(frame, bright);
  const x = cx + left;
  const y = cy - unit / 2;
  const veil = linear(
    ctx,
    [x, y, x + (right - left) * 0.25, y + unit],
    [
      [0, css(top)],
      [0.55, css(blend(top, bottom, 0.5))],
      [1, css(bottom)],
    ],
  );
  ctx.globalAlpha = fog;
  fillView(stage, veil);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'screen';
  const sun = radial(ctx, cx + frame.sunX, cy - unit * 0.05, unit * 0.7, [
    [0, css('#fff0cc', 0.75 * bright * fog)],
    [0.5, css('#ffe0a8', 0.28 * bright * fog)],
    [1, css('#ffe0a8', 0)],
  ]);
  fillView(stage, sun);
  ctx.globalCompositeOperation = 'source-over';
}

interface StreamerLook {
  pictures: Array<HTMLCanvasElement>;
  /** How much of it there is, and how solid. */
  amount: number;
  solid: number;
}

function streamerLook(
  { art }: Stage,
  { s, sinceBreak }: Frame,
  { late }: Streamer,
  heavy: boolean,
  bright: number,
): StreamerLook {
  const { wisps } = art;
  const { phase } = s;
  const inCloud = Math.min(1, clamp(s.cloud) * 1.3);
  if (phase === 'cloud') {
    if (heavy) {
      return { pictures: wisps.gray, amount: inCloud, solid: 0.42 * (1 - bright * 0.6) };
    }
    return { pictures: bright > 0.6 ? wisps.yellow : wisps.white, amount: inCloud, solid: 0.55 };
  }
  const thin = mix(heavy ? 0.17 : 0.55, 0.72, smoothstep(0, 0.5, sinceBreak));
  if (phase === 'climb') {
    const gone = smoothstep(0.5 + late * 1.6, 1.4 + late * 2.4, sinceBreak);
    return { pictures: wisps.yellow, amount: 1 - gone, solid: thin };
  }
  return { pictures: wisps.dusk, amount: inCloud, solid: thin };
}

/** Wisps tearing past to the right. */
function drawStreamers(stage: Stage, frame: Frame, bright: number): void {
  const { ctx, layout, scatter } = stage;
  const { cx, cy, unit, left, right } = layout;
  const { s, time, reduced } = frame;
  let pace = s.phase === 'descent' ? 0.5 : 1.35;
  if (reduced) {
    pace = 0.12;
  }
  for (const [i, streamer] of scatter.streamers.entries()) {
    const look = streamerLook(stage, frame, streamer, i % 3 === 0, bright);
    if (look.amount < 0.01) {
      continue;
    }
    const size = unit * streamer.size * 1.25;
    const span = right - left + size * 2;
    const along = streamer.x * span + time * streamer.speed * unit * pace;
    const x = cx + left - size * 1.5 + mod(along, span);
    const y = cy - unit / 2 - unit * 0.25 + streamer.y * unit * 1.05;
    ctx.globalAlpha = look.amount * look.solid;
    ctx.drawImage(must(look.pictures[streamer.shape]), x, y, size * 1.5, size * 0.62);
  }
  ctx.globalAlpha = 1;
}

/** The flare of sunlight at the breakthrough. */
function drawBloom(stage: Stage, { bloom, sunX, sunY, horizonY }: Frame): void {
  const { ctx, layout } = stage;
  if (bloom <= 0.003) {
    return;
  }
  ctx.globalCompositeOperation = 'screen';
  const flare = radial(ctx, layout.cx + sunX, horizonY + sunY, layout.unit * 1.05, [
    [0, css('#fffaf0', 0.95 * bloom)],
    [0.14, css('#ffe6a4', 0.85 * bloom)],
    [0.45, css('#ffb64e', 0.62 * bloom)],
    [1, css('#ff8f36', 0.42 * bloom)],
  ]);
  fillView(stage, flare);
  ctx.globalCompositeOperation = 'source-over';
}

export function drawCloud(stage: Stage, frame: Frame): void {
  const { s, dawn, sinceBreak } = frame;
  const cloud = clamp(s.cloud);
  if (cloud > 0 || (sinceBreak >= 0 && sinceBreak < 4)) {
    const bright = s.phase === 'cloud' ? dawn : 1;
    const fog = fogAt(s, cloud);
    if (fog > 0.002) {
      drawFog(stage, frame, fog, bright);
    }
    drawStreamers(stage, frame, bright);
  }
  drawBloom(stage, frame);
}

/** The trail above a drop running down the window. */
function drawTrail({ ctx, layout }: Stage, x: number, y: number, r: number): void {
  const length = layout.unit * 0.12;
  ctx.globalAlpha *= 0.22;
  ctx.fillStyle = linear(
    ctx,
    [0, y - length, 0, y],
    [
      [0, 'rgba(255,244,220,0)'],
      [1, 'rgba(255,244,220,.8)'],
    ],
  );
  ctx.fillRect(x - r * 0.35, y - length, r * 0.7, length);
}

/** `shift` sets apart the rain on one window from the next. */
function drawDrop(stage: Stage, frame: Frame, drop: Raindrop, windowX: number, shift: number) {
  const { ctx, layout, art } = stage;
  const { cy, unit, halfW } = layout;
  const { s, time, reduced, motion } = frame;
  const amount = clamp(s.rain);
  const speed = reduced ? 0 : s.speed;
  const runs = drop.rank > 0.86;
  const wobble = runs ? Math.sin(drop.v * 40 + time * 0.9 + drop.phase) * 0.006 : 0;
  const fall =
    runs && !reduced ? time * (0.03 + drop.rank * 0.03) * (1 - Math.min(1, speed * 4)) : 0;
  const u = drop.u + shift * 0.37 + motion.rain * (0.25 + drop.size * 0.16) + wobble;
  const v = drop.v + shift * 0.2 + fall + motion.rain * 0.05;
  const x = windowX - halfW * 1.1 + mod(u, 1) * halfW * 2.2;
  const y = cy - unit * 0.53 + mod(v, 1) * unit * 1.06;
  const r = ((drop.size * unit) / 640) * 1.25;
  ctx.globalAlpha = amount * (speed > 0.12 ? 0.42 : 0.9);
  if (speed > 0.04) {
    // Streaking back.
    const stretch = 1 + speed * 24;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(0.35 * (1 - Math.min(1, speed * 3)));
    ctx.drawImage(art.drop, -r * stretch, -r * 0.5, r * 2 * stretch, r);
    ctx.restore();
    return;
  }
  if (runs) {
    drawTrail(stage, x, y, r);
    ctx.globalAlpha = 0.95 * amount;
  }
  ctx.drawImage(art.drop, x - r, y - r * (runs ? 1.4 : 1.1), r * 2, r * (runs ? 2.8 : 2.2));
}

export function drawRain(stage: Stage, frame: Frame): void {
  const { ctx, layout, scatter } = stage;
  const amount = clamp(frame.s.rain);
  if (amount <= 0.01) {
    return;
  }
  for (const [i, x] of layout.windows.entries()) {
    if (x - layout.halfW > layout.w) {
      continue;
    }
    for (const drop of scatter.drops) {
      if (drop.rank * 1.02 <= amount * 1.6) {
        drawDrop(stage, frame, drop, x, i);
      }
    }
  }
  ctx.globalAlpha = 1;
}
