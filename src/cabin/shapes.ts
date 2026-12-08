/** Geometry for the things in the cabin. */
import {
  BoxGeometry,
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  Shape,
  Vector3,
} from 'three';
import type { Material, Object3D } from 'three';
import { clamp } from '../math.ts';
import { SQUARENESS, WINDOW } from './layout.ts';

/** Puts a new mesh in `parent`. */
export function addMesh(
  parent: Object3D,
  geometry: BufferGeometry,
  material: Material,
  position: readonly [x: number, y: number, z: number] = [0, 0, 0],
): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(...position);
  parent.add(mesh);
  return mesh;
}

/** Moves every point of a shape. */
export function bend<G extends BufferGeometry>(geometry: G, move: (point: Vector3) => void): G {
  const positions = geometry.getAttribute('position');
  const point = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    move(point);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  return geometry;
}

/** A box with round edges and true normals. */
export function roundedBox(width: number, height: number, depth: number, edge: number) {
  const geometry = new BoxGeometry(2, 2, 2, 12, 12, 12);
  const positions = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const half = new Vector3(width / 2, height / 2, depth / 2);
  const radius = Math.min(edge, half.x, half.y, half.z);
  const point = new Vector3();
  const core = new Vector3();
  const out = new Vector3();
  for (let i = 0; i < positions.count; i++) {
    point.fromBufferAttribute(positions, i);
    for (const axis of ['x', 'y', 'z'] as const) {
      // Half the points go along the flat part, and half around the edge.
      const inner = half[axis] - radius;
      const t = Math.abs(point[axis]);
      const around = radius * Math.tan((((t - 0.5) / 0.5) * Math.PI) / 4);
      const reach = t <= 0.5 ? (t / 0.5) * inner : inner + around;
      const place = point[axis] < 0 ? -reach : reach;
      core[axis] = clamp(place, -inner, inner);
      out[axis] = place - core[axis];
    }
    const length = out.length() || 1;
    out.divideScalar(length);
    positions.setXYZ(i, core.x + out.x * radius, core.y + out.y * radius, core.z + out.z * radius);
    normals.setXYZ(i, out.x, out.y, out.z);
  }
  return geometry;
}

interface SlabSize {
  w: number;
  h: number;
  /** Thickness, toward +Z. */
  d: number;
  /** Of the corners. */
  radius: number;
  bevel: number;
}

/** A rectangle with round corners, around the origin. */
export function roundedRect(w: number, h: number, radius: number): Shape {
  const x = w / 2;
  const y = h / 2;
  const r = radius;
  const turn = Math.PI / 2;
  const shape = new Shape();
  shape.moveTo(-x + r, -y);
  shape.lineTo(x - r, -y);
  shape.absarc(x - r, -y + r, r, -turn, 0, false);
  shape.lineTo(x, y - r);
  shape.absarc(x - r, y - r, r, 0, turn, false);
  shape.lineTo(-x + r, y);
  shape.absarc(-x + r, y - r, r, turn, Math.PI, false);
  shape.lineTo(-x, -y + r);
  shape.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  return shape;
}

/** A plate with round corners, facing Z. */
export function slab({ w, h, d, radius, bevel }: SlabSize): ExtrudeGeometry {
  const corner = Math.max(0.0005, radius - bevel);
  const shape = roundedRect(w - 2 * bevel, h - 2 * bevel, corner);
  const geometry = new ExtrudeGeometry(shape, {
    depth: d - 2 * bevel,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geometry.translate(0, 0, -d / 2 + bevel);
  return geometry;
}

/** A surface of `columns` by `rows` cells; `place` says where its point (u, v) goes. */
export function surfaceGrid(
  columns: number,
  rows: number,
  place: (u: number, v: number, point: Vector3) => void,
): BufferGeometry {
  const positions: Array<number> = [];
  const uvs: Array<number> = [];
  const indices: Array<number> = [];
  const point = new Vector3();
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      place(column / columns, row / rows, point);
      positions.push(point.x, point.y, point.z);
      uvs.push(column / columns, row / rows);
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const a = row * (columns + 1) + column;
      const b = a + columns + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A flat sheet that faces the cabin from the wall; u runs from front to back, as you see it. */
export function facingPlane(w: number, h: number): PlaneGeometry {
  const geometry = new PlaneGeometry(w, h);
  geometry.rotateY(Math.PI);
  return geometry;
}

function rounded(v: number): number {
  return (v < 0 ? -1 : 1) * Math.abs(v) ** (2 / SQUARENESS);
}

/** The point at an angle on the outline of a window, from its middle: the pane's edge, or `margin` past it. */
export function windowOutline(angle: number, margin: number) {
  return {
    x: (WINDOW.w / 2 + margin) * rounded(Math.cos(angle)),
    y: (WINDOW.h / 2 + margin) * rounded(Math.sin(angle)),
  };
}
