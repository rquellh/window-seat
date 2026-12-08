/** Paints the winter trees side by side, for models/woods.ts. White is snow, and black is needles. */
import { CanvasTexture } from 'three';
import { must } from '../../../../must.ts';
import { createRandom } from '../../../random.ts';

export const SPRUCES = 4;
export const BIRCHES = 2;
export const KINDS = SPRUCES + BIRCHES;

/** The size of each tree's picture, in pixels. */
const WIDTH = 320;
const HEIGHT = 640;
const FOOT = HEIGHT - 14;

type Random = () => number;
type Context = CanvasRenderingContext2D;

const gray = (level: number) =>
  `rgb(${Array(3)
    .fill(Math.round(level * 255))
    .join()})`;

interface Bough {
  x: number;
  y: number;
  /** How far it reaches, to the left if negative, and how far it droops. */
  reach: number;
  droop: number;
}

/** A drooping bough, twigs hanging from it, with snow along the top. */
function paintBough(g: Context, { x, y, reach, droop }: Bough, random: Random): void {
  const thick = 6 + Math.abs(reach) * 0.16;
  const at = (k: number) => ({ x: x + reach * k, y: y + droop * k ** 1.4 - thick * 0.5 * k ** 4 });
  const twigs = Math.max(4, Math.round(Math.abs(reach) / 6));

  g.fillStyle = gray(0.05 + random() * 0.15);
  g.beginPath();
  g.moveTo(x, y - thick * 0.6);
  for (let i = 1; i <= 8; i++) {
    const p = at(i / 8);
    g.lineTo(p.x, p.y);
  }
  for (let i = twigs; i >= 0; i--) {
    const p = at(i / twigs);
    const hang = thick * (0.7 + random() * 1.1) * (1 - 0.55 * (i / twigs));
    g.lineTo(p.x - reach * 0.02, p.y + hang);
    g.lineTo(p.x - reach * 0.05, p.y + hang * 0.45);
  }
  g.fill();

  for (let k = 0.12 + random() * 0.15; k < 0.98; k += 0.13 + random() * 0.13) {
    const p = at(k);
    const lump = thick * (0.24 + random() * 0.2) * (1.1 - 0.5 * k);
    g.fillStyle = gray(0.62 + random() * 0.38);
    g.beginPath();
    const tilt = Math.atan2(droop, Math.abs(reach)) * Math.sign(reach);
    g.ellipse(p.x, p.y - lump * 0.2, lump * 2.1, lump, tilt, 0, 7);
    g.fill();
  }
}

/** Tall and slim, its lowest boughs resting on the snow. */
function paintSpruce(g: Context, middle: number, random: Random): void {
  const top = 12 + random() * 20;
  const wide = 78 + random() * 46;
  const lean = (random() - 0.5) * 14;
  g.fillStyle = gray(0.06);
  g.beginPath();
  g.moveTo(middle + lean, top);
  g.lineTo(middle + wide * 0.34, FOOT);
  g.lineTo(middle - wide * 0.34, FOOT);
  g.fill();
  for (let y = FOOT - 34; y > top + 8; y -= 8 + 11 * ((y - top) / HEIGHT)) {
    const down = (y - top) / (FOOT - top);
    const x = middle + lean * (1 - down);
    for (const way of [-1, 1, -0.55, 0.55, random() - 0.5]) {
      const reach = way * (5 + wide * down ** 0.82) * (0.68 + random() * 0.5);
      const droop = Math.abs(reach) * (0.22 + random() * 0.26) + (1 - Math.abs(way)) * 14 * down;
      paintBough(g, { x, y: y + (random() - 0.5) * 8, reach, droop }, random);
    }
  }
  g.strokeStyle = gray(0.5);
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(middle + lean, top - 8);
  g.lineTo(middle + lean, top + 14);
  g.stroke();
}

interface Limb {
  x: number;
  y: number;
  /** Radians from straight up. */
  angle: number;
  length: number;
  width: number;
}

/** A bare limb, and those that grow from it, white with frost. */
function paintLimb(g: Context, limb: Limb, random: Random): void {
  const { x, y, angle, length, width } = limb;
  const bend = angle + (random() - 0.5) * 0.3;
  const endX = x + Math.sin(bend) * length;
  const endY = y - Math.cos(bend) * length;
  g.strokeStyle = gray(0.5 + random() * 0.4);
  g.lineWidth = width;
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo(x + (Math.sin(angle) * length) / 2, y - length / 2, endX, endY);
  g.stroke();
  if (length < 16) {
    return;
  }
  for (const way of random() < 0.6 ? [-1, 1, 0.1] : [-1, 1]) {
    const turned = bend * 0.9 + way * (0.28 + random() * 0.26);
    const next = { angle: turned, length: length * (0.66 + random() * 0.16) };
    paintLimb(g, { x: endX, y: endY, width: Math.max(2, width * 0.66), ...next }, random);
  }
}

function paintBirch(g: Context, middle: number, random: Random): void {
  g.lineCap = 'round';
  for (const angle of [-0.2 - random() * 0.08, 0.02, 0.18 + random() * 0.1]) {
    const length = 108 + random() * 28;
    paintLimb(g, { x: middle + angle * 30, y: FOOT, angle, length, width: 8 }, random);
  }
}

export function paintTrees(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * KINDS;
  canvas.height = HEIGHT;
  const g = must(canvas.getContext('2d'));
  const random = createRandom(41);
  for (let i = 0; i < KINDS; i++) {
    g.save();
    g.beginPath();
    g.rect(i * WIDTH + 4, 0, WIDTH - 8, HEIGHT);
    g.clip();
    const paint = i < SPRUCES ? paintSpruce : paintBirch;
    paint(g, (i + 0.5) * WIDTH, random);
    g.restore();
  }
  const texture = new CanvasTexture(canvas);
  // so that snow stays white at the edges when seen small
  texture.premultiplyAlpha = true;
  texture.anisotropy = 4;
  return texture;
}
