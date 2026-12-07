/** The scenery at dusk in Savannah. */
import type { Glows } from './art.ts';
import type { Context } from './canvas.ts';
import { drawGlow, fillPolygon, linear, strokeLine } from './canvas.ts';
import { createRandom } from './noise.ts';
import type { Strip } from './strips.ts';
import { fillBumps, makeStrip, paintPalm, paintWindows } from './strips.ts';

export interface SavannahStrips {
  trees: Strip;
  palms: Strip;
  terminal: Strip;
  /** River Street, steeples, the gold dome, the port beyond. */
  riverfront: Strip;
  bridge: Strip;
}

function paintPalms(ctx: Context, w: number): void {
  const random = createRandom(12);
  for (let i = 0; i < 9; i++) {
    const x = 0.25 + i * 0.4 + (random() - 0.5) * 0.22;
    paintPalm(ctx, { x, h: 0.2 + random() * 0.2, seed: 60 + i, color: '#121a38' });
  }
  fillBumps(ctx, '#131b38', { w, base: 0, height: 0.018, seed: 71, step: 0.02 });
}

function paintTerminal(ctx: Context, w: number, glows: Glows): void {
  const walls = [0.16, 0, 0.16, -0.11, 0.3, -0.15, 1, -0.15, 1.1, -0.11, 1.45, -0.11, 1.45, 0];
  fillPolygon(ctx, '#2a3154', walls);
  fillPolygon(ctx, '#394069', [0.28, -0.15, 0.48, -0.21, 0.68, -0.15]);
  fillPolygon(ctx, '#394069', [0.62, -0.15, 0.82, -0.21, 1.02, -0.15]);
  ctx.fillStyle = linear(
    ctx,
    [0, -0.1, 0, -0.01],
    [
      [0, '#ffd690'],
      [1, '#f2a65c'],
    ],
  );
  ctx.fillRect(0.2, -0.095, 1.2, 0.07);
  ctx.fillStyle = '#2a3154';
  for (let x = 0.2; x < 1.4; x += 0.05) {
    ctx.fillRect(x, -0.1, 0.006, 0.08);
  }
  ctx.fillRect(0.2, -0.063, 1.2, 0.005);
  // Shrunk, because a font smaller than a pixel is not drawn well.
  ctx.save();
  ctx.scale(0.01, 0.01);
  ctx.fillStyle = '#ffe3b0';
  ctx.font = '600 3.3px Georgia,serif';
  ctx.textAlign = 'center';
  ctx.fillText('S A V A N N A H', 65, -11.2);
  ctx.restore();
  drawGlow(ctx, glows.white, 0.3, -0.06, 0.22, 0.4);
  drawGlow(ctx, glows.white, 0.75, -0.06, 0.3, 0.45);
  drawGlow(ctx, glows.white, 1.2, -0.06, 0.22, 0.4);
  paintPalm(ctx, { x: 0.09, h: 0.34, seed: 5, color: '#0f1733' });
  paintPalm(ctx, { x: 0.2, h: 0.27, seed: 7, color: '#131c3c' });
  paintPalm(ctx, { x: 1.12, h: 0.25, seed: 8, color: '#131c3c' });
  paintPalm(ctx, { x: 1.36, h: 0.4, seed: 19, color: '#0f1733' });
  paintPalm(ctx, { x: 1.5, h: 0.31, seed: 11, color: '#0f1733' });
  fillBumps(ctx, '#141c3a', { w, base: 0, height: 0.012, seed: 5, step: 0.02 });
}

function paintCrane(ctx: Context, x: number, scale: number, glows: Glows): void {
  ctx.strokeStyle = '#5a5279';
  ctx.lineWidth = 0.0035 * scale;
  ctx.beginPath();
  ctx.moveTo(x, 0);
  ctx.lineTo(x + 0.008 * scale, -0.15 * scale);
  ctx.moveTo(x + 0.05 * scale, 0);
  ctx.lineTo(x + 0.042 * scale, -0.15 * scale);
  ctx.moveTo(x - 0.06 * scale, -0.085 * scale);
  ctx.lineTo(x + 0.1 * scale, -0.085 * scale);
  ctx.moveTo(x + 0.025 * scale, -0.16 * scale);
  ctx.lineTo(x - 0.06 * scale, -0.085 * scale);
  ctx.moveTo(x + 0.025 * scale, -0.16 * scale);
  ctx.lineTo(x + 0.1 * scale, -0.085 * scale);
  ctx.stroke();
  drawGlow(ctx, glows.red, x + 0.025 * scale, -0.163 * scale, 0.016, 0.9);
}

function paintRiverStreet(ctx: Context): void {
  const random = createRandom(17);
  for (let x = 0.75; x < 3.1; x += 0.045 + random() * 0.04) {
    const h = 0.022 + random() * 0.04;
    ctx.fillStyle = random() < 0.5 ? '#3b3557' : '#463b59';
    ctx.fillRect(x, -h, 0.07, h);
    const row = { from: x + 0.005, to: x + 0.066, size: 0.005, gap: 0.011 };
    paintWindows(ctx, random, { ...row, y: -h + 0.006, color: '#ffc87e', lit: 0.6 });
    paintWindows(ctx, random, { ...row, y: -h + 0.018, color: '#ffb566', lit: 0.55 });
  }
}

function paintSteeple(ctx: Context, x: number, h: number, glows: Glows): void {
  ctx.fillStyle = '#514669';
  ctx.fillRect(x - 0.013, -h * 0.52, 0.026, h * 0.52);
  fillPolygon(ctx, '#6a597a', [x - 0.015, -h * 0.5, x, -h, x + 0.015, -h * 0.5]);
  ctx.fillStyle = '#ffd08c';
  ctx.fillRect(x - 0.003, -h * 0.42, 0.006, 0.014);
  drawGlow(ctx, glows.white, x, -h * 0.4, 0.05, 0.5);
}

function paintGoldDome(ctx: Context, glows: Glows): void {
  ctx.fillStyle = '#5a4a66';
  ctx.fillRect(1.63, -0.075, 0.07, 0.075);
  ctx.fillStyle = '#e8b463';
  ctx.beginPath();
  ctx.arc(1.665, -0.085, 0.022, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(1.663, -0.118, 0.004, 0.02);
  drawGlow(ctx, glows.white, 1.665, -0.09, 0.07, 0.6);
}

function paintRiverfront(ctx: Context, w: number, glows: Glows): void {
  paintCrane(ctx, 0.08, 0.9, glows);
  paintCrane(ctx, 0.22, 1, glows);
  paintCrane(ctx, 0.36, 0.95, glows);
  paintCrane(ctx, 0.52, 0.85, glows);
  fillBumps(ctx, '#3e3c63', { w, base: 0.006, height: 0.026, seed: 23, step: 0.026 });
  paintRiverStreet(ctx);
  paintSteeple(ctx, 1.3, 0.16, glows);
  paintSteeple(ctx, 1.95, 0.2, glows);
  paintSteeple(ctx, 2.6, 0.145, glows);
  paintGoldDome(ctx, glows);
  for (let x = 0.7; x < 3.2; x += 0.055) {
    drawGlow(ctx, x % 0.2 < 0.1 ? glows.amber : glows.white, x, -0.006, 0.02, 0.9);
  }
  fillBumps(ctx, '#28294a', { w, base: 0, height: 0.009, seed: 29, step: 0.02 });
}

function paintCables(ctx: Context, towerX: number, deckAt: (x: number) => number): void {
  ctx.lineWidth = 0.0019;
  for (const side of [-1, 1]) {
    for (let i = 1; i <= 15; i++) {
      const x = towerX + side * i * 0.0197;
      const y = -0.405 + (15 - i) * 0.0065;
      ctx.strokeStyle = `rgba(255,${232 - i * 2},205,${0.85 - i * 0.02})`;
      strokeLine(ctx, towerX, y, x, deckAt(x));
    }
  }
}

function paintBridgeTower(ctx: Context, x: number, glows: Glows): void {
  const top = -0.425;
  const stone = linear(
    ctx,
    [0, 0, 0, -0.43],
    [
      [0, '#c9a9a4'],
      [0.33, '#ffe9c8'],
      [1, '#fff9ec'],
    ],
  );
  fillPolygon(ctx, stone, [x - 0.022, 0, x - 0.01, top, x - 0.002, top, x - 0.011, 0]);
  fillPolygon(ctx, stone, [x + 0.011, 0, x + 0.002, top, x + 0.01, top, x + 0.022, 0]);
  ctx.fillRect(x - 0.012, -0.3, 0.024, 0.009);
  ctx.fillRect(x - 0.018, -0.13, 0.036, 0.011);
  ctx.fillRect(x - 0.008, -0.428, 0.016, 0.008);
  ctx.fillStyle = '#8d7a88';
  ctx.fillRect(x - 0.035, -0.01, 0.07, 0.012);
  drawGlow(ctx, glows.white, x, -0.14, 0.16, 0.55);
  drawGlow(ctx, glows.white, x, -0.38, 0.13, 0.4);
  drawGlow(ctx, glows.red, x, -0.432, 0.022, 1);
}

/** The trees at the two ends of the bridge. */
function paintBridgeTrees(ctx: Context): void {
  ctx.fillStyle = '#1f2140';
  ctx.beginPath();
  for (const from of [0.04, 1.69]) {
    for (let i = 0; i < 22; i++) {
      const k = i / 21;
      const x = from + k * 0.35;
      const h = 0.03 * Math.sin(k * Math.PI) + 0.004 + 0.006 * (i % 3);
      ctx.moveTo(x + 0.03, 0);
      ctx.ellipse(x, 0.004, 0.028, h, 0, Math.PI, 0);
    }
  }
  ctx.fill();
}

function paintBridge(ctx: Context, w: number, glows: Glows): void {
  const middle = w / 2;
  const towers = [middle - 0.3, middle + 0.3];
  const deckAt = (x: number): number => {
    const k = (x - middle) / middle;
    return -0.145 * (1 - k * k * 0.97);
  };
  const strokeDeck = (color: string, width: number, drop: number): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    for (let x = 0; x <= w; x += 0.03) {
      ctx.lineTo(x, deckAt(x) + drop);
    }
    ctx.stroke();
  };
  ctx.fillStyle = '#a58f9c';
  for (let x = 0.1; x < w; x += 0.105) {
    if (Math.abs(x - middle) > 0.42) {
      ctx.fillRect(x, deckAt(x), 0.009, -deckAt(x));
    }
  }
  for (const x of towers) {
    paintCables(ctx, x, deckAt);
  }
  strokeDeck('#6c5c78', 0.013, 0.006);
  strokeDeck('#fff0d8', 0.0055, 0);
  for (const x of towers) {
    paintBridgeTower(ctx, x, glows);
  }
  for (let x = 0.06; x < w; x += 0.05) {
    drawGlow(ctx, glows.white, x, deckAt(x) - 0.012, 0.016, 0.9);
  }
  paintBridgeTrees(ctx);
}

export function makeSavannah(scale: number, glows: Glows): SavannahStrips {
  return {
    trees: makeStrip(scale, 3.1, 0.12, (ctx) => {
      fillBumps(ctx, '#39406a', { w: 3.1, base: 0.014, height: 0.05, seed: 41, step: 0.03 });
      fillBumps(ctx, '#232a4d', { w: 3.1, base: 0.004, height: 0.03, seed: 43, step: 0.02 });
    }),
    palms: makeStrip(scale, 3.7, 0.5, (ctx) => paintPalms(ctx, 3.7)),
    terminal: makeStrip(scale, 1.6, 0.6, (ctx) => paintTerminal(ctx, 1.6, glows)),
    riverfront: makeStrip(scale, 3.4, 0.24, (ctx) => paintRiverfront(ctx, 3.4, glows)),
    bridge: makeStrip(scale, 2.1, 0.46, (ctx) => paintBridge(ctx, 2.1, glows)),
  };
}
