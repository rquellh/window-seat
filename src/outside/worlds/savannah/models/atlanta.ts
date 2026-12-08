/** The airport at Atlanta: the ramp you leave from, then hangars down the field. */
import { ConeGeometry, CylinderGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import { addJet } from '../../../models/jet.ts';
import type { JetSpec } from '../../../models/jet.ts';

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

function addTerminal(model: ModelBuilder): void {
  model.box([50, 0, 108], [260, 5.2, 26], '#59616a');
  model.box([50, 5.2, 107], [256, 5.6, 26], '#4a525b', GLOW.smallWindows);
  model.box([50, 10.8, 106], [264, 1.1, 32], '#39414a');
  model.box([20, 11.9, 112], [46, 3.6, 16], '#525a63', GLOW.smallWindows);
  model.box([20, 15.5, 112], [50, 0.7, 20], '#39414a');
  for (let x = -60; x < 170; x += 9) {
    model.box([x, 1.2, 94.8], [3, 2.1, 0.3], '#ffd28a', GLOW.lamp);
  }
  // jet bridges
  for (const x of [-6, 52, 78, 122]) {
    model.box([x, 3.6, 84], [2.8, 2.8, 24], '#6a727a', GLOW.smallWindows);
    model.cylinder([x, 0, 74], [0.5, 0.5, 3.6], '#454c53');
    model.cylinder([x, 3.2, 72], [2, 2, 3.4], '#59616a', { segments: 16 });
  }
}

function addTower(model: ModelBuilder): void {
  model.cylinder([99, 0, 190], [3.2, 2.5, 38], '#6d757c', { segments: 16 });
  model.cylinder([99, 38, 190], [3, 5.4, 3.2], '#59616a', { segments: 16 });
  model.cylinder([99, 41.2, 190], [5, 5.5, 3.4], '#f3cf8c', { glow: GLOW.lamp });
  model.cylinder([99, 44.6, 190], [5.8, 4.4, 1.2], '#3c444c', { segments: 16 });
  model.cylinder([99, 45.8, 190], [0.15, 0.05, 7], '#3c444c');
}

function addTug(model: ModelBuilder, x: number, z: number): void {
  model.box([x, 0.4, z], [2.3, 0.75, 1.4], '#e0a63a');
  model.box([x - 0.35, 1.15, z], [0.9, 0.8, 1.25], '#39424a');
  model.box([x - 0.35, 1.95, z], [1.1, 0.1, 1.4], '#e0a63a');
  for (const side of [-1, 1]) {
    model.wheel([x + side * 0.75, 0.36, z], 0.36, 1.5, '#15181c');
  }
  model.box([x - 0.35, 2.05, z], [0.16, 0.16, 0.16], '#ffb347', GLOW.lamp);
}

function addBaggageCart(model: ModelBuilder, x: number, z: number, bags: Array<string>): void {
  model.box([x, 0.45, z], [2.6, 0.16, 1.5], '#3a4046');
  model.box([x, 2.15, z], [2.7, 0.1, 1.6], '#4b5259');
  for (const along of [-1, 1]) {
    for (const across of [-1, 1]) {
      model.box([x + along * 1.25, 0.5, z + across * 0.7], [0.08, 1.7, 0.08], '#343a40');
      model.wheel([x + along * 0.85, 0.26, z + across * 0.62], 0.26, 0.2, '#14171b');
    }
  }
  for (const [i, color] of bags.entries()) {
    const odd = i % 2;
    const height = 0.55 + ((i * 37) % 5) * 0.13;
    const bagX = x - 0.85 + i * 0.62 + odd * 0.04;
    model.box([bagX, 0.61, z + odd * 0.12 - 0.1], [0.54, height, 1], color);
  }
  model.beam([x + 1.3, 0.4, z], [x + 2.1, 0.4, z], 0.05, '#2a2f34');
}

function addFuelTruck(model: ModelBuilder): void {
  model.box([46, 0.9, 39], [2, 1.9, 2.1], '#d9dcd8');
  const tank = new CylinderGeometry(1.1, 1.1, 5.4, 18);
  model.add(tank, '#c4c9cb', place([50, 2, 39], { turn: [0, 0, Math.PI / 2] }));
  model.box([49, 0.6, 39], [8, 0.3, 1.9], '#2c3137');
  for (const x of [45.6, 49.5, 52]) {
    model.wheel([x, 0.5, 39], 0.5, 2, '#15181c');
  }
}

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
    const z = 31 + (i % 3) * 3.2;
    model.add(new ConeGeometry(0.2, 0.62, 10), '#ea6a30', place([x, 0.33, z]));
    model.box([x, 0, z], [0.46, 0.05, 0.46], '#33383d');
  }
  addFuelTruck(model);
  for (const x of MASTS) {
    model.cylinder([x, 0, 92], [0.18, 0.1, 19], '#4b5259');
    model.box([x, 19, 91.7], [2.6, 0.5, 0.4], '#ffe9bd', GLOW.lamp);
  }
}

interface Hangar {
  x: number;
  z: number;
  width: number;
  height: number;
}

const HANGARS: Array<Hangar> = [
  { x: 330, z: 190, width: 90, height: 18 },
  { x: 520, z: 230, width: 70, height: 14 },
  { x: 900, z: 210, width: 110, height: 20 },
];

function addHangar(model: ModelBuilder, { x, z, width, height }: Hangar): void {
  model.box([x, 0, z], [width, height, 40], '#7b8388');
  model.box([x, height, z], [width + 4, 1.4, 44], '#4d555c');
  for (let i = 0; i < 3; i++) {
    const open = i === 1;
    model.box(
      [x - width / 3 + (i * width) / 3, 0, z - 20.2],
      [width / 4.2, height * 0.7, 0.4],
      open ? '#f4cd88' : '#5d656b',
      open ? GLOW.lamp : GLOW.none,
    );
  }
}

export function buildAtlanta(): BufferGeometry {
  const model = new ModelBuilder();
  for (const jet of JETS) {
    addJet(model, jet);
  }
  addTerminal(model);
  addTower(model);
  addRampLife(model);
  for (const hangar of HANGARS) {
    addHangar(model, hangar);
  }
  return model.build();
}
