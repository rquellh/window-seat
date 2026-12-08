/** Tromsø across the sound: the arched bridge, the Arctic Cathedral, and houses along the shore. */
import { ExtrudeGeometry, Shape, SphereGeometry, Vector2 } from 'three';
import type { BufferGeometry } from 'three';
import { must } from '../../../../must.ts';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';

/** How far out the far shore is, x meters from the city. The painted shore in shaders/low.ts is the same. */
export function coastAt(x: number): number {
  return 1560 + 150 * Math.sin(x / 1300 + 1) + 60 * Math.sin(x / 390);
}

/** The middle of the bridge, how far it turns, and how far it reaches either way. */
export const BRIDGE = { x: -40, z: 1330, turn: -0.62, reach: 600 };
/** Where the cathedral stands. */
export const CATHEDRAL: Vec3 = [585, 12, coastAt(585) + 70];

/** The height of the bridge's road. */
export function deckAt(x: number): number {
  const k = Math.max(0, 1 - (x / BRIDGE.reach) ** 2);
  return 8 + 46 * k * k * (1.6 - 0.6 * k);
}

export function buildBridge(): BufferGeometry {
  const model = new ModelBuilder();
  const step = 25;
  for (let x = -BRIDGE.reach; x < BRIDGE.reach; x += step) {
    const next = x + step;
    model.beam([x, deckAt(x), -4], [next, deckAt(next), -4], 1.5, '#8c98bc', { segments: 4 });
    model.beam([x, deckAt(x) + 1.2, 0], [next, deckAt(next) + 1.2, 0], 1.2, '#c9b392', {
      glow: GLOW.lamp,
      segments: 4,
    });
    // many thin legs, but for the gap that ships pass through
    if (Math.abs(x) > 60) {
      for (const z of [-2.6, 2.6]) {
        model.box([x, -4, z], [2, deckAt(x) + 3, 1.6], '#7784ac');
      }
    } else if (Math.abs(x) === 50) {
      model.box([x, -4, 0], [7, deckAt(x) + 3, 9], '#8995ba');
    }
    // the arch deepens toward those two legs
    const deep = 9 * Math.exp(-(((Math.abs(x + step / 2) - 50) / 34) ** 2));
    const y = deckAt(x + step / 2);
    model.box([x + step / 2, y - 2 - deep, 0], [step + 0.5, 1.6 + deep, 5], '#69759c');
  }
  return model.build();
}

/** A triangle `height` tall, made thick. */
function wedge(height: number, thickness: number): ExtrudeGeometry {
  const half = height * 0.46;
  const shape = new Shape([new Vector2(-half, 0), new Vector2(half, 0), new Vector2(0, height)]);
  return new ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false });
}

const SLABS = [37, 33.5, 30.5, 28, 26, 24.5, 24, 25, 26.5, 28.5];

/**
 * The Arctic Cathedral's ten white triangles, with light between them. They are far apart, since depth is coarse this far
 * from the plane.
 */
export function buildCathedral(): BufferGeometry {
  const model = new ModelBuilder();
  for (const [i, height] of SLABS.entries()) {
    if (i > 0) {
      const white = i % 2 === 0 ? '#e9eefc' : '#cfd9f0';
      model.add(wedge(height, 4), white, place([0, 0, i * 10]), GLOW.lamp);
      model.add(wedge(height * 0.88, 1), '#ffd08a', place([0, 0, i * 10 - 3]), GLOW.lamp);
    }
  }
  return model.build();
}

/** Its front, from back to front: the white edge, the great window, and the bars and cross on that. */
export function buildCathedralFront(): Array<BufferGeometry> {
  const height = must(SLABS[0]);
  const edge = new ModelBuilder().add(wedge(height, 4), '#eef2fd', place([0, 0, 0]), GLOW.lamp);
  const pane = wedge(height * 0.8, 0.3);
  const glass = new ModelBuilder().add(pane, '#ffd488', place([0, 1, -0.4]), GLOW.lamp);
  const bars = new ModelBuilder()
    .box([0, 1, -0.8], [1.1, height * 0.74, 0.3], '#fffaf0', GLOW.lamp)
    .box([0, height * 0.42, -0.8], [height * 0.3, 1.1, 0.3], '#fffaf0', GLOW.lamp);
  for (const x of [-8, -4.4, 4.4, 8]) {
    const tall = (height * 0.8 * (13.6 - Math.abs(x))) / 13.6;
    bars.box([x, 1, -0.7], [0.4, tall, 0.2], '#d99a50', GLOW.lamp);
  }
  return [edge, glass, bars].map((model) => model.build());
}

const WALLS = ['#5b4352', '#4a5478', '#6b5f5c', '#3f4a70', '#70504a'];

interface House {
  at: Vec3;
  width: number;
  height: number;
  color: string;
}

function addHouse(model: ModelBuilder, { at: [x, y, z], width, height, color }: House): void {
  model.box([x, y - 8, z], [width, height + 8, width * 0.8], color, GLOW.largeWindows);
  model.outline(
    [
      [-width * 0.55, 0],
      [width * 0.55, 0],
      [0, width * 0.36],
    ],
    width * 0.9,
    '#aab6d6',
    place([x, y + height, z - width * 0.45]),
  );
}

export function buildHouses(): BufferGeometry {
  const model = new ModelBuilder();
  const random = createRandom(17);
  for (let i = 0; i < 300; i++) {
    const x = -1500 + random() * 3300;
    const inland = 12 + random() ** 1.6 * 300;
    if (Math.abs(x - CATHEDRAL[0]) < 90 && inland < 130) {
      continue;
    }
    const tall = inland < 70 && Math.abs(x + 300) < 560 && random() < 0.45;
    addHouse(model, {
      at: [x, 8 + inland * 0.05, coastAt(x) + inland],
      width: 10 + random() * 10,
      height: tall ? 16 + random() * 14 : 6 + random() * 5,
      color: must(WALLS[i % WALLS.length]),
    });
  }
  // the island at the bridge's near end
  for (const [x, z, long] of [
    [-640, 925, 125],
    [-735, 905, 85],
    [-565, 958, 60],
  ] satisfies Array<Vec3>) {
    const matrix = place([x, -3, z], { scale: [long, 12, long * 0.42] });
    model.add(new SphereGeometry(1, 28, 10), '#55648e', matrix);
  }
  for (let i = 0; i < 16; i++) {
    addHouse(model, {
      at: [-820 + i * 13 + 60 + random() * 8, 8, 900 + i * 3.5 + random() * 24],
      width: 9 + random() * 6,
      height: 5 + random() * 4,
      color: must(WALLS[i % WALLS.length]),
    });
  }
  // boathouses on piles at the water
  for (let i = 0; i < 26; i++) {
    const x = -820 + i * 40 + random() * 14;
    addHouse(model, {
      at: [x, 4, coastAt(x) - 3],
      width: 17 + random() * 8,
      height: 8 + random() * 5,
      color: must(['#7a3b38', '#8a6a3c', '#5a3f48'][i % 3]),
    });
  }
  return model.build();
}
