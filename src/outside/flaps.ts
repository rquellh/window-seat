/**
 * The parts of the wing that move. A flap slides out from under the trailing edge: whichever place on its top is right
 * below the edge stays in touch with it, so nothing shows between the two.
 */
import type { BufferGeometry } from 'three';
import { clamp, mix, smoothstep } from '../math.ts';
import { must } from '../must.ts';
import { PART, chordOf, sectionAt, skinHeight, skinPoint } from './airfoil.ts';
import type { Section } from './airfoil.ts';
import { loft, reshape } from './loft.ts';
import type { LoftPoint, Outline } from './loft.ts';
import type { Vec2 } from './models/builder.ts';

const RADIANS = Math.PI / 180;

/** How long a flap is, as a share of the wing's chord. */
const FLAP_DEPTH = 0.26;
/** How much of a flap comes out. */
const FLAP_REACH = 0.8;
/** How far under the trailing edge a flap passes, in meters. */
const SLOT = 0.012;
/** How a flap slopes where it passes under the edge, in radians. */
const SLOPE = 4 * RADIANS;

/** How far a flap's top has curved down on the way forward from its back edge; 1 is its nose. */
function curl(s: number): number {
  return (38 * Math.max(0, (s - 0.1) / 0.7) ** 1.5 + 40 * smoothstep(0.82, 1, s)) * RADIANS;
}

const STEPS = 28;

/** A flap's top, as a share of its length: forward, then up from its back edge. */
const TOP: Array<Vec2> = [[0, 0]];
for (let i = 0; i < STEPS; i++) {
  const [x, y] = must(TOP[i]);
  const angle = curl((i + 0.5) / STEPS);
  TOP.push([x + Math.cos(angle) / STEPS, y - Math.sin(angle) / STEPS]);
}

function topAt(s: number): Vec2 {
  const i = Math.min(STEPS - 1, Math.floor(clamp(s) * STEPS));
  const k = clamp(s) * STEPS - i;
  const [ax, ay] = must(TOP[i]);
  const [bx, by] = must(TOP[i + 1]);
  return [mix(ax, bx, k), mix(ay, by, k)];
}

function rotate([x, y]: Vec2, angle: number): Vec2 {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return [x * cos - y * sin, x * sin + y * cos];
}

/** Where a point of a flap gets to: forward and up from the wing's edge. All are shares of the flap's length. */
function slide([x, y]: Vec2, out: number): Vec2 {
  const reach = out * FLAP_REACH;
  const [edgeX, edgeY] = topAt(reach);
  return rotate([x - edgeX, y - edgeY], curl(reach) + SLOPE);
}

const depthOf = (section: Section): number => chordOf(section) * FLAP_DEPTH;

function flapOutline(span: number, out: number): Outline {
  const section = sectionAt(span);
  const depth = depthOf(section);
  const [noseX, noseY] = must(TOP.at(-1));
  const under = Array.from({ length: 7 }, (_, i): Vec2 => {
    const k = i / 6;
    return [noseX * (1 - k), mix(noseY, -0.006, k) - 0.03 * Math.sin(k * Math.PI)];
  });
  const points: Array<Vec2> = [...TOP, ...under, [0, 0]];
  return points.map((point, i): LoftPoint => {
    const [x, y] = slide(point, out);
    const share = i < TOP.length ? i / STEPS : 0;
    return {
      at: [section.back + x * depth, section.y - SLOT + y * depth, section.z],
      chart: [share, i < TOP.length ? (out * FLAP_REACH - share) * depth : 1],
    };
  });
}

/** A part of the wing that moves, and how to shape it: 0 is stowed, 1 fully out. */
export interface Mover {
  geometry: BufferGeometry;
  shape: (out: number) => void;
}

function mover(part: number, outlines: (out: number) => Array<Outline>): Mover {
  const geometry = loft(outlines(0), part);
  return {
    geometry,
    shape: (out) => reshape(geometry, outlines(out)),
  };
}

/** A flap between two places along the wing. */
export function createFlap(from: number, to: number): Mover {
  const spans = Array.from({ length: 13 }, (_, i) => mix(from, to, i / 12));
  return mover(PART.panel, (out) => spans.map((span) => flapOutline(span, out)));
}

/** A point of a fairing, stowed and then out: forward and up from the wing's edge, in meters. */
function bend([x, y]: Vec2, depth: number, out: number): Vec2 {
  // Undo the slope a stowed flap has, then go along with the flap.
  const [localX, localY] = rotate([x / depth, y / depth], -SLOPE);
  const [movedX, movedY] = slide([localX, localY], out);
  const along = 1 - smoothstep(depth * 0.1, depth * 0.9, x);
  return [mix(x, movedX * depth, along), mix(y, movedY * depth, along)];
}

/** The long pods under the wing that cover the flaps' tracks. The front is fixed; the back goes along with the flap. */
export function createFairing(span: number): Mover {
  const section = sectionAt(span);
  const chord = chordOf(section);
  const depth = depthOf(section);
  const rings = 30;
  const around = 18;
  const size = 0.075 + chord * 0.011;

  function outline(i: number, out: number): Outline {
    const u = i / rings;
    const x = mix(depth * 1.5, -depth * 0.28 - 0.1, u);
    const width = size * Math.sin(Math.PI * u ** 0.8) ** 0.6;
    const height = width * 1.2;
    const skin = skinHeight(clamp(1 - x / chord), false) * chord * 0.62;
    // Sunk into the wing at the front, and just clear of the flap at the back.
    const fixed = smoothstep(depth * 0.5, depth * 1.1, x);
    const middle = skin + mix(-0.03 - mix(height, size * 1.2, 0.6), height * -0.6, fixed);
    return Array.from({ length: around + 1 }, (_, j): LoftPoint => {
      const angle = Math.PI + (j / around) * Math.PI * 2;
      const y = middle + Math.cos(angle) * height;
      const [atX, atY] = bend([x, y], depth, out);
      return {
        at: [section.back + atX, section.y + atY, section.z + Math.sin(angle) * width],
        chart: [0, -atX],
      };
    });
  }
  return mover(PART.fairing, (out) => Array.from({ length: rings + 1 }, (_, i) => outline(i, out)));
}

/** Where the spoilers are, from the front edge (0) to the back edge (1). */
const SPOILER = { front: 0.66, back: 0.84 };

function spoilerOutline(span: number, out: number): Outline {
  const section = sectionAt(span);
  const [hingeX, hingeY] = skinPoint(section, SPOILER.front, true);
  const top = Array.from({ length: 6 }, (_, i): Vec2 => {
    const [x, y] = skinPoint(section, mix(SPOILER.back, SPOILER.front, i / 5), true);
    return [x - hingeX, y - hingeY + 0.004];
  });
  const under = top.map(([x, y]): Vec2 => [x, y - 0.018]).reverse();
  return [...top, ...under, must(top[0])].map((point): LoftPoint => {
    const [x, y] = rotate(point, -out * 42 * RADIANS);
    return { at: [hingeX + x, hingeY + y, section.z], chart: [2, 1] };
  });
}

/** A panel that stands up on top of the wing after landing, between two places along it. */
export function createSpoiler(from: number, to: number): Mover {
  return mover(PART.panel, (out) => [from, to].map((span) => spoilerOutline(span, out)));
}

/** The dark hole that a spoiler uncovers. */
export function buildWell(from: number, to: number): BufferGeometry {
  return loft(
    [from, to].map((span) => {
      const section = sectionAt(span);
      return Array.from({ length: 6 }, (_, i): LoftPoint => {
        const [x, y, z] = skinPoint(section, mix(SPOILER.back, SPOILER.front, i / 5), true);
        return { at: [x, y + 0.004, z], chart: [1, 1] };
      });
    }),
    PART.well,
  );
}
