/** The world outside the window, everything in its order. */
import { smoothstep } from '../math.ts';
import { drawAirfield, drawTerminal } from './airfield.ts';
import { radial } from './canvas.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';
import { drawLand } from './ground.ts';
import { drawRiver } from './river.ts';
import { fillBand } from './scenery.ts';
import { drawSea } from './sea.ts';
import { drawSky } from './sky.ts';
import { drawCloud, drawRain } from './weather.ts';
import { drawWing } from './wing.ts';

/** Haze along the horizon, low down near Savannah. */
function drawHorizonHaze(stage: Stage, { s, palette }: Frame): void {
  const { ctx, layout } = stage;
  const { unit } = layout;
  if (s.phase === 'descent') {
    if (s.k <= 0.5) {
      return;
    }
    ctx.globalAlpha = smoothstep(0.5, 0.8, s.k) * 0.9;
  } else {
    ctx.globalAlpha = 0.9;
  }
  fillBand(stage, { from: -unit * 0.05, to: unit * 0.012, y: -unit * 0.05, h: unit * 0.062 }, [
    [0, css(palette.glow, 0)],
    [0.7, css(blend(palette.glow, palette.mid, 0.4), 0.35)],
    [1, css(blend(palette.haze, palette.shadow, 0.5), 0.6)],
  ]);
  ctx.globalAlpha = 1;
}

/** The sun's light spilling over the horizon. */
function drawSunGlow({ ctx, layout }: Stage, { s, palette, sunX, sunY }: Frame): void {
  const { unit, viewLeft, viewRight } = layout;
  const strength = 1 - smoothstep(0.55, 0.95, s.sun);
  ctx.globalCompositeOperation = 'screen';
  ctx.fillStyle = radial(ctx, sunX, Math.min(sunY, 0), unit * 0.42, [
    [0, css(palette.horizon, 0.34 * strength + 0.05)],
    [0.3, css(palette.glow, 0.13 * strength + 0.03)],
    [1, css(palette.glow, 0)],
  ]);
  ctx.fillRect(viewLeft, -unit * 0.6, viewRight - viewLeft, unit * 1.1);
  ctx.globalCompositeOperation = 'source-over';
}

/** How much of the airfield at Savannah is in sight. */
function arrivalAt({ phase, k }: Frame['s']): number {
  if (phase === 'rollout') {
    return 1;
  }
  return phase === 'final' ? smoothstep(0.74, 0.9, k) : 0;
}

function drawBelow(stage: Stage, frame: Frame): void {
  const { ctx } = stage;
  const { s } = frame;
  const arriving = s.phase === 'final' || s.phase === 'rollout';
  const airfield = arrivalAt(s);
  if (s.deckOpen > 0 && airfield < 1) {
    drawLand(stage, frame);
  }
  if (s.phase === 'final' && s.k < 0.95) {
    drawRiver(stage, frame);
  }
  if (arriving || s.phase === 'descent') {
    drawHorizonHaze(stage, frame);
  }
  if (airfield > 0) {
    drawAirfield(stage, frame, airfield);
    ctx.globalAlpha = airfield;
    drawTerminal(stage, frame);
    ctx.globalAlpha = 1;
  }
  if (!arriving) {
    drawSea(stage, frame);
  }
  drawSunGlow(stage, frame);
}

export function drawOutside(stage: Stage, frame: Frame): void {
  const { ctx, layout } = stage;
  ctx.save();
  ctx.translate(layout.cx, frame.horizonY);
  ctx.rotate(frame.tilt);
  drawSky(stage, frame);
  if (frame.inRain) {
    drawAirfield(stage, frame, 1);
  } else {
    drawBelow(stage, frame);
  }
  ctx.restore();
  drawWing(stage, frame);
  drawCloud(stage, frame);
  drawRain(stage, frame);
}
