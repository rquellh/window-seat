/** The seats ahead, and the armrests. */
import { DoubleSide, Group } from 'three';
import type { Mesh, ShaderMaterial } from 'three';
import { smoothstep } from '../math.ts';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { SEAT, TRAY_Y } from './layout.ts';
import { createPocket } from './pocket.ts';
import type { Pocket } from './pocket.ts';
import { addMesh, bend, roundedBox, slab } from './shapes.ts';

/** Plastics shared by the seats and the tray. */
export interface Plastics {
  shell: ShaderMaterial;
  dark: ShaderMaterial;
}

export function createPlastics(kit: Kit): Plastics {
  return {
    shell: kit.surface({
      color: '#8d8074',
      detail: kit.speckle,
      detailScale: 10,
      detailAmount: 0.1,
      shine: 0.12,
      roughness: 0.9,
      rim: 0.03,
    }),
    dark: kit.surface({
      color: '#3a3433',
      detail: kit.speckle,
      detailScale: 10,
      detailAmount: 0.1,
      shine: 0.15,
      roughness: 0.8,
    }),
  };
}

const CLOTH_PAINT = /* glsl */ `
  // stitching down both sides
  float qz = abs(p.z - ${float(SEAT.z)});
  float st = smoothstep(.0028, .0008, abs(qz - .150));
  ao *= 1. - .5 * st;
  alb *= 1. + .25 * smoothstep(.004, .002, abs(qz - .1545));
`;

const COVER_PAINT = /* glsl */ `
  // hangs over the front of either headrest, down to a wavy hem
  float hz = p.z - ${float(SEAT.z)};
  if (hz < -.25) hz += .5;
  float hy = p.y - ${float(TRAY_Y + 0.283)};
  float hem = .0015 * cos(hz * 30.);
  if (abs(hz) > .112 || hy < hem) discard;

  // two stripes and a seam
  float tr = hy - hem;
  float stripes = smoothstep(.0035, .0025, abs(tr - .013)) + .8 * smoothstep(.0016, .0010, abs(tr - .0205));
  alb = mix(alb, vec3(.22, .09, .05), stripes);
  alb *= 1. - .35 * smoothstep(.0025, .001, tr);
  ao *= 1. + .06 * sin(hz * 70. + p.y * 20.);
`;

const RECESS_PAINT = /* glsl */ `
  float ry = p.y - ${float(TRAY_Y)};
  ao *= .55 + .45 * smoothstep(.135, .09, ry);
  ao *= .6 + .4 * smoothstep(0., .06, ry);
`;

interface SeatMaterials {
  cloth: ShaderMaterial;
  cover: ShaderMaterial;
  shell: ShaderMaterial;
}

/** The headrest, or with `extra` size the cover over it. */
function headrest(extra: number) {
  const box = roundedBox(0.098 + extra, 0.18 + extra, 0.31 + extra, 0.046 + extra / 2);
  return bend(box, (point) => {
    const side = point.z / 0.15;
    point.x -= 0.012 * side * side;
    point.z *= 1 - 0.12 * smoothstep(0, 0.085, point.y);
  });
}

function addSeat(row: Group, z: number, { cloth, cover, shell }: SeatMaterials): Group {
  const seat = new Group();
  seat.position.z = z;
  row.add(seat);
  const cushion = bend(roundedBox(0.125, 0.95, 0.466, 0.058), (point) => {
    const high = smoothstep(0.1, 0.475, point.y);
    const side = point.z / 0.233;
    point.z *= 1 - 0.13 * high * high;
    point.x += 0.035 * side * side * (point.x < 0 ? 1 : 0.2);
  });
  addMesh(seat, cushion, cloth, [0.0655, -0.215, 0]);
  addMesh(seat, headrest(0), cloth, [0.052, 0.285, 0]);
  addMesh(seat, headrest(0.005), cover, [0.052, 0.285, 0]);
  const back = slab({ w: 0.372, h: 0.66, d: 0.02, radius: 0.07, bevel: 0.008 });
  addMesh(seat, back, shell, [0.003, -0.165, 0]).rotation.y = -Math.PI / 2;
  return seat;
}

/** Where the tray stows, and its latch. */
function addRecess(kit: Kit, seat: Group, shell: ShaderMaterial): void {
  const material = kit.surface({
    color: '#766a60',
    detail: kit.speckle,
    detailScale: 10,
    detailAmount: 0.1,
    shine: 0.2,
    roughness: 0.8,
    paint: RECESS_PAINT,
  });
  const recess = slab({ w: 0.315, h: 0.15, d: 0.004, radius: 0.026, bevel: 0.0015 });
  addMesh(seat, recess, material, [-0.0075, 0.064, 0]).rotation.y = -Math.PI / 2;
  const latch = slab({ w: 0.05, h: 0.014, d: 0.012, radius: 0.006, bevel: 0.003 });
  addMesh(seat, latch, shell, [-0.014, 0.124, 0]).rotation.y = -Math.PI / 2;
}

/** The seat ahead and the one beside it. Returns the pocket of the one ahead. */
export function addSeats(kit: Kit, { shell }: Plastics): Pocket {
  const row = new Group();
  row.position.set(SEAT.x, TRAY_Y, SEAT.z);
  row.rotation.z = 0.085; // leaning back
  kit.scene.add(row);

  const materials = {
    shell,
    cloth: kit.surface({
      color: '#34455a',
      detail: kit.fabric,
      detailScale: 26,
      detailAmount: 0.34,
      shine: 0.05,
      roughness: 1,
      rim: 0.42,
      wrap: 0.3,
      paint: CLOTH_PAINT,
    }),
    cover: kit.surface({
      color: '#cfbfa4',
      detail: kit.fabric,
      detailScale: 34,
      detailAmount: 0.16,
      shine: 0,
      rim: 0.3,
      wrap: 0.35,
      side: DoubleSide,
      paint: COVER_PAINT,
    }),
  };
  const ahead = addSeat(row, 0, materials);
  addRecess(kit, ahead, shell);
  const pocket = createPocket(kit, ahead);
  addSeat(row, -0.5, materials);
  return pocket;
}

/** The armrest by the seat ahead, and your own, which is returned. */
export function addArmrests(kit: Kit, { dark }: Plastics): Mesh {
  addMesh(kit.scene, roundedBox(0.3, 0.045, 0.05, 0.02), dark, [
    SEAT.x + 0.22,
    TRAY_Y - 0.14,
    0.36,
  ]);
  const material = kit.surface({
    color: '#6d5f58',
    detail: kit.speckle,
    detailScale: 14,
    detailAmount: 0.14,
    shine: 0.25,
    roughness: 0.8,
    rim: 0.12,
  });
  return addMesh(kit.scene, roundedBox(0.56, 0.05, 0.075, 0.022), material, [0.05, -0.352, 0.362]);
}
