/** The seats ahead, and the armrests. */
import { DoubleSide, Group } from 'three';
import type { Mesh, ShaderMaterial } from 'three';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { SEAT, TRAY_Y } from './layout.ts';
import { addPouch, createPocket } from './pocket.ts';
import type { Pocket } from './pocket.ts';
import {
  bodyGeometry,
  COVER,
  coverGeometry,
  HOUSING,
  housingGeometry,
  ON_SEAT,
  pipingGeometry,
  POUCH,
  SEAM,
} from './seatback.ts';
import { addMesh, roundedBox, slab } from './shapes.ts';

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
  ${ON_SEAT}
  // the tray's housing is let into it
  vec2 hd = abs(q.zy - vec2(0., ${float((HOUSING.top + HOUSING.bottom) / 2)}))
    - vec2(${float(HOUSING.half)}, ${float((HOUSING.top - HOUSING.bottom) / 2)}) + ${float(HOUSING.radius)};
  float hole = length(max(hd, 0.)) + min(max(hd.x, hd.y), 0.) - ${float(HOUSING.radius)};
  if (q.x < .05) {
    if (hole < -.003) discard;
    ao *= .62 + .38 * smoothstep(-.002, .013, hole);

    // the seam under the headrest, with a row of stitches on either side
    float seam = q.y - ${float(SEAM.y)} + ${float(SEAM.sag)} * q.z * q.z;
    ao *= 1. - .5 * smoothstep(.0028, .0006, abs(seam));
    float dash = smoothstep(.16, .26, abs(fract(q.z * 170.) - .5));
    alb *= 1. + .6 * dash * smoothstep(.0013, .0005, abs(abs(seam) - .0065));

    // in the shade of the cover, the pocket, and the things in it
    float under = max(abs(q.z) - ${float(COVER.half)}, ${float(COVER.hem)} - q.y);
    ao *= .6 + .4 * smoothstep(-.002, .014, under);
    vec2 pd = abs(q.zy - vec2(0., ${float((POUCH.top + POUCH.bottom) / 2)}))
      - vec2(${float(POUCH.half)}, ${float((POUCH.top - POUCH.bottom) / 2)}) + .02;
    float pouch = length(max(pd, 0.)) + min(max(pd.x, pd.y), 0.) - .02;
    ao *= .55 + .45 * smoothstep(-.006, .016, pouch);
  }
`;

const COVER_PAINT = /* glsl */ `
  ${ON_SEAT}
  // two stripes and a stitched hem
  float tr = q.y - ${float(COVER.hem)} - .001 * cos(q.z * 34. + .6);
  float stripes = smoothstep(.0035, .0025, abs(tr - .015)) + .8 * smoothstep(.0016, .0008, abs(tr - .0225));
  alb = mix(alb, vec3(.22, .09, .05), stripes);
  float edge = min(tr, ${float(COVER.half)} - abs(q.z));
  ao *= 1. - .16 * smoothstep(.0012, .0004, abs(edge - .005));
  ao *= 1. + .09 * sin(q.z * 52. + 1.) * smoothstep(.05, .0, tr);
`;

const HOUSING_PAINT = /* glsl */ `
  ${ON_SEAT}
  // the lip shades the floor
  float down = ${float(HOUSING.top - 0.011)} - q.y, in1 = ${float(HOUSING.half - 0.011)} - abs(q.z);
  float curve = ${float(HOUSING.radius - 0.011)};
  float inside = smoothstep(-.001, .0015, curve - length(max(curve - vec2(in1, down), 0.)));
  float shade = .42 + .58 * smoothstep(0., .03, down);
  shade *= q.z > 0. ? .55 + .45 * smoothstep(0., .022, in1) : 1.;
  // and the tray, when it is down, keeps the light from what is behind it
  shade *= .12 + .88 * smoothstep(-.014, .018, q.y);
  ao *= mix(1., shade * .85, inside);
`;

interface SeatMaterials {
  cloth: ShaderMaterial;
  piping: ShaderMaterial;
  cover: ShaderMaterial;
  housing: ShaderMaterial;
}

function addSeat(row: Group, z: number, materials: SeatMaterials): Group {
  const seat = new Group();
  seat.position.z = z;
  row.add(seat);
  addMesh(seat, bodyGeometry(), materials.cloth);
  addMesh(seat, pipingGeometry(), materials.piping);
  addMesh(seat, coverGeometry(), materials.cover);
  addMesh(seat, housingGeometry(), materials.housing);
  return seat;
}

/** The latch that holds the tray when it is up, on the housing's lip. It is turned aside. */
function addLatch(seat: Group, { shell, dark }: Plastics): void {
  const latch = new Group();
  latch.position.set(-0.003, HOUSING.top - 0.004, 0);
  latch.rotation.y = -Math.PI / 2;
  seat.add(latch);
  addMesh(latch, slab({ w: 0.034, h: 0.022, d: 0.008, radius: 0.011, bevel: 0.002 }), dark);
  const knob = slab({ w: 0.0125, h: 0.04, d: 0.01, radius: 0.0058, bevel: 0.0025 });
  knob.translate(0, -0.011, 0);
  addMesh(latch, knob, shell, [0, 0, 0.007]).rotation.z = 1.2;
}

/** The seat ahead and the one beside it. Returns the pocket of the one ahead. */
export function addSeats(kit: Kit, plastics: Plastics): Pocket {
  const row = new Group();
  row.position.set(SEAT.x, TRAY_Y, SEAT.z);
  row.rotation.z = SEAT.lean;
  kit.scene.add(row);

  const weave = { detail: kit.fabric, shine: 0.05, roughness: 1, wrap: 0.3 };
  const materials = {
    cloth: kit.surface({
      color: '#34455a',
      ...weave,
      detailScale: 26,
      detailAmount: 0.34,
      rim: 0.3,
      paint: CLOTH_PAINT,
    }),
    piping: kit.surface({ color: '#4c6077', ...weave, rim: 0.3 }),
    housing: kit.surface({
      color: '#85786c',
      detail: kit.speckle,
      detailScale: 10,
      detailAmount: 0.1,
      shine: 0.14,
      roughness: 0.9,
      paint: HOUSING_PAINT,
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
  addLatch(ahead, plastics);
  const pocket = createPocket(kit, ahead);
  const beside = addSeat(row, -SEAT.spacing, materials);
  addLatch(beside, plastics);
  addPouch(kit, beside);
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
