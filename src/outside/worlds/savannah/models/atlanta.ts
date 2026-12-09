/** The airport at Atlanta: the ramp you leave from, then hangars down the field. */
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder } from '../../../models/builder.ts';
import { addJet } from '../../../models/jet.ts';
import type { JetSpec } from '../../../models/jet.ts';
import { addBaggageCart, addCone, addFuelTruck, addTug } from '../../../models/vehicles.ts';
import { addBridges, addConcourse, addHangars, addTower } from './concourse.ts';

const TEAL = { tail: '#1f6f78', logo: '#8fc7c2' };
const RUST = { tail: '#b5523e', logo: '#f0c9a0' };
const NAVY = { tail: '#27466f', logo: '#c8d4e0' };

const JETS: Array<JetSpec> = [
  { x: 33, z: 50, facing: 1, ...TEAL },
  { x: 92, z: 62, facing: 1, ...RUST },
  { x: 146, z: 60, facing: -1, ...NAVY },
  { x: 350, z: 150, facing: 1, ...NAVY },
  { x: 545, z: 175, facing: -1, ...RUST },
  { x: 900, z: 160, facing: 1, ...TEAL },
];

/** Where the tall lamps over the ramp stand. */
export const MASTS = [2, 40, 78, 130];

function addRampLife(model: ModelBuilder): void {
  addTug(model, 21.2, 27);
  addBaggageCart(model, 18, 27, ['#b0553f', '#3f5f86', '#2d3640', '#7a8a4e']);
  addBaggageCart(model, 14.6, 27, ['#3f5f86', '#a8864a', '#8b4a52']);
  addBaggageCart(model, 11.2, 27, ['#2d3640', '#b0553f', '#4d7a78', '#3f5f86']);
  addTug(model, 62, 34);
  for (const x of [58.5, 55]) {
    addBaggageCart(model, x, 34, ['#3f5f86', '#b0553f', '#a8864a']);
  }
  for (const [i, x] of [13, 22.5, 30, 41, 47, 70, 81, 95, 110].entries()) {
    addCone(model, x, 31 + (i % 3) * 3.2);
  }
  addFuelTruck(model, 49.4, 39, { cab: '#d9dcd8', tank: '#c4c9cb' });
  for (const x of MASTS) {
    model.cylinder([x, 0, 92], [0.18, 0.1, 19], '#4b5259');
    model.box([x, 19, 91.7], [2.6, 0.5, 0.4], '#ffe9bd', GLOW.lamp);
  }
}

export function buildAtlanta(): BufferGeometry {
  const model = new ModelBuilder();
  for (const jet of JETS) {
    addJet(model, jet);
  }
  addConcourse(model);
  addBridges(model);
  addTower(model);
  addRampLife(model);
  addHangars(model);
  return model.build();
}
