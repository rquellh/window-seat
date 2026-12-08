/** The bridge over the river at Savannah, hung on cables from two towers. */
import { CylinderGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';

const WHITE = '#f4ecec';
/** How far each tower is from the middle. */
const TOWER_X = 170;
const TOWER_HEIGHT = 152;
const DECK_HEIGHT = 50;

function deckAt(x: number): number {
  const out = Math.abs(x);
  if (out < 360) {
    return DECK_HEIGHT - out * out * 5.2e-5;
  }
  return Math.max(3, DECK_HEIGHT - 6.74 - (out - 360) * 0.082);
}

function addDeck(model: ModelBuilder): void {
  for (let i = -44; i < 44; i++) {
    const x = i * 20;
    const next = x + 20;
    const near = { glow: GLOW.lamp, segments: 4 };
    model.beam([x, deckAt(x), -5], [next, deckAt(next), -5], 1.1, '#efe2e4', near);
    model.beam([x, deckAt(x), 5], [next, deckAt(next), 5], 1.1, '#d8c6d2', { segments: 4 });
    model.box([x + 10, deckAt(x + 10) - 0.9, 0], [20.5, 1.4, 11], '#8f85a4');
    if (Math.abs(x) > 190 && i % 2 === 0) {
      model.box([x, 0, 0], [2.6, deckAt(x) - 1, 8], '#a597b2');
    }
  }
}

function addTower(model: ModelBuilder, x: number): void {
  for (const side of [-1, 1]) {
    const lean = place([x, TOWER_HEIGHT / 2, side * 6.2], { turn: [side * -0.026, 0, 0] });
    const leg = lean.multiply(place([0, 0, 0], { turn: [0, Math.PI / 4, 0] }));
    model.add(new CylinderGeometry(1.5, 2.7, TOWER_HEIGHT, 4), WHITE, leg, GLOW.lamp);
  }
  model.box([x, TOWER_HEIGHT - 5, 0], [3, 5, 12], WHITE, GLOW.lamp);
  model.box([x, TOWER_HEIGHT * 0.62, 0], [2.4, 3.2, 12], WHITE, GLOW.lamp);
  model.box([x, DECK_HEIGHT - 4, 0], [3, 4, 16], '#e3d7e0');
  model.box([x, 0, 0], [16, 5, 26], '#6d6488');
  model.box([x, TOWER_HEIGHT + 0.2, 0], [1.4, 2, 1.4], '#ff5a4a', GLOW.lamp);
  for (let i = 1; i <= 15; i++) {
    for (const side of [-1, 1]) {
      const end = x + side * i * 11;
      const cable = { glow: GLOW.lamp, segments: 3 };
      const top = TOWER_HEIGHT - 4 - (15 - i) * 3.2;
      model.beam([x, top, -5.2], [end, deckAt(end) + 1, -5], 0.3, '#f3e6e6', cable);
    }
  }
}

export function buildBridge(): BufferGeometry {
  const model = new ModelBuilder();
  addDeck(model);
  addTower(model, -TOWER_X);
  addTower(model, TOWER_X);
  return model.build();
}
