import { BoxGeometry, ConeGeometry } from 'three';
import type { BufferGeometry } from 'three';
/** Juneau's little town at the foot of its mountain, and the fishing boats. */
import { must } from '../../../../must.ts';
import { ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec2 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';
import { addFir } from './firs.ts';

const WALLS = [
  '#b5604c',
  '#dcbb70',
  '#eee9de',
  '#6a93ab',
  '#86a582',
  '#d39b7e',
  '#dde2e2',
  '#f2ede2',
  '#9dbcc4',
  '#e6e2d6',
];
const ROOFS = ['#5b6670', '#6c5a55', '#476a72', '#7a4b45', '#4e5a50'];

/** How far out the town's waterfront is. */
export const TOWN_Z = 925;

interface House {
  at: Vec2;
  y: number;
  width: number;
  height: number;
  wall: string;
  roof: string;
}

/** A house with its gable toward you. */
function addHouse(model: ModelBuilder, { at: [x, z], y, width, height, wall, roof }: House): void {
  const half = width / 2;
  const depth = width * 1.1;
  model.box([x, y - 12, z], [width, height + 12, depth], wall);
  model.outline(
    [
      [-half, 0],
      [half, 0],
      [0, half * 0.95],
    ],
    depth,
    wall,
    place([x, y + height, z - depth / 2]),
  );
  for (const side of [-1, 1]) {
    const slab = new BoxGeometry(width * 0.78, 0.9, depth * 1.08);
    const matrix = place([x + side * half * 0.54, y + height + half * 0.52, z], {
      turn: [0, 0, side * -0.76],
    });
    model.add(slab, roof, matrix);
  }
  for (let i = 0; i < 2; i++) {
    const front = z - depth / 2 - 0.1;
    model.box(
      [x + (i - 0.5) * width * 0.45, y + height * 0.35, front],
      [width * 0.18, height * 0.32, 0.2],
      '#3f5560',
    );
  }
}

function addHouses(model: ModelBuilder, random: () => number): void {
  for (let row = 0; row < 5; row++) {
    const spread = 460 - row * 62;
    for (let x = -spread; x < spread; x += 17 + random() * 17) {
      if (random() < 0.16 + row * 0.07) {
        addFir(model, [x, 4 + row * 8.5, 62 + row * 46], 3.6 + random() * 2, '#2c4a40');
        continue;
      }
      addHouse(model, {
        at: [x, 48 + row * 46 + random() * 16],
        y: 3 + row * 8.5,
        width: 8 + random() * 5,
        height: 5.5 + random() * 4.5 + (row === 0 ? 3 : 0),
        wall: must(WALLS[Math.floor(random() * WALLS.length)]),
        roof: must(ROOFS[Math.floor(random() * ROOFS.length)]),
      });
    }
  }
}

function addWaterfront(model: ModelBuilder, random: () => number): void {
  model.box([0, 1.4, 26], [960, 2, 34], '#8d8174');
  for (let x = -470; x <= 470; x += 12) {
    model.box([x, -3, 9.5], [1, 5, 1], '#54504c');
  }
  // the church, with its spire
  model.box([86, 0, 100], [16, 24, 24], '#f4f0e6');
  model.box([86, 24, 92], [8.5, 13, 8.5], '#f4f0e6');
  model.add(
    new ConeGeometry(6.8, 22, 4),
    '#3f6660',
    place([86, 48, 92], { turn: [0, Math.PI / 4, 0] }),
  );
  // boats at their moorings
  for (let i = 0; i < 26; i++) {
    const x = -300 + i * 13 + random() * 5;
    model.box([x, 0.2, 1 - random() * 8], [4, 2, 11], i % 4 === 1 ? '#b44a3e' : '#eef0ee');
    model.box([x, 2, 2], [2.8, 2.2, 4], '#dfe4e4');
    model.cylinder([x, 3, 1], [0.22, 0.1, 13 + random() * 5], '#8f9aa0', { segments: 4 });
  }
}

/** X 0 is its middle, and Z 0 the edge of the water. */
export function buildTown(): BufferGeometry {
  const model = new ModelBuilder();
  const random = createRandom(23);
  addWaterfront(model, random);
  addHouses(model, random);
  return model.build();
}

/** A fishing boat that sails along +X. */
export function buildBoat(hull: string): BufferGeometry {
  const model = new ModelBuilder();
  const half = 3;
  // deck outline from above, stood up by the turn
  model.outline(
    [
      [-11, -half],
      [5, -half],
      [12.5, 0],
      [5, half],
      [-11, half],
    ],
    3.2,
    hull,
    place([0, 3, 0], { turn: [Math.PI / 2, 0, 0] }),
  );
  model.box([0, 3, 0], [21, 0.3, 5.4], '#e8e2d4');
  model.box([3.2, 3.2, 0], [6, 3.4, 4.2], '#f6f3ea');
  model.box([3.6, 5, 0], [5.2, 1, 4.4], '#2d3f49');
  model.box([3.4, 6.5, 0], [6.4, 0.4, 4.8], hull);
  model.cylinder([0.4, 3, 0], [0.2, 0.12, 12.5], '#6d6256', { segments: 5 });
  model.beam([0.4, 5, 0], [-8.5, 12, 0], 0.14, '#6d6256');
  model.beam([0.4, 13, 0], [5, 4, -6], 0.08, '#a3a8aa');
  model.beam([0.4, 13, 0], [5, 4, 6], 0.08, '#a3a8aa');
  model.box([-7, 3, 0], [3.4, 1.5, 3], '#3f7d6d');
  return model.build();
}
