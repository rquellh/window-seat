/** Rain on the windows: drops that cling and trickle on the ground, and streak back at speed. */
import { CanvasTexture, LinearFilter } from 'three';
import { mod, smoothstep } from '../math.ts';
import type { SceneState } from '../types.ts';
import { createCanvas, createRandom, withStops } from './canvas.ts';
import type { Kit } from './kit.ts';
import { PANE_Z, WINDOW, WINDOW_XS } from './layout.ts';
import { addMesh, facingPlane } from './shapes.ts';

const WIDTH = 768;
const HEIGHT = 1024;
/** Height the sizes below are measured against. */
const SCALE = HEIGHT / 1.06;

interface Drop {
  u: number;
  v: number;
  size: number;
  /** Low ranks show in the lightest rain; the highest ones trickle down. */
  rank: number;
  phase: number;
}

function createDrops(): Array<Drop> {
  const random = createRandom(3);
  return Array.from({ length: 250 }, () => ({
    u: random(),
    v: random(),
    size: 0.9 + random() ** 2.6 * 4.2,
    rank: random(),
    phase: random() * 9,
  }));
}

/** One drop: dark at the rim and top, with the bright sky upside down at the bottom, and a glint. */
function paintDrop(): HTMLCanvasElement {
  const g = createCanvas(128, 128);
  g.scale(128 / 48, 128 / 48);

  function disc(radius: number, fill: CanvasGradient | string, x = 24, y = 24): void {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, radius, 0, 7);
    g.fill();
  }

  g.fillStyle = withStops(g.createRadialGradient(24, 24, 2, 24, 24, 22), [
    [0, 'rgba(150,145,138,.18)'],
    [0.7, 'rgba(60,60,66,.32)'],
    [0.93, 'rgba(26,28,34,.58)'],
    [1, 'rgba(26,28,34,0)'],
  ]);
  g.fillRect(0, 0, 48, 48);
  disc(
    20,
    withStops(g.createLinearGradient(0, 4, 0, 26), [
      [0, 'rgba(20,22,30,.42)'],
      [1, 'rgba(20,22,30,0)'],
    ]),
  );
  disc(
    20,
    withStops(g.createRadialGradient(24, 36, 1, 24, 32, 15), [
      [0, 'rgba(255,240,214,.95)'],
      [0.5, 'rgba(248,222,180,.45)'],
      [1, 'rgba(248,222,180,0)'],
    ]),
  );
  disc(2.4, 'rgba(255,255,255,.88)', 18, 14);
  return g.canvas;
}

/** The wet track above a drop that trickles. */
function paintTail(): HTMLCanvasElement {
  const g = createCanvas(8, 128);
  g.fillStyle = withStops(g.createLinearGradient(0, 0, 0, 128), [
    [0, 'rgba(255,244,220,0)'],
    [1, 'rgba(255,244,220,.8)'],
  ]);
  g.fillRect(0, 0, 8, 128);
  return g.canvas;
}

/** A drop at one moment, in canvas pixels. */
interface PlacedDrop {
  x: number;
  y: number;
  radius: number;
  trickles: boolean;
}

/** The picture of the rain, and the painter of it. */
class RainPainting {
  readonly canvas = createCanvas(WIDTH, HEIGHT);
  private readonly drops = createDrops();
  private readonly drop = paintDrop();
  private readonly tail = paintTail();

  /** `drift` is how far the wind has blown the drops along. */
  paint(s: SceneState, time: number, drift: number, reduced: boolean): void {
    const g = this.canvas;
    const speed = reduced ? 0 : s.speed;
    const smear = smoothstep(0.03, 0.07, speed);
    const still = 1 - smear;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, WIDTH, HEIGHT);
    for (const drop of this.drops) {
      if (drop.rank * 1.02 > s.rain * 1.6) {
        continue;
      }
      const trickles = drop.rank > 0.86;
      const rate = trickles && !reduced ? 0.03 + drop.rank * 0.03 : 0;
      const fall = time * rate * (1 - Math.min(1, speed * 4));
      const wobble = trickles ? Math.sin(drop.v * 40 + time * 0.9 + drop.phase) * 0.006 : 0;
      const placed = {
        x: mod(drop.u + drift * (0.25 + drop.size * 0.16) + wobble, 1) * WIDTH,
        y: mod(drop.v + fall + drift * 0.05, 1) * HEIGHT,
        radius: ((drop.size * SCALE) / 640) * 1.9,
        trickles,
      };
      if (still > 0.01) {
        this.paintStill(placed, s.rain * still);
      }
      if (smear > 0.01) {
        this.paintStreak(placed, speed, s.rain * smear, 1 + speed * 24 * smear);
      }
    }
    g.globalAlpha = 1;
  }

  private paintStill({ x, y, radius, trickles }: PlacedDrop, strength: number): void {
    const g = this.canvas;
    if (trickles) {
      g.globalAlpha = strength * 0.9 * 0.24;
      g.drawImage(this.tail, x - radius * 0.35, y - SCALE * 0.12, radius * 0.7, SCALE * 0.12);
    }
    const tall = trickles ? 1.4 : 1.1;
    g.globalAlpha = strength * (trickles ? 0.95 : 0.9);
    g.drawImage(this.drop, x - radius, y - radius * tall, radius * 2, radius * tall * 2);
  }

  private paintStreak(drop: PlacedDrop, speed: number, strength: number, stretch: number): void {
    const g = this.canvas;
    const { x, y, radius } = drop;
    const reach = radius * stretch;
    const angle = 0.35 * (1 - Math.min(1, speed * 3));
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    g.globalAlpha = strength * (speed > 0.12 ? 0.42 : 0.9 - 0.48 * smoothstep(0.06, 0.12, speed));
    // Again a canvas to the left, for a streak that runs off the right edge.
    for (const left of [x, x - WIDTH]) {
      if (left + reach * 2 < 0) {
        continue;
      }
      g.setTransform(cos, sin, -sin, cos, left, y);
      g.drawImage(this.drop, -reach, -radius * 0.5, reach * 2, radius);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
  }
}

export interface RainFrame {
  time: number;
  dt: number;
  reduced: boolean;
  /** Whether the flight has just jumped to this moment. */
  jumped: boolean;
}

export interface Rain {
  update(s: SceneState, frame: RainFrame): void;
}

/** Seconds between paintings: about 30 a second is enough. */
const REPAINT = 0.03;

export function createRain(kit: Kit): Rain {
  const painting = new RainPainting();
  const texture = new CanvasTexture(painting.canvas.canvas);
  texture.generateMipmaps = false;
  texture.minFilter = LinearFilter;
  texture.premultiplyAlpha = true;

  function addRain(x: number, main: string) {
    const material = kit.overlay({
      uniforms: { uMap: { value: texture } },
      declare: 'uniform sampler2D uMap;',
      main,
    });
    const plane = facingPlane(WINDOW.w * 1.03, WINDOW.h * 1.03);
    const mesh = addMesh(kit.scene, plane, material, [x, WINDOW.y, PANE_Z - 0.003]);
    mesh.renderOrder = 2;
    return mesh;
  }

  const own = addRain(WINDOW_XS[0], 'gl_FragColor = texture2D(uMap, vU);');
  // The next window has the same rain, mirrored and shifted so that it does not look it.
  const next = addRain(
    WINDOW_XS[1],
    'gl_FragColor = texture2D(uMap, vec2(1. - vU.x, fract(vU.y + .5)));',
  );

  let drift = 0;
  let paintedAt = -9;
  let paintedRain = -1;

  function isDue(rain: number, { time, reduced, jumped }: RainFrame): boolean {
    if (jumped) {
      return true;
    }
    if (reduced) {
      return Math.abs(rain - paintedRain) > 0.02;
    }
    return time - paintedAt > REPAINT || time < paintedAt;
  }

  function update(s: SceneState, frame: RainFrame): void {
    const raining = s.rain > 0.01;
    own.visible = raining && s.shade < 0.995;
    next.visible = raining;
    if (frame.jumped) {
      drift = s.t * 0.02;
    } else if (!frame.reduced) {
      drift += frame.dt * s.speed ** 2 * 3.2;
    }
    if (!raining || !isDue(s.rain, frame)) {
      return;
    }
    painting.paint(s, frame.time, drift, frame.reduced);
    texture.needsUpdate = true;
    paintedAt = frame.time;
    paintedRain = s.rain;
  }

  return { update };
}
