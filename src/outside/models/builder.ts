/** Builds one painted mesh out of many simple shapes. */
import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Euler,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Matrix3,
  Matrix4,
  Quaternion,
  Shape,
  Vector2,
  Vector3,
} from 'three';
import { hexToRgb } from '../palette.ts';

export type Vec2 = [x: number, y: number];
export type Vec3 = [x: number, y: number, z: number];

/** How a surface glows; the mesh shader reads these numbers. */
export const GLOW = { none: 0, lamp: 1, smallWindows: 2, largeWindows: 3 };

interface Placement {
  /** Radians. */
  turn?: Vec3;
  scale?: Vec3;
}

export function place(at: Vec3, { turn = [0, 0, 0], scale = [1, 1, 1] }: Placement = {}): Matrix4 {
  return new Matrix4().compose(
    new Vector3(...at),
    new Quaternion().setFromEuler(new Euler(...turn)),
    new Vector3(...scale),
  );
}

interface Options {
  glow?: number;
  /** How many sides a round shape has. */
  segments?: number;
}

export class ModelBuilder {
  readonly #positions: Array<number> = [];
  readonly #normals: Array<number> = [];
  readonly #colors: Array<number> = [];
  readonly #glows: Array<number> = [];

  add(geometry: BufferGeometry, color: string, matrix: Matrix4, glow = GLOW.none): this {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const position = flat.getAttribute('position');
    const normal = flat.getAttribute('normal');
    const normalMatrix = new Matrix3().getNormalMatrix(matrix);
    const rgb = hexToRgb(color);
    const v = new Vector3();
    for (let i = 0; i < position.count; i++) {
      v.set(position.getX(i), position.getY(i), position.getZ(i)).applyMatrix4(matrix);
      this.#positions.push(v.x, v.y, v.z);
      v.set(normal.getX(i), normal.getY(i), normal.getZ(i)).applyMatrix3(normalMatrix).normalize();
      this.#normals.push(v.x, v.y, v.z);
      this.#colors.push(...rgb);
      this.#glows.push(glow);
    }
    return this;
  }

  /** A box standing on `at`. */
  box([x, y, z]: Vec3, [width, height, depth]: Vec3, color: string, glow = GLOW.none): this {
    const geometry = new BoxGeometry(width, height, depth);
    return this.add(geometry, color, place([x, y + height / 2, z]), glow);
  }

  /** A cylinder standing on `at`. */
  cylinder(
    [x, y, z]: Vec3,
    [bottom, top, height]: [bottom: number, top: number, height: number],
    color: string,
    { glow = GLOW.none, segments = 12 }: Options = {},
  ): this {
    const geometry = new CylinderGeometry(top, bottom, height, segments);
    return this.add(geometry, color, place([x, y + height / 2, z]), glow);
  }

  /** A wheel or anything round lying on its side, pointing out of the window. */
  wheel(at: Vec3, radius: number, width: number, color: string, segments = 14): this {
    const geometry = new CylinderGeometry(radius, radius, width, segments);
    return this.add(geometry, color, place(at, { turn: [Math.PI / 2, 0, 0] }));
  }

  /** A beam between two points. */
  beam(
    from: Vec3,
    to: Vec3,
    radius: number,
    color: string,
    { glow = GLOW.none, segments = 5 }: Options = {},
  ): this {
    const start = new Vector3(...from);
    const end = new Vector3(...to);
    const along = end.clone().sub(start);
    const geometry = new CylinderGeometry(radius, radius, along.length(), segments, 1, true);
    const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.normalize());
    const middle = start.add(end).multiplyScalar(0.5);
    return this.add(
      geometry,
      color,
      new Matrix4().compose(middle, turn, new Vector3(1, 1, 1)),
      glow,
    );
  }

  triangle(a: Vec3, b: Vec3, c: Vec3, color: string): this {
    return this.add(flatGeometry([...a, ...b, ...c]), color, new Matrix4());
  }

  /** A flat outline made thick, along z. */
  outline(points: Array<Vec2>, thickness: number, color: string, matrix: Matrix4): this {
    const shape = new Shape(points.map((point) => new Vector2(...point)));
    const geometry = new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
    return this.add(geometry, color, matrix);
  }

  build(): BufferGeometry {
    return new BufferGeometry()
      .setAttribute('position', new Float32BufferAttribute(this.#positions, 3))
      .setAttribute('normal', new Float32BufferAttribute(this.#normals, 3))
      .setAttribute('aColor', new Float32BufferAttribute(this.#colors, 3))
      .setAttribute('aGlow', new Float32BufferAttribute(this.#glows, 1));
  }
}

/** Flat triangles, three points each. */
export function flatGeometry(positions: Array<number>): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

/** The numbers of two triangles that make a four-cornered shape. */
export function quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3): Array<number> {
  return [...a, ...b, ...c, ...a, ...c, ...d];
}
