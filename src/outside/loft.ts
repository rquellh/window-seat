/** Solids stretched over a row of outlines, which can change shape later. */
import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from 'three';
import { must } from '../must.ts';
import type { Vec2, Vec3 } from './models/builder.ts';

export interface LoftPoint {
  at: Vec3;
  /** What the wing shader is told about this point. */
  chart: Vec2;
}

/** All outlines of a loft have equally many points. */
export type Outline = Array<LoftPoint>;

function middleOf(outline: Outline): LoftPoint {
  const middle: Vec3 = [0, 0, 0];
  for (const { at } of outline) {
    for (const axis of [0, 1, 2] as const) {
      middle[axis] += at[axis] / outline.length;
    }
  }
  return { at: middle, chart: must(outline[0]).chart };
}

/** An end, flat and with a sharp rim. */
function capOf(outline: Outline): Outline {
  const middle = middleOf(outline);
  return outline.map(({ chart }) => ({ at: middle.at, chart }));
}

function triangles(outlines: number, around: number): Array<number> {
  const index: Array<number> = [];
  for (let i = 0; i < outlines - 1; i++) {
    for (let j = 0; j < around - 1; j++) {
      const a = i * around + j;
      const b = a + around;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  return index;
}

/** Moves a loft's points. The outlines must be as many as when it was made. */
export function reshape(geometry: BufferGeometry, outlines: Array<Outline>): void {
  const first = must(outlines[0]);
  const last = must(outlines.at(-1));
  const points = [capOf(first), first, ...outlines, last, capOf(last)].flat();
  const position = geometry.getAttribute('position');
  const chart = geometry.getAttribute('aChart');
  for (const [i, point] of points.entries()) {
    position.setXYZ(i, ...point.at);
    chart.setXY(i, ...point.chart);
  }
  position.needsUpdate = true;
  chart.needsUpdate = true;
  geometry.computeVertexNormals();
}

/** Going from outline to outline away from you, each outline runs counterclockwise. */
export function loft(outlines: Array<Outline>, part: number): BufferGeometry {
  const around = must(outlines[0]).length;
  const count = (outlines.length + 4) * around;
  const geometry = new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    .setAttribute('aChart', new BufferAttribute(new Float32Array(count * 2), 2))
    .setAttribute('aPart', new Float32BufferAttribute(new Float32Array(count).fill(part), 1));
  geometry.setIndex(triangles(outlines.length + 4, around));
  reshape(geometry, outlines);
  return geometry;
}
