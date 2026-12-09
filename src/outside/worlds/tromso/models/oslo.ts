/** The airport at Oslo in the snow: the ramp you leave from, then hangars down the field. */
import { IcosahedronGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { must } from '../../../../must.ts';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec2, Vec3 } from '../../../models/builder.ts';
import { addJet } from '../../../models/jet.ts';
import type { JetSpec } from '../../../models/jet.ts';
import { addDeicer, addPlow } from '../../../models/vehicles.ts';
import { createRandom } from '../../../random.ts';
import {
  addCab,
  addFace,
  addJetBridge,
  addPendant,
  addPerson,
  addRail,
  addSnowEdge,
  pairs,
  spread,
} from './building.ts';

const RED = { tail: '#b8323c', logo: '#f2e6e0' };
const NAVY = { tail: '#23407c', logo: '#c9d6ea' };
const PINE = { tail: '#1f5f5c', logo: '#a7d2c6' };

const JETS: Array<JetSpec> = [
  { x: 35, z: 56, facing: 1, ...RED },
  { x: 92, z: 66, facing: 1, ...NAVY },
  { x: 150, z: 62, facing: -1, ...PINE },
  { x: 350, z: 150, facing: 1, ...NAVY },
  { x: 560, z: 175, facing: -1, ...RED },
];

/** From the terminal to each jet's door; two wait for a plane. */
const BRIDGES: Array<{ from: Vec2; to: Vec2; gate: string }> = [
  { from: [-8, 90], to: [-10, 70], gate: '21' },
  { from: [62, 90], to: [46, 58], gate: '22' },
  { from: [79, 92], to: [78, 73], gate: '23' },
  { from: [113, 91], to: [103, 68], gate: '24' },
  { from: [128, 91], to: [139, 64], gate: '25' },
];

/** Where the tall lamps over the ramp stand, and how far out. */
export const MASTS = [14, 56, 100, 144];
export const MAST_Z = 90;

/** Where the amber lamps on the trucks are. */
export const BEACONS: Array<Vec3> = [
  [18, 3.3, 45],
  [46.2, 3.4, 45],
  [300, 3.3, 96],
];

export const HANGARS = [
  { x: 345, z: 196, width: 84 },
  { x: 540, z: 232, width: 70 },
  { x: 820, z: 210, width: 96 },
];

const FROM = -70;
const TO = 178;
/** Where the glass is, and the wall behind it. */
const GLASS_Z = 99.8;
const BACK_Z = 106;
const FLOOR = 4.4;
const BALCONY = 8.6;
const BAY = 4;
const ROOF_Z = 92;

const TIMBER = '#a56c42';
const FRAME = '#3d3f5c';
const SOMEBODY = ['#6d4a3c', '#59405a', '#7a5540', '#4d4668'];

/** The top of the roof, one long sweep. */
function roofAt(x: number): number {
  const k = (x - FROM + 6) / (TO - FROM + 12);
  return 12.4 + 4.6 * Math.sin(k * Math.PI) + 1.2 * k;
}

function ceilingAt(x: number): number {
  return roofAt(x) - 1.1;
}

/** Timber outside and in: brighter toward the glass, with ribs under it and snow on top. */
function addRoof(model: ModelBuilder): void {
  const top = spread(FROM - 6, TO + 6, 48, roofAt);
  const under = top.map(([x, y]): Vec2 => [x, y - 1.1]).reverse();
  model.outline([...top, ...under], 36, '#8a5836', place([0, 0, ROOF_Z]));
  const edge = top.map(([x, y]): Vec2 => [x, y - 0.62]).reverse();
  model.outline([...top, ...edge], 0.3, '#5b3f3a', place([0, 0, ROOF_Z - 0.3]));

  const boards: Array<[near: number, far: number, color: string, glow: number]> = [
    [ROOF_Z, 94.6, '#7d5038', GLOW.none],
    [94.6, 97.2, '#96613d', GLOW.none],
    [97.2, GLASS_Z, '#b5774a', GLOW.none],
    [GLASS_Z, BACK_Z, '#9c6440', GLOW.lamp],
  ];
  for (const [[x0, y0], [x1, y1]] of pairs(under.toReversed())) {
    for (const [near, far, color, glow] of boards) {
      const a: Vec3 = [x0, y0 - 0.06, near];
      const b: Vec3 = [x1, y1 - 0.06, near];
      addFace(model, [a, b, [x1, y1 - 0.06, far], [x0, y0 - 0.06, far]], color, glow);
    }
  }
  for (let x = FROM - 4; x <= TO + 4; x += BAY) {
    const y = ceilingAt(x);
    const rib: Array<Vec2> = [
      [ROOF_Z + 0.2, y],
      [ROOF_Z + 0.2, y - 0.3],
      [GLASS_Z, y - 0.95],
      [BACK_Z, y - 0.5],
      [BACK_Z, y],
    ];
    // turned so that its length runs into the building
    model.outline(rib, 0.42, '#c08552', place([x + 0.21, 0, 0], { turn: [0, -Math.PI / 2, 0] }));
  }
  const fine = spread(FROM - 6, TO + 6, 230, roofAt);
  for (const [[x0, y0], [x1, y1]] of pairs(top)) {
    addFace(
      model,
      [
        [x0, y0 + 0.5, ROOF_Z + 1],
        [x0, y0 + 0.5, 128],
        [x1, y1 + 0.5, 128],
        [x1, y1 + 0.5, ROOF_Z + 1],
      ],
      '#dfe6fa',
    );
  }
  addSnowEdge(model, fine, ROOF_Z - 0.3);
  const random = createRandom(47);
  for (let x = FROM; x < TO; x += 5 + random() * 16) {
    for (let i = 0; i < 2 + random() * 4; i++) {
      const at = x + i * 0.5 + random() * 0.35;
      const long = 0.2 + random() ** 2 * 0.9;
      const y = roofAt(at) - 0.5 - long;
      model.cylinder([at, y, ROOF_Z - 0.42], [0.01, 0.09, long], '#b9c8ee', { segments: 5 });
    }
  }
}

/** What you see through the glass. */
function addIndoors(model: ModelBuilder): void {
  const walls = ['#f9c27a', '#fbc980', '#fdd08a', '#fbca84', '#f7be76', '#f3b76e'];
  const highs = ['#d3935a', '#d89a5d', '#dda165'];
  const uppers = ['#f0b66e', '#f3bc76', '#f6c37e', '#f2b973'];
  for (let x = FROM, i = 0; x < TO; x += BAY, i++) {
    const right = x + BAY;
    const bands: Array<[low: [number, number], high: [number, number], color: string]> = [
      [[FLOOR, FLOOR], [BALCONY, BALCONY], must(walls[(i * 5 + (i >> 2)) % walls.length])],
      [[BALCONY, BALCONY], [11, 11], must(uppers[(i * 3 + (i >> 1)) % uppers.length])],
      [[11, 11], [12.6, 12.6], must(highs[(i * 3 + (i >> 2)) % highs.length])],
      [[12.6, 12.6], [Math.max(12.6, ceilingAt(x)), Math.max(12.6, ceilingAt(right))], '#b97b4a'],
    ];
    for (const [[low0, low1], [high0, high1], color] of bands) {
      addFace(
        model,
        [
          [x, low0, BACK_Z - 0.6],
          [x, high0, BACK_Z - 0.6],
          [right, high1, BACK_Z - 0.6],
          [right, low1, BACK_Z - 0.6],
        ],
        color,
        GLOW.lamp,
      );
    }
  }
  const middle = (FROM + TO) / 2;
  const long = TO - FROM;
  model.box([middle, BALCONY - 0.5, 104.4], [long, 0.5, 3], '#a8713f', GLOW.lamp);
  model.box([middle, BALCONY + 0.95, 102.9], [long, 0.1, 0.1], '#8d5f3c', GLOW.lamp);
  const random = createRandom(83);
  for (let x = FROM + 4; x < TO; x += 2 + random() * 8) {
    const up = random() < 0.4;
    const color = must(SOMEBODY[Math.floor(random() * SOMEBODY.length)]);
    const at: Vec3 = [x, up ? BALCONY : FLOOR + 0.3, up ? 103.3 : 100.6 + random()];
    addPerson(model, at, color, 0.92 + random() * 0.14);
    if (!up && random() < 0.5) {
      model.box([x + 0.65, FLOOR + 0.3, at[2]], [0.4, 0.75, 0.3], color, GLOW.lamp);
    }
  }
  for (let x = FROM + 6, i = 0; x < TO; x += 6, i++) {
    addPendant(model, [x, 9.8 + (i % 3) * 0.5, 101.4], ceilingAt(x), 0.36);
  }
}

/** One wall of glass, in slim frames. */
function addGlassWall(model: ModelBuilder): void {
  const middle = (FROM + TO) / 2;
  for (let x = FROM, i = 0; x <= TO; x += BAY / 2, i++) {
    const height = ceilingAt(x) - FLOOR;
    const width = i % 2 === 0 ? 0.2 : 0.1;
    model.box([x, FLOOR, GLASS_Z], [width, height, width + 0.05], FRAME);
  }
  for (const y of [FLOOR, 7.2, 10.6]) {
    model.box([middle, y, GLASS_Z], [TO - FROM, y === FLOOR ? 0.35 : 0.16, 0.22], FRAME);
  }
  // props that fork to hold the roof up
  for (let x = FROM + 6; x < TO; x += 12) {
    const fork: Vec3 = [x, 8, 97.6];
    model.beam([x, FLOOR, 98.6], fork, 0.24, TIMBER, { segments: 8 });
    for (const side of [-2, 2]) {
      model.beam(fork, [x + side, ceilingAt(x + side) - 0.3, 95.4], 0.17, TIMBER, { segments: 7 });
    }
  }
  for (const x of [FROM, TO]) {
    const y = ceilingAt(x);
    const end = x + (x === TO ? 0.1 : -0.1);
    addFace(
      model,
      [
        [end, FLOOR, GLASS_Z],
        [end, FLOOR, 112],
        [end, y, 112],
        [end, y, GLASS_Z],
      ],
      '#efb56c',
      GLOW.lamp,
    );
    for (let z = GLASS_Z; z <= 112.2; z += 2.44) {
      model.box([x, FLOOR, z], [0.5, y - FLOOR, 0.2], FRAME);
    }
    for (const up of [7.2, 10.6]) {
      model.box([x, up, 106], [0.5, 0.16, 12.4], FRAME);
    }
  }
}

/** At the bottom of the hall: doors for the people who work on the ramp. */
function addGroundFloor(model: ModelBuilder): void {
  const middle = (FROM + TO) / 2;
  const long = TO - FROM;
  model.box([middle, 0, 102], [long, FLOOR, 8], '#454d6b');
  model.box([middle, 0, 97.95], [long, 0.6, 0.2], '#2b3350');
  model.box([middle, FLOOR - 0.35, 97.8], [long + 2, 0.5, 1.2], '#353d5b');
  for (let x = FROM + BAY; x < TO; x += BAY) {
    model.box([x, 0.6, 97.97], [0.1, FLOOR - 0.9, 0.1], '#3a4260');
  }
  // under the lamps, which lights.ts places
  for (let i = 0; i < 22; i++) {
    const x = -66 + i * 11;
    model.box([x, 4.05, 97.2], [0.7, 0.16, 0.7], '#2b3350');
    if (i % 3 === 0) {
      model.box([x, 0, 97.9], [4.6, 3.6, 0.3], '#2b3350');
      for (let slat = 0; slat < 6; slat++) {
        model.box(
          [x, 0.1 + slat * 0.54, 97.7],
          [4.1, 0.46, 0.1],
          slat === 4 ? '#f0bd74' : '#6c7590',
          slat === 4 ? GLOW.lamp : GLOW.none,
        );
      }
    } else if (i % 3 === 1) {
      // a doorway, open and lit
      model.box([x, 0, 97.9], [5, 3.6, 0.3], '#2b3350');
      model.box([x, 0.1, 97.7], [4.5, 3.2, 0.1], '#e0a055', GLOW.lamp);
      model.box([x, 2.4, 97.66], [4.5, 0.9, 0.1], '#f2bd72', GLOW.lamp);
      model.box([x - 1, 0.1, 97.6], [1.6, 1.1, 0.1], '#8b5c40', GLOW.lamp);
      model.box([x + 1.1, 0.1, 97.6], [1.1, 0.8, 0.1], '#74506a', GLOW.lamp);
    } else {
      model.box([x, 0, 97.9], [1.6, 2.7, 0.3], '#2b3350');
      model.box([x, 0.1, 97.7], [1.3, 2.4, 0.1], '#8a5a4c');
      model.box([x, 1.4, 97.62], [0.7, 0.8, 0.1], '#ffd08a', GLOW.lamp);
      model.box([x - 3.4, 1.6, 97.9], [3, 1.2, 0.12], '#f1b768', GLOW.lamp);
      model.box([x - 3.4, 1.6, 97.82], [0.12, 1.2, 0.1], FRAME);
    }
  }
}

/** The long hall: a wall of lit glass under one sweep of timber roof. */
function addHall(model: ModelBuilder): void {
  const ceiling = spread(FROM, TO, 48, ceilingAt);
  const body: Array<Vec2> = [
    [TO, 0],
    [FROM, 0],
  ];
  model.outline([...ceiling, ...body], 18, '#2b3350', place([0, 0, BACK_Z]));
  addGroundFloor(model);
  addIndoors(model);
  addGlassWall(model);
  addRoof(model);
}

function addTower(model: ModelBuilder): void {
  const [x, z] = [104, 196];
  model.cylinder([x, 0, z], [3.6, 2.3, 40], '#5d6788', { segments: 20 });
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const at = (radius: number, y: number): Vec3 => [
      x + Math.sin(angle) * radius,
      y,
      z + Math.cos(angle) * radius,
    ];
    model.beam(at(3.65, 0), at(2.35, 40), 0.22, '#707a9c');
    // timber fins, spreading to hold up the gallery
    model.beam(at(2.4, 38), at(5.3, 43.4), 0.3, '#a9764e');
  }
  model.cylinder([x, 39.6, z], [2.4, 4.8, 3.8], '#48526f', { segments: 20 });
  for (const y of [20, 26, 32]) {
    model.box([x - 1, y, z - 2.9], [0.5, 1.4, 0.4], '#f0c27c', GLOW.lamp);
  }
  model.cylinder([x, 43.4, z], [5.9, 5.9, 0.5], '#333c5a', { segments: 24 });
  addRail(model, [x, 43.9, z], 5.8, 24, '#8a93b0');
  model.cylinder([x, 43.9, z], [4.3, 4.3, 1.6], '#48526f', { segments: 24 });
  addCab(model, {
    at: [x, 45.5, z],
    bottom: 4.5,
    top: 6,
    height: 3.9,
    sides: 16,
    glass: ['#f3c681', '#efbf78', '#f6cd8c', '#ebb870'],
    desk: '#a8754f',
    frame: '#333c5a',
  });
  model.cylinder([x, 49.4, z], [6.7, 6.5, 0.6], '#333c5a', { segments: 24 });
  model.cylinder([x, 50, z], [6.4, 4, 0.7], '#dfe6fa', { segments: 24 });
  model.cylinder([x, 50.6, z], [1.9, 1.7, 1.6], '#48526f', { segments: 16 });
  model.cylinder([x, 52.2, z], [1.6, 0.4, 0.5], '#dfe6fa', { segments: 16 });
  model.cylinder([x, 52, z], [0.16, 0.07, 7.7], '#333c5a');
  model.box([x, 55, z], [1.8, 0.14, 0.14], '#333c5a');
  model.cylinder([x + 3, 50.4, z - 1], [0.1, 0.05, 4], '#333c5a');
  model.cylinder([x - 3.4, 50.4, z], [0.1, 0.05, 2.8], '#333c5a');
}

/** A bank of plowed snow from one end to the other. */
export function addSnowbank(
  model: ModelBuilder,
  [from, to]: [from: number, to: number],
  z: number,
  random: () => number,
  size = 1,
): void {
  for (let x = from; x < to; x += (1.1 + random() * 0.9) * size) {
    const lump = new IcosahedronGeometry((1.1 + random() * 1.1) * size, 2);
    const matrix = place([x, -0.2, z + random() * 1.6], {
      turn: [0, random() * 0.7 - 0.35, 0],
      scale: [2.3, 0.4 + random() * 0.26, 0.9],
    });
    model.add(lump, '#aebbdc', matrix);
  }
}

function addRampLife(model: ModelBuilder): void {
  addPlow(model, 16, 45);
  addDeicer(model, 43, 45);
  addPlow(model, 298, 96);
  for (const x of MASTS) {
    model.cylinder([x, 0, MAST_Z], [0.22, 0.12, 19.4], '#39425f');
    model.box([x, 19.2, MAST_Z - 0.5], [3.4, 0.7, 0.5], '#fff0cc', GLOW.lamp);
  }
  for (let i = 0; i < 21; i++) {
    const x = -66 + i * 11;
    const beside = createRandom(i + 5);
    addSnowbank(model, [x + 3, x + 6], 96.4, beside, 0.4 + beside() * 0.4);
  }
  const random = createRandom(31);
  for (let x = 190; x < 900; x += 60) {
    addSnowbank(model, [x, x + 58], 29, random, 0.5);
    addSnowbank(model, [x, x + 56], 63, random, 0.75);
  }
}

function addHangar(model: ModelBuilder, x: number, z: number, width: number): void {
  model.box([x, 0, z], [width, 15, 40], '#4a5575');
  model.outline(
    [
      [-width / 2 - 2, 0],
      [width / 2 + 2, 0],
      [0, 7],
    ],
    44,
    '#5a6586',
    place([x, 15, z - 22]),
  );
  for (let i = 0; i < 3; i++) {
    const open = i === 1;
    model.box(
      [x - width / 3 + (i * width) / 3, 0, z - 20.3],
      [width / 4.2, 11, 0.4],
      open ? '#f6b964' : '#38415e',
      open ? GLOW.lamp : GLOW.none,
    );
  }
}

export function buildOslo(): BufferGeometry {
  const model = new ModelBuilder();
  for (const jet of JETS) {
    addJet(model, jet);
  }
  addHall(model);
  for (const bridge of BRIDGES) {
    addJetBridge(model, { ...bridge, wall: GLASS_Z });
  }
  addTower(model);
  addRampLife(model);
  for (const { x, z, width } of HANGARS) {
    addHangar(model, x, z, width);
  }
  return model.build();
}
