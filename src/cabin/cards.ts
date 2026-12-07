/** The worn paper in the seat pocket. */
import type { CanvasTexture } from 'three';
import type { Track } from '../types.ts';
import { colorTexture, createCanvas, createRandom, withStops } from './canvas.ts';

type Context = CanvasRenderingContext2D;

/** Where a sheet is creased: from (x0, y0) to (x1, y1), in parts of its size. */
interface Wear {
  seed: number;
  crease: readonly [x0: number, y0: number, x1: number, y1: number];
}

const CARD_WEAR: Wear = { seed: 3, crease: [0, 0.42, 0.13, 0] };
const GUIDE_WEAR: Wear = { seed: 5, crease: [0.8, 0, 1, 0.16] };
const MAGAZINE_WEAR: Wear = { seed: 11, crease: [0.1, 0, 0.16, 0.6] };

/** Scuffs all over, and rubbed edges. */
function scuff(g: Context, seed: number): void {
  const { width: w, height: h } = g.canvas;
  const random = createRandom(seed * 7919);
  for (let i = 0; i < 90; i++) {
    g.fillStyle =
      random() < 0.5 ? `rgba(255,248,230,${random() * 0.1})` : `rgba(60,40,28,${random() * 0.08})`;
    g.beginPath();
    g.ellipse(
      random() * w,
      random() * h,
      random() * w * 0.05,
      random() * w * 0.012,
      random() * 3,
      0,
      7,
    );
    g.fill();
  }
  for (let i = 0; i < 70; i++) {
    // along the top, or down either side
    let x = random() * w;
    const y = random() < 0.4 ? random() * h * 0.008 : random() * h;
    if (y > h * 0.012) {
      x = random() < 0.5 ? random() * w * 0.014 : w - random() * w * 0.014;
    }
    g.fillStyle = `rgba(238,228,206,${0.2 + random() * 0.45})`;
    g.beginPath();
    g.arc(x, y, w * (0.002 + random() * 0.006), 0, 7);
    g.fill();
  }
}

/** A crease is a dark line with a light one just below it. */
function drawCrease(g: Context, [x0, y0, x1, y1]: Wear['crease']): void {
  const { width: w, height: h } = g.canvas;
  g.lineCap = 'round';
  g.lineWidth = w * 0.006;
  for (const [color, drop] of [
    ['rgba(40,26,18,.28)', 0],
    ['rgba(255,248,230,.45)', w * 0.006],
  ] as const) {
    g.strokeStyle = color;
    g.beginPath();
    g.moveTo(x0 * w, y0 * h + drop);
    g.quadraticCurveTo(
      ((x0 + x1) / 2) * w + w * 0.01,
      ((y0 + y1) / 2) * h + drop + w * 0.008,
      x1 * w,
      y1 * h + drop,
    );
    g.stroke();
  }
}

/** Makes a painted sheet look thumbed, and shades it toward the pocket. */
function wearOut(g: Context, { seed, crease }: Wear): void {
  const { width: w, height: h } = g.canvas;
  g.save();
  scuff(g, seed);
  drawCrease(g, crease);
  g.fillStyle = withStops(g.createLinearGradient(0, h * 0.22, 0, h * 0.56), [
    [0, 'rgba(22,16,14,0)'],
    [1, 'rgba(22,16,14,.42)'],
  ]);
  g.fillRect(0, 0, w, h);
  g.restore();
}

function setFont(g: Context, size: number, weight: number): void {
  g.font = `${weight} ${size}px Barlow, Helvetica, Arial, sans-serif`;
}

export function paintSafetyCard(): CanvasTexture {
  const g = createCanvas(256, 256);
  g.fillStyle = '#ece6d6';
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = '#2b7a80';
  g.fillRect(0, 0, 256, 74);
  g.fillStyle = '#f4efe2';
  setFont(g, 34, 600);
  g.textAlign = 'center';
  g.fillText('SAFETY', 128, 50);
  // three pictures of a passenger
  g.strokeStyle = '#2b7a80';
  g.lineWidth = 5;
  g.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    g.strokeRect(20 + i * 76, 96, 62, 70);
    g.beginPath();
    g.arc(51 + i * 76, 116, 9, 0, 7);
    g.moveTo(51 + i * 76, 126);
    g.lineTo(51 + i * 76, 148);
    g.stroke();
  }
  wearOut(g, CARD_WEAR);
  return colorTexture(g);
}

/** Last month's, face out and faded: hills at sunset. */
export function paintMagazine(): CanvasTexture {
  const g = createCanvas(512, 600);
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, 340), [
    [0, '#5f7480'],
    [0.55, '#a98d78'],
    [1, '#8a6f63'],
  ]);
  g.fillRect(0, 0, 512, 600);
  g.fillStyle = '#566069';
  g.beginPath();
  g.moveTo(0, 250);
  g.quadraticCurveTo(150, 190, 290, 245);
  g.quadraticCurveTo(400, 285, 512, 230);
  g.lineTo(512, 600);
  g.lineTo(0, 600);
  g.fill();
  g.fillStyle = '#b9aa92';
  g.fillRect(0, 0, 512, 14);
  wearOut(g, MAGAZINE_WEAR);
  return colorTexture(g);
}

const GUIDE_WIDTH = 590;
const GUIDE_HEIGHT = 650;
const TEXT_X = 44;
const TEXT_WIDTH = 450;

/** Breaks a title into lines, in the current font. A word too long for a line gets one anyway. */
function wrap(g: Context, title: string): Array<string> {
  const lines: Array<string> = [];
  let line = '';
  for (const word of title.split(' ')) {
    const longer = line ? `${line} ${word}` : word;
    if (line && g.measureText(longer).width > TEXT_WIDTH) {
      lines.push(line);
      line = word;
    } else {
      line = longer;
    }
  }
  return [...lines, line];
}

/** Sets the biggest font that fits a title on the booklet, and breaks it into lines. */
function fitTitle(g: Context, title: string) {
  for (let size = 74; ; size -= 4) {
    setFont(g, size, 600);
    const lines = wrap(g, title);
    const mostLines = size > 58 ? 1 : 2;
    const fits =
      lines.length <= mostLines && lines.every((line) => g.measureText(line).width < TEXT_WIDTH);
    if (fits || size < 50) {
      return { size, lines };
    }
  }
}

/** The music booklet, which shows the current song. Only its top half shows above the pocket. */
export interface Guide {
  texture: CanvasTexture;
  paint(song: Track | null): void;
}

export function createGuide(): Guide {
  const g = createCanvas(GUIDE_WIDTH, GUIDE_HEIGHT);
  const texture = colorTexture(g);

  function write({ title, artist }: Track): void {
    g.textAlign = 'left';
    g.fillStyle = '#e4dac6';
    setFont(g, 50, 600);
    g.fillText('NOW PLAYING', TEXT_X, 60);

    const { size, lines } = fitTitle(g, title);
    const spacing = size * 1.02;
    const top = 84 + spacing;
    g.fillStyle = '#54433a';
    for (const [i, line] of lines.entries()) {
      g.fillText(line, TEXT_X, top + i * spacing);
    }

    setFont(g, 50, 500);
    g.fillStyle = '#7f5c4c';
    g.fillText(artist, TEXT_X, top + (lines.length - 1) * spacing + 56, TEXT_WIDTH);
  }

  function paint(song: Track | null): void {
    g.fillStyle = '#cfc5b0';
    g.fillRect(0, 0, GUIDE_WIDTH, GUIDE_HEIGHT);
    g.fillStyle = '#8c5a46';
    g.fillRect(0, 0, GUIDE_WIDTH, 78);
    if (song) {
      write(song);
    }
    wearOut(g, GUIDE_WEAR);
    texture.needsUpdate = true;
  }

  return { texture, paint };
}
