import { ConeGeometry, IcosahedronGeometry, SphereGeometry } from 'three';
import type { BufferGeometry } from 'three';
/** Savannah's waterfront: buildings, spires, a gold dome, and cranes down the river. */
import { must } from '../../../../must.ts';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';

const WALLS = ['#4a4674', '#564f7c', '#403e6a', '#62567e'];
const STEEL = '#4c4a78';

const wall = (i: number): string => must(WALLS[i % WALLS.length]);

function addBuildings(model: ModelBuilder, random: () => number): void {
  for (let i = 0; i < 70; i++) {
    const x = -1500 + i * 46 + random() * 16;
    const height = 14 + random() * 22 + (i % 13 === 5 ? 26 : 0);
    const width = 26 + random() * 22;
    model.box([x, 0, random() * 30], [width, height, 24], wall(i), GLOW.largeWindows);
    if (random() < 0.4) {
      model.box([x, height, 10], [width * 0.4, 4 + random() * 5, 10], wall(i + 1));
    }
  }
  for (let i = 0; i < 46; i++) {
    model.box(
      [-1600 + i * 74, 0, 110 + random() * 120],
      [40 + random() * 30, 24 + random() * 34, 30],
      wall(i + 2),
      GLOW.largeWindows,
    );
  }
}

function addSpire(model: ModelBuilder, x: number, scale: number): void {
  const z = 60;
  model.box([x, 0, z], [17 * scale, 52 * scale, 17 * scale], '#5a527f');
  model.box([x, 34 * scale, z - 9 * scale], [5, 9, 0.6], '#ffd48a', GLOW.lamp);
  const roof = new ConeGeometry(11 * scale, 66 * scale, 8);
  model.add(roof, '#575083', place([x, 52 * scale + 33 * scale, z]));
  model.cylinder([x, 118 * scale, z], [0.5, 0.2, 10], '#8d82a8');
}

function addDome(model: ModelBuilder): void {
  model.box([60, 0, 20], [40, 34, 26], '#7a6a8c', GLOW.largeWindows);
  model.cylinder([60, 34, 20], [11, 11, 13], '#c9a98e', { segments: 20 });
  const dome = new SphereGeometry(12, 22, 12, 0, 6.3, 0, 1.6);
  model.add(dome, '#ffcf6a', place([60, 47, 20]), GLOW.lamp);
  model.cylinder([60, 58, 20], [1.6, 0.3, 12], '#ffd98a', { glow: GLOW.lamp });
}

function addTreesAlongBank(model: ModelBuilder, random: () => number): void {
  for (let i = 0; i < 130; i++) {
    const tree = new IcosahedronGeometry(8 + random() * 6, 1);
    const matrix = place([-1600 + i * 25 + random() * 12, 3, -22 - random() * 8], {
      turn: [0, random() * 6, 0],
      scale: [1, 0.7, 1],
    });
    model.add(tree, '#23264a', matrix);
  }
}

function addCrane(model: ModelBuilder, x: number): void {
  for (const z of [-10, 10]) {
    for (const along of [-9, 9]) {
      model.box([x + along, 0, -30 + z], [2, 62, 2], STEEL);
    }
  }
  model.box([x, 40, -30], [20, 2.4, 22], STEEL);
  model.box([x, 60, -62], [5, 3.4, 130], STEEL);
  model.box([x, 62, -30], [2.2, 30, 2.2], STEEL);
  model.beam([x, 91, -30], [x, 63, -122], 0.7, STEEL);
  model.beam([x, 91, -30], [x, 63, 2], 0.7, STEEL);
  model.box([x, 92, -30], [1.4, 1.4, 1.4], '#ff5a4a', GLOW.lamp);
}

export function buildCity(): BufferGeometry {
  const model = new ModelBuilder();
  const random = createRandom(41);
  addBuildings(model, random);
  addSpire(model, 270, 1);
  addSpire(model, 305, 1);
  addSpire(model, -160, 0.85);
  addDome(model);
  addTreesAlongBank(model, random);
  for (let i = 0; i < 5; i++) {
    addCrane(model, -620 - i * 72);
  }
  return model.build();
}
