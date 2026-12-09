/** The terminal at Tromsø: lit glass, timber, and snow on the roof. The origin is where its middle stands. */
import { PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { must } from '../../../../must.ts';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';
import { addCab, addPendant, addPerson, addRail, addSnowEdge, spread } from './building.ts';
import { addSnowbank } from './oslo.ts';

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };
const FRAME = '#262d50';
/** Where the glass is, and the wall behind it. */
const GLASS_Z = -7.1;
const BACK_Z = -3.6;
const FLOOR = 0.9;
const CEILING = 6.1;

/** The bright hall, with a few people waiting in it. */
function addHall(model: ModelBuilder): void {
  const walls = ['#ffc873', '#ffce7d', '#ffd489', '#ffcb79', '#fbc06a'];
  for (let i = 0; i < 20; i++) {
    const x = -28.5 + i * 2.85;
    const middle = x + 1.425;
    const color = must(walls[(i * 3 + (i >> 2)) % walls.length]);
    const lower = place([middle, 2.55, BACK_Z - 0.1], FACING_YOU);
    const upper = place([middle, 5.15, BACK_Z - 0.1], FACING_YOU);
    model.add(new PlaneGeometry(2.85, 3.3), color, lower, GLOW.lamp);
    model.add(new PlaneGeometry(2.85, 1.9), '#f3b262', upper, GLOW.lamp);
    model.box([x, FLOOR, GLASS_Z], [0.2, CEILING - FLOOR, 0.24], FRAME);
    model.box([middle, FLOOR, GLASS_Z], [0.09, CEILING - FLOOR, 0.14], FRAME);
    if (i % 2 === 0) {
      addPendant(model, [middle, 4.75, -5.6], CEILING, 0.26);
    }
  }
  model.box([0, CEILING - 0.1, -5.4], [57, 0.06, 3.4], '#c98748', GLOW.lamp);
  for (const [y, tall] of [
    [FLOOR, 0.3],
    [4.2, 0.14],
  ] as Array<[number, number]>) {
    model.box([0, y, GLASS_Z], [57, tall, 0.22], FRAME);
  }
  for (const side of [-28.6, 28.6]) {
    model.box([side * 0.985, FLOOR, -5.2], [0.1, CEILING - FLOOR, 3.4], '#e5a557', GLOW.lamp);
    model.box([side, FLOOR, -5.3], [0.8, CEILING - FLOOR, 4], '#3c466e');
  }
  for (const [x, tall] of [
    [-19, 1],
    [-11.4, 0.94],
    [-10.5, 1.02],
    [3.6, 0.97],
    [12, 1.04],
    [13, 0.9],
    [20.5, 1],
  ] as Array<[number, number]>) {
    addPerson(model, [x, FLOOR, -5.6], '#70483e', tall);
  }
}

/** The way in, under a little roof. */
function addEntrance(model: ModelBuilder): void {
  const x = -1.25;
  model.box([x, 0, -8.4], [6, 0.9, 3.2], '#2c3560');
  for (const side of [-2.6, 2.6]) {
    model.box([x + side, FLOOR, -8.7], [0.4, 3.4, 1.2], '#8a5a38');
  }
  model.box([x, FLOOR + 3.4, -8.8], [5.8, 0.5, 2.2], '#a06c42');
  for (const side of [-1.15, 1.15]) {
    model.box([x + side, FLOOR, -9.3], [2, 3.1, 0.06], '#ffdc9a', GLOW.lamp);
  }
  for (const side of [-2.25, 0, 2.25]) {
    model.box([x + side, FLOOR, -9.4], [0.16, 3.2, 0.16], FRAME);
  }
  model.box([x, FLOOR + 2.4, -9.4], [4.5, 0.12, 0.12], FRAME);
  addSnowEdge(
    model,
    spread(x - 2.9, x + 2.9, 8, () => FLOOR + 3.9),
    -9.9,
    0.7,
  );
}

function addWing(model: ModelBuilder): void {
  model.box([-42, 0, 4], [24, 4.4, 12], '#333c66');
  model.box([-42, 4.4, 4], [25, 0.6, 13], '#4a547e');
  for (let i = 0; i < 6; i++) {
    const x = -50 + i * 3.3;
    const matrix = place([x, 2.5, -2.1], FACING_YOU);
    model.add(new PlaneGeometry(2.4, 1.7), '#ffc26c', matrix, GLOW.lamp);
    model.box([x, 1.65, -2.15], [0.1, 1.7, 0.1], FRAME);
  }
  addSnowEdge(
    model,
    spread(-54.5, -29.5, 26, () => 5),
    -2.5,
    0.8,
  );
}

function addTower(model: ModelBuilder): void {
  const [x, z] = [46, 14];
  model.box([x, 0, z], [6, 15, 6], '#3a4468');
  for (const side of [-2.8, 2.8]) {
    model.box([x + side, 0, z - 3], [0.5, 15, 0.3], '#46507a');
  }
  for (const y of [4.4, 8, 11.6]) {
    model.box([x, y, z - 3.02], [0.8, 1.3, 0.1], '#ffc26c', GLOW.lamp);
  }
  model.cylinder([x, 14, z], [3.4, 4.9, 1.6], '#333c5e', { segments: 8 });
  model.cylinder([x, 15.6, z], [5.2, 5.2, 0.35], '#46507a', { segments: 16 });
  addRail(model, [x, 15.9, z], 5.1, 16, '#5d688f');
  addCab(model, {
    at: [x, 15.9, z],
    bottom: 3.8,
    top: 4.9,
    height: 3.3,
    sides: 8,
    glass: ['#7fc4b8', '#78bcb2', '#8acdc0'],
    desk: '#3f6f78',
    frame: '#2a3354',
  });
  model.cylinder([x, 19.2, z], [5.5, 5.3, 0.6], '#333c5e', { segments: 16 });
  model.cylinder([x, 19.8, z], [5.2, 3, 0.5], '#dfe6fa', { segments: 16 });
  model.cylinder([x, 20, z], [0.14, 0.05, 5.9], '#333c5e');
  model.box([x, 22.6, z], [1.5, 0.1, 0.1], '#333c5e');
  model.cylinder([x + 2.6, 20, z], [0.08, 0.04, 2.6], '#333c5e');
}

export function buildTerminal(): BufferGeometry {
  const model = new ModelBuilder();
  model.box([0, 0, 0], [60, 0.9, 18], '#2c3560');
  model.box([0, 0.9, 2.7], [58, 5.2, 12.6], '#3c466e');
  // a timber eave, then the roof
  model.box([0, 6.1, -1], [64, 0.7, 22], '#8a5a38');
  model.box([0, 6.8, 0], [62, 0.9, 20], '#46507c');
  model.box([6, 7.6, 2], [30, 2.4, 12], '#3a4470');
  addSnowEdge(
    model,
    spread(-32, 32, 70, () => 6.8),
    -12,
    0.8,
  );
  addSnowEdge(
    model,
    spread(-9, 21, 34, () => 10),
    -4,
    0.7,
  );
  addHall(model);
  addEntrance(model);
  addWing(model);
  addTower(model);
  for (let x = -24; x <= 28; x += 6.5) {
    model.beam([x, 0.8, -10.6], [x, 6.2, -10.6], 0.16, '#a06c42', { segments: 8 });
    model.beam([x, 4.9, -10.6], [x, 6.1, -8.6], 0.1, '#a06c42');
  }
  const random = createRandom(23);
  addSnowbank(model, [-70, -30], -12, random, 0.9);
  addSnowbank(model, [34, 90], -12, random, 0.9);
  addSnowbank(model, [-16, 10], -13, random, 0.55);
  return model.build();
}
