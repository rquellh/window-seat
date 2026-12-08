/** The terminal at Tromsø: lit glass, timber, and snow on the roof. The origin is where its middle stands. */
import { PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';
import { addSnowbank } from './oslo.ts';

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };

function addPanes(model: ModelBuilder): void {
  for (let i = 0; i < 20; i++) {
    const color = (i * 5) % 4 === 0 ? '#ffe2a0' : '#ffc26c';
    const x = -27 + i * 2.85;
    model.add(new PlaneGeometry(2.5, 3), color, place([x, 2.4, -7.1], FACING_YOU), GLOW.lamp);
    if (i % 7 !== 3) {
      const upper = place([x, 5, -7.1], FACING_YOU);
      model.add(new PlaneGeometry(2.5, 1.3), '#f3ac58', upper, GLOW.lamp);
    }
  }
  for (let i = 0; i < 6; i++) {
    const matrix = place([-50 + i * 3.3, 2.5, -2.1], FACING_YOU);
    model.add(new PlaneGeometry(2.4, 1.7), '#ffc26c', matrix, GLOW.lamp);
  }
}

function addTower(model: ModelBuilder): void {
  model.box([46, 0, 14], [6, 15, 6], '#3a4468');
  model.cylinder([46, 15, 14], [3.4, 5, 1.6], '#333c5e', { segments: 8 });
  model.cylinder([46, 16.6, 14], [4.6, 5, 2.6], '#7fc4b8', { glow: GLOW.lamp, segments: 8 });
  model.cylinder([46, 19.2, 14], [5.4, 5, 0.7], '#333c5e', { segments: 8 });
  model.cylinder([46, 19.9, 14], [0.12, 0.05, 6], '#333c5e');
}

function addSpruce(model: ModelBuilder, x: number, z: number, height: number): void {
  for (let i = 0; i < 5; i++) {
    const bottom = height * (0.2 - i * 0.034);
    model.cylinder([x, height * (0.1 + i * 0.16), z], [bottom, 0.05, height * 0.27], '#16213c', {
      segments: 9,
    });
  }
}

export function buildTerminal(): BufferGeometry {
  const model = new ModelBuilder();
  model.box([0, 0, 0], [60, 0.9, 18], '#2c3560');
  model.box([0, 0.9, 1], [58, 5.2, 16], '#3c466e');
  // a timber eave, then the roof
  model.box([0, 6.1, -1], [64, 0.7, 22], '#8a5a38');
  model.box([0, 6.8, 0], [62, 0.9, 20], '#46507c');
  model.box([6, 7.6, 2], [30, 2.4, 12], '#3a4470');
  model.box([-42, 0, 4], [24, 4.4, 12], '#333c66');
  model.box([-42, 4.4, 4], [25, 0.6, 13], '#4a547e');
  addPanes(model);
  addTower(model);
  for (let x = -24; x <= 28; x += 6.5) {
    model.beam([x, 0.8, -10.6], [x, 6.2, -10.6], 0.16, '#a06c42');
  }
  const random = createRandom(23);
  addSnowbank(model, [-70, -30], -12, random, 0.9);
  addSnowbank(model, [34, 90], -12, random, 0.9);
  addSnowbank(model, [-16, 10], -13, random, 0.55);
  for (const [x, z, height] of [
    [-36, -8, 9],
    [-60, 4, 11],
    [-66, 0, 8],
    [34, -6, 10],
    [37.5, -4, 7],
    [60, 2, 12],
    [66, 6, 9],
    [73, 0, 7.5],
  ] satisfies Array<Vec3>) {
    addSpruce(model, x, z, height);
  }
  return model.build();
}
