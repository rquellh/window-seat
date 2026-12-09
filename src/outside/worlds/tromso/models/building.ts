/** Pieces the two snowy airports are built from. */
import { BoxGeometry, IcosahedronGeometry, Matrix4, PlaneGeometry, Vector3 } from 'three';
import { must } from '../../../../must.ts';
import type { Vec2, Vec3 } from '../../../models/builder.ts';
import { GLOW, flatGeometry, place, quad } from '../../../models/builder.ts';
import type { ModelBuilder } from '../../../models/builder.ts';

const SNOW = '#dfe6fa';

/** Points along a line of x, each with its height. */
export function spread(
  from: number,
  to: number,
  count: number,
  y: (x: number) => number,
): Array<Vec2> {
  return Array.from({ length: count + 1 }, (_, i): Vec2 => {
    const x = from + ((to - from) * i) / count;
    return [x, y(x)];
  });
}

/** Neighbors in a list. */
export function pairs<T>(list: Array<T>): Array<[T, T]> {
  return list.slice(1).map((item, i): [T, T] => [must(list[i]), item]);
}

export function addFace(
  model: ModelBuilder,
  [a, b, c, d]: [Vec3, Vec3, Vec3, Vec3],
  color: string,
  glow = GLOW.none,
): void {
  model.add(flatGeometry(quad(a, b, c, d)), color, new Matrix4(), glow);
}

/** Snow curling over the edge of a roof. The line is the top of the edge; z is how far out it is. */
export function addSnowEdge(model: ModelBuilder, line: Array<Vec2>, z: number, size = 1): void {
  const across = ([x, y]: Vec2): Array<Vec3> => {
    const full = 0.8 + 0.2 * Math.sin(x * 0.83) + 0.14 * Math.sin(x * 2.1 + 1);
    const at = (out: number, up: number): Vec3 => [x, y + up * full * size, z + out * size];
    return [
      at(0, -0.34 * full),
      at(-0.22, -0.2),
      at(-0.3, 0.16),
      at(-0.1, 0.44),
      at(0.7, 0.55),
      at(3, 0.5),
    ];
  };
  for (const [left, right] of pairs(line.map(across))) {
    for (let i = 1; i < left.length; i++) {
      addFace(model, [must(left[i - 1]), must(left[i]), must(right[i]), must(right[i - 1])], SNOW);
    }
  }
}

/** Somebody indoors, dark against the light. */
export function addPerson(model: ModelBuilder, [x, y, z]: Vec3, color: string, tall = 1): void {
  model.cylinder([x - 0.12, y, z], [0.09, 0.13, 0.85 * tall], color, {
    glow: GLOW.lamp,
    segments: 6,
  });
  model.cylinder([x + 0.12, y, z], [0.09, 0.13, 0.85 * tall], color, {
    glow: GLOW.lamp,
    segments: 6,
  });
  model.cylinder([x, y + 0.75 * tall, z], [0.28, 0.2, 0.72 * tall], color, {
    glow: GLOW.lamp,
    segments: 8,
  });
  const head = new IcosahedronGeometry(0.16, 1);
  model.add(head, color, place([x, y + 1.63 * tall, z]), GLOW.lamp);
}

/** A round lamp on a cord. */
export function addPendant(
  model: ModelBuilder,
  [x, y, z]: Vec3,
  ceiling: number,
  size: number,
): void {
  model.beam([x, y, z], [x, ceiling, z], 0.04, '#8a5c38', { glow: GLOW.lamp, segments: 4 });
  model.add(new IcosahedronGeometry(size, 2), '#fff3d0', place([x, y, z]), GLOW.lamp);
}

interface Cab {
  at: Vec3;
  bottom: number;
  top: number;
  height: number;
  sides: number;
  /** Panes of glass, then the desks below them. */
  glass: Array<string>;
  desk: string;
  frame: string;
}

/** The leaning glass room on top of a control tower. */
export function addCab(model: ModelBuilder, cab: Cab): void {
  const { sides, glass, frame, height } = cab;
  const [x, y, z] = cab.at;
  const corner = (i: number, k: number, grow = 0): Vec3 => {
    const angle = ((i + 0.5) / sides) * Math.PI * 2;
    const radius = cab.bottom + (cab.top - cab.bottom) * k + grow;
    return [x + Math.sin(angle) * radius, y + height * k, z + Math.cos(angle) * radius];
  };
  for (let i = 0; i < sides; i++) {
    const strip = (from: number, to: number, color: string): void =>
      addFace(
        model,
        [corner(i, from), corner(i + 1, from), corner(i + 1, to), corner(i, to)],
        color,
        GLOW.lamp,
      );
    strip(0, 0.26, cab.desk);
    strip(0.26, 0.78, must(glass[(i * 3) % glass.length]));
    strip(0.78, 1, must(glass[(i * 3 + 1) % glass.length]));
    model.beam(corner(i, 0), corner(i, 1, 0.04), cab.top * 0.022, frame);
  }
}

/** A railing round a gallery. */
export function addRail(
  model: ModelBuilder,
  [x, y, z]: Vec3,
  radius: number,
  sides: number,
  color: string,
): void {
  for (let i = 0; i < sides; i++) {
    const post = (k: number, up: number): Vec3 => {
      const angle = (k / sides) * Math.PI * 2;
      return [x + Math.sin(angle) * radius, y + up, z + Math.cos(angle) * radius];
    };
    model.beam(post(i, 0), post(i, 1.1), 0.06, color, { segments: 4 });
    for (const up of [0.6, 1.1]) {
      model.beam(post(i, up), post(i + 1, up), 0.06, color, { segments: 4 });
    }
  }
}

/** Which bars of a seven-bar digit are lit: top, upper right, lower right, bottom, lower left, upper left, middle. */
const DIGITS = new Map([
  ['1', [1, 2]],
  ['2', [0, 1, 6, 4, 3]],
  ['3', [0, 1, 6, 2, 3]],
  ['4', [5, 6, 1, 2]],
  ['5', [0, 5, 6, 2, 3]],
]);
const BARS: Array<[right: number, up: number, upright: boolean]> = [
  [0, 1, false],
  [0.5, 0.5, true],
  [0.5, -0.5, true],
  [0, -1, false],
  [-0.5, -0.5, true],
  [-0.5, 0.5, true],
  [0, 0, false],
];

/** A lit sign with a gate's number, facing you. */
function addGateSign(model: ModelBuilder, [x, y, z]: Vec3, gate: string): void {
  for (const post of [-0.8, 0.8]) {
    model.beam([x + post, y - 0.9, z], [x + post, y, z], 0.08, '#2b3350');
  }
  model.box([x, y - 0.1, z + 0.05], [2.3, 1.55, 0.3], '#2b3350');
  model.box([x, y, z - 0.1], [2.1, 1.35, 0.2], '#f3c468', GLOW.lamp);
  for (const [i, digit] of gate.split('').entries()) {
    for (const bar of must(DIGITS.get(digit))) {
      const [right, up, upright] = must(BARS[bar]);
      const size: Vec3 = upright ? [0.13, 0.5, 0.06] : [0.54, 0.13, 0.06];
      const across = x + 0.43 - i * 0.86 - right * 0.46;
      model.box(
        [across, y + 0.675 + up * 0.39 - size[1] / 2, z - 0.26],
        size,
        '#2a2b40',
        GLOW.lamp,
      );
    }
  }
}

interface JetBridge {
  /** Where it starts, at the terminal's side of the ramp. */
  from: Vec2;
  /** The plane's door, or where it is parked. */
  to: Vec2;
  gate: string;
  /** Where the terminal's wall is. */
  wall: number;
}

const FLOOR = 4;
const SLOPE_TO = 2.85;
const SHELL = '#76809e';
const TRIM = '#49526f';

/** A covered walkway to a plane: a round joint, two sliding tunnels, and a soft hood at the door. */
export function addJetBridge(model: ModelBuilder, { from, to, gate, wall }: JetBridge): void {
  const [startX, startZ] = from;
  const cabZ = to[1] + 3.6;
  const run = new Vector3(to[0] - startX, 0, cabZ - startZ);
  const length = run.length();
  run.normalize();
  const slope = (FLOOR - SLOPE_TO) / length;
  const base = new Matrix4()
    .makeBasis(
      new Vector3(run.x, -slope, run.z),
      new Vector3(0, 1, 0),
      new Vector3(-run.z, 0, run.x),
    )
    .setPosition(startX, FLOOR, startZ);
  const part = (at: Vec3, size: Vec3, color: string): void => {
    model.add(new BoxGeometry(...size), color, base.clone().multiply(place(at)));
  };

  const tunnel = (start: number, end: number, width: number, height: number): void => {
    const middle = (start + end) / 2;
    const long = end - start;
    part([middle, height / 2, 0], [long, height, width], SHELL);
    part([middle, 0.1, 0], [long + 0.06, 0.4, width + 0.14], TRIM);
    part([middle, height + 0.14, 0], [long + 0.2, 0.3, width - 0.2], SNOW);
    part([middle, height + 0.34, 0], [long - 0.3, 0.2, width - 1], SNOW);
    for (const u of [start + 0.15, end - 0.15]) {
      part([u, height / 2, 0], [0.3, height + 0.16, width + 0.2], TRIM);
    }
    const panes = Math.floor((long - 1) / 2.1);
    for (let i = 0; i < panes; i++) {
      const u = middle + (i - (panes - 1) / 2) * 2.1;
      for (const side of [1, -1]) {
        const turn: Vec3 = [0, side > 0 ? 0 : Math.PI, 0];
        const matrix = base
          .clone()
          .multiply(place([u, height * 0.58, side * (width / 2 + 0.05)], { turn }));
        model.add(
          new PlaneGeometry(1.8, 0.95),
          i % 3 === 1 ? '#ffcf86' : '#f6bd6c',
          matrix,
          GLOW.lamp,
        );
      }
    }
  };
  tunnel(1.2, length * 0.52, 2.5, 2.6);
  tunnel(length * 0.46, length - 1.2, 2.9, 2.95);

  // the joint, and the fixed walkway behind it
  model.cylinder([startX, 0, startZ], [0.75, 0.6, FLOOR], TRIM, { segments: 14 });
  model.cylinder([startX, FLOOR - 0.3, startZ], [2.1, 2.3, 3.3], SHELL, { segments: 20 });
  model.cylinder([startX, FLOOR + 3, startZ], [2.5, 2.4, 0.35], TRIM, { segments: 20 });
  model.cylinder([startX, FLOOR + 3.35, startZ], [2.4, 1.3, 0.45], SNOW, { segments: 20 });
  const walk = wall - startZ;
  model.box([startX, FLOOR, startZ + walk / 2], [2.7, 2.9, walk], SHELL);
  model.box([startX, FLOOR + 2.9, startZ + walk / 2], [2.3, 0.35, walk], SNOW);
  addGateSign(model, [startX, FLOOR + 4.3, startZ - 1], gate);

  // legs on wheels
  const reach = length * 0.78;
  const legX = startX + run.x * reach;
  const legZ = startZ + run.z * reach;
  const legY = FLOOR - slope * reach;
  for (const side of [1, -1]) {
    const x = legX - run.z * side * 1.7;
    const z = legZ + run.x * side * 1.7;
    model.cylinder([x, 0.7, z], [0.24, 0.24, legY + 2.2], '#a9b0c4');
    model.box([x, 0.5, z], [1.1, 0.4, 0.7], TRIM);
    for (const wheel of [-0.55, 0.55]) {
      model.wheel([x + wheel, 0.48, z], 0.48, 0.5, '#161a28');
    }
  }
  model.beam(
    [legX + run.z * 1.7, 1.4, legZ - run.x * 1.7],
    [legX - run.z * 1.7, 1.4, legZ + run.x * 1.7],
    0.22,
    TRIM,
  );

  // the cab, and its hood
  const [doorX, doorZ] = to;
  model.cylinder([doorX, SLOPE_TO - 0.4, cabZ], [2.1, 2.1, 3.6], SHELL, { segments: 20 });
  model.cylinder([doorX, SLOPE_TO + 3.2, cabZ], [2.3, 1.4, 0.5], SNOW, { segments: 20 });
  for (let i = 0; i < 5; i++) {
    const shrink = i % 2 === 0 ? 0 : 0.28;
    model.box(
      [doorX, SLOPE_TO - 0.1 + shrink / 2, doorZ + 0.25 + i * 0.4],
      [3 - shrink, 3 - shrink, 0.4],
      i % 2 === 0 ? '#39425f' : '#262d47',
    );
  }
}
