import { IcosahedronGeometry, PlaneGeometry } from 'three';
import type { BufferGeometry } from 'three';
/** The terminal at Savannah, behind palms. The origin is where its middle stands. */
import { must } from '../../../../must.ts';
import { GLOW, ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';

const PALM = '#171c38';

interface Palm {
  x: number;
  z: number;
  height: number;
  lean: number;
}

const palm = (x: number, z: number, height: number, lean: number): Palm => ({ x, z, height, lean });

const PALMS = [
  palm(-21, -13, 12.5, 1.1),
  palm(-16.5, -14, 9.6, -0.9),
  palm(-27, -12, 10.6, 0.5),
  palm(-9, -14.5, 11.2, 1.0),
  palm(24, -13, 10.4, -1.1),
  palm(29, -12, 13.2, 0.9),
  palm(36, -13, 9, 0.4),
  palm(44, -11, 12, -1),
  palm(52, -12, 10, 0.8),
  palm(-36, -12, 11.5, -1),
  palm(-46, -13, 9.5, 0.7),
  palm(62, -10, 12.5, 0.5),
  palm(70, -12, 9.8, -0.6),
  palm(12, 14, 15, 1.2),
  palm(-3, 15, 14, -1),
];

/** Four leaflets, in pairs, on one joint of a frond that points along (dx, dz). */
function addLeaflets(
  model: ModelBuilder,
  from: Vec3,
  to: Vec3,
  [dx, dz]: [dx: number, dz: number],
  size: number,
): void {
  for (const side of [-1, 1]) {
    for (const k of [0, 0.5]) {
      const x = from[0] + (to[0] - from[0]) * k;
      const y = from[1] + (to[1] - from[1]) * k;
      const z = from[2] + (to[2] - from[2]) * k;
      model.triangle(
        [x, y, z],
        [x + dx * 0.13, y - 0.02, z + dz * 0.13],
        [
          x - dz * size * side * 0.8 + dx * 0.5,
          y - 0.65 * size,
          z + dx * size * side * 0.8 + dz * 0.5,
        ],
        PALM,
      );
    }
  }
}

function addFrond(model: ModelBuilder, [x, y, z]: Vec3, i: number, random: () => number): void {
  const joints = 9;
  const angle = (i / 17) * 6.283 + random() * 0.3;
  const length = 3.7 + random() * 1.3;
  const rise = must([1.5, 0.75, 0.1][i % 3]);
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  const points = Array.from({ length: joints + 1 }, (_, j): Vec3 => {
    const k = j / joints;
    return [
      x + dx * length * k * (1 - 0.12 * k),
      y + rise * 1.5 * k - (1.4 + rise * 1.25) * k * k * 1.15,
      z + dz * length * k,
    ];
  });
  for (let j = 0; j < joints; j++) {
    const from = must(points[j]);
    const to = must(points[j + 1]);
    model.beam(from, to, 0.045, PALM, { segments: 3 });
    addLeaflets(model, from, to, [dx, dz], Math.sin(((j + 1.4) / 10.6) * 3.14));
  }
}

function addPalm(model: ModelBuilder, { x, z, height, lean }: Palm, random: () => number): void {
  let from: Vec3 = [x, 0, z];
  for (let i = 1; i <= 6; i++) {
    const k = i / 6;
    const to: Vec3 = [x + lean * k * k, height * k, z];
    model.beam(from, to, 0.26 - 0.07 * k, PALM, { segments: 6 });
    from = to;
  }
  for (let i = 0; i < 17; i++) {
    addFrond(model, [x + lean, height, z], i, random);
  }
}

function addTerminal(model: ModelBuilder): void {
  const facingYou = { turn: [0, Math.PI, 0] as Vec3 };
  model.box([0, 0, 0], [58, 1, 18], '#2c3560');
  model.box([0, 1, 1], [56, 4.4, 16], '#4a5384');
  model.box([0, 5.4, 0], [60, 2.4, 20], '#333c6c');
  // pitched roofs
  for (const x of [-15, 15]) {
    model.outline(
      [
        [-17, 0],
        [17, 0],
        [0, 4.2],
      ],
      20,
      '#46507f',
      place([x, 7.8, -10]),
    );
  }
  // windows
  for (let i = 0; i < 18; i++) {
    for (let j = 0; j < 2; j++) {
      const color = (i * 5 + j * 3) % 4 === 0 ? '#ffe9a4' : '#ffc878';
      const matrix = place([-25 + i * 2.95, 2.1 + j * 1.95, -7.1], facingYou);
      model.add(new PlaneGeometry(2.5, 1.75), color, matrix, GLOW.lamp);
    }
  }
  // the wing at the end
  model.box([-40, 0, 4], [20, 4.2, 12], '#333c6c');
  for (let i = 0; i < 5; i++) {
    const matrix = place([-47 + i * 3.3, 2.3, -2.1], facingYou);
    model.add(new PlaneGeometry(2.4, 1.6), '#ffc878', matrix, GLOW.lamp);
  }
}

/** Bushes in front, and trees behind. */
function addGreenery(model: ModelBuilder): void {
  for (let i = 0; i < 46; i++) {
    const random = createRandom(100 + i * 77);
    random(); // the first number hardly changes from one seed to the next
    const bush = new IcosahedronGeometry(0.8 + random() * 0.5, 1);
    const at: Vec3 = [-60 + i * 2.7, 0.4, -9.6 - random() * 1.2];
    model.add(bush, '#151b38', place(at, { scale: [1.2, 0.8, 1] }));
  }
  for (let i = 0; i < 60; i++) {
    const random = createRandom(5000 + i * 91);
    random();
    const tree = new IcosahedronGeometry(5 + random() * 5, 1);
    const matrix = place([-190 + i * 7, 1.5, 60 + random() * 40], {
      turn: [0, random() * 5, 0],
      scale: [1.2, 0.8, 1],
    });
    model.add(tree, '#222a52', matrix);
  }
}

export function buildTerminal(): BufferGeometry {
  const model = new ModelBuilder();
  addTerminal(model);
  addGreenery(model);
  for (const [i, spec] of PALMS.entries()) {
    addPalm(model, { ...spec, height: spec.height * 1.16 }, createRandom(900 + i * 131));
  }
  return model.build();
}
