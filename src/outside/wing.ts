import {
  AdditiveBlending,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  Points,
  SphereGeometry,
} from 'three';
import type { ShaderMaterial } from 'three';
import { mix, smoothstep } from '../math.ts';
/** The wing. In its own space x is forward, y up and z out; the tip's trailing edge is at x = 0. */
import { must } from '../must.ts';
import type { Phase } from '../types.ts';
import type { Framing } from './framing.ts';
import { createMaterial } from './material.ts';
import { flatGeometry, quad } from './models/builder.ts';
import type { Vec3 } from './models/builder.ts';
import type { Moment } from './moment.ts';
import { NAV_FRAGMENT, NAV_VERTEX } from './shaders/lights.ts';
import { WING_FRAGMENT, WING_VERTEX } from './shaders/wing.ts';
import { WINGTIP_Z } from './uniforms.ts';
import type { Uniforms } from './uniforms.ts';

const ROOT_Z = 0.9;

/** Parts of the wing; the wing shader reads these numbers. */
const PART = { skin: 0, panel: 1, fairing: 2, winglet: 3 };

interface Section {
  front: number;
  back: number;
  y: number;
  z: number;
}

/** The wing at a place along it: 0 is the root, 1 the tip. */
function sectionAt(span: number): Section {
  const z = mix(ROOT_Z, WINGTIP_Z, span);
  const fromTip = WINGTIP_Z - z;
  return {
    front: 1.4 + fromTip * 0.5,
    back: fromTip * 0.06 + Math.max(0, 0.42 - span) * 0.4,
    y: -2.75 + (z - ROOT_Z) * 0.112 + span * span * 0.2,
    z,
  };
}

const chordOf = ({ front, back }: Section): number => front - back;

/** The height of the skin above (or below) the middle: 0 is the front edge, 1 the back. */
function skinHeight(c: number, upper: boolean): number {
  const thickness =
    0.5 *
    (0.2969 * Math.sqrt(c) -
      0.126 * c -
      0.3516 * c * c +
      0.2843 * c * c * c -
      0.1036 * c * c * c * c);
  return upper ? thickness * 1.25 : -thickness * 0.75;
}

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

function labelPart(geometry: BufferGeometry, part: number): BufferGeometry {
  const { count } = geometry.getAttribute('position');
  return geometry
    .setAttribute('aPart', new Float32BufferAttribute(new Float32Array(count).fill(part), 1))
    .setAttribute('aChart', new Float32BufferAttribute(new Float32Array(count * 2), 2));
}

/** A four-cornered panel, its thickness below it. */
function buildPanel(top: [Vec3, Vec3, Vec3, Vec3], thickness: number): BufferGeometry {
  const bottom = top.map(([x, y, z]): Vec3 => [x, y - thickness, z]);
  const positions = [
    ...quad(...top),
    ...quad(must(bottom[3]), must(bottom[2]), must(bottom[1]), must(bottom[0])),
  ];
  for (let i = 0; i < 4; i++) {
    const next = (i + 1) % 4;
    positions.push(...quad(must(top[i]), must(bottom[i]), must(bottom[next]), must(top[next])));
  }
  const geometry = flatGeometry(positions);
  const normal = geometry.getAttribute('normal');
  if (normal.getY(0) < 0) {
    for (let i = 0; i < normal.count; i++) {
      normal.setXYZ(i, -normal.getX(i), -normal.getY(i), -normal.getZ(i));
    }
  }
  return labelPart(geometry, PART.panel);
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

interface Flap {
  hinge: Group;
  /** Where it is when pulled in. */
  x: number;
  y: number;
}

/** How far forward a section reaches, a share of the way up from its back edge. */
const ahead = (section: Section, share: number): number => section.back + chordOf(section) * share;

/** The height of a section's top skin where the spoilers are. */
const skinY = (section: Section): number =>
  section.y + skinHeight(0.62, true) * chordOf(section) * 0.62;

export class Wing {
  readonly group = new Group();
  readonly #uniforms: Uniforms;
  readonly #material: ShaderMaterial;
  readonly #flaps: Array<Flap>;
  readonly #spoilers: Array<Group>;

  constructor(uniforms: Uniforms) {
    this.#uniforms = uniforms;
    this.#material = createMaterial(
      uniforms,
      { vertexShader: WING_VERTEX, fragmentShader: WING_FRAGMENT },
      { depthTest: true, depthWrite: true, side: DoubleSide },
    );
    this.#addMesh(buildSkin(), this.group);
    this.#flaps = [this.#addFlap(0.3, 0.52), this.#addFlap(0.535, 0.76)];
    this.#spoilers = [0, 1, 2, 3].map((i) => this.#addSpoiler(0.4 + i * 0.085));
    for (const [i, span] of [0.4, 0.575, 0.74, 0.86].entries()) {
      this.#addFairing(span, i);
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

    const out = flapsAt(phase, k);
    for (const { hinge, x, y } of this.#flaps) {
      hinge.rotation.z = out * 0.62;
      hinge.position.x = x - out * 0.3;
      hinge.position.y = y - out * 0.12;
    }
    const up = phase === 'rollout' ? smoothstep(0, 0.06, k) * (1 - smoothstep(0.75, 0.95, k)) : 0;
    for (const spoiler of this.#spoilers) {
      spoiler.rotation.z = up * 0.85;
      spoiler.visible = up > 0.01;
    }

    const tip = sectionAt(1);
    const tipX = this.group.position.x + tip.front;
    this.#uniforms.uNav.value.set(tipX - 0.05, tip.y + flex + 0.03, WINGTIP_Z + 0.12);
    this.#uniforms.uNavLight.value = wet ? 0.7 : mix(0.5, 1, smoothstep(0.3, 0.8, sun));
  }

  #addMesh(geometry: BufferGeometry, parent: Group): Mesh {
    const mesh = new Mesh(geometry, this.#material);
    mesh.frustumCulled = false;
    parent.add(mesh);
    return mesh;
  }

  /** A hinged panel lying under the trailing edge. */
  #addFlap(from: number, to: number): Flap {
    const inner = sectionAt(from);
    const outer = sectionAt(to);
    const innerDepth = chordOf(inner) * 0.24;
    const outerDepth = chordOf(outer) * 0.24;
    const x = inner.back + innerDepth * 0.55;
    const rise = outer.y - inner.y;
    const width = outer.z - inner.z;
    const hinge = new Group();
    hinge.position.set(x, inner.y, inner.z);
    const panel = buildPanel(
      [
        [innerDepth * 0.45, 0.015, 0],
        [outer.back + outerDepth - x, rise + 0.015, width],
        [outer.back - x - 0.02, rise, width],
        [-innerDepth * 0.55 - 0.02, 0, 0],
      ],
      0.05,
    );
    this.#addMesh(panel, hinge);
    this.group.add(hinge);
    return { hinge, x, y: inner.y };
  }

  /** A panel that stands up on top of the wing after landing. */
  #addSpoiler(from: number): Group {
    const inner = sectionAt(from);
    const outer = sectionAt(from + 0.076);
    const x = ahead(inner, 0.4);
    const rise = skinY(outer) - skinY(inner);
    const width = outer.z - inner.z;
    const hinge = new Group();
    hinge.position.set(x, skinY(inner) + 0.005, inner.z);
    const panel = buildPanel(
      [
        [0, 0, 0],
        [ahead(outer, 0.4) - x, rise, width],
        [ahead(outer, 0.25) - x, rise - 0.03, width],
        [ahead(inner, 0.25) - x, -0.03, 0],
      ],
      0.02,
    );
    this.#addMesh(panel, hinge);
    this.group.add(hinge);
    return hinge;
  }

  /** The long bumps under the wing that cover the flaps' tracks. */
  #addFairing(span: number, i: number): void {
    const section = sectionAt(span);
    const length = 1.5 - i * 0.2;
    const geometry = new SphereGeometry(1, 18, 12);
    geometry.scale(length * 0.5, 0.115 * (1 - (0.2 * i) / 3), 0.09);
    geometry.computeVertexNormals();
    const mesh = this.#addMesh(labelPart(geometry, PART.fairing), this.group);
    const x = section.back + chordOf(section) * 0.1 - 0.08;
    mesh.position.set(x, section.y - 0.13, section.z);
    mesh.rotation.z = 0.09;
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
