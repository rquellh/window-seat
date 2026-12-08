/** The airport at Oslo in the snow: the ramp you leave from, then hangars down the field. */
import { IcosahedronGeometry, PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { must } from '../../../../must.ts';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec2, Vec3 } from '../../../models/builder.ts';
import { addJet } from '../../../models/jet.ts';
import type { JetSpec } from '../../../models/jet.ts';
import { createRandom } from '../../../random.ts';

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

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };
const GLASS = ['#ffc670', '#ffd48c', '#f7b25c', '#ffdfa6'];

/** The long hall: a wall of lit glass under one sweep of timber roof. */
function addHall(model: ModelBuilder): void {
  const from = -70;
  const to = 178;
  const panes = 62;
  model.box([54, 0, 112], [to - from, 12, 24], '#2b3350');
  model.box([54, 0, 99.5], [to - from + 4, 4.4, 3], '#39405c');
  for (let i = 0; i < panes; i++) {
    const x = from + 2 + (i * (to - from)) / panes;
    for (const [row, y] of [6.4, 9.6].entries()) {
      const dim = (i * 7 + row * 5) % 11 === 0;
      const color = dim ? '#8f7a68' : must(GLASS[(i * 5 + row * 3) % GLASS.length]);
      model.add(new PlaneGeometry(3.4, 2.8), color, place([x, y, 99.9], FACING_YOU), GLOW.lamp);
    }
    if (i % 3 === 0) {
      model.beam([x - 2, 4.4, 99], [x - 2, 12.4, 96], 0.2, '#b07a4a');
    }
  }
  // doors at the bottom, and the lamps over them
  for (let x = from + 6; x < to; x += 11) {
    model.box([x, 0.6, 97.8], [3.6, 2.4, 0.2], '#f2b15a', GLOW.lamp);
  }
  const top: Array<Vec2> = [];
  for (let i = 0; i <= 24; i++) {
    const k = i / 24;
    top.push([from - 6 + k * (to - from + 12), 12.4 + 4.6 * Math.sin(k * Math.PI) + 1.2 * k]);
  }
  const under = top.map(([x, y]): Vec2 => [x, y - 1.1]).reverse();
  model.outline([...top, ...under], 36, '#8a5836', place([0, 0, 92]));
  const snow = top.map(([x, y]): Vec2 => [x, y + 0.55]).reverse();
  model.outline([...top, ...snow], 36.6, '#dfe6fa', place([0, 0, 91.7]));
}

function addJetBridge(model: ModelBuilder, x: number): void {
  model.box([x, 4, 86], [3, 3, 24], '#5d6682', GLOW.smallWindows);
  model.cylinder([x, 0, 76], [0.5, 0.5, 4], '#3f4762');
  model.cylinder([x, 3.6, 73], [2, 2, 3.6], '#4f5874', { segments: 16 });
}

function addTower(model: ModelBuilder): void {
  model.cylinder([104, 0, 196], [3, 2.2, 42], '#5d6788', { segments: 16 });
  model.cylinder([104, 42, 196], [2.6, 6, 4], '#48526f', { segments: 16 });
  model.cylinder([104, 46, 196], [5.4, 6.2, 3.6], '#f0c27c', { glow: GLOW.lamp, segments: 20 });
  model.cylinder([104, 49.6, 196], [6.6, 4.6, 1.4], '#333c5a', { segments: 20 });
  model.cylinder([104, 51, 196], [0.15, 0.05, 8], '#333c5a');
}

function addWheels(model: ModelBuilder, xs: Array<number>, z: number): void {
  for (const x of xs) {
    model.wheel([x, 0.48, z - 0.85], 0.48, 0.5, '#12151f');
  }
}

/** A snowplow, its blade to the left. */
function addPlow(model: ModelBuilder, [x, , z]: Vec3): void {
  model.box([x, 0.7, z], [6.2, 0.5, 2], '#20273c');
  model.box([x - 1.2, 1.2, z], [3.8, 1.5, 2.2], '#d8892c');
  model.box([x + 2, 1.2, z], [2, 2, 2.2], '#e39a38');
  model.box([x + 2.1, 2, z - 1.12], [1.4, 0.9, 0.1], '#ffdca0', GLOW.lamp);
  model.box([x + 2, 3.2, z], [0.3, 0.2, 0.3], '#ffb040', GLOW.lamp);
  addWheels(model, [x - 2, x - 0.4, x + 2], z);
  model.outline(
    [
      [0, 0.1],
      [0.5, 0.1],
      [0.9, 0.7],
      [0.7, 1.6],
      [0.2, 1.7],
      [0.4, 0.8],
    ],
    4,
    '#e7a63e',
    place([x + 4, 0, z + 2], { turn: [0, 0.5, 0] }),
  );
  model.box([x + 3.1, 0.9, z - 0.9], [0.1, 0.3, 0.4], '#fff2cc', GLOW.lamp);
}

/** A de-icing truck, with someone up in its basket. */
function addDeicer(model: ModelBuilder, [x, , z]: Vec3): void {
  model.box([x, 0.7, z], [8.4, 0.5, 2.2], '#20273c');
  model.box([x - 1, 1.2, z], [5.6, 2, 2.3], '#cdd4e2');
  model.box([x - 1, 2, z - 1.17], [5.4, 0.5, 0.06], '#c24a3c');
  model.box([x + 3, 1.2, z], [1.9, 2.1, 2.3], '#dfe4ee');
  model.box([x + 3.1, 2, z - 1.17], [1.3, 0.9, 0.1], '#ffdca0', GLOW.lamp);
  addWheels(model, [x - 3, x - 1.6, x + 2.8], z);
  model.beam([x - 2.6, 3, z], [x + 1.4, 8.6, z], 0.28, '#dfa03c');
  model.beam([x + 1.4, 8.6, z], [x - 2.4, 10.6, z + 3], 0.2, '#dfa03c');
  model.box([x - 2.6, 9.9, z + 3], [1.6, 1.6, 1.4], '#e8b04c');
  model.box([x - 2.6, 10.6, z + 2.28], [1.2, 0.7, 0.05], '#ffe2a8', GLOW.lamp);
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
  addPlow(model, [16, 0, 45]);
  addDeicer(model, [43, 0, 45]);
  addPlow(model, [298, 0, 96]);
  for (const x of MASTS) {
    model.cylinder([x, 0, MAST_Z], [0.22, 0.12, 19.4], '#39425f');
    model.box([x, 19.2, MAST_Z - 0.5], [3.4, 0.7, 0.5], '#fff0cc', GLOW.lamp);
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
  for (const x of [-8, 53, 80, 124]) {
    addJetBridge(model, x);
  }
  addTower(model);
  addRampLife(model);
  for (const { x, z, width } of HANGARS) {
    addHangar(model, x, z, width);
  }
  return model.build();
}
