/** The terminal at Seattle: a warm hall behind glass and timber, and the bridges out to the jets. */
import { BoxGeometry, CylinderGeometry, IcosahedronGeometry, PlaneGeometry } from 'three';
import { GLOW, place } from '../../../models/builder.ts';
import type { ModelBuilder, Vec2, Vec3 } from '../../../models/builder.ts';
import { createRandom } from '../../../random.ts';

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };
const TIMBER = '#8f6a48';
const DARK = '#313d45';
const BAYS = Array.from({ length: 50 }, (_, i) => -87 + i * 6);

/** A flat panel facing you, glowing unless told not to. */
function panel(
  model: ModelBuilder,
  at: Vec3,
  [width, height]: Vec2,
  color: string,
  glow = GLOW.lamp,
): void {
  model.add(new PlaneGeometry(width, height), color, place(at, FACING_YOU), glow);
}

/** The halls on both floors. The front is open: the frames alone suggest glass. */
function addHalls(model: ModelBuilder): void {
  model.box([60, 3.4, 116], [300, 7.4, 13], DARK);
  // brighter toward the ceiling
  for (const [y, height, color] of [
    [3.4, 1.1, '#cfa26c'],
    [4.5, 1.2, '#e6bd84'],
    [5.7, 1.1, '#f6d8a0'],
  ] as const) {
    panel(model, [60, y + height / 2, 108.5], [300, height], color);
  }
  model.box([60, 6.75, 105.3], [300, 0.1, 6.6], '#c4935c', GLOW.lamp);
  model.box([60, 6.85, 105.2], [300, 0.4, 6.8], DARK);
  panel(model, [60, 7.8, 106.5], [300, 1.2], '#b99a72');
  panel(model, [60, 9, 106.5], [300, 1.3], '#d8bd90');
  model.box([60, 9.6, 105.3], [300, 0.12, 6.6], '#a87d51', GLOW.lamp);
  model.box([60, 9.65, 112], [300, 1.3, 20.4], '#3c4850');
  for (const x of [-89.8, 209.8]) {
    model.box([x, 3.4, 112], [0.6, 7.5, 20.4], '#4b5860');
    for (const z of [105, 109, 113, 117]) {
      model.box([x, 4.2, z], [0.7, 4.6, 2.4], '#d9bd8d', GLOW.lamp);
    }
  }
  for (const [i, x] of BAYS.entries()) {
    if (i % 6 === 1) {
      // a shop
      panel(model, [x, 4.8, 108.2], [5, 2.8], '#94694a');
      panel(model, [x, 4.6, 107.9], [4.2, 1.5], '#ffe9bd');
      panel(model, [x, 5.85, 107.9], [3, 0.45], ['#3f7163', '#b3674a', '#47707f'][i % 3] ?? DARK);
    } else if (i % 6 === 4) {
      // departures
      panel(model, [x, 5.3, 108.2], [2.6, 1.4], '#35464f');
      for (const row of [0.35, 0, -0.35]) {
        panel(model, [x + 0.2, 5.3 + row, 107.9], [1.7, 0.1], '#f2d79d');
      }
    }
    model.add(new IcosahedronGeometry(0.22, 0), '#fffbe9', place([x, 6.1, 104.6]), GLOW.lamp);
  }
}

/** People and seats, seen against the light. */
function addTravelers(model: ModelBuilder): void {
  const random = createRandom(417);
  const coats = ['#5a4a45', '#46535c', '#6d4a40', '#4f5a4c'];
  for (const [i, x] of BAYS.entries()) {
    if (i % 3 === 0) {
      model.box([x, 3.75, 103.4], [3.6, 0.12, 0.6], '#4d4642');
      for (let seat = 0; seat < 4; seat++) {
        model.box([x - 1.35 + seat * 0.9, 3.9, 103.1], [0.74, 0.6, 0.1], '#4d4642');
      }
    }
    if (random() < 0.62) {
      const upstairs = random() < 0.25;
      const at: Vec3 = [
        x + (random() - 0.5) * 4,
        upstairs ? 7.25 : 3.4,
        upstairs ? 103 : 103 + random() * 2.5,
      ];
      const tall = 1.25 + random() * 0.2;
      model.cylinder(at, [0.24, 0.2, tall], coats[i % 4] ?? DARK, {
        glow: GLOW.lamp,
        segments: 6,
      });
      const head = place([at[0], at[1] + tall + 0.17, at[2]]);
      model.add(new IcosahedronGeometry(0.2, 0), '#5d4538', head, GLOW.lamp);
    }
  }
}

/** Posts, braces and the frames of the windows. */
function addFrame(model: ModelBuilder): void {
  for (const [i, x] of BAYS.entries()) {
    for (const along of [-1, 1]) {
      panel(model, [x + along, 6.7, 101.8], [0.1, 5.8], DARK, GLOW.none);
    }
    for (const along of [-1.5, 1.5]) {
      const sky = (i + along) % 2 > 0 ? '#9fb1b8' : '#aebdc1';
      panel(model, [x + along, 10.28, 101.5], [2.7, 0.75], sky, GLOW.none);
    }
    if (i % 4 === 2 || i % 11 === 5) {
      // a blind, half down
      const drop = 0.5 + (i % 3) * 0.35;
      panel(model, [x + ((i % 3) - 1) * 2, 9.6 - drop / 2, 102], [1.9, drop], '#c5bda8', GLOW.none);
    }
    const post = x + 3;
    model.box([post, 3.6, 101.4], [0.45, 7.3, 0.7], TIMBER);
    model.box([post, 10.6, 98.2], [0.34, 0.34, 6.4], TIMBER);
    model.beam([post, 8.1, 101.2], [post, 10.6, 96.8], 0.15, TIMBER);
    model.box([post, 0, 99.9], [0.9, 3.3, 0.5], '#646e72');
  }
  model.box([60, 3.6, 101.8], [300, 0.25, 0.3], DARK);
  model.box([60, 6.85, 101.6], [300, 0.4, 0.4], DARK);
  model.box([60, 9.55, 101.6], [300, 0.35, 0.4], TIMBER);
}

function addRoof(model: ModelBuilder): void {
  model.box([60, 10.9, 110], [308, 0.4, 30], '#a37a50', GLOW.lamp);
  model.box([60, 10.95, 95], [308.4, 0.8, 0.3], '#2d3941');
  model.box([60, 11.75, 110], [308.6, 0.14, 30.6], '#77858b');
  model.box([60, 11.8, 111], [304, 0.5, 28], '#34414a');
  // machines
  for (const [x, width] of [
    [-66, 5],
    [-40, 3.4],
    [-24, 6],
    [8, 3.4],
    [20, 5.4],
    [72, 6],
    [88, 3.4],
    [124, 4],
    [146, 6.4],
    [176, 3.4],
    [190, 5],
  ] as const) {
    model.box([x, 12.2, 104], [width, 1.5, 3], '#6d7a81');
    model.box([x, 12.9, 102.4], [width * 0.8, 0.4, 0.1], '#4b575e');
    model.cylinder([x - width / 4, 13.7, 104], [0.6, 0.6, 0.3], '#4b575e');
  }
}

/** What goes on at ground level: baggage doors, lamps, a canopy. */
function addGroundFloor(model: ModelBuilder): void {
  model.box([60, 0, 112], [300, 3.4, 24], '#4d5960');
  model.box([60, 0, 111.9], [300.2, 0.5, 24.2], '#39444b');
  model.box([60, 3.3, 111.4], [300.8, 0.32, 25.2], '#78848a');
  for (const [i, x] of BAYS.entries()) {
    const kind = i % 6;
    if (kind === 0 || kind === 3) {
      // a door to the baggage hall, open or shut
      const open = kind === 0;
      model.box([x, 0.1, 99.95], [4.4, 2.8, 0.2], '#303b42');
      panel(model, [x, 1.45, 99.55], [4, 2.5], open ? '#f0cd92' : '#818c90', open ? 1 : 0);
      if (open) {
        panel(model, [x, 2.45, 99.3], [4, 0.5], '#818c90', GLOW.none);
        panel(model, [x - 0.8, 0.6, 99.3], [1.7, 0.8], '#6f553f');
        panel(model, [x - 0.5, 1.2, 99.3], [0.7, 0.45], '#8a5a48');
        panel(model, [x + 1.3, 0.95, 99.3], [0.4, 1.5], '#544842');
      } else {
        for (const y of [0.75, 1.3, 1.85, 2.4]) {
          panel(model, [x, y, 99.3], [4, 0.08], '#677277', GLOW.none);
        }
      }
      model.box([x, 3, 98.7], [5.4, 0.16, 2.4], '#39444b');
      for (const along of [-2.5, 2.5]) {
        model.box([x + along, 0, 98.9], [0.24, 1, 0.24], '#d3a640');
      }
    } else if (kind === 2) {
      panel(model, [x, 1.15, 99.55], [1.1, 2.2], '#39565a', GLOW.none);
      panel(model, [x, 1.6, 99.3], [0.5, 0.6], '#efd39b');
      model.box([x, 2.6, 99.6], [0.5, 0.2, 0.4], '#fff0cb', GLOW.lamp);
    } else if (kind === 4) {
      for (const along of [-1.6, 0, 1.6]) {
        panel(
          model,
          [x + along, 2.2, 99.55],
          [1.3, 0.8],
          along ? '#8d9a9c' : '#e3c48e',
          along ? 0 : 1,
        );
      }
    }
  }
}

export function addConcourse(model: ModelBuilder): void {
  addGroundFloor(model);
  addHalls(model);
  addTravelers(model);
  addFrame(model);
  addRoof(model);
}

/** Which strokes make up each gate's number, as middles and sizes. */
const ACROSS: Vec2 = [0.5, 0.15];
const DOWN: Vec2 = [0.15, 0.6];
const NUMBERS: Array<Array<[Vec2, Vec2]>> = [
  // 4; your left is +x
  [
    [[0.22, 0.25], DOWN],
    [[-0.22, 0.25], DOWN],
    [[-0.22, -0.28], DOWN],
    [[0, 0], ACROSS],
  ],
  // 5
  [
    [[0, 0.5], ACROSS],
    [[0.22, 0.25], DOWN],
    [[0, 0], ACROSS],
    [[-0.22, -0.28], DOWN],
    [[0, -0.5], ACROSS],
  ],
  // 7
  [
    [[0, 0.5], ACROSS],
    [[-0.22, 0.25], DOWN],
    [[-0.22, -0.28], DOWN],
  ],
];

/** Where a bridge leaves the terminal, and the far side of the jet it goes to. */
interface Bridge {
  from: number;
  door: Vec2;
}

const BRIDGES: Array<Bridge> = [
  { from: 79, door: [56, 62] },
  { from: 136, door: [123, 68] },
  { from: 147, door: [157, 68] },
];
const TURRET_Z = 94.5;
const CLADDING = '#98a4a9';
const STEEL = '#48535a';

function addBridge(model: ModelBuilder, { from, door }: Bridge, index: number): void {
  const [doorX, doorZ] = door;
  const cabZ = doorZ + 2.8;
  const dx = doorX - from;
  const dz = cabZ - TURRET_Z;
  const turn: Vec3 = [0, Math.atan2(dx, dz), 0];
  /** A part of the tunnel, so far along it. */
  const part = (along: number, y: number, size: Vec3, color: string, glow = GLOW.none): void => {
    const at: Vec3 = [from + dx * along, y, TURRET_Z + dz * along];
    model.add(new BoxGeometry(...size), color, place(at, { turn }), glow);
  };
  const length = Math.hypot(dx, dz);

  // from the terminal to the turret
  model.box([from, 3.3, 98.5], [3, 3, 8], CLADDING);
  model.cylinder([from, 0, TURRET_Z], [0.8, 0.8, 3.2], STEEL);
  model.cylinder([from, 3, TURRET_Z], [2.4, 2.4, 3.4], '#7f8c92', { segments: 16 });
  model.cylinder([from, 6.4, TURRET_Z], [2.7, 2.5, 0.35], STEEL, { segments: 16 });

  // two sections, one sliding into the other
  part(0.33, 4.85, [3.1, 3.1, length * 0.56], CLADDING);
  part(0.33, 5.1, [3.34, 0.85, length * 0.48], '#f0d29b', GLOW.lamp);
  part(0.33, 3.6, [3.34, 0.35, length * 0.56], '#2f6a56');
  part(0.61, 4.85, [3.4, 3.4, 0.5], STEEL);
  part(0.79, 4.75, [2.6, 2.6, length * 0.42], '#adb7ba');
  part(0.79, 5.05, [2.84, 0.7, length * 0.32], '#f0d29b', GLOW.lamp);
  for (const along of [0.13, 0.23, 0.33, 0.43, 0.53]) {
    part(along, 4.85, [3.5, 3.1, 0.18], '#828f95');
  }

  // its legs
  for (const side of [-1.5, 1.5]) {
    const x = from + dx * 0.7 + side;
    const z = TURRET_Z + dz * 0.7;
    model.box([x, 0.8, z], [0.32, 3, 0.4], STEEL);
    model.wheel([x, 0.5, z], 0.5, 0.45, '#1d2226');
  }
  part(0.7, 3.2, [3.6, 0.4, 0.6], STEEL);
  part(0.7, 1, [3.6, 0.3, 0.5], '#d3a640');

  // the cab, and the hood against the jet
  model.cylinder([doorX, 3, cabZ], [1.8, 1.8, 2.9], '#8a979d', { segments: 14 });
  for (let i = 0; i < 4; i++) {
    const size = i % 2 ? 2.5 : 2.8;
    model.box([doorX, 2.9, doorZ + 0.1 + i * 0.4], [size, size, 0.4], i % 2 ? '#343e44' : STEEL);
  }
  model.beam([doorX, 0, cabZ + 6], [doorX, 3.1, cabZ + 1.5], 0.2, STEEL);

  // the gate's number, by the turret
  model.box([from, 6.75, TURRET_Z - 1], [2.5, 2, 0.3], '#24483f');
  model.box([from, 6.85, TURRET_Z - 1.4], [2.3, 1.8, 0.2], '#f4cf86', GLOW.lamp);
  for (const [[x, y], size] of NUMBERS[index] ?? []) {
    panel(model, [from + x, 7.75 + y, TURRET_Z - 1.75], size, '#24483f');
  }
}

export function addBridges(model: ModelBuilder): void {
  for (const [i, bridge] of BRIDGES.entries()) {
    addBridge(model, bridge, i);
  }
}

export function addTower(model: ModelBuilder): void {
  const [x, z] = [128, 205];
  const sides = 12;
  model.cylinder([x, 0, z], [3.3, 2.1, 37], '#838e95', { segments: 16 });
  for (const side of [-1, 1]) {
    model.beam([x + side * 1.5, 0, z - 3], [x + side, 37, z - 1.9], 0.4, '#6b777f');
  }
  for (const y of [9, 16, 23, 30]) {
    model.box([x, y, z - 3], [0.7, 2.4, 1], '#e0c592', GLOW.lamp);
  }
  // an office, and the gallery above it
  model.cylinder([x, 36, z], [2.2, 3.9, 2.6], '#65717a', { segments: 16 });
  model.cylinder([x, 38.6, z], [3.9, 3.9, 1.8], '#55616a', { segments: sides });
  model.cylinder([x, 39.1, z], [4.1, 4.1, 0.8], '#d8bd8c', { segments: sides, glow: GLOW.lamp });
  model.cylinder([x, 40.4, z], [4.4, 5.2, 0.6], '#76828a', { segments: sides * 2 });
  const rail = new CylinderGeometry(5.1, 5.1, 0.14, sides, 1, true);
  for (const y of [41.6, 42.1]) {
    model.add(rail, '#4a555d', place([x, y, z]));
  }
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    model.box([x + Math.sin(a) * 5.1, 41, z + Math.cos(a) * 5.1], [0.1, 1.2, 0.1], '#4a555d');
  }
  // glass leaning outward
  model.cylinder([x, 41, z], [3.3, 3.5, 1.1], '#55616a', { segments: sides });
  model.cylinder([x, 42.1, z], [3.5, 4.5, 3.3], '#f0d6a6', { segments: sides, glow: GLOW.lamp });
  model.cylinder([x, 44.3, z], [4.35, 4.7, 1.1], '#a3b5ba', { segments: sides });
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    const [s, c] = [Math.sin(a), Math.cos(a)];
    model.beam(
      [x + s * 3.55, 42.1, z + c * 3.55],
      [x + s * 4.75, 45.4, z + c * 4.75],
      0.14,
      '#414d55',
    );
  }
  model.cylinder([x, 45.4, z], [5.2, 5, 0.5], '#414d55', { segments: sides * 2 });
  model.cylinder([x, 45.9, z], [4.6, 1.4, 0.9], '#55616a', { segments: sides * 2 });
  model.cylinder([x, 46.8, z], [0.3, 0.2, 1.1], '#414d55');
  for (const [along, top] of [
    [-2.2, 50],
    [-1.4, 48.4],
    [2, 51.5],
  ] as const) {
    model.beam([x + along, 46, z], [x + along, top, z], 0.09, '#414d55');
  }
}
