/** What hangs in the night sky: the northern lights and the stars. And the snow that falls from it. */
import {
  AddEquation,
  AdditiveBlending,
  BufferGeometry,
  CustomBlending,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcColorFactor,
  PlaneGeometry,
  Points,
  Vector2,
  ZeroFactor,
} from 'three';
import { createMaterial } from '../../material.ts';
import { createRandom } from '../../random.ts';
import { AURORA_FRAGMENT, AURORA_VERTEX } from './shaders/aurora.ts';
import { SNOW_FRAGMENT, SNOW_VERTEX } from './shaders/snow.ts';
import { STARS_FRAGMENT, STARS_VERTEX } from './shaders/stars.ts';
import type { TromsoUniforms } from './uniforms.ts';

/** A curtain of light, in degrees. */
interface Curtain {
  /** The line of its hem, as [from forward, above the horizon]. */
  from: [number, number];
  by: [number, number];
  to: [number, number];
  fold: number;
  seed: number;
  tall: number;
  gain: number;
}

const CURTAINS: Array<Curtain> = [
  // far off, low along the horizon
  { from: [100, 1], by: [66, 4.5], to: [22, 1.5], fold: 3, seed: 4, tall: 10, gain: 0.7 },
  // the great one, from the horizon on the right to high over the wing
  { from: [98, -1], by: [70, 2], to: [44, 13], fold: 4.6, seed: -1, tall: 20, gain: 4.6 },
  // close by, high up
  { from: [98, 11], by: [74, 9], to: [44, 14], fold: 4, seed: 7.7, tall: 16, gain: 0.5 },
];

const SHEETS = 7;
const STEPS = 240;

/** Vertices as [along, up, sheet]: see AURORA_VERTEX. */
function buildCurtain(): BufferGeometry {
  const positions: Array<number> = [];
  for (let n = 0; n < SHEETS; n++) {
    const sheet = (n / (SHEETS - 1)) * 2 - 1;
    for (let i = 0; i < STEPS; i++) {
      const a = i / STEPS;
      const b = (i + 1) / STEPS;
      positions.push(a, 0, sheet, b, 0, sheet, b, 1, sheet, a, 0, sheet, b, 1, sheet, a, 1, sheet);
    }
  }
  return new BufferGeometry().setAttribute('position', new Float32BufferAttribute(positions, 3));
}

export function createAurora(uniforms: TromsoUniforms): Array<Mesh> {
  const geometry = buildCurtain();
  return CURTAINS.map(({ from, by, to, fold, seed, tall, gain }, i) => {
    const material = createMaterial(
      uniforms,
      { vertexShader: AURORA_VERTEX, fragmentShader: AURORA_FRAGMENT },
      {
        uniforms: {
          ...uniforms,
          uFrom: { value: new Vector2(...from) },
          uBy: { value: new Vector2(...by) },
          uTo: { value: new Vector2(...to) },
          uFold: { value: fold },
          uSeed: { value: seed },
          uTall: { value: tall },
          uGain: { value: gain / SHEETS },
        },
        depthTest: true,
        transparent: true,
        side: DoubleSide,
        // each adds light, but never past white; alpha is left as it was
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcColorFactor,
        blendSrcAlpha: ZeroFactor,
        blendDstAlpha: OneFactor,
      },
    );
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2 + i * 0.1;
    return mesh;
  });
}

const STAR_COLORS = [
  [0.78, 0.86, 1],
  [1, 1, 1],
  [1, 0.93, 0.82],
  [0.7, 0.82, 1],
];

export function createStars(uniforms: TromsoUniforms): Points {
  const random = createRandom(77);
  const positions: Array<number> = [];
  const stars: Array<number> = [];
  const sizes: Array<number> = [];
  for (let i = 0; i < 2600; i++) {
    const azimuth = (5 + random() * 110) * (Math.PI / 180);
    const high = random() * 0.62;
    const flat = Math.sqrt(1 - high * high);
    positions.push(Math.cos(azimuth) * flat, high, Math.sin(azimuth) * flat);
    const bright = random() ** 5;
    stars.push(...(STAR_COLORS[i % 4] ?? [1, 1, 1]), 0.28 + 0.72 * bright);
    sizes.push(1.9 + 2.6 * bright + random() * 0.4);
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('aStar', new Float32BufferAttribute(stars, 4))
    .setAttribute('aSize', new Float32BufferAttribute(sizes, 1));
  const material = createMaterial(
    uniforms,
    { vertexShader: STARS_VERTEX, fragmentShader: STARS_FRAGMENT },
    { transparent: true, blending: AdditiveBlending, depthTest: true },
  );
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 1;
  return points;
}

/** Flakes close enough to see one by one. */
export function createSnow(uniforms: TromsoUniforms): Mesh {
  const count = 2200;
  const random = createRandom(51);
  const geometry = new InstancedBufferGeometry();
  const plane = new PlaneGeometry(2, 2);
  geometry.setIndex(plane.index);
  geometry.setAttribute('position', plane.getAttribute('position'));
  const flakes = Float32Array.from({ length: count * 4 }, () => random());
  geometry.setAttribute('aFlake', new InstancedBufferAttribute(flakes, 4));
  geometry.instanceCount = count;
  const material = createMaterial(
    uniforms,
    { vertexShader: SNOW_VERTEX, fragmentShader: SNOW_FRAGMENT },
    { transparent: true, depthTest: true, side: DoubleSide },
  );
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 8;
  return mesh;
}
