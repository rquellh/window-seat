/** The vehicles that work around a parked plane. */
import {
  CircleGeometry,
  Color,
  CylinderGeometry,
  IcosahedronGeometry,
  LatheGeometry,
  Matrix4,
  TorusGeometry,
  Vector2,
} from 'three';
import { must } from '../../must.ts';
import { GLOW, flatGeometry, place, quad } from './builder.ts';
import type { ModelBuilder, Vec2, Vec3 } from './builder.ts';

const RUBBER = '#15181c';
const DARK = '#272d34';
const STEEL = '#8b949b';
const GLASS = '#34454f';
const PALE_GLASS = '#93a7b0';
const LIT_GLASS = '#ffdca0';
const AMBER = '#ffb347';
const WARM = '#fff0c8';
const REAR_RED = '#d8483c';

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };
const ALONG_X = { turn: [0, 0, Math.PI / 2] as Vec3 };

function shade(color: string, amount: number): string {
  return `#${new Color(color).multiplyScalar(amount).getHexString()}`;
}

/** Part of a circle, from its left end over the top to its right end. */
function arc([cx, cy]: Vec2, radius: number, bottom: number): Array<Vec2> {
  const steps = 7;
  const start = Math.asin((bottom - cy) / radius);
  return Array.from({ length: steps + 1 }, (_, i): Vec2 => {
    const a = Math.PI - start - ((Math.PI - 2 * start) * i) / steps;
    return [cx + radius * Math.cos(a), cy + radius * Math.sin(a)];
  });
}

type Span = [from: number, to: number];

/** Draws a vehicle's parts around its own origin, with its front toward +x. */
class Rig {
  readonly #model: ModelBuilder;
  readonly #x: number;
  readonly #z: number;
  readonly #facing: 1 | -1;

  constructor(model: ModelBuilder, x: number, z: number, facing: 1 | -1 = 1) {
    this.#model = model;
    this.#x = x;
    this.#z = z;
    this.#facing = facing;
  }

  at([x, y, z]: Vec3): Vec3 {
    return [this.#x + this.#facing * x, y, this.#z + z];
  }

  /** A box standing on `at`. */
  block(at: Vec3, size: Vec3, color: string, glow = GLOW.none): void {
    this.#model.box(this.at(at), size, color, glow);
  }

  /** A shape seen from the side, made thick from one z to another. */
  slab(points: Array<Vec2>, [from, to]: Span, color: string): void {
    const turned = points.map(([x, y]): Vec2 => [x * this.#facing, y]);
    this.#model.outline(turned, to - from, color, place(this.at([0, 0, from])));
  }

  pane([a, b, c, d]: [Vec3, Vec3, Vec3, Vec3], color: string, glow = GLOW.none): void {
    const corners = quad(this.at(a), this.at(b), this.at(c), this.at(d));
    this.#model.add(flatGeometry(corners), color, new Matrix4(), glow);
  }

  /** A pane on the side that faces you. */
  sidePane([a, b, c, d]: [Vec2, Vec2, Vec2, Vec2], z: number, color: string, glow?: number): void {
    this.pane(
      [
        [...a, z],
        [...b, z],
        [...c, z],
        [...d, z],
      ],
      color,
      glow,
    );
  }

  rod(from: Vec3, to: Vec3, radius: number, color: string): void {
    this.#model.beam(this.at(from), this.at(to), radius, color);
  }

  disc(at: Vec3, radius: number, color: string): void {
    this.#model.add(new CircleGeometry(radius, 10), color, place(this.at(at), FACING_YOU));
  }

  wheels(
    x: number,
    radius: number,
    [half, width]: [half: number, width: number],
    hub = '#747d84',
  ): void {
    this.#model.wheel(
      this.at([x, radius, -half + width / 2]),
      radius,
      width,
      RUBBER,
      radius < 0.3 ? 12 : 16,
    );
    this.#model.wheel(
      this.at([x, radius, half - width / 2]),
      radius,
      width,
      RUBBER,
      radius < 0.3 ? 6 : 8,
    );
    this.disc([x, radius, -half - 0.01], radius * 0.55, hub);
    this.disc([x, radius, -half - 0.02], radius * 0.24, DARK);
  }

  mudguard([x, y]: Vec2, radius: number, across: Span, color: string): void {
    const outer = arc([x, y], radius + 0.08, y + 0.12);
    const inner = arc([x, y], radius, y + 0.12).reverse();
    this.slab([...outer, ...inner], across, color);
  }

  beacon(x: number, y: number): void {
    const [cx, , cz] = this.at([x, 0, 0]);
    this.#model.cylinder([cx, y - 0.14, cz], [0.16, 0.14, 0.07], DARK, { segments: 8 });
    const lamp = { glow: GLOW.lamp, segments: 8 };
    this.#model.cylinder([cx, y - 0.08, cz], [0.12, 0.09, 0.18], AMBER, lamp);
  }
}

/** A baggage tractor. */
export function addTug(model: ModelBuilder, x: number, z: number, color = '#e0a63a'): void {
  const rig = new Rig(model, x, z);
  const trim = shade(color, 0.62);
  rig.block([0, 0.24, 0], [2.2, 0.3, 1.1], DARK);
  rig.slab(
    [
      [-1.15, 0.5],
      ...arc([-0.75, 0.36], 0.42, 0.5),
      ...arc([0.75, 0.36], 0.42, 0.5),
      [1.16, 0.5],
      [1.17, 0.92],
      [1.05, 1.08],
      [0.2, 1.22],
      [0.1, 1.18],
      [0.06, 0.82],
      [-0.72, 0.82],
      [-0.78, 1.06],
      [-1.1, 1.04],
      [-1.15, 0.96],
    ],
    [-0.7, 0.7],
    color,
  );
  for (const side of [-0.75, 0.75]) {
    rig.wheels(side, 0.36, [0.76, 0.26]);
  }
  rig.block([-0.02, 0.38, -0.6], [0.5, 0.1, 0.3], DARK);
  rig.block([1.19, 0.36, 0], [0.14, 0.2, 1.36], DARK);
  rig.block([-1.19, 0.36, 0], [0.12, 0.2, 1.2], DARK);
  // hood: vents, grille, lamps
  rig.block([0.55, 0.9, -0.705], [0.5, 0.05, 0.02], trim);
  rig.block([0.55, 1, -0.705], [0.5, 0.05, 0.02], trim);
  rig.block([1.17, 0.62, 0], [0.04, 0.26, 0.6], DARK);
  for (const side of [-0.52, 0.52]) {
    rig.block([1.15, 0.72, side], [0.1, 0.16, 0.3], WARM, GLOW.lamp);
  }
  rig.block([-1.16, 0.8, -0.56], [0.06, 0.12, 0.2], REAR_RED, GLOW.lamp);
  // seat and steering wheel
  rig.block([-0.5, 0.82, 0], [0.42, 0.16, 1], '#2c3238');
  rig.slab(
    [
      [-0.72, 0.9],
      [-0.6, 0.9],
      [-0.68, 1.46],
      [-0.78, 1.46],
    ],
    [-0.48, 0.48],
    '#2c3238',
  );
  rig.rod([0.1, 1.1, -0.2], [-0.12, 1.3, -0.2], 0.03, DARK);
  model.add(
    new TorusGeometry(0.17, 0.03, 3, 8),
    DARK,
    place(rig.at([-0.14, 1.32, -0.2]), { turn: [0, Math.PI / 2 - 0.2, 0] }),
  );
  // cab
  for (const side of [-0.6, 0.6]) {
    rig.rod([0.2, 1.18, side], [0.06, 1.97, side], 0.045, DARK);
    rig.rod([-0.92, 1, side], [-0.86, 1.97, side], 0.045, DARK);
  }
  rig.pane(
    [
      [0.18, 1.2, -0.58],
      [0.18, 1.2, 0.58],
      [0.06, 1.95, 0.58],
      [0.06, 1.95, -0.58],
    ],
    PALE_GLASS,
  );
  rig.slab(
    [
      [-1.02, 1.93],
      [0.26, 1.93],
      [0.28, 1.97],
      [0.1, 2.05],
      [-0.86, 2.05],
      [-1.02, 1.99],
    ],
    [-0.72, 0.72],
    color,
  );
  rig.beacon(-0.35, 2.13);
}

interface Bag {
  kind: 'case' | 'duffel';
  /** The middle of the bag's base. */
  at: Vec3;
  size: Vec3;
}

const upright = (x: number, height: number): Bag => ({
  kind: 'case',
  at: [x, 0.61, -0.3],
  size: [0.52, height, 0.42],
});
const flat = (x: number, y: number, width = 0.76): Bag => ({
  kind: 'case',
  at: [x, y, -0.28],
  size: [width, 0.3, 0.5],
});
const duffel = (x: number, y: number): Bag => ({
  kind: 'duffel',
  at: [x, y, -0.3],
  size: [0.74, 0.36, 0.36],
});
const behind = (x: number, height: number): Bag => ({
  kind: 'case',
  at: [x, 0.61, 0.32],
  size: [0.66, height, 0.44],
});

/** Ways to load a cart. */
const LOADS: Array<Array<Bag>> = [
  [
    behind(-0.3, 0.86),
    behind(0.75, 0.6),
    upright(-0.42, 0.74),
    flat(0.3, 0.61),
    duffel(0.28, 0.91),
    upright(0.98, 0.66),
  ],
  [
    behind(-0.1, 0.7),
    behind(0.7, 0.98),
    flat(-0.25, 0.61),
    flat(-0.2, 0.91, 0.62),
    upright(0.44, 0.82),
    upright(1, 0.58),
  ],
  [
    behind(-0.4, 0.94),
    behind(0.5, 0.8),
    duffel(-0.3, 0.61),
    duffel(-0.28, 0.97),
    upright(0.36, 0.86),
    upright(0.94, 0.6),
  ],
];

function addBag(
  rig: Rig,
  model: ModelBuilder,
  { kind, at: [x, y, z], size }: Bag,
  color: string,
): void {
  const [width, height, depth] = size;
  const trim = shade(color, 0.5);
  const front = z - depth / 2;
  if (kind === 'duffel') {
    const radius = height / 2;
    const body = new CylinderGeometry(radius, radius, width, 8);
    model.add(body, color, place(rig.at([x, y + radius, z]), ALONG_X));
    for (const along of [-0.2, 0.2]) {
      const strap = new CylinderGeometry(radius + 0.015, radius + 0.015, 0.06, 8, 1, true);
      model.add(strap, trim, place(rig.at([x + along, y + radius, z]), ALONG_X));
    }
    rig.block([x, y + height, z], [0.34, 0.05, 0.05], trim);
    return;
  }
  const w = width / 2;
  const c = 0.06;
  rig.slab(
    [
      [x - w + c, y],
      [x + w - c, y],
      [x + w, y + c],
      [x + w, y + height - c],
      [x + w - c, y + height],
      [x - w + c, y + height],
      [x - w, y + height - c],
      [x - w, y + c],
    ],
    [front, z + depth / 2],
    color,
  );
  if (z > 0) {
    return;
  }
  if (height > width) {
    rig.block([x, y + height, z], [0.26, 0.09, 0.06], trim);
    rig.block([x, y + height * 0.46, front - 0.01], [width, 0.07, 0.03], trim);
  } else {
    rig.block([x, y + height * 0.5, front - 0.03], [0.26, 0.06, 0.06], trim);
    for (const along of [-0.24, 0.24]) {
      rig.block([x + along * width, y, front - 0.01], [0.06, height, 0.03], trim);
    }
  }
}

/** A roofed cart of suitcases. */
export function addBaggageCart(
  model: ModelBuilder,
  x: number,
  z: number,
  bags: ReadonlyArray<string>,
): void {
  const rig = new Rig(model, x, z);
  const frame = '#343b42';
  rig.block([0, 0.43, 0], [2.6, 0.18, 1.5], frame);
  rig.block([0, 0.56, -0.74], [2.64, 0.13, 0.06], '#6c767d');
  for (const along of [-0.85, 0.85]) {
    rig.wheels(along, 0.26, [0.7, 0.18]);
  }
  for (const along of [-1.25, 1.25]) {
    for (const across of [-0.7, 0.7]) {
      rig.rod([along, 0.5, across], [along, 2.12, across], 0.05, frame);
    }
    rig.block([along, 0.61, 0], [0.05, 0.5, 1.4], '#4f5860');
  }
  // The roof curves across the cart.
  const roof: Array<Vec2> = [
    [-0.82, 2.0],
    [0.82, 2.0],
    [0.8, 2.13],
    [0.4, 2.24],
    [-0.4, 2.24],
    [-0.8, 2.13],
  ];
  const across = place([x - 1.38, 0, z], { turn: [0, Math.PI / 2, 0] });
  model.outline(roof, 2.76, '#66727a', across);
  // a curtain, half drawn
  const folds = 6;
  for (let i = 0; i < folds; i++) {
    const left = -1.22 + i * 0.1;
    const [a, b] = i % 2 === 0 ? [-0.78, -0.68] : [-0.68, -0.78];
    rig.pane(
      [
        [left, 2.02, a],
        [left + 0.1, 2.02, b],
        [left + 0.1, 0.66, b],
        [left, 0.66, a],
      ],
      i % 2 === 0 ? '#4c6670' : '#5b7680',
    );
  }
  const load = must(LOADS[Math.abs(Math.round(x * 10)) % LOADS.length]);
  for (const [i, bag] of load.entries()) {
    addBag(rig, model, bag, bags[i % bags.length] ?? frame);
  }
  rig.rod([1.3, 0.48, 0], [2.1, 0.4, 0], 0.05, DARK);
  rig.rod([1.3, 0.48, -0.4], [1.75, 0.43, 0], 0.04, DARK);
}

interface Cab {
  back: number;
  front: number;
  /** Height of the roof. */
  top: number;
  wheel: number;
  wheelRadius: number;
  half: number;
  color: string;
  lit?: boolean;
}

/** A truck's cab, with a door and a sloping windshield. */
function addCab(rig: Rig, { back, front, top, wheel, wheelRadius, half, color, lit }: Cab): void {
  const bottom = 0.72;
  const sill = top - 1.15;
  const brow = front - 0.42;
  const glass = lit ? LIT_GLASS : GLASS;
  const glow = lit ? GLOW.lamp : GLOW.none;
  const trim = shade(color, 0.55);
  rig.slab(
    [
      [back, bottom],
      ...arc([wheel, wheelRadius], wheelRadius + 0.12, bottom),
      [front - 0.04, bottom],
      [front, bottom + 0.12],
      [front - 0.03, sill],
      [brow, top - 0.14],
      [brow - 0.2, top],
      [back + 0.12, top],
      [back, top - 0.12],
    ],
    [-half, half],
    color,
  );
  const door = back + 0.42;
  const side = -half - 0.02;
  rig.sidePane(
    [
      [door, sill + 0.04],
      [front - 0.2, sill + 0.04],
      [brow - 0.06, top - 0.26],
      [door, top - 0.26],
    ],
    side,
    glass,
    glow,
  );
  rig.block([front - 0.62, sill, side], [0.06, 0.92, 0.03], color);
  rig.pane(
    [
      [front - 0.02, sill + 0.04, -half + 0.14],
      [front - 0.02, sill + 0.04, half - 0.14],
      [brow + 0.03, top - 0.18, half - 0.14],
      [brow + 0.03, top - 0.18, -half + 0.14],
    ],
    glass,
    glow,
  );
  rig.block([door - 0.06, bottom + 0.2, side + 0.01], [0.04, top - bottom - 0.5, 0.02], trim);
  rig.block([door + 0.12, sill - 0.18, side], [0.2, 0.06, 0.04], trim);
  // mirror, step, bumper, grille
  rig.rod([front - 0.2, sill + 0.5, -half], [front + 0.02, sill + 0.5, -half - 0.22], 0.03, DARK);
  rig.block([front + 0.02, sill + 0.18, -half - 0.24], [0.1, 0.46, 0.2], DARK);
  rig.block([back + 0.2, 0.46, -half + 0.12], [0.5, 0.1, 0.3], DARK);
  rig.block([front, 0.5, 0], [0.22, 0.3, half * 2 + 0.06], DARK);
  rig.block([front, bottom + 0.3, 0], [0.06, 0.4, half * 1.1], trim);
}

/** A fuel truck, its cab toward -x. */
export function addFuelTruck(
  model: ModelBuilder,
  x: number,
  z: number,
  colors: { cab: string; tank: string },
): void {
  const rig = new Rig(model, x, z, -1);
  const { cab, tank } = colors;
  const seam = shade(tank, 0.72);
  rig.block([0, 0.6, 0], [8.8, 0.36, 1.3], DARK);
  addCab(rig, {
    back: 2.3,
    front: 4.42,
    top: 3.08,
    wheel: 3.4,
    wheelRadius: 0.52,
    half: 1.1,
    color: cab,
  });
  for (const along of [3.4, -1.8, -3.2]) {
    rig.wheels(along, 0.52, [1.06, 0.42]);
  }
  for (const along of [-1.8, -3.2]) {
    rig.mudguard([along, 0.52], 0.58, [-1.08, 1.08], DARK);
  }
  // tank
  const length = 2.9;
  const profile: Array<Vec2> = [
    [0, length],
    [0.7, length - 0.06],
    [1.04, length - 0.22],
    [1.15, length - 0.45],
  ];
  const ends = profile.map(([radius, along]): Vec2 => [radius, -along]).reverse();
  const points = [...profile, ...ends].map((point) => new Vector2(...point));
  const middle = rig.at([-1.3, 2.15, 0]);
  model.add(new LatheGeometry(points, 24), tank, place(middle, ALONG_X));
  for (const along of [-2.3, 0, 2.3]) {
    const band = new CylinderGeometry(1.17, 1.17, 0.09, 20, 1, true);
    model.add(band, seam, place(rig.at([-1.3 + along, 2.15, 0]), ALONG_X));
  }
  const stripe = new CylinderGeometry(1.18, 1.18, 4.8, 2, 1, true, Math.PI - 0.16, 0.3);
  model.add(stripe, cab, place(middle, ALONG_X));
  // walkway and rail on top
  rig.block([-1.3, 3.26, 0], [4.6, 0.1, 0.7], seam);
  for (const along of [-3.4, -2, -0.6, 0.8]) {
    rig.rod([along, 3.3, -0.3], [along, 3.66, -0.3], 0.035, STEEL);
  }
  rig.rod([-3.4, 3.66, -0.3], [0.8, 3.66, -0.3], 0.035, STEEL);
  // pump cabinet, with its hose on a reel
  rig.block([0.3, 0.5, -0.5], [2.2, 0.82, 1.1], shade(cab, 0.8));
  rig.block([-0.25, 0.6, -1.06], [0.8, 0.6, 0.04], seam);
  const hose = new TorusGeometry(0.24, 0.07, 4, 10);
  model.add(hose, RUBBER, place(rig.at([0.85, 0.91, -1.07]), FACING_YOU));
  rig.disc([0.85, 0.91, -1.08], 0.17, '#c98f3a');
  for (const along of [-0.42, -0.1]) {
    rig.disc([along, 0.96, -1.09], 0.1, WARM);
  }
  // ladder
  for (const along of [-3.96, -3.62]) {
    rig.rod([along, 0.8, -1.12], [along, 2.3, -1.16], 0.03, STEEL);
    rig.rod([along, 2.3, -1.16], [along, 3.3, -0.4], 0.03, STEEL);
  }
  for (const y of [1.1, 1.5, 1.9, 2.3]) {
    rig.rod([-3.96, y, -1.15], [-3.62, y, -1.15], 0.03, STEEL);
  }
  rig.block([-4.4, 0.6, 0], [0.16, 0.3, 2.1], DARK);
  rig.block([-4.4, 0.68, -1.04], [0.2, 0.14, 0.06], REAR_RED, GLOW.lamp);
  rig.beacon(3.1, 3.2);
  rig.block([4.48, 1.1, -0.82], [0.1, 0.26, 0.46], WARM, GLOW.lamp);
  rig.block([4.48, 1.1, 0.82], [0.1, 0.26, 0.46], WARM, GLOW.lamp);
}

/** A curved blade for pushing snow, pushing some. */
function addBlade(model: ModelBuilder, rig: Rig, color: string): void {
  const turn: Vec3 = [0, -0.45, 0];
  const at = place(rig.at([4.15, 0, 0]), { turn }).multiply(place([0, 0, -2]));
  model.outline(
    [
      [0.3, 0.08],
      [0.4, 0.08],
      [0.06, 0.5],
      [0.02, 0.95],
      [0.16, 1.35],
      [0.46, 1.62],
      [0.4, 1.7],
      [0.02, 1.42],
      [-0.12, 0.95],
      [-0.06, 0.45],
    ],
    4,
    color,
    at,
  );
  model.outline(
    [
      [0.28, 0.04],
      [0.46, 0.04],
      [0.22, 0.34],
      [0.14, 0.3],
    ],
    4.02,
    STEEL,
    at,
  );
  for (const along of [0.5, 1.4, 2.5, 3.4]) {
    const rib = at.clone().multiply(place([0, 0, along]));
    model.outline(
      [
        [0.1, 0.2],
        [0.1, 1.5],
        [-0.22, 1.1],
        [-0.2, 0.5],
      ],
      0.1,
      shade(color, 0.6),
      rib,
    );
  }
  for (const end of [0.08, 3.92]) {
    const pole = new CylinderGeometry(0.035, 0.035, 0.8, 5);
    model.add(pole, '#f2e6d0', at.clone().multiply(place([0.4, 2, end])));
  }
  for (const [i, along] of [0.8, 2, 3.2].entries()) {
    const lump = place([0.6, 0.12, along], { scale: [0.6, 0.45 + (i % 2) * 0.14, 0.95] });
    model.add(new IcosahedronGeometry(0.8, 1), '#b9c5e2', at.clone().multiply(lump));
  }
  for (const side of [-0.5, 0.5]) {
    rig.rod([3, 0.62, side], [4.1, 0.6, side * 1.6], 0.1, DARK);
  }
  rig.rod([3, 1.1, 0], [4.1, 1.1, 0], 0.07, STEEL);
}

/** A snowplow with a load of salt, its blade toward +x. */
export function addPlow(model: ModelBuilder, x: number, z: number): void {
  const rig = new Rig(model, x, z);
  const body = '#d8892c';
  const rib = shade(body, 0.68);
  rig.block([0, 0.62, 0], [6, 0.5, 1.3], DARK);
  addCab(rig, {
    back: 0.95,
    front: 3,
    top: 3.2,
    wheel: 2,
    wheelRadius: 0.5,
    half: 1.1,
    color: '#e39a38',
    lit: true,
  });
  for (const along of [-2, -0.75, 2]) {
    rig.wheels(along, 0.5, [1.06, 0.4]);
  }
  for (const along of [-2, -0.75]) {
    rig.mudguard([along, 0.5], 0.55, [-1.08, 1.08], DARK);
  }
  // bed, wider at the top
  rig.slab(
    [
      [-2.8, 1.2],
      [0.6, 1.2],
      [0.72, 2.6],
      [0.95, 2.82],
      [0.95, 2.92],
      [0.6, 2.92],
      [0.55, 2.6],
      [-3.15, 2.6],
    ],
    [-1.1, 1.1],
    body,
  );
  for (const along of [-2.7, -1.9, -1.1, -0.3, 0.5]) {
    rig.block([along, 1.25, -1.13], [0.1, 1.2, 0.06], rib);
  }
  rig.block([-1.25, 2.5, -1.12], [3.8, 0.14, 0.12], rib);
  const heap = place(rig.at([-1.2, 2.5, 0]), { scale: [1.7, 0.6, 0.95] });
  model.add(new IcosahedronGeometry(1, 1), '#c5cee4', heap);
  // salt spreader and rear lamps
  rig.slab(
    [
      [-2.85, 1.5],
      [-3.2, 1.4],
      [-3.3, 0.75],
      [-2.95, 0.7],
    ],
    [-0.5, 0.5],
    rib,
  );
  const [spreadX, , spreadZ] = rig.at([-3.15, 0, 0]);
  model.cylinder([spreadX, 0.5, spreadZ], [0.4, 0.4, 0.06], STEEL, { segments: 10 });
  rig.block([-2.85, 1, -1], [0.1, 0.16, 0.2], REAR_RED, GLOW.lamp);
  // exhaust, work lamps
  rig.rod([0.8, 1.2, -0.9], [0.8, 3.5, -0.9], 0.07, STEEL);
  rig.block([3.06, 0.9, -0.82], [0.1, 0.28, 0.44], '#fff2cc', GLOW.lamp);
  rig.rod([2.95, 1.2, -0.9], [3.1, 1.75, -0.9], 0.04, DARK);
  rig.block([3.12, 1.7, -0.9], [0.16, 0.2, 0.3], '#fff2cc', GLOW.lamp);
  rig.beacon(2, 3.3);
  addBlade(model, rig, '#e7a63e');
}

/** The de-icer's boom, and the lit basket at its end. */
function addBoom(model: ModelBuilder, rig: Rig): void {
  const arm = '#dfa03c';
  const joint = shade(arm, 0.6);
  const [baseX, , baseZ] = rig.at([-2.6, 0, 0]);
  model.cylinder([baseX, 3.1, baseZ], [0.6, 0.45, 0.4], joint, { segments: 10 });
  const options = { segments: 6 };
  model.beam(rig.at([-2.6, 3.2, 0]), rig.at([1.4, 8.6, 0]), 0.28, arm, options);
  model.beam(rig.at([1.4, 8.6, 0]), rig.at([-2.4, 10.6, 3]), 0.2, arm, options);
  model.wheel(rig.at([1.4, 8.6, 0]), 0.42, 0.62, joint, 10);
  rig.rod([-1.5, 3.2, -0.1], [-0.4, 6, -0.1], 0.13, STEEL);
  rig.rod([0.4, 7.4, -0.2], [0.1, 9.1, 0.9], 0.09, STEEL);
  // basket
  rig.block([-2.6, 9.9, 3], [1.6, 0.75, 1.4], '#e8b04c');
  rig.block([-2.6, 10.65, 3], [1.4, 0.72, 1.2], LIT_GLASS, GLOW.lamp);
  for (const along of [-3.34, -2.6, -1.86]) {
    rig.block([along, 10.6, 2.36], [0.1, 0.8, 0.1], joint);
  }
  rig.block([-2.6, 11.36, 3], [1.7, 0.14, 1.5], '#e8b04c');
  rig.block([-2.6, 9.86, 3], [1.64, 0.14, 1.44], joint);
  // someone inside
  rig.block([-2.95, 10.65, 2.36], [0.36, 0.26, 0.06], '#4a3a38');
  rig.disc([-2.95, 11.05, 2.34], 0.16, '#4a3a38');
  // spray nozzle
  rig.rod([-3.3, 10.1, 2.8], [-4.1, 9.8, 2.6], 0.08, STEEL);
  rig.block([-4.15, 9.66, 2.6], [0.2, 0.24, 0.2], DARK);
}

/** A de-icing truck, with someone up in its basket. */
export function addDeicer(model: ModelBuilder, x: number, z: number): void {
  const rig = new Rig(model, x, z);
  const tank = '#cdd4e2';
  const seam = shade(tank, 0.66);
  rig.block([0, 0.62, 0], [8.2, 0.5, 1.3], DARK);
  addCab(rig, {
    back: 2.05,
    front: 4.02,
    top: 3.3,
    wheel: 2.95,
    wheelRadius: 0.5,
    half: 1.15,
    color: '#dfe4ee',
    lit: true,
  });
  for (const along of [-3, -1.75, 2.95]) {
    rig.wheels(along, 0.5, [1.1, 0.42]);
  }
  for (const along of [-3, -1.75]) {
    rig.mudguard([along, 0.5], 0.55, [-1.12, 1.12], DARK);
  }
  rig.slab(
    [
      [-3.8, 1.2],
      [1.8, 1.2],
      [1.8, 2.95],
      [1.55, 3.2],
      [-3.55, 3.2],
      [-3.8, 2.95],
    ],
    [-1.15, 1.15],
    tank,
  );
  rig.block([-1, 2.1, -1.17], [5.6, 0.36, 0.06], '#c24a3c');
  for (const along of [-2.4, -1, 0.4]) {
    rig.block([along, 1.25, -1.16], [0.07, 1.75, 0.04], seam);
  }
  // control cabinet, hose reel
  rig.block([0.35, 0.5, -0.55], [2.3, 0.75, 1.1], seam);
  rig.block([0.7, 0.6, -1.11], [0.9, 0.5, 0.04], tank);
  const hose = new TorusGeometry(0.22, 0.07, 4, 10);
  model.add(hose, RUBBER, place(rig.at([-0.3, 0.88, -1.12]), FACING_YOU));
  rig.disc([-0.3, 0.88, -1.13], 0.16, '#c24a3c');
  // hatches and a rail on top
  for (const along of [-0.6, 0.9]) {
    const [hatchX, , hatchZ] = rig.at([along, 0, 0.4]);
    model.cylinder([hatchX, 3.2, hatchZ], [0.36, 0.36, 0.14], seam, { segments: 10 });
  }
  for (const along of [-3.4, -1.8, -0.2, 1.4]) {
    rig.rod([along, 3.2, -1], [along, 3.6, -1], 0.035, STEEL);
  }
  rig.rod([-3.4, 3.6, -1], [1.4, 3.6, -1], 0.035, STEEL);
  rig.block([-4.1, 0.6, 0], [0.16, 0.3, 2.2], DARK);
  rig.block([-3.84, 1.4, -1], [0.08, 0.2, 0.24], REAR_RED, GLOW.lamp);
  rig.block([4.08, 1, -0.86], [0.1, 0.28, 0.46], '#fff2cc', GLOW.lamp);
  rig.beacon(3.2, 3.4);
  addBoom(model, rig);
}

export function addCone(model: ModelBuilder, x: number, z: number): void {
  const orange = '#ea6a30';
  const options = { segments: 8 };
  model.box([x, 0, z], [0.48, 0.06, 0.48], '#33383d');
  model.cylinder([x, 0.06, z], [0.19, 0.135, 0.22], orange, options);
  model.cylinder([x, 0.28, z], [0.135, 0.09, 0.16], '#f3e9da', options);
  model.cylinder([x, 0.44, z], [0.09, 0.04, 0.22], orange, options);
}
