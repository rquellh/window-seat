/** The buildings at Atlanta: a vaulted concourse, its jet bridges, the tower and the hangars. */
import { BoxGeometry, CylinderGeometry, Matrix4, PlaneGeometry, Shape, ShapeGeometry } from 'three';
import { mix } from '../../../../math.ts';
import { must } from '../../../../must.ts';
import { GLOW, flatGeometry, place, quad } from '../../../models/builder.ts';
import type { ModelBuilder, Vec2, Vec3 } from '../../../models/builder.ts';

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };

const CONCRETE = '#8b8c88';
const STEEL = '#5a626a';
const DARK = '#3b434b';
const TRIM = '#b4b2a9';

const START = -78;
const VAULT = 24;
const VAULTS = 11;
const END = START + VAULT * VAULTS;
const MIDDLE = (START + END) / 2;
/** Where the glass stands, and its bottom and top. */
const GLASS = 95.6;
const FLOOR = 5;
const SPRING = 10.2;
const RISE = 3.2;
const PANES = ['#d9ab70', '#e8bd80', '#f7d79c', '#efc588'];

function arc(width: number, rise: number, segments = 12): Array<Vec2> {
  const radius = (width * width) / (8 * rise) + rise / 2;
  return Array.from({ length: segments + 1 }, (_, i): Vec2 => {
    const x = (i / segments - 0.5) * width;
    return [x, Math.sqrt(radius * radius - x * x) - radius + rise];
  });
}

/** A curved roof's section: an arc with some thickness. */
function roofOutline(width: number, rise: number, thickness: number): Array<Vec2> {
  const under = arc(width, rise);
  const over = under.map(([x, y]): Vec2 => [x, y + thickness]);
  return [...under, ...over.toReversed()];
}

const SEGMENTS: Array<[x: number, y: number, width: number, height: number]> = [
  [0, 1, 0.8, 0.22], // top
  [0.3, 0.5, 0.22, 1.1],
  [0.3, -0.5, 0.22, 1.1],
  [0, -1, 0.8, 0.22], // bottom
  [-0.3, -0.5, 0.22, 1.1],
  [-0.3, 0.5, 0.22, 1.1],
  [0, 0, 0.8, 0.22], // middle
];
const DIGITS = [
  '012345',
  '12',
  '01643',
  '01623',
  '5612',
  '05623',
  '054326',
  '012',
  '0123456',
  '605123',
];

/** A lit board with the gate's number. */
function addGateSign(model: ModelBuilder, x: number, gate: number): void {
  const y = 5.1;
  model.box([x, y - 1.15, 93.7], [4, 2.3, 0.3], DARK);
  model.add(new PlaneGeometry(3.7, 2), '#f6cf63', place([x, y, 93.5], FACING_YOU), GLOW.lamp);
  const digits = String(gate);
  for (const [i, digit] of digits.split('').entries()) {
    const right = (i - (digits.length - 1) / 2) * 1.2;
    for (const segment of must(DIGITS[Number(digit)])) {
      const [dx, dy, width, height] = must(SEGMENTS[Number(segment)]);
      const plane = new PlaneGeometry(width, height * 0.66);
      model.add(plane, '#2d3238', place([x - right - dx, y + dy * 0.64, 93.42], FACING_YOU));
    }
  }
}

/** The glass under one vault, with people's seats inside. */
function addGlass(model: ModelBuilder, x: number, index: number): void {
  for (let i = 0; i < 8; i++) {
    const at = x - 10.5 + i * 3;
    const k = index * 8 + i;
    const color = must(PANES[Math.round(1.5 + Math.sin(k * 0.9) + 0.5 * Math.sin(k * 2.3))]);
    model.add(new PlaneGeometry(3, 5.2), color, place([at, 7.6, GLASS], FACING_YOU), GLOW.lamp);
    if (i % 4 !== 3) {
      const seats = new PlaneGeometry(2.4, 0.75);
      model.add(seats, '#b98f5a', place([at, 5.55, GLASS - 0.04], FACING_YOU), GLOW.lamp);
    }
    model.box([at - 1.5, FLOOR, GLASS - 0.2], [0.18, 5.2, 0.25], STEEL);
  }
  model.box([x, 8.3, GLASS - 0.2], [VAULT, 0.16, 0.25], STEEL);
  // the half-moon above
  const edge = arc(VAULT, RISE);
  const moon = new Shape();
  moon.moveTo(-VAULT / 2, 0);
  for (const [px, py] of edge) {
    moon.lineTo(px, py);
  }
  model.add(
    new ShapeGeometry(moon),
    '#b99d78',
    place([x, SPRING, GLASS - 0.02], FACING_YOU),
    GLOW.lamp,
  );
  for (const [px, py] of edge.filter((_, i) => i % 2 === 1)) {
    model.box([x + px, SPRING, GLASS - 0.2], [0.16, py, 0.2], STEEL);
  }
  model.box([x, SPRING - 0.2, GLASS - 0.25], [VAULT, 0.4, 0.4], CONCRETE);
}

/** Doors where the bags and trucks go in. */
function addServiceDoors(model: ModelBuilder, x: number, index: number): void {
  for (const side of [-6, 6]) {
    const open = (index + (side > 0 ? 1 : 0)) % 3 === 0;
    model.box([x + side, 0, 95.9], [6.4, 3.5, 0.3], DARK);
    const door = place([x + side, 1.6, 95.7], FACING_YOU);
    model.add(new PlaneGeometry(5.8, 3.2), open ? '#e2b273' : '#767c7e', door, open ? 1 : 0);
    for (const y of open ? [2.5] : [0.8, 1.6, 2.4]) {
      model.box([x + side, y, 95.62], [5.8, open ? 0.7 : 0.08, 0.1], '#5f666a');
    }
  }
  model.box([x, 0, 95.9], [1.2, 2.3, 0.4], '#4a5258');
}

/** One vault of the concourse, from the ground up. */
function addVault(model: ModelBuilder, index: number): void {
  const x = START + VAULT * (index + 0.5);
  addServiceDoors(model, x, index);
  addGlass(model, x, index);
  const roof = roofOutline(VAULT, RISE, 0.55);
  model.outline(roof, 30, '#747c82', place([x, SPRING + 0.2, 92.8]));
  model.outline(roofOutline(VAULT, RISE, 0.8), 0.5, TRIM, place([x, SPRING + 0.1, 92.5]));
  for (const side of [-12, 0]) {
    model.cylinder([x + side, 0, 94], [0.42, 0.42, 4.2], CONCRETE, { segments: 8 });
  }
  model.cylinder([x - 12, FLOOR, 94], [0.3, 0.3, SPRING - FLOOR + 0.4], TRIM, { segments: 8 });
  model.box([x - 6, 4.15, 94.1], [0.7, 0.25, 0.5], '#ffdf9f', GLOW.lamp);
  model.box([x + 6, 4.15, 94.1], [0.7, 0.25, 0.5], '#ffdf9f', GLOW.lamp);
  addGateSign(model, x, index + 1);
}

function addRooftop(model: ModelBuilder): void {
  for (const [i, x] of [-30, 18, 66, 90, 114, 162].entries()) {
    model.box([x, 10, 108], [5.5 - (i % 2), 4.4, 5], '#6c747a');
    model.box([x, 14.4, 108], [6 - (i % 2), 0.2, 5.5], DARK);
    model.cylinder([x + 4.2, 10, 108], [0.5, 0.5, 4 + (i % 2)], '#7f868a', { segments: 8 });
    model.cylinder([x + 4.2, 14 + (i % 2), 108], [0.7, 0.2, 0.5], DARK, { segments: 8 });
  }
  for (const x of [43, 139]) {
    model.beam([x, 11, 106], [x, 20, 106], 0.08, DARK);
    model.beam([x + 1.2, 11, 106], [x + 1.2, 17.5, 106], 0.06, DARK);
  }
}

export function addConcourse(model: ModelBuilder): void {
  const length = END - START;
  model.box([MIDDLE, 0, 109], [length, 4.2, 26], '#676c6e');
  model.box([MIDDLE, 4.2, 108.5], [length + 2, 0.8, 28.4], CONCRETE);
  model.box([MIDDLE, 4.85, 94.2], [length + 2, 0.15, 0.3], TRIM);
  model.box([MIDDLE, FLOOR, 109], [length, 5.4, 26], '#636a70');
  for (let i = 0; i < VAULTS; i++) {
    addVault(model, i);
  }
  model.cylinder([END, 0, 94], [0.42, 0.42, SPRING], CONCRETE, { segments: 8 });
  addRooftop(model);
}

/** Where a bridge leaves the concourse, and where its mouth is. */
interface Bridge {
  x: number;
  mouth: Vec2;
}

const BRIDGES: Array<Bridge> = [
  { x: -14, mouth: [-18, 66] },
  { x: 54, mouth: [44.2, 52.1] },
  { x: 70, mouth: [67, 77] },
  { x: 112, mouth: [103.2, 64.1] },
  { x: 126, mouth: [134.8, 62.1] },
];

const ROTUNDA = 87;

function addCab(model: ModelBuilder, [x, z]: Vec2): void {
  model.cylinder([x, 2.4, z + 3.4], [1.9, 1.9, 3.3], STEEL, { segments: 12 });
  model.cylinder([x, 5.7, z + 3.4], [2.05, 1.9, 0.25], DARK, { segments: 12 });
  model.box([x, 2.5, z + 1.7], [3.1, 3.1, 1.6], '#7d858a');
  for (const i of [0, 1, 2]) {
    const size = 2.9 - i * 0.12 + (i % 2) * 0.2;
    model.box([x, 2.6, z + 0.2 + i * 0.36], [size, size + 0.1, 0.3], i % 2 ? '#343b42' : '#4a525a');
  }
  for (const side of [-1, 1]) {
    model.box([x + side * 1.57, 3.9, z + 1.7], [0.06, 1, 1.1], '#f0cc90', GLOW.lamp);
  }
  // stairs down to the ramp
  model.beam([x + 2, 2.6, z + 4], [x + 3.2, 0, z + 7], 0.13, STEEL);
  model.beam([x + 2, 3.6, z + 4], [x + 3.2, 1, z + 7], 0.06, TRIM);
}

function addBridge(model: ModelBuilder, { x, mouth }: Bridge): void {
  // a fixed walkway, then the round end everything turns on
  model.box([x, 4.3, 91.5], [3, 3.1, 8.4], '#7d858a');
  model.box([x, 7.4, 91.5], [3.3, 0.2, 8.4], DARK);
  model.cylinder([x, 0, ROTUNDA], [0.75, 0.75, 4.2], CONCRETE);
  model.cylinder([x, 4, ROTUNDA], [2.3, 2.3, 3.6], STEEL, { segments: 14 });
  model.cylinder([x, 7.6, ROTUNDA], [2.5, 2.2, 0.3], DARK, { segments: 14 });

  // the tunnel slopes down to the jet, its outer part inside the inner one
  const [endX, endZ] = [mouth[0] - x, mouth[1] + 3.4 - ROTUNDA];
  const length = Math.hypot(endX, endZ);
  const frame = place([x, 5.75, ROTUNDA], { turn: [0, Math.atan2(endX, endZ), 0] }).multiply(
    new Matrix4().makeRotationX(Math.atan2(1.6, length)),
  );
  const part = (at: Vec3, size: Vec3, color: string, glow = GLOW.none): void => {
    model.add(new BoxGeometry(...size), color, frame.clone().multiply(place(at)), glow);
  };
  const joint = length * 0.52;
  part([0, 0, joint / 2], [3, 3, joint], '#7d858a');
  part([0, -0.1, (joint + length) / 2], [2.5, 2.5, length - joint], '#979c9c');
  for (const along of [joint * 0.5, joint]) {
    part([0, 0, along], [3.25, 3.25, 0.35], STEEL);
  }
  part([0, 0.3, joint / 2], [3.06, 0.7, joint - 4.4], '#e6bd7c', GLOW.lamp);
  part([0, 0.3, (joint + length) / 2], [2.56, 0.6, length - joint - 2], '#e6bd7c', GLOW.lamp);
  for (let along = 4; along < length - 2; along += 3.2) {
    const width = along < joint ? 3.12 : 2.62;
    part([0, 0.3, along], [width, 0.8, 0.16], '#858b8e');
  }

  // the legs it drives on
  const k = 0.74;
  const [legX, legZ] = [x + endX * k, ROTUNDA + endZ * k];
  const under = mix(5.75, 4.15, k) - 1.2;
  for (const side of [-1, 1]) {
    model.box([legX + side * 1.7, 0.7, legZ], [0.35, under, 0.45], STEEL);
    model.wheel([legX + side * 1.1, 0.5, legZ], 0.5, 1.3, '#1b1f24');
  }
  model.box([legX, 0.75, legZ], [3.7, 0.4, 0.7], '#c49a45');
  addCab(model, mouth);
}

export function addBridges(model: ModelBuilder): void {
  for (const bridge of BRIDGES) {
    addBridge(model, bridge);
  }
}

export function addTower(model: ModelBuilder): void {
  const [x, z] = [99, 190];
  const round = { segments: 16 };
  model.cylinder([x, 0, z], [3.3, 2.3, 35], '#8a8d8c', round);
  model.box([x - 0.6, 4, z - 2.75], [0.5, 29, 0.8], '#6a7074');
  model.cylinder([x, 35, z], [2.3, 4.9, 4], '#777d80', round);
  model.cylinder([x, 39, z], [4.9, 4.9, 1.3], TRIM, round);
  model.cylinder([x, 40.3, z], [5.7, 5.7, 0.25], DARK, round);
  model.cylinder([x, 40.5, z], [4, 4, 0.9], STEEL, round);
  model.cylinder([x, 41.3, z], [4.1, 5.2, 3.2], '#f1cb88', { glow: GLOW.lamp, segments: 12 });
  // a dark desk and ceiling behind the glass
  model.cylinder([x, 41.3, z], [4.2, 4.4, 0.6], '#6a6050', { segments: 12 });
  for (let i = 0; i < 12; i++) {
    const [c, s] = [Math.sin((i / 12) * Math.PI * 2), Math.cos((i / 12) * Math.PI * 2)];
    const ring = (radius: number, y: number): Vec3 => [x + c * radius, y, z + s * radius];
    model.beam(ring(4.15, 41.2), ring(5.25, 44.5), 0.13, DARK, { segments: 4 });
    model.beam(ring(5.6, 40.4), ring(5.6, 41.5), 0.06, DARK, { segments: 3 });
    const angle = ((i + 1) / 12) * Math.PI * 2;
    const next: Vec3 = [x + Math.sin(angle) * 5.6, 41.5, z + Math.cos(angle) * 5.6];
    model.beam(ring(5.6, 41.5), next, 0.07, DARK, { segments: 3 });
  }
  model.cylinder([x, 44.5, z], [5.8, 5.9, 0.5], TRIM, round);
  model.cylinder([x, 45, z], [5.6, 3, 0.9], STEEL, round);
  model.cylinder([x, 45.9, z], [1.5, 1.5, 0.9], STEEL);
  model.cylinder([x, 46.8, z], [0.16, 0.06, 6.2], DARK, { segments: 6 });
  for (const side of [-2.6, 2.6]) {
    model.beam([x + side, 45.6, z], [x + side, 48.6 + side * 0.3, z], 0.07, DARK);
  }
}

interface Hangar {
  x: number;
  z: number;
  width: number;
  height: number;
}

const HANGARS: Array<Hangar> = [
  { x: 330, z: 190, width: 90, height: 14 },
  { x: 520, z: 230, width: 70, height: 11 },
  { x: 900, z: 210, width: 110, height: 16 },
];

function addHangar(model: ModelBuilder, { x, z, width, height }: Hangar): void {
  const rise = width * 0.09;
  const front = z - 20;
  model.box([x, 0, z], [width, height, 40], '#7f8688');
  model.outline(arc(width, rise), 40, '#7f8688', place([x, height, front]));
  model.outline(roofOutline(width + 3, rise, 1), 43, '#565e64', place([x, height, front - 1.5]));
  model.outline(
    roofOutline(width + 3, rise, 1.3),
    0.4,
    TRIM,
    place([x, height - 0.1, front - 1.9]),
  );
  // ribs on the near end's wall
  for (let k = -18; k <= 18; k += 6) {
    model.box([x - width / 2, 0, z + k], [0.5, height, 0.5], '#6c7376');
  }
  // sliding doors, one pair open
  const leaves = 8;
  const leaf = (width * 0.86) / leaves;
  const tall = height * 0.82;
  model.box([x, tall, front - 0.5], [width * 0.9, 0.9, 1], '#5d6569');
  for (let i = 0; i < leaves; i++) {
    const at = x + (i - (leaves - 1) / 2) * leaf;
    if (i === 3 || i === 4) {
      model.box([at, 0, front - 0.1], [leaf, tall, 0.4], '#f0ca88', GLOW.lamp);
      model.box([at, tall * 0.86, front - 0.2], [leaf, 0.3, 0.4], '#c99f62');
      continue;
    }
    const proud = i % 2 ? 0.4 : 0.8;
    model.box([at, 0, front - proud / 2], [leaf - 0.2, tall, proud], i % 2 ? '#6b7376' : '#727a7c');
    model.box(
      [at, tall * 0.62, front - proud],
      [leaf * 0.7, tall * 0.13, 0.2],
      '#d8b67e',
      GLOW.lamp,
    );
  }
  const [half, sill] = [width * 0.22, height + rise * 0.15];
  model.add(
    flatGeometry(
      quad(
        [x - half, sill, front - 0.1],
        [x + half, sill, front - 0.1],
        [x + half, sill + 2, front - 0.1],
        [x - half, sill + 2, front - 0.1],
      ),
    ),
    '#c9ac7c',
    new Matrix4(),
    GLOW.lamp,
  );
  model.add(new CylinderGeometry(0.1, 0.2, 5, 5), DARK, place([x, height + rise + 3, z]));
}

export function addHangars(model: ModelBuilder): void {
  for (const hangar of HANGARS) {
    addHangar(model, hangar);
  }
}
