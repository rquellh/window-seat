import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
} from 'three';
import type { ShaderMaterial } from 'three';
import { mix, smoothstep } from '../math.ts';
import type { Phase } from '../types.ts';
import { PART, chordOf, sectionAt, skinHeight } from './airfoil.ts';
import type { Section } from './airfoil.ts';
import { buildWell, createFairing, createFlap, createSpoiler } from './flaps.ts';
import type { Mover } from './flaps.ts';
import type { Framing } from './framing.ts';
import { createMaterial } from './material.ts';
import type { Moment } from './moment.ts';
import { NAV_FRAGMENT, NAV_VERTEX } from './shaders/lights.ts';
import { WING_FRAGMENT, WING_VERTEX } from './shaders/wing.ts';
import { WINGTIP_Z } from './uniforms.ts';
import type { Uniforms } from './uniforms.ts';

/** One ring of points around the wing. */
interface Ring extends Section {
  span: number;
  part: number;
  /** Which way is up from the skin: y, then z. */
  up: [y: number, z: number];
  thickness: number;
}

function mainRings(): Array<Ring> {
  const count = 46;
  return Array.from({ length: count + 1 }, (_, i): Ring => {
    const span = i / count;
    return { ...sectionAt(span), span, part: PART.skin, up: [1, 0], thickness: 1 };
  });
}

/** Curves up out of the tip. */
function wingletRings(): Array<Ring> {
  const count = 22;
  const step = 1.65 / count;
  const tip = sectionAt(1);
  const rings: Array<Ring> = [];
  let { front, y, z } = tip;
  for (let i = 1; i <= count; i++) {
    const k = i / count;
    const angle = smoothstep(0, 0.42, k) * 1.36;
    y += Math.sin(angle) * step;
    z += Math.cos(angle) * step;
    front -= step * (0.3 + 0.4 * k);
    rings.push({
      front,
      back: front - chordOf(tip) * (1 - 0.72 * k),
      y,
      z,
      span: 1 + k * 0.18,
      part: i < 4 ? PART.skin : PART.winglet,
      up: [Math.cos(angle), -Math.sin(angle)],
      thickness: 1 - 0.2 * k,
    });
  }
  return rings;
}

function buildSkin(): BufferGeometry {
  const across = 22;
  const around = across * 2;
  const rings = [...mainRings(), ...wingletRings()];
  const positions: Array<number> = [];
  const charts: Array<number> = [];
  const parts: Array<number> = [];
  for (const ring of rings) {
    const chord = chordOf(ring);
    for (let j = 0; j < around; j++) {
      // over the top from back to front, then under from front to back
      const upper = j < across;
      const even = upper ? 1 - j / (across - 1) : (j - across) / (across - 1);
      const c = even * even * (3 - 2 * even) * 0.5 + even * 0.5;
      const height = skinHeight(c, upper) * chord * 0.62 * ring.thickness;
      const [upY, upZ] = ring.up;
      positions.push(ring.front - c * chord, ring.y + height * upY, ring.z + height * upZ);
      charts.push(ring.span, c);
      parts.push(ring.part);
    }
  }
  const index: Array<number> = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let j = 0; j < around - 1; j++) {
      const a = i * around + j;
      const b = a + around;
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('aChart', new Float32BufferAttribute(charts, 2))
    .setAttribute('aPart', new Float32BufferAttribute(parts, 1));
  geometry.setIndex(index.reverse()); // reversed, the skin faces out
  geometry.computeVertexNormals();
  return geometry;
}

/** How far out the flaps are. */
function flapsAt(phase: Phase, k: number): number {
  switch (phase) {
    case 'taxi':
      return 0.35 * smoothstep(0.2, 0.8, k);
    case 'roll':
      return 0.35;
    case 'cloud':
      return 0.35 * (1 - smoothstep(0, 0.4, k));
    case 'final':
      return smoothstep(0.02, 0.5, k);
    case 'rollout':
      return 1;
    default:
      return 0;
  }
}

/** How far up the spoilers are. */
function spoilersAt(phase: Phase, k: number): number {
  return phase === 'rollout' ? smoothstep(0, 0.06, k) * (1 - smoothstep(0.75, 0.95, k)) : 0;
}

/** From the root (0) to the tip (1). */
const FLAPS: Array<[from: number, to: number]> = [
  [0.1, 0.5385],
  [0.5415, 0.8],
];
const FAIRINGS = [0.28, 0.46, 0.615, 0.755];
/** Between the wing's panel lines. */
const SPOILERS = Array.from({ length: 6 }, (_, i): [from: number, to: number] => [
  (7 + i) / 18 + 0.002,
  (8 + i) / 18 - 0.002,
]);

export class Wing {
  readonly group = new Group();
  readonly #uniforms: Uniforms;
  readonly #material: ShaderMaterial;
  readonly #flaps: Array<Mover>;
  readonly #fairings: Array<Mover>;
  readonly #spoilers: Array<Mover>;
  readonly #flapGroup = new Group();
  readonly #spoilerGroup = new Group();
  /** How far out the flaps and spoilers are now. */
  #flapsOut = 0;
  #spoilersOut = 0;

  constructor(uniforms: Uniforms) {
    this.#uniforms = uniforms;
    this.#material = createMaterial(
      uniforms,
      { vertexShader: WING_VERTEX, fragmentShader: WING_FRAGMENT },
      { depthTest: true, depthWrite: true, side: DoubleSide },
    );
    this.group.add(this.#flapGroup, this.#spoilerGroup);
    this.#addMesh(buildSkin(), this.group);
    this.#flaps = FLAPS.map(([from, to]) => createFlap(from, to));
    this.#fairings = FAIRINGS.map((span) => createFairing(span));
    this.#spoilers = SPOILERS.map(([from, to]) => createSpoiler(from, to));
    for (const { geometry } of this.#flaps) {
      this.#addMesh(geometry, this.#flapGroup);
    }
    for (const { geometry } of this.#fairings) {
      this.#addMesh(geometry, this.group);
    }
    for (const { geometry } of this.#spoilers) {
      this.#addMesh(geometry, this.#spoilerGroup);
    }
    for (const [from, to] of SPOILERS) {
      this.#addMesh(buildWell(from, to), this.#spoilerGroup);
    }
    this.#addNavLight();
  }

  /** Puts the tip just left of the middle of your window. */
  frame({ azimuthLeft, azimuthRight }: Framing): void {
    this.group.position.x = WINGTIP_Z / Math.tan(mix(azimuthLeft, azimuthRight, 0.45)) - 0.6;
    this.group.updateMatrixWorld();
  }

  update({ phase, k, alt, sun, time, turb, wet }: Moment): void {
    const sway = alt > 100 ? 0.02 * Math.sin(time * 1.1) : 0;
    const shake = turb * (0.1 * Math.sin(time * 5.6) + 0.06 * Math.sin(time * 9.1 + 1));
    const flex = 0.12 * smoothstep(0, 600, alt) + sway + shake;
    this.#uniforms.uFlex.value = flex;

    this.#moveFlaps(flapsAt(phase, k));
    this.#moveSpoilers(spoilersAt(phase, k));

    const tip = sectionAt(1);
    const tipX = this.group.position.x + tip.front;
    this.#uniforms.uNav.value.set(tipX - 0.05, tip.y + flex + 0.03, WINGTIP_Z + 0.12);
    this.#uniforms.uNavLight.value = wet ? 0.7 : mix(0.5, 1, smoothstep(0.3, 0.8, sun));
  }

  #addMesh(geometry: BufferGeometry, parent: Group): void {
    const mesh = new Mesh(geometry, this.#material);
    mesh.frustumCulled = false;
    parent.add(mesh);
  }

  #moveFlaps(out: number): void {
    this.#flapGroup.visible = out > 0.002;
    if (out === this.#flapsOut) {
      return;
    }
    this.#flapsOut = out;
    for (const { shape } of [...this.#flaps, ...this.#fairings]) {
      shape(out);
    }
  }

  #moveSpoilers(out: number): void {
    this.#spoilerGroup.visible = out > 0.002;
    if (out === this.#spoilersOut) {
      return;
    }
    this.#spoilersOut = out;
    for (const { shape } of this.#spoilers) {
      shape(out);
    }
  }

  #addNavLight(): void {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute([0, 0, 0], 3));
    const material = createMaterial(
      this.#uniforms,
      { vertexShader: NAV_VERTEX, fragmentShader: NAV_FRAGMENT },
      { transparent: true, blending: AdditiveBlending },
    );
    const light = new Points(geometry, material);
    light.frustumCulled = false;
    light.renderOrder = 20;
    this.group.add(light);
  }
}
