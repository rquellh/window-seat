import { mix, mod, smoothstep } from '../math.ts';
/** The sky, above the horizon. */
import { must } from '../must.ts';
import { fillDisc, radial } from './canvas.ts';
import { RAIN, blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';
import { drawTile, fillBand } from './scenery.ts';

function drawRainClouds({ ctx, layout, art }: Stage, time: number): void {
  const { unit, viewLeft, viewRight } = layout;
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 5; i++) {
    const w = unit * (1.2 + i * 0.2);
    const along = i * unit * 0.47 + time * 4 * (1 + i * 0.3);
    const x = viewLeft + mod(along, viewRight - viewLeft + w) - w;
    const wisp = must(art.wisps.gray[i % 3]);
    ctx.drawImage(wisp, x, -unit * (0.62 - i * 0.1), w, unit * (0.34 - i * 0.03));
  }
  ctx.globalAlpha = 1;
}

function drawStars({ ctx, layout, scatter }: Stage, { s, time }: Frame): void {
  const { unit } = layout;
  const night = smoothstep(0.62, 1, s.sun);
  if (night <= 0) {
    return;
  }
  ctx.fillStyle = '#fff3e6';
  for (const { x, y, size, phase } of scatter.stars) {
    const twinkle = 0.65 + 0.3 * Math.sin(time * 1.7 + phase);
    const out = smoothstep(0.2, 0.5, y + night * 0.25);
    ctx.globalAlpha = night * (0.35 + 0.65 * y) * twinkle * out;
    ctx.fillRect(x * unit, -unit * (0.2 + 0.5 * y), size * 1.5, size * 1.5);
  }
  ctx.globalAlpha = 1;
}

function drawSun({ ctx, layout }: Stage, { s, palette, sunX, sunY }: Frame): void {
  const { unit, viewLeft, viewRight } = layout;
  const strength = 1 - smoothstep(0.85, 1.05, s.sun) * 0.7;
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = radial(ctx, sunX, Math.min(sunY, unit * 0.02), unit * 0.62, [
    [0, css(palette.horizon, 0.5 * strength)],
    [0.25, css(palette.glow, 0.24 * strength)],
    [0.6, css(palette.lower, 0.07 * strength)],
    [1, css(palette.lower, 0)],
  ]);
  ctx.fillRect(viewLeft, -unit * 0.7, viewRight - viewLeft, unit * 1.1);
  if (sunY < unit * 0.05) {
    ctx.fillStyle = radial(ctx, sunX, sunY, unit * 0.16, [
      [0, css(palette.sun)],
      [0.16, css(palette.sun, 0.85)],
      [0.3, css(blend(palette.sun, palette.horizon, 0.4), 0.42)],
      [0.6, css(palette.horizon, 0.12)],
      [1, css(palette.horizon, 0)],
    ]);
    ctx.fillRect(sunX - unit * 0.2, sunY - unit * 0.2, unit * 0.4, unit * 0.4);
    ctx.globalCompositeOperation = 'source-over';
    const disc = css(blend(palette.sun, '#fffdf2', 0.85 - 0.3 * s.sun));
    fillDisc(ctx, disc, sunX, sunY, unit * (0.026 + 0.012 * s.sun));
  }
  ctx.globalCompositeOperation = 'source-over';
}

export function drawSky(stage: Stage, frame: Frame): void {
  const { ctx, layout, layers } = stage;
  const { unit } = layout;
  const { s, time, inRain, palette, motion } = frame;
  const colors = inRain ? RAIN : palette;
  fillBand(stage, { from: -unit * 0.66, to: 0, y: -unit * 1.1, h: unit * 2.1 }, [
    [0, css(colors.zenith)],
    [0.3, css(colors.upper)],
    [0.56, css(colors.middle)],
    [0.77, css(colors.lower)],
    [0.91, css(colors.glow)],
    [1, css(colors.horizon)],
  ]);
  if (inRain) {
    drawRainClouds(stage, time);
    return;
  }
  drawStars(stage, frame);
  drawSun(stage, frame);
  ctx.globalAlpha =
    mix(0.55, 0.85, smoothstep(0.3, 0.7, s.sun)) * (1 - smoothstep(0.9, 1.2, s.sun));
  drawTile(stage, layers.cirrus, {
    offset: motion.air * unit * 0.06 + time * 0.12,
    y: -unit * 0.655,
    h: layers.cirrus.h * unit,
  });
  ctx.globalAlpha = 1;
}
