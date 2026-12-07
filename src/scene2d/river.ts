/** The Savannah River on the way in: the bridge and the city. */
import { mix, mod, smoothstep } from '../math.ts';
import { linear, radial } from './canvas.ts';
import { blend, css } from './color.ts';
import type { Frame, Stage } from './frame.ts';
import { noise } from './noise.ts';
import { drawReflection, drawStrip } from './scenery.ts';

interface River {
  alpha: number;
  farBank: number;
  nearBank: number;
  bridge: { x: number; y: number; w: number; h: number };
}

function placeRiver({ layout, savannah }: Stage, k: number): River {
  const { unit } = layout;
  const closeness = mix(1, 0.42, smoothstep(0, 0.75, k));
  const w = savannah.bridge.w * unit * 0.66;
  const across = mix(-1.15, 0.78, smoothstep(-0.1, 1.05, k * 0.9 + 0.02));
  return {
    alpha: smoothstep(0.02, 0.16, k) * (1 - smoothstep(0.8, 0.93, k)),
    farBank: unit * 0.03 * mix(1.2, 0.8, k),
    nearBank: unit * 0.25 * closeness + unit * 0.05,
    bridge: {
      x: across * unit - w * 0.18,
      y: unit * 0.078 * mix(1.1, 0.85, k) + unit * 0.012,
      w,
      h: savannah.bridge.h * unit * 0.66,
    },
  };
}

/** Adds the ragged near bank, right to left, to the path. */
function traceNearBank({ ctx, layout }: Stage, river: River, land: number, raise: number): void {
  const { unit, viewLeft, viewRight } = layout;
  for (let x = viewRight; x >= viewLeft; x -= unit * 0.012) {
    const along = ((x - land * unit * 0.1) / unit) * 60 + 40;
    const ragged = (noise(along, river.nearBank * 0.3) - 0.5) * unit * 0.07;
    ctx.lineTo(x, river.nearBank + ragged - raise);
  }
}

/** The bridge reflected, broken into ripples. */
function drawRipples({ ctx, layout, savannah }: Stage, river: River, frame: Frame): void {
  const { unit, viewLeft, viewRight } = layout;
  const { time, palette, motion } = frame;
  const { alpha, bridge, farBank, nearBank } = river;
  ctx.save();
  ctx.translate(0, bridge.y);
  ctx.scale(1, -0.75);
  ctx.globalAlpha = alpha * 0.17;
  for (let i = 0; i < 2; i++) {
    const x = bridge.x + Math.sin(time * 1.1 + i * 3) * 1.2;
    ctx.drawImage(savannah.bridge.canvas, x, -bridge.h + i * 3, bridge.w, bridge.h);
  }
  ctx.restore();
  for (let i = 0; i < 70; i++) {
    const near = (i * 0.618) % 1;
    const along = i * 137.7 + motion.land * unit * (0.05 + near * 0.25);
    const x = viewLeft + mod(along, viewRight - viewLeft);
    ctx.globalAlpha = alpha * (0.1 + 0.1 * Math.sin(time * 1.3 + i));
    ctx.fillStyle = css(i % 3 ? palette.middle : palette.horizon);
    ctx.fillRect(
      x,
      mix(farBank, nearBank, near * near),
      unit * (0.015 + near * 0.09),
      0.7 + near * 0.9,
    );
  }
}

function drawWater(stage: Stage, river: River, frame: Frame): void {
  const { ctx, layout } = stage;
  const { unit, viewLeft, viewRight } = layout;
  const { palette, sunX, motion } = frame;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(viewLeft, river.farBank);
  ctx.lineTo(viewRight, river.farBank);
  traceNearBank(stage, river, motion.land, 0);
  ctx.closePath();
  ctx.fillStyle = linear(
    ctx,
    [0, river.farBank, 0, river.nearBank],
    [
      [0, css(blend(palette.horizon, palette.glow, 0.4))],
      [0.25, css(blend(palette.glow, palette.lower, 0.5))],
      [0.65, css(blend(palette.lower, palette.middle, 0.55))],
      [1, css(blend(palette.middle, palette.upper, 0.6))],
    ],
  );
  ctx.fill();
  ctx.clip();
  ctx.globalCompositeOperation = 'lighter';
  ctx.save();
  ctx.translate(sunX, river.farBank);
  ctx.scale(0.4, 1);
  ctx.fillStyle = radial(ctx, 0, 0, unit * 0.4, [
    [0, css(palette.sun, 0.5)],
    [1, css(palette.horizon, 0)],
  ]);
  ctx.fillRect(-unit, 0, unit * 2, unit * 0.5);
  ctx.restore();
  ctx.globalCompositeOperation = 'source-over';
  drawRipples(stage, river, frame);
  ctx.restore();
}

export function drawRiver(stage: Stage, frame: Frame): void {
  const { ctx, layout, savannah } = stage;
  const { unit, viewLeft, viewRight } = layout;
  const { s, palette, motion } = frame;
  const river = placeRiver(stage, s.k);
  const { alpha, farBank, nearBank, bridge } = river;
  if (alpha <= 0) {
    return;
  }
  ctx.globalAlpha = alpha;
  drawWater(stage, river, frame);

  const offset = motion.land * unit * 0.045 + unit * 0.2 + s.k * unit * 0.55;
  drawStrip(stage, savannah.riverfront, offset, farBank + 1, 0.8);
  const reflected = { offset, y: farBank, scale: 0.8, squash: 0.55 };
  drawReflection(stage, savannah.riverfront, reflected, alpha * 0.25);
  ctx.drawImage(savannah.bridge.canvas, bridge.x, bridge.y - bridge.h, bridge.w, bridge.h);

  // The dark marsh along the near bank.
  ctx.beginPath();
  ctx.moveTo(viewRight, nearBank + unit * 0.05);
  traceNearBank(stage, river, motion.land, 1);
  ctx.lineTo(viewLeft, nearBank + unit * 0.05);
  ctx.strokeStyle = css(blend(palette.deep, '#191a2c', 0.6), 0.9);
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.globalAlpha = 1;
}
