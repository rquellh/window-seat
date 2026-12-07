/** Lights on the ground: towns, streets, runways. */
import { AdditiveBlending, BufferGeometry, Float32BufferAttribute, Points } from 'three';
import type { IUniform } from 'three';
import { createMaterial } from './material.ts';
import { MASTS } from './models/atlanta.ts';
import type { Vec3 } from './models/builder.ts';
import { createRandom } from './random.ts';
import { LIGHTS_FRAGMENT, LIGHTS_VERTEX } from './shaders/lights.ts';
import { WORLD_REPEAT } from './uniforms.ts';
import type { Uniforms } from './uniforms.ts';

const WARM: Vec3 = [1, 0.66, 0.3];
const PALE: Vec3 = [1, 0.86, 0.62];
const COOL: Vec3 = [0.82, 0.9, 1];
const BLUE: Vec3 = [0.35, 0.5, 1];
const WHITE: Vec3 = [1, 0.96, 0.86];
const RED: Vec3 = [1, 0.25, 0.2];

/** Meters after which each row of lights repeats along the flight. */
export const STREET_REPEAT = 6000;
export const RUNWAY_REPEAT = 1200;

interface Lamp {
  at: Vec3;
  color: Vec3;
  strength: number;
  size: number;
}

export interface Lights {
  points: Points;
  /** Meters flown, for lights that repeat. */
  shift: IUniform<number>;
  brightness: IUniform<number>;
}

interface LightsOptions {
  /** Meters at which haze has dimmed them by about two thirds. */
  far: number;
  /** Meters after which they repeat; 0 if they do not. */
  repeat?: number;
}

export function createLights(
  uniforms: Uniforms,
  lamps: Array<Lamp>,
  { far, repeat = 0 }: LightsOptions,
): Lights {
  const lights = lamps.flatMap(({ color, strength }) => [...color, strength]);
  const spacings = lamps.flatMap(({ size }) => [repeat, size]);
  const positions = lamps.flatMap(({ at }) => at);
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('aLight', new Float32BufferAttribute(lights, 4))
    .setAttribute('aSpacing', new Float32BufferAttribute(spacings, 2));
  const shift = { value: 0 };
  const brightness = { value: 1 };
  const material = createMaterial(
    uniforms,
    { vertexShader: LIGHTS_VERTEX, fragmentShader: LIGHTS_FRAGMENT },
    {
      uniforms: { ...uniforms, uShift: shift, uBrightness: brightness, uFar: { value: far } },
      transparent: true,
      blending: AdditiveBlending,
      depthTest: true,
    },
  );
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 5;
  return { points, shift, brightness };
}

/** One town's lights: half scattered, half along two roads. */
function townLamps(random: () => number): Array<Lamp> {
  const centerX = random() * WORLD_REPEAT;
  const centerZ = 2200 + random() ** 1.1 * 22_000;
  const spread = 200 + random() * 700;
  const count = Math.floor(25 + random() * 95);
  const turn = random() * 3.14;
  const lamps: Array<Lamp> = [];
  for (let i = 0; i < count; i++) {
    const out = random() ** 1.6 * spread;
    const angle = random() * 6.28;
    const x = Math.cos(angle) * out;
    let z = Math.sin(angle) * out * 0.7;
    if (i % 4 === 1) {
      z = 0;
    }
    if (i % 4 === 3) {
      z = x * 0.3;
    }
    const at: Vec3 = [
      centerX + x * Math.cos(turn) - z * Math.sin(turn),
      2,
      centerZ + x * Math.sin(turn) + z * Math.cos(turn),
    ];
    const other = (): Vec3 => (random() < 0.6 ? PALE : COOL);
    const color = random() < 0.75 ? WARM : other();
    lamps.push({ at, color, strength: 0.16 + random() * 0.34, size: 5 + random() * 5 });
  }
  return lamps;
}

export function townLights(): Array<Lamp> {
  const random = createRandom(99);
  return Array.from({ length: 80 }, () => townLamps(random)).flat();
}

/** Twenty small clusters nearby. */
export function streetLights(): Array<Lamp> {
  const random = createRandom(55);
  return Array.from({ length: 260 }, (_, i): Lamp => {
    const cluster = i % 20;
    const clusterX = (cluster * 777) % STREET_REPEAT;
    const clusterZ = 420 + ((cluster * 331) % 2600);
    return {
      at: [clusterX + random() * 260, 4, clusterZ + random() * 120],
      color: random() < 0.7 ? WARM : COOL,
      strength: 0.5 + random() * 0.5,
      size: 0.9 + random(),
    };
  });
}

export function runwayLights(): Array<Lamp> {
  const lamps: Array<Lamp> = [];
  for (let x = 0; x < RUNWAY_REPEAT; x += 50) {
    lamps.push({ at: [x, 0.5, 26], color: WHITE, strength: 1, size: 0.34 });
  }
  for (let x = 0; x < RUNWAY_REPEAT; x += 30) {
    lamps.push(
      { at: [x, 0.4, 51], color: BLUE, strength: 0.9, size: 0.26 },
      { at: [x + 12, 0.4, 93], color: BLUE, strength: 0.7, size: 0.24 },
    );
  }
  return lamps;
}

/** Along the river at Savannah. */
export function waterfrontLights(): Array<Lamp> {
  const random = createRandom(12);
  return Array.from({ length: 180 }, (_, i): Lamp => ({
    at: [-1500 + i * 18 + random() * 8, 5 + random() * 2, -34],
    color: random() < 0.8 ? WARM : PALE,
    strength: 0.9,
    size: 2.6,
  }));
}

/** At the gate in Atlanta. */
export function rampLights(): Array<Lamp> {
  const masts = MASTS.map((x): Lamp => ({
    at: [x, 19.3, 91],
    color: [1, 0.9, 0.7],
    strength: 0.85,
    size: 3.2,
  }));
  const terminal = Array.from({ length: 20 }, (_, i): Lamp => ({
    at: [-60 + i * 12, 4.6, 94],
    color: WARM,
    strength: 0.5,
    size: 0.6,
  }));
  return [
    ...masts,
    ...terminal,
    { at: [20.9, 2.2, 27], color: [1, 0.6, 0.2], strength: 0.9, size: 0.5 },
    { at: [99, 53, 190], color: RED, strength: 0.8, size: 0.9 },
    { at: [17, 12.4, 50], color: RED, strength: 0.6, size: 0.4 },
  ];
}

/** At the terminal in Savannah. */
export function savannahLights(): Array<Lamp> {
  const front = Array.from({ length: 6 }, (_, i): Lamp => ({
    at: [-24 + i * 9.5, 4, -9],
    color: [1, 0.8, 0.45],
    strength: 0.3,
    size: 4,
  }));
  return [
    ...front,
    { at: [-58, 6, 2], color: PALE, strength: 0.9, size: 0.7 },
    { at: [48, 6, 6], color: PALE, strength: 0.9, size: 0.7 },
  ];
}
