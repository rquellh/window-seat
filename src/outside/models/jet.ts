import {
  CircleGeometry,
  CylinderGeometry,
  LatheGeometry,
  Matrix4,
  PlaneGeometry,
  Vector2,
  Vector3,
} from 'three';
import type { BufferGeometry } from 'three';
import { GLOW, flatGeometry, place, quad } from './builder.ts';
import type { ModelBuilder, Vec3 } from './builder.ts';

const LENGTH = 33;
const RADIUS = 1.9;
/** Height of the middle of the fuselage. */
const Y = 3.9;

/** The fuselage's shape from the nose back: distance, radius. */
const PROFILE: Array<[number, number]> = [
  [0, 0],
  [0.4, 0.5],
  [1.2, 1.05],
  [2.6, 1.55],
  [4.5, 1.83],
  [6, 1.9],
  [22, 1.9],
  [26, 1.62],
  [29, 1.1],
  [31.5, 0.62],
  [33, 0.3],
];

const FACING_YOU = { turn: [0, Math.PI, 0] as Vec3 };

interface Section {
  front: number;
  back: number;
  y: number;
  z: number;
}

/** A parked jet's wing: a thin slab between two sections. */
function airfoil(root: Section, tip: Section): BufferGeometry {
  const half = 0.22;
  const top = ({ front, y, z }: Section): Vec3 => [front, y + half, z];
  const bottom = ({ front, y, z }: Section): Vec3 => [front, y - half, z];
  const back = (s: Section): Vec3 => [s.back, s.y, s.z];
  return flatGeometry([
    ...quad(top(root), top(tip), back(tip), back(root)),
    ...quad(bottom(root), back(root), back(tip), bottom(tip)),
    ...quad(top(root), bottom(root), bottom(tip), top(tip)),
    ...quad(top(tip), bottom(tip), back(tip), back(tip)),
  ]);
}

function fuselage(): BufferGeometry {
  const points = PROFILE.map(([along, radius]) => new Vector2((radius * RADIUS) / 1.9, along));
  const geometry = new LatheGeometry(points, 28);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const along = position.getY(i);
    if (along > 22) {
      position.setZ(i, position.getZ(i) + (along - 22) * (along - 22) * 0.0095);
    }
  }
  geometry.computeVertexNormals();
  return geometry;
}

export interface JetSpec {
  /** The middle of the fuselage. */
  x: number;
  z: number;
  /** 1 is nose forward, -1 is nose back. */
  facing: 1 | -1;
  tail: string;
  logo: string;
}

export function addJet(model: ModelBuilder, { x, z, facing, tail, logo }: JetSpec): void {
  const tailX = x - (facing * LENGTH) / 2;
  const ahead = (meters: number): number => tailX + facing * meters; // from the tail cone

  const body = new Matrix4().makeBasis(
    new Vector3(0, 0, -facing),
    new Vector3(-facing, 0, 0),
    new Vector3(0, 1, 0),
  );
  body.setPosition(x + (facing * LENGTH) / 2, Y, z);
  model.add(fuselage(), '#e9e8e4', body);

  const addAirfoil = (root: Section, tip: Section, color: string): void => {
    model.add(airfoil(root, tip), color, new Matrix4());
  };

  // the tail
  model.outline(
    [
      [ahead(1.2), Y + 0.9],
      [ahead(8.2), Y + 1.7],
      [ahead(7), Y + 2.4],
      [ahead(2.6), Y + 8.2],
      [ahead(-0.2), Y + 8.2],
    ],
    0.34,
    tail,
    place([0, 0, z - 0.17]),
  );
  model.add(new CircleGeometry(1.15, 28), logo, place([ahead(3), Y + 5.6, z - 0.2], FACING_YOU));
  for (const side of [1, -1]) {
    addAirfoil(
      { front: ahead(4.2), back: ahead(1), y: Y + 1.1, z: z + side * 0.5 },
      { front: ahead(1.2), back: ahead(-0.4), y: Y + 1.5, z: z + side * 5.6 },
      '#d5d7d8',
    );
  }

  // wings, winglets, engines and main wheels
  const engineTurn = { turn: [0, 0, (-facing * Math.PI) / 2] as Vec3 };
  for (const side of [1, -1]) {
    addAirfoil(
      { front: ahead(20.5), back: ahead(13), y: Y - 1.1, z: z + side * 1.4 },
      { front: ahead(12.4), back: ahead(10.6), y: Y - 0.1, z: z + side * 14.2 },
      '#c3c8cd',
    );
    model.outline(
      [
        [ahead(12.2), Y - 0.1],
        [ahead(10.6), Y - 0.1],
        [ahead(9.4), Y + 2],
        [ahead(10.1), Y + 2],
      ],
      0.12,
      tail,
      place([0, 0, z + side * 14.2]),
    );
    const engine = new CylinderGeometry(1.0, 0.75, 3.6, 20, 1, false);
    const intake = new CylinderGeometry(0.84, 0.84, 0.05, 20);
    model.add(engine, '#dfe0de', place([ahead(18.6), Y - 1.75, z + side * 5], engineTurn));
    model.add(intake, '#20262c', place([ahead(20.42), Y - 1.75, z + side * 5], engineTurn));
    model.cylinder([ahead(14), 0, z + side * 2.4], [0.12, 0.12, 2.4], '#50565c');
    model.wheel([ahead(14), 0.55, z + side * 2.4], 0.55, 0.7, '#1d2126', 16);
  }
  model.cylinder([ahead(28.5), 0, z], [0.1, 0.1, 2.4], '#50565c');
  model.wheel([ahead(28.5), 0.4, z], 0.4, 0.5, '#1d2126');

  // windows, stripe and door
  for (let i = 0; i < 27; i++) {
    const dark = i % 7 === 3;
    model.add(
      new PlaneGeometry(0.3, 0.42),
      dark ? '#8a96a2' : '#ffdf9c',
      place([ahead(7.5 + i * 0.72), Y + 0.45, z - RADIUS * 0.975], FACING_YOU),
      dark ? GLOW.none : GLOW.lamp,
    );
  }
  const stripe = place([ahead(17), Y - 0.12, z - RADIUS - 0.01], FACING_YOU);
  const door = place([ahead(27.5), Y - 0.1, z - RADIUS * 0.99], FACING_YOU);
  model.add(new PlaneGeometry(26, 0.16), tail, stripe);
  model.add(new PlaneGeometry(0.85, 1.8), '#cfcfcc', door);
}
