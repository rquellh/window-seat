/** The airport at Seattle: a long glass terminal, quiet jets, a fuel truck. */
import { ConeGeometry, CylinderGeometry, PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { addJet } from '../../../models/jet.ts';
import type { JetSpec } from '../../../models/jet.ts';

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

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };
const TIMBER = '#8a6a4c';

/** Where the tall lamps over the ramp stand. */
export const MASTS = [4, 64, 124];

/** Bays of lit glass between posts of timber, under a long roof. */
function addTerminal(model: ModelBuilder): void {
  model.box([60, 0, 112], [300, 3.4, 24], '#4c5860');
  model.box([60, 3.4, 113], [300, 7.4, 22], '#3f4c56');
  for (let i = 0; i < 50; i++) {
    const x = -87 + i * 6;
    const warm = ['#fbdfb2', '#f3cd98', '#e9c597', '#ffe8c6'][(i * 7) % 4] ?? '#ffe2ae';
    model.add(new PlaneGeometry(5.5, 3.1), warm, place([x, 5.4, 101.9], FACING_YOU), GLOW.lamp);
    model.add(
      new PlaneGeometry(5.5, 2.3),
      '#c9bfa6',
      place([x, 8.4, 101.9], FACING_YOU),
      GLOW.lamp,
    );
    model.box([x, 3.8, 101.8], [0.16, 6, 0.1], '#5d5a52');
    model.box([x + 3, 0, 101.4], [0.45, 11, 0.7], TIMBER);
    if (i % 3 === 0) {
      model.box([x, 0.4, 99.9], [2.6, 2.3, 0.2], '#e9c78e', GLOW.lamp);
    }
  }
  model.box([60, 6.95, 101.6], [300, 0.3, 0.4], '#36424b');
  model.box([60, 10.9, 110], [308, 0.5, 30], TIMBER);
  model.box([60, 11.4, 111], [304, 0.9, 30], '#34414a');
  // bridges to the jets
  for (const x of [58, 125]) {
    model.box([x, 3.6, 86], [2.8, 2.9, 32], '#5c6871', GLOW.smallWindows);
    model.cylinder([x, 0, 74], [0.5, 0.5, 3.6], '#454f57');
    model.cylinder([x, 3.3, 71], [2, 2, 3.3], '#505c65', { segments: 16 });
  }
}

function addTower(model: ModelBuilder): void {
  model.cylinder([128, 0, 205], [3.4, 2.4, 40], '#7d8890', { segments: 16 });
  model.cylinder([128, 40, 205], [2.6, 5.2, 3], '#65717a', { segments: 16 });
  model.cylinder([128, 43, 205], [5, 5.4, 3.2], '#f2d7a4', { glow: GLOW.lamp });
  model.cylinder([128, 46.2, 205], [5.8, 4.4, 1.1], '#46525b', { segments: 16 });
}

function addFuelTruck(model: ModelBuilder, x: number, z: number): void {
  model.box([x, 0.6, z], [9, 0.35, 2], '#2b333a');
  model.box([x - 3.4, 0.9, z], [2.1, 1.1, 2.2], '#2f6a56');
  model.box([x - 3.1, 2, z], [1.5, 0.95, 2.1], '#26323a');
  model.box([x - 3.1, 2.95, z], [1.7, 0.14, 2.2], '#2f6a56');
  const tank = new CylinderGeometry(1.15, 1.15, 5.8, 20);
  model.add(tank, '#eee5cf', place([x + 1.3, 2.15, z], { turn: [0, 0, Math.PI / 2] }));
  model.box([x + 1.3, 1.95, z - 1.15], [5.4, 0.28, 0.06], '#2f6a56');
  for (const along of [-3.4, 1.8, 3.2]) {
    model.wheel([x + along, 0.52, z], 0.52, 2.1, '#171b1f', 18);
  }
  model.box([x - 3.1, 3.1, z], [0.24, 0.2, 0.24], '#ffb347', GLOW.lamp);
  model.box([x - 4.5, 1.15, z - 0.7], [0.08, 0.26, 0.4], '#fff0c8', GLOW.lamp);
}

function addCart(model: ModelBuilder, x: number, z: number, bags: Array<string>): void {
  model.box([x, 0.45, z], [2.6, 0.16, 1.5], '#39434b');
  for (const along of [-0.85, 0.85]) {
    model.wheel([x + along, 0.26, z], 0.26, 1.4, '#14181c');
  }
  for (const [i, color] of bags.entries()) {
    model.box([x - 0.85 + i * 0.6, 0.61, z], [0.5, 0.6 + (i % 2) * 0.25, 1], color);
  }
  model.beam([x + 1.3, 0.4, z], [x + 2.1, 0.4, z], 0.05, '#2a3238');
}

function addRamp(model: ModelBuilder): void {
  addFuelTruck(model, 17, 44);
  addCart(model, 52, 45, ['#7a5a48', '#39617a', '#2f3d46']);
  addCart(model, 55.4, 45, ['#39617a', '#a98d52', '#7a3f45']);
  for (const [i, x] of [14, 21, 33, 44, 66, 80].entries()) {
    model.add(new ConeGeometry(0.2, 0.62, 10), '#e8703a', place([x, 0.33, 36 + (i % 3) * 3]));
  }
  for (const x of MASTS) {
    model.cylinder([x, 0, 97], [0.16, 0.1, 15], '#4b565e');
    model.box([x, 15, 96.6], [2.2, 0.4, 0.4], '#ffeccb', GLOW.lamp);
  }
}

function addHangars(model: ModelBuilder): void {
  for (const x of [330, 520, 780]) {
    model.box([x, 0, 205], [54, 11, 30], '#5f6d74');
    model.outline(
      [
        [-29, 0],
        [29, 0],
        [0, 5.5],
      ],
      32,
      '#4b5960',
      place([x, 11, 189]),
    );
    for (let i = 0; i < 6; i++) {
      const lit = i === 2 || i === 3;
      const color = lit ? '#f3d6a4' : '#77858b';
      model.box([x - 20 + i * 8, 0, 189.8], [7.4, 8.6, 0.3], color, lit ? GLOW.lamp : GLOW.none);
    }
  }
}

export function buildSeattle(): BufferGeometry {
  const model = new ModelBuilder();
  for (const jet of JETS) {
    addJet(model, jet);
  }
  addTerminal(model);
  addTower(model);
  addRamp(model);
  addHangars(model);
  return model.build();
}
