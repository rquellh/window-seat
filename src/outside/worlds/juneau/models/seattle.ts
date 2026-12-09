/** The airport at Seattle: a long glass terminal, quiet jets, a fuel truck. */
import { BoxGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec2 } from '../../../models/builder.ts';
import { addJet } from '../../../models/jet.ts';
import type { JetSpec } from '../../../models/jet.ts';
import { addBaggageCart, addCone, addFuelTruck } from '../../../models/vehicles.ts';
import { addBridges, addConcourse, addTower } from './concourse.ts';

const SPRUCE = { tail: '#1d4d3f', logo: '#f1e6c9' };
const CREAM = { tail: '#e6d9b8', logo: '#1d4d3f' };
const SLATE = { tail: '#3c5a70', logo: '#e3b870' };

const JETS: Array<JetSpec> = [
  { x: 45, z: 60, facing: 1, ...SPRUCE },
  { x: 112, z: 66, facing: 1, ...SLATE },
  { x: 168, z: 66, facing: -1, ...SPRUCE },
  { x: 420, z: 150, facing: 1, ...CREAM },
  { x: 820, z: 165, facing: -1, ...SPRUCE },
];

/** Where the tall lamps over the ramp stand. */
export const MASTS = [4, 64, 124];

function addRamp(model: ModelBuilder): void {
  addFuelTruck(model, 17, 44, { cab: '#2f6a56', tank: '#eee5cf' });
  addBaggageCart(model, 52, 45, ['#7a5a48', '#39617a', '#2f3d46']);
  addBaggageCart(model, 55.4, 45, ['#39617a', '#a98d52', '#7a3f45']);
  for (const [i, x] of [14, 21, 33, 44, 66, 80].entries()) {
    addCone(model, x, 36 + (i % 3) * 3);
  }
  for (const x of MASTS) {
    model.cylinder([x, 0, 97], [0.16, 0.1, 15], '#4b565e');
    model.box([x, 15, 96.6], [2.2, 0.4, 0.4], '#ffeccb', GLOW.lamp);
  }
}

/** A hangar with a wide door under a gable. One has its doors open on a tail in the light. */
function addHangar(model: ModelBuilder, x: number, open: boolean): void {
  model.box([x, 0, 205.5], [54, 11, 29], '#56656d');
  model.box([x, 0, 205.4], [54.3, 1.2, 29.4], '#434f56');
  model.outline(
    [
      [-27, 0],
      [27, 0],
      [0, 5.2],
    ],
    29,
    '#4d5b63',
    place([x, 11, 191]),
  );
  const [half, rise] = [29, 5.6];
  for (const side of [-1, 1]) {
    const slope = new BoxGeometry(Math.hypot(half, rise), 0.6, 33);
    const at = place([x + (side * half) / 2, 11 + rise / 2, 205], {
      turn: [0, 0, -side * Math.atan2(rise, half)],
    });
    model.add(slope, '#39464e', at);
    // trusses
    model.beam([x, 15.6, 190.7], [x + side * 14, 11.2, 190.7], 0.22, '#7c898f');
    model.beam([x + side * 9, 11.2, 190.7], [x + side * 9, 14.2, 190.7], 0.22, '#7c898f');
    model.beam([x, 11.2, 190.7], [x + side * 9, 14.2, 190.7], 0.22, '#7c898f');
    for (const z of [196, 202, 208, 214]) {
      model.box([x + side * 27.1, 5.4, z], [0.3, 1.8, 4], '#97a5aa');
    }
  }
  model.box([x, 10.2, 190.6], [54.4, 0.9, 0.6], '#2f6a56');
  for (let i = 0; i < 6; i++) {
    const at = x - 20 + i * 8;
    const lit = open && (i === 2 || i === 3);
    model.box([at, 0, 190.6], [7.7, 9.4, 0.5], lit ? '#f0d09a' : '#7b898f', lit ? 1 : 0);
    if (!lit) {
      model.box([at, 6.3, 190.2], [6.4, 1.3, 0.3], open ? '#e2c793' : '#a3b0b3', open ? 1 : 0);
      model.box([at, 3, 190.2], [7.7, 0.2, 0.3], '#69777d');
    }
    model.box([at + 4, 0, 190.5], [0.25, 9.4, 0.6], '#4a575e');
  }
  if (open) {
    const tail: Array<Vec2> = [
      [-5, 3.4],
      [4.6, 3.4],
      [3.4, 8.6],
      [0.8, 8.6],
      [-2.4, 4.8],
    ];
    model.outline(tail, 0.1, '#2c5548', place([x, 0, 190.1]));
    model.wheel([x + 0.2, 2.6, 189.8], 1.3, 0.1, '#8d9390', 20);
  }
}

function addHangars(model: ModelBuilder): void {
  for (const [i, x] of [330, 520, 780].entries()) {
    addHangar(model, x, i === 0);
  }
}

export function buildSeattle(): BufferGeometry {
  const model = new ModelBuilder();
  for (const jet of JETS) {
    addJet(model, jet);
  }
  addConcourse(model);
  addBridges(model);
  addTower(model);
  addRamp(model);
  addHangars(model);
  return model.build();
}
