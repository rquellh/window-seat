/** The terminal at Juneau: timber and glass, under a broad gable. The origin is where its middle stands. */
import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec2, Vec3 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';
import { addFir } from './firs.ts';

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };
const CEDAR = '#a9764b';
const DARK_CEDAR = '#7d5436';
const ROOF = '#3f5f58';

/** Two slopes of roof over a gable, its ridge pointing at you. */
function addGable(model: ModelBuilder, x: number, half: number, eaves: number, rise: number): void {
  const length = Math.hypot(half, rise);
  const turn = Math.atan2(rise, half);
  for (const side of [-1, 1]) {
    const slab = new BoxGeometry(length + 1.6, 0.5, 24);
    const matrix = place([x + (side * (half + 0.5)) / 2, eaves + rise / 2, -1.5], {
      turn: [0, 0, -side * turn],
    });
    model.add(slab, ROOF, matrix);
    // the beam along its edge
    const edge = new BoxGeometry(length + 1.6, 0.75, 0.4);
    const front = place([x + (side * (half + 0.5)) / 2, eaves + rise / 2 - 0.25, -13.6], {
      turn: [0, 0, -side * turn],
    });
    model.add(edge, DARK_CEDAR, front);
  }
}

function addHall(model: ModelBuilder): void {
  const gable: Array<Vec2> = [
    [-13, 0],
    [13, 0],
    [0, 6],
  ];
  model.box([0, 0, 0], [26, 5.6, 18], CEDAR);
  model.outline(gable, 18, CEDAR, place([0, 5.6, -9]));
  addGable(model, 0, 14, 5.5, 6.45);
  // glass up into the gable
  for (let i = 0; i < 8; i++) {
    const x = -9.6 + i * 2.75;
    const top = 5.3 + (1 - Math.abs(x) / 13) * 4.2;
    const matrix = place([x, 0.9 + top / 2, -9.1], FACING_YOU);
    model.add(new PlaneGeometry(2.35, top), i % 3 === 1 ? '#bcd6dc' : '#a9c9d3', matrix);
  }
  for (const y of [3.1, 5.5]) {
    model.box([0, y, -9.25], [24, 0.28, 0.3], DARK_CEDAR);
  }
  // posts and a brace
  for (const x of [-12.5, -6.4, 6.4, 12.5]) {
    model.cylinder([x, 0, -12.6], [0.42, 0.38, 5.6 + (12.5 - Math.abs(x)) * 0.4], DARK_CEDAR);
  }
  model.box([0, 7, -12.7], [17.5, 0.5, 0.4], DARK_CEDAR);
  model.box([0, 7.3, -12.9], [15, 2.3, 0.3], '#24483f');
  model.beam([0, 9.6, -12.7], [0, 11.4, -12.7], 0.25, DARK_CEDAR);
}

/** A long, low wing with a lean roof. */
function addWing(model: ModelBuilder, x: number, length: number): void {
  model.box([x, 0, 2], [length, 1.3, 14], '#8b8d88');
  model.box([x, 1.3, 2], [length, 3, 14], CEDAR);
  const roof = new BoxGeometry(length + 2, 0.4, 18.5);
  model.add(roof, ROOF, place([x, 4.8, 0.5], { turn: [-0.06, 0, 0] }));
  model.box([x, 4.05, -8.6], [length + 2, 0.4, 0.3], DARK_CEDAR);
  for (let i = 0; i < Math.floor(length / 3); i++) {
    const at = x - length / 2 + 1.8 + i * 3;
    const warm = i % 4 === 2;
    const matrix = place([at, 2.7, -5.1], FACING_YOU);
    model.add(
      new PlaneGeometry(2.4, 1.9),
      warm ? '#ffe6b4' : '#a9c9d3',
      matrix,
      warm ? GLOW.lamp : GLOW.none,
    );
    model.box([at + 1.5, 1.3, -5.2], [0.2, 3, 0.2], DARK_CEDAR);
  }
}

/** Planters, carts and a windsock. */
function addYard(model: ModelBuilder): void {
  for (let i = 0; i < 9; i++) {
    const random = createRandom(300 + i * 71);
    random();
    const x = -42 + i * 10.4;
    model.box([x, 0, -14.6], [3.4, 0.7, 1.2], DARK_CEDAR);
    for (let j = 0; j < 6; j++) {
      const color = ['#d8569a', '#f0d75e', '#b36bd0'][(i + j) % 3] ?? '#d8569a';
      const at: Vec3 = [x - 1.3 + j * 0.52, 0.9, -14.6 + random() * 0.5 - 0.25];
      model.add(new IcosahedronGeometry(0.26, 0), j % 2 ? color : '#5d8a50', place(at));
    }
  }
  model.cylinder([34, 0, -20], [0.12, 0.08, 7], '#dfe3e2');
  const sock = new CylinderGeometry(0.28, 0.5, 2.6, 10, 1, true);
  model.add(sock, '#ef7d3c', place([32.7, 6.7, -20], { turn: [0, 0, Math.PI / 2 - 0.35] }));
}

function addFirs(model: ModelBuilder): void {
  const random = createRandom(61);
  for (let i = 0; i < 44; i++) {
    const x = -120 + i * 6.4 + random() * 4;
    const z = 22 + random() * 26;
    // low on your right, so that the glacier shows
    const size = Math.abs(x + 40) < 36 ? 0.8 + 0.5 * random() : 2.6 + random() * 2.4;
    addFir(model, [x, 0, z], size, ['#2f5244', '#375c4a', '#2a4a40'][i % 3]);
  }
  for (const [x, z, size] of [
    [-41, -9, 1.6],
    [39, -11, 2.6],
    [46, -8, 3.6],
  ] as const) {
    addFir(model, [x, 0, z], size, '#31564a');
  }
}

export function buildTerminal(): BufferGeometry {
  const model = new ModelBuilder();
  addHall(model);
  addWing(model, -27, 28);
  addWing(model, 29, 32);
  addYard(model);
  addFirs(model);
  return model.build();
}
