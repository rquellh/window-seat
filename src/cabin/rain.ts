/** Rain or snow on the windows: it clings and trickles on the ground, and streaks back at speed. */
import { CanvasTexture, LinearFilter } from 'three';
import { mod, smoothstep } from '../math.ts';
import { must } from '../must.ts';
import type { SceneState, Weather } from '../types.ts';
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

const FLAKE_SIZE = 96;
const MIDDLE = FLAKE_SIZE / 2;

type Dot = [x: number, y: number, radius: number];

/** Soft dots of snow, blended into one. */
function paintDots(dots: Array<Dot>, strength: number): HTMLCanvasElement {
  const g = createCanvas(FLAKE_SIZE, FLAKE_SIZE);
  for (const [x, y, radius] of dots) {
    g.fillStyle = withStops(g.createRadialGradient(x, y, 0, x, y, radius), [
      [0, `rgba(238,244,255,${strength})`],
      [0.5, `rgba(228,236,252,${strength * 0.62})`],
      [1, 'rgba(220,230,250,0)'],
    ]);
    g.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }
  return g.canvas;
}

/** A downy clump: many small dots, close together and all around. */
function paintClump(seed: number): HTMLCanvasElement {
  const random = createRandom(seed);
  const dots = Array.from({ length: 26 }, (): Dot => {
    const angle = random() * Math.PI * 2;
    const out = Math.sqrt(random()) * 24;
    const radius = 5 + random() * 9;
    return [MIDDLE + Math.cos(angle) * out, MIDDLE + Math.sin(angle) * out, radius];
  });
  return paintDots(dots, 0.3);
}

/** A crystal: six feathered arms, a little out of focus. */
function paintCrystal(feathers: number): HTMLCanvasElement {
  const dots: Array<Dot> = [[MIDDLE, MIDDLE, 9]];
  const add = (angle: number, out: number, turn: number, along: number, radius: number): void => {
    dots.push([
      MIDDLE + Math.cos(angle) * out + Math.cos(angle + turn) * along,
      MIDDLE + Math.sin(angle) * out + Math.sin(angle + turn) * along,
      radius,
    ]);
  };
  for (let arm = 0; arm < 6; arm++) {
    const angle = (arm * Math.PI) / 3;
    for (let out = 3; out < 40; out += 1.6) {
      add(angle, out, 0, 0, 3.6);
    }
    for (let feather = 1; feather <= feathers; feather++) {
      for (let along = 1; along < 13 - feather * 2; along += 1.6) {
        const out = 9 + feather * 8;
        add(angle, out, Math.PI / 3, along, 3);
        add(angle, out, -Math.PI / 3, along, 3);
      }
    }
  }
  return paintDots(dots, 0.2);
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
  sprite: HTMLCanvasElement;
}

/** The picture of the rain, and the painter of it. */
class RainPainting {
  readonly canvas = createCanvas(WIDTH, HEIGHT);
  private readonly drops = createDrops();
  private readonly drop = paintDrop();
  private readonly flakes = [
    paintClump(11),
    paintClump(29),
    paintCrystal(3),
    paintClump(5),
    paintClump(83),
  ];
  private readonly tail = paintTail();

  /** `drift` is how far the wind has blown the drops along. */
  paint(s: SceneState, frame: RainFrame, drift: number): void {
    const { time, reduced } = frame;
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
      if (frame.weather === 'snow' && drop.rank < 0.9) {
        this.paintSnow(drop, s, frame, drift);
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
        sprite: this.drop,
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

  /** A flake lands, clings, and melts to a drop, which slides off. Then another lands elsewhere. */
  private paintSnow(drop: Drop, s: SceneState, { time, reduced }: RainFrame, drift: number): void {
    if (drop.rank > 0.46) {
      return; // fewer than there are raindrops
    }
    const speed = reduced ? 0 : s.speed;
    const smear = smoothstep(0.03, 0.07, speed);
    const period = 12 + drop.rank * 26;
    const age = (reduced ? 0 : time) + drop.phase * 11;
    const life = reduced ? 0.4 : mod(age / period, 1);
    const landed = drop.u + (reduced ? 0 : Math.floor(age / period) * 0.377);
    const melted = drop.rank > 0.38 ? 1 : smoothstep(0.7, 0.84, life);
    const slid = smoothstep(0.84, 1, life) ** 2 * (drop.size > 1.6 ? 0.2 : 0.02);
    const x = mod(landed + drift * (0.25 + drop.size * 0.16), 1) * WIDTH;
    const y = mod(drop.v + slid + drift * 0.05, 1) * HEIGHT;
    const shown = smoothstep(0, 0.05, life) * (1 - smoothstep(0.95, 1, life)) * s.rain;
    const radius = ((1.3 + drop.size * 0.62) * SCALE) / 640;
    const g = this.canvas;
    if (melted < 1 && smear < 1) {
      const reach = radius * 2.7 * (1 - 0.45 * melted);
      const which = Math.floor(drop.phase * 40) % this.flakes.length;
      g.globalAlpha = shown * (1 - melted) * (1 - smear) * 0.92;
      g.translate(x, y);
      g.rotate(drop.phase * 5);
      g.drawImage(must(this.flakes[which]), -reach, -reach, reach * 2, reach * 2);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
    const wet = { x, y, radius: radius * 1.2, trickles: false, sprite: this.drop };
    if (melted > 0 && smear < 1) {
      this.paintStill(wet, shown * melted * (1 - smear));
    }
    if (smear > 0.01) {
      this.paintStreak(wet, speed, s.rain * smear * 0.7, 1 + speed * 24 * smear);
    }
  }

  private paintStill({ x, y, radius, trickles, sprite }: PlacedDrop, strength: number): void {
    const g = this.canvas;
    if (trickles) {
      g.globalAlpha = strength * 0.9 * 0.24;
      g.drawImage(this.tail, x - radius * 0.35, y - SCALE * 0.12, radius * 0.7, SCALE * 0.12);
    }
    const tall = trickles ? 1.4 : 1.1;
    g.globalAlpha = strength * (trickles ? 0.95 : 0.9);
    g.drawImage(sprite, x - radius, y - radius * tall, radius * 2, radius * tall * 2);
  }

  private paintStreak(drop: PlacedDrop, speed: number, strength: number, stretch: number): void {
    const g = this.canvas;
    const { x, y, radius, sprite } = drop;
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
      g.drawImage(sprite, -reach, -radius * 0.5, reach * 2, radius);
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
  weather: Weather;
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
    painting.paint(s, frame, drift);
    texture.needsUpdate = true;
    paintedAt = frame.time;
    paintedRain = s.rain;
  }

  return { update };
}
