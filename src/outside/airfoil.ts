/** The wing's shape. In its own space x is forward, y up and z out; the tip's trailing edge is at x = 0. */
import { mix } from '../math.ts';
import type { Vec3 } from './models/builder.ts';
import { WINGTIP_Z } from './uniforms.ts';

export const ROOT_Z = 0.9;

/** Parts of the wing; the wing shader reads these numbers. */
export const PART = { skin: 0, panel: 1, fairing: 2, winglet: 3, well: 4 };

export interface Section {
  front: number;
  back: number;
  y: number;
  z: number;
}

/** The wing at a place along it: 0 is the root, 1 the tip. */
export function sectionAt(span: number): Section {
  const z = mix(ROOT_Z, WINGTIP_Z, span);
  const fromTip = WINGTIP_Z - z;
  return {
    front: 1.4 + fromTip * 0.5,
    back: fromTip * 0.06 + Math.max(0, 0.42 - span) * 0.4,
    y: -2.75 + (z - ROOT_Z) * 0.112 + span * span * 0.2,
    z,
  };
}

export const chordOf = ({ front, back }: Section): number => front - back;

/** The height of the skin above (or below) the middle: 0 is the front edge, 1 the back. The chord is 1 / 0.62. */
export function skinHeight(c: number, upper: boolean): number {
  const thickness =
    0.5 *
    (0.2969 * Math.sqrt(c) -
      0.126 * c -
      0.3516 * c * c +
      0.2843 * c * c * c -
      0.1036 * c * c * c * c);
  return upper ? thickness * 1.25 : -thickness * 0.75;
}

/** A point on the skin. */
export function skinPoint(section: Section, c: number, upper: boolean): Vec3 {
  const chord = chordOf(section);
  return [section.front - c * chord, section.y + skinHeight(c, upper) * chord * 0.62, section.z];
}
