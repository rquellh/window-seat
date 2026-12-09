import {
  BufferGeometry,
  CircleGeometry,
  Color,
  Float32BufferAttribute,
  LatheGeometry,
  SphereGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { Matrix4 } from 'three';
import { must } from '../../must.ts';
import { GLOW, flatGeometry, place, quad } from './builder.ts';
import type { ModelBuilder, Vec2, Vec3 } from './builder.ts';

const LENGTH = 33;
/** How far decals float, to be clear of what they are on. */
const LIFT = 0.06;
/** Height of the middle of the fuselage. */
const Y = 3.9;

const WHITE = '#eceae5';
const BELLY = '#c6cbd0';
const METAL = '#d3d8dc';
const DARK = '#20262c';
const STEEL = '#5a6067';
const WING = '#c3c8cd';
const SEAM = '#9ba3ab';
const GLASS = '#27323e';

/** The fuselage from the nose back: distance, top, bottom, half width. */
const PROFILE: Array<[along: number, top: number, bottom: number, width: number]> = [
  [0, -0.5, -0.5, 0],
  [0.12, -0.2, -0.8, 0.32],
  [0.45, 0.08, -1.08, 0.66],
  [1, 0.38, -1.32, 1],
  [1.7, 0.68, -1.51, 1.28],
  [2.3, 1.07, -1.63, 1.46],
  [2.9, 1.4, -1.71, 1.6],
  [3.7, 1.65, -1.79, 1.72],
  [4.8, 1.82, -1.87, 1.83],
  [6.2, 1.9, -1.9, 1.9],
  [21, 1.9, -1.9, 1.9],
  [23.5, 1.9, -1.76, 1.84],
  [26, 1.84, -1.4, 1.64],
  [28.5, 1.72, -0.8, 1.28],
  [31, 1.54, 0, 0.78],
  [32.6, 1.4, 0.62, 0.4],
  [33, 1.2, 0.85, 0],
];

const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** A point on the fuselage: meters back from the nose, and degrees up from your side of it. */
function onSkin(along: number, degrees: number, lift: number): Vec3 {
  const next = Math.max(
    1,
    PROFILE.findIndex((ring) => ring[0] >= along),
  );
  const [a0, top0, bottom0, width0] = must(PROFILE[next - 1]);
  const [a1, top1, bottom1, width1] = must(PROFILE[next]);
  const k = (along - a0) / (a1 - a0);
  const top = mix(top0, top1, k);
  const bottom = mix(bottom0, bottom1, k);
  const angle = (degrees * Math.PI) / 180;
  return [
    LENGTH - along,
    Y + (top + bottom) / 2 + Math.sin(angle) * ((top - bottom) / 2 + lift),
    -Math.cos(angle) * (mix(width0, width1, k) + lift),
  ];
}

/** Which way the fuselage faces, as a sloping surface. */
function skinNormal(along: number, degrees: number): Vec3 {
  const middle = Math.min(Math.max(along, 0.03), LENGTH - 0.03);
  const a = new Vector3(...onSkin(middle + 0.02, degrees, 0));
  const b = new Vector3(...onSkin(middle, degrees + 1, 0));
  a.sub(new Vector3(...onSkin(middle - 0.02, degrees, 0)));
  b.sub(new Vector3(...onSkin(middle, degrees - 1, 0)));
  return a.cross(b).normalize().toArray();
}

type SkinPoint = [along: number, degrees: number];

/** A patch of the fuselage; `at` says where each point of a grid goes. */
function skin(
  [columns, rows]: Vec2,
  at: (column: number, row: number) => SkinPoint,
  lift = 0,
): BufferGeometry {
  const positions: Array<number> = [];
  const normals: Array<number> = [];
  for (let i = 0; i < columns; i++) {
    for (let j = 0; j < rows; j++) {
      const [a, b] = [at(i, j), at(i, j + 1)];
      const [c, d] = [at(i + 1, j + 1), at(i + 1, j)];
      for (const [along, degrees] of [a, b, c, a, c, d]) {
        positions.push(...onSkin(along, degrees, lift));
        normals.push(...skinNormal(along, degrees));
      }
    }
  }
  return new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(positions, 3))
    .setAttribute('normal', new Float32BufferAttribute(normals, 3));
}

/** A four-cornered patch just above the fuselage. */
function decal(corners: [SkinPoint, SkinPoint, SkinPoint, SkinPoint], rows = 1): BufferGeometry {
  const [a, b, c, d] = corners;
  const at = (i: number, j: number): SkinPoint => {
    const [low, high] = i === 0 ? [a, b] : [d, c];
    return [mix(low[0], high[0], j / rows), mix(low[1], high[1], j / rows)];
  };
  return skin([1, rows], at, LIFT);
}

function upright(along: number, width: number, low: number, high: number): BufferGeometry {
  const [front, back] = [along - width / 2, along + width / 2];
  const rows = Math.ceil((high - low) / 15);
  return decal(
    [
      [front, low],
      [front, high],
      [back, high],
      [back, low],
    ],
    rows,
  );
}

interface Section {
  front: number;
  back: number;
  y: number;
  z: number;
  thickness: number;
}

/** A wing between two sections, thickest a third of the way back. */
function airfoil(from: Section, to: Section): BufferGeometry {
  const rim = ({ front, back, y, z, thickness }: Section): Array<Vec3> => [
    [front, y, z],
    [mix(front, back, 0.08), y + thickness * 0.34, z],
    [mix(front, back, 0.35), y + thickness / 2, z],
    [back, y, z],
    [mix(front, back, 0.35), y - thickness / 2, z],
    [mix(front, back, 0.08), y - thickness * 0.34, z],
  ];
  const [inner, outer] = [rim(from), rim(to)];
  const positions: Array<number> = [];
  for (let i = 0; i < 6; i++) {
    const next = (i + 1) % 6;
    const [a, b] = [must(outer[next]), must(outer[i])];
    const end = [...must(outer[0]), ...b, ...a];
    positions.push(...quad(must(inner[i]), must(inner[next]), a, b), ...end);
  }
  return flatGeometry(positions);
}

/** The cockpit's windows on your side: the corners of each, and how many rows it is made of. */
const COCKPIT: Array<{ corners: [SkinPoint, SkinPoint, SkinPoint, SkinPoint]; rows: number }> = [
  {
    corners: [
      [1.85, 44],
      [1.75, 87],
      [2.5, 87],
      [2.55, 50],
    ],
    rows: 3,
  },
  {
    corners: [
      [1.95, 39],
      [2.6, 47],
      [2.95, 45],
      [2.75, 25],
    ],
    rows: 1,
  },
  {
    corners: [
      [2.85, 25],
      [3.05, 44],
      [3.4, 40],
      [3.5, 25],
    ],
    rows: 1,
  },
];

/** Where the tail's color begins, farther back lower down. */
const tailStart = (degrees: number): number => 28.6 - 1.7 * Math.sin((degrees * Math.PI) / 180);
const bandBottom = (along: number): number => -9 - Math.min(along, 27) * 0.5;

/** One angle of the fuselage's paint, between two heights, from nose to tail. */
interface Strip {
  from: (along: number) => number;
  to: (along: number) => number;
  rows: number;
  color: string;
  mirror: boolean;
}

export interface JetSpec {
  /** The middle of the fuselage. */
  x: number;
  z: number;
  /** 1 is nose forward, -1 is nose back. */
  facing: 1 | -1;
  tail: string;
  logo: string;
}

/** A jet's own coordinates: x from its tail cone forward, z from its middle. */
interface Jet {
  model: ModelBuilder;
  matrix: Matrix4;
  point: (x: number, y: number, z: number) => Vec3;
  tail: string;
  logo: string;
}

function addFuselage({ model, matrix, tail, logo }: Jet): void {
  const strips: Array<Strip> = [
    { from: () => -7, to: () => 187, rows: 14, color: WHITE, mirror: false },
    { from: bandBottom, to: () => -7, rows: 1, color: tail, mirror: true },
    { from: () => -40, to: bandBottom, rows: 2, color: WHITE, mirror: true },
    { from: () => -140, to: () => -40, rows: 6, color: BELLY, mirror: false },
  ];
  const straight = PROFILE.findIndex((ring) => ring[0] === 26);
  for (const { from, to, rows, color, mirror } of strips) {
    for (const flip of mirror ? [false, true] : [false]) {
      const angle = (along: number, row: number): number => {
        const degrees = mix(from(along), to(along), row / rows);
        return flip ? 180 - degrees : degrees;
      };
      const back = (row: number): number => tailStart(angle(27, row));
      const front = (column: number, row: number): SkinPoint => {
        const along = column > straight ? back(row) : must(PROFILE[column])[0];
        return [along, angle(along, row)];
      };
      const stripe = (column: number, row: number): SkinPoint => [
        back(row) + column * 0.35,
        angle(27, row),
      ];
      const rear = (column: number, row: number): SkinPoint => [
        mix(back(row) + 0.35, LENGTH, column / 5),
        angle(27, row),
      ];
      model.add(skin([straight + 1, rows], front), color, matrix);
      model.add(skin([1, rows], stripe), logo, matrix);
      model.add(skin([5, rows], rear), tail, matrix);
    }
  }
}

function addWindows({ model, matrix }: Jet): void {
  for (let i = 0; i < 27; i++) {
    const dark = i % 7 === 3;
    const window = upright(6.78 + i * 0.72, 0.32, 8, 21);
    model.add(window, dark ? '#8a96a2' : '#ffdf9c', matrix, dark ? GLOW.none : GLOW.lamp);
  }
  // doors: an outline and a small window
  for (const along of [5.4, 26.4]) {
    for (const side of [-0.45, 0.45]) {
      model.add(upright(along + side, 0.07, -31, 34), SEAM, matrix);
    }
    for (const edge of [-31, 34]) {
      model.add(upright(along, 0.97, edge - 1.1, edge + 1.1), SEAM, matrix);
    }
    model.add(upright(along, 0.2, 9, 19), '#4b5661', matrix);
  }
  for (const flip of [false, true]) {
    const turned = ([along, degrees]: SkinPoint): SkinPoint => [
      along,
      flip ? 180 - degrees : degrees,
    ];
    for (const { corners, rows } of COCKPIT) {
      const [a, b, c, d] = corners;
      const pane = decal([turned(a), turned(b), turned(c), turned(d)], rows);
      model.add(pane, GLASS, matrix);
    }
  }
}

function addTail({ model, matrix, tail, logo }: Jet): void {
  const at = (z: number): Matrix4 => matrix.clone().multiply(place([0, 0, z]));
  model.outline(
    [
      [1.1, Y + 1.1],
      [12.4, Y + 1.8],
      [9.6, Y + 2.1],
      [8.3, Y + 2.6],
      [7.3, Y + 3.4],
      [3.4, Y + 7.7],
      [2.9, Y + 8.05],
      [2.3, Y + 8.2],
      [0.1, Y + 8.2],
      [-0.2, Y + 7.95],
    ],
    0.34,
    tail,
    at(-0.17),
  );
  // the rudder's seam
  model.outline(
    [
      [2.65, Y + 2],
      [2.75, Y + 2],
      [0.97, Y + 8],
      [0.9, Y + 8],
    ],
    0.02,
    `#${new Color(tail).multiplyScalar(0.6).getHexString()}`,
    at(-0.24),
  );
  // the emblem: a low sun over two waves
  const [x, y] = [3.15, Y + 5.2];
  const sun = new CircleGeometry(1.1, 22, 0, Math.PI);
  model.add(sun, logo, matrix.clone().multiply(place([x, y, -0.27])));
  for (const [drop, half] of [
    [0.2, 1],
    [0.58, 0.72],
  ] as const) {
    model.outline(
      [
        [x - half, y - drop - 0.1],
        [x + half, y - drop - 0.1],
        [x + half * 0.85, y - drop + 0.1],
        [x - half * 0.85, y - drop + 0.1],
      ],
      0.02,
      logo,
      at(-0.27),
    );
  }
  for (const side of [1, -1]) {
    const root = { front: 5, back: 1.6, y: Y + 1, z: side * 0.4, thickness: 0.36 };
    const tip = { front: 1.3, back: -0.4, y: Y + 1.5, z: side * 5.6, thickness: 0.14 };
    model.add(airfoil(root, tip), METAL, matrix);
  }
}

function addEngine({ model, matrix, tail, logo }: Jet, side: number): void {
  // turned from the intake back
  const turned = (points: Array<Vec2>, color: string): void => {
    const geometry = new LatheGeometry(
      points.map(([back, radius]) => new Vector2(radius, -back)),
      18,
    );
    const spin = place([20.9, Y - 1.95, side * 5], { turn: [0, 0, -Math.PI / 2] });
    model.add(geometry, color, matrix.clone().multiply(spin));
  };
  turned(
    [
      [0.4, 0.28],
      [0.1, 0.16],
      [0, 0],
    ],
    METAL,
  );
  turned(
    [
      [0.4, 0],
      [0.4, 0.9],
      [0.12, 0.9],
    ],
    DARK,
  );
  turned(
    [
      [0.12, 0.9],
      [0, 0.99],
      [0.2, 1.1],
    ],
    '#f4f5f4',
  );
  turned(
    [
      [0.2, 1.1],
      [0.9, 1.17],
      [2.1, 1.14],
    ],
    tail,
  );
  turned(
    [
      [2.1, 1.14],
      [2.3, 1.12],
    ],
    logo,
  );
  turned(
    [
      [2.3, 1.12],
      [3.2, 0.98],
      [3.7, 0.84],
      [3.6, 0.5],
    ],
    WHITE,
  );
  turned(
    [
      [3.4, 0.6],
      [4.4, 0.42],
      [4.9, 0.05],
    ],
    STEEL,
  );
  model.outline(
    [
      [20, Y - 0.82],
      [18.4, Y - 0.62],
      [15.2, Y - 0.85],
      [16.8, Y - 1.45],
      [19.6, Y - 1.2],
    ],
    0.3,
    BELLY,
    matrix.clone().multiply(place([0, 0, side * 5 - 0.15])),
  );
}

function addWing(jet: Jet, side: number): void {
  const { model, matrix, tail } = jet;
  const root = { front: 21, back: 13.2, y: Y - 1.2, z: side * 1.2, thickness: 0.8 };
  const bend = { front: 18.1, back: 13, y: Y - 0.82, z: side * 5, thickness: 0.46 };
  const tip = { front: 12.4, back: 10.6, y: Y - 0.1, z: side * 14.2, thickness: 0.2 };
  model.add(airfoil(root, bend), WING, matrix);
  model.add(airfoil(bend, tip), WING, matrix);
  model.outline(
    [
      [12.4, Y - 0.15],
      [10.6, Y - 0.15],
      [9.5, Y + 1.8],
      [9.4, Y + 2.05],
      [9.9, Y + 2.05],
      [10.3, Y + 1.8],
    ],
    0.12,
    tail,
    matrix.clone().multiply(place([0, 0, side * 14.2 - 0.06])),
  );
  addEngine(jet, side);
}

interface Leg {
  x: number;
  z: number;
  radius: number;
  /** How far each wheel is from the strut. */
  apart: number;
}

function addLeg({ model, point }: Jet, { x, z, radius, apart }: Leg): void {
  model.beam(point(x, radius, z), point(x, Y - 1.2, z), radius * 0.24, STEEL, { segments: 8 });
  model.beam(point(x, radius * 1.9, z), point(x + 1.3, Y - 1.4, z), 0.07, STEEL);
  for (const side of [1, -1]) {
    model.wheel(point(x, radius, z + side * apart), radius, apart * 1.15, '#1d2126', 16);
  }
  const hub = point(x, radius, z - apart * 1.6 - 0.04);
  model.add(
    new CircleGeometry(radius * 0.38, 12),
    '#80878e',
    place(hub, { turn: [0, Math.PI, 0] }),
  );
}

export function addJet(model: ModelBuilder, { x, z, facing, tail, logo }: JetSpec): void {
  const tailX = x - (facing * LENGTH) / 2;
  const jet: Jet = {
    model,
    matrix: place([tailX, 0, z], { scale: [facing, 1, 1] }),
    point: (ahead, y, out) => [tailX + facing * ahead, y, z + out],
    tail,
    logo,
  };
  addFuselage(jet);
  addWindows(jet);
  addTail(jet);
  // where the wings join
  const fairing = place(jet.point(17, Y - 1.25, 0), { scale: [5.6, 0.95, 2.05] });
  model.add(new SphereGeometry(1, 16, 8), BELLY, fairing);
  for (const side of [1, -1]) {
    addWing(jet, side);
    addLeg(jet, { x: 14.4, z: side * 2.5, radius: 0.56, apart: 0.34 });
  }
  addLeg(jet, { x: 28.2, z: 0, radius: 0.4, apart: 0.24 });
}
