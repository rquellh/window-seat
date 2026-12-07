/** The painted textures. The grey ones are patterns: 128 leaves a color alone, less darkens it, more lightens it. */
import type { CanvasTexture } from 'three';
import { colorTexture, createCanvas, dataTexture, tilingTexture, withStops } from './canvas.ts';
import type { Random } from './canvas.ts';

/** Molded plastic. */
export function paintSpeckle(random: Random): CanvasTexture {
  const g = createCanvas(256, 256);
  const image = g.createImageData(256, 256);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    let grey = 128 + (random() - 0.5) * 34;
    if (random() < 0.02) {
      grey += (random() - 0.5) * 90;
    }
    data[i] = grey;
    data[i + 1] = grey;
    data[i + 2] = grey;
    data[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return tilingTexture(g);
}

/** Woven cloth. */
export function paintFabric(random: Random): CanvasTexture {
  const g = createCanvas(256, 256);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const raised = (x + y * 2) % 4 < 2;
      const grey = Math.trunc(128 + (raised ? 22 : -22) + (random() - 0.5) * 46);
      g.fillStyle = `rgb(${grey},${grey},${grey})`;
      g.fillRect(x * 4, y * 4 + (raised ? 0 : 1), 4, 3);
    }
  }
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = `rgba(255,255,255,${random() * 0.1})`;
    const x = random() * 256;
    const y = random() * 256;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + random() * 12 - 6, y + random() * 12 - 6);
    g.stroke();
  }
  return tilingTexture(g);
}

/** Broad soft brush strokes: the painted finish on everything. */
export function paintBrushwork(random: Random): CanvasTexture {
  const size = 512;
  const g = createCanvas(size, size);
  g.fillStyle = '#808080';
  g.fillRect(0, 0, size, size);
  g.lineCap = 'round';

  function stroke(x: number, y: number, dx: number, dy: number, width: number): void {
    for (const part of [1, 1 - 0.27, 1 - 2 * 0.27]) {
      g.lineWidth = width * part;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + dx, y + dy);
      g.stroke();
    }
  }

  for (let i = 0; i < 620; i++) {
    const x = random() * size;
    const y = random() * size;
    const length = 40 + random() * 120;
    const angle = -0.5 + random() * 0.7;
    const width = 5 + random() * 26;
    g.strokeStyle = random() < 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.045)';
    const dx = Math.cos(angle) * length;
    const dy = Math.sin(angle) * length;
    // Painted on every side too, so that strokes over an edge carry on where the pattern repeats.
    for (const left of [-size, 0, size]) {
      for (const top of [-size, 0, size]) {
        stroke(x + left, y + top, dx, dy, width);
      }
    }
  }
  return tilingTexture(g);
}

/** Scratches on the window pane. */
export function paintScratches(random: Random): CanvasTexture {
  const g = createCanvas(384, 512);
  g.lineCap = 'round';
  for (let i = 0; i < 70; i++) {
    const x = random() * 384;
    const y = random() * 512;
    const angle = random() * 6.3;
    const length = 6 + random() * 60;
    g.strokeStyle = `rgba(255,255,255,${0.05 + random() * 0.3})`;
    g.lineWidth = 0.5 + random() * 0.5;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(
      x + Math.cos(angle) * length * 0.5 + 5,
      y + Math.sin(angle) * length * 0.5,
      x + Math.cos(angle + 0.2) * length,
      y + Math.sin(angle + 0.2) * length,
    );
    g.stroke();
  }
  return dataTexture(g);
}

/** The seat belt sign's picture. */
export function paintBeltSign(): CanvasTexture {
  const g = createCanvas(256, 128);
  g.strokeStyle = '#fff';
  g.fillStyle = '#fff';
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.translate(128, 62);
  // a passenger
  g.beginPath();
  g.arc(0, -36, 15, 0, 7);
  g.fill();
  g.beginPath();
  g.roundRect(-27, -14, 54, 30, [16, 16, 2, 2]);
  g.fill();
  // the belt
  g.lineWidth = 10;
  g.beginPath();
  g.moveTo(-80, 8);
  g.quadraticCurveTo(-52, 34, -26, 34);
  g.moveTo(80, 8);
  g.quadraticCurveTo(52, 34, 26, 34);
  g.stroke();
  g.lineWidth = 8;
  g.strokeRect(-18, 25, 36, 20);
  return dataTexture(g);
}

const INK = '#2b3a55';

interface Line {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A line of handwriting. */
function scrawl(g: CanvasRenderingContext2D, line: Line, random: Random): void {
  const { x, y, width, height } = line;
  const end = x + width;
  let pen = x;
  g.beginPath();
  g.moveTo(pen, y);
  while (pen < end) {
    const letters = 2 + Math.floor(random() * 5);
    for (let i = 0; i < letters && pen < end; i++) {
      const tall = random() < 0.22 ? height * 1.5 : height * 0.7;
      g.quadraticCurveTo(pen + height * 0.1, y - tall, pen + height * 0.45, y - tall * 0.2);
      g.quadraticCurveTo(
        pen + height * 0.55,
        y + height * 0.1,
        pen + height * 0.75,
        y - height * 0.1,
      );
      pen += height * 0.75;
    }
    pen += height * 0.9;
    g.moveTo(pen, y);
  }
  g.stroke();
}

/** A wing over clouds. */
function sketchWing(g: CanvasRenderingContext2D): void {
  g.strokeStyle = INK;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(590, 560);
  g.bezierCurveTo(690, 520, 800, 480, 870, 440);
  g.lineTo(890, 400);
  g.lineTo(886, 448);
  g.bezierCurveTo(800, 520, 700, 570, 600, 610);
  g.stroke();
  g.globalAlpha = 0.6;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      g.arc(620 + i * 70 + k * 26, 660 - (i % 2) * 18, 16 + k * 4, Math.PI, 0);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
}

/** The open notebook: notes on the left, a list and a sketch on the right. */
export function paintPages(random: Random): CanvasTexture {
  const g = createCanvas(1024, 720);
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 1024, 0), [
    [0, '#efe3c9'],
    [0.42, '#f3e9d2'],
    [0.485, '#cdbb98'],
    [0.5, '#8d7a5c'],
    [0.515, '#d8c8a6'],
    [0.6, '#f5ecd7'],
    [1, '#eee0c3'],
  ]);
  g.fillRect(0, 0, 1024, 720);

  // ruled lines
  g.strokeStyle = 'rgba(96,128,150,.34)';
  g.lineWidth = 2;
  for (let i = 0; i < 13; i++) {
    g.beginPath();
    g.moveTo(34, 96 + i * 46);
    g.lineTo(474, 96 + i * 46);
    g.moveTo(550, 96 + i * 46);
    g.lineTo(990, 96 + i * 46);
    g.stroke();
  }

  // a heading and notes
  g.strokeStyle = INK;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = 5;
  scrawl(g, { x: 60, y: 84, width: 220, height: 20 }, random);
  g.lineWidth = 3.2;
  for (let i = 1; i < 11; i++) {
    if (i === 6) {
      continue;
    }
    const width = (i % 4 === 1 ? 200 : 340) + random() * 60;
    scrawl(g, { x: 60, y: 92 + i * 46, width, height: 15 }, random);
  }

  // a list, with the first thing on it done
  for (let i = 0; i < 3; i++) {
    g.strokeRect(570, 120 + i * 46, 18, 18);
    const width = 170 + random() * 130;
    scrawl(g, { x: 606, y: 138 + i * 46, width, height: 15 }, random);
  }
  g.strokeStyle = '#b4532f';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(570, 126);
  g.lineTo(580, 138);
  g.lineTo(604, 104);
  g.stroke();

  sketchWing(g);
  return colorTexture(g);
}
