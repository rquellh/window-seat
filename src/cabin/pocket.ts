/** The seat pocket: a magazine, the music booklet and the safety card, tucked behind a flap. */
import { DoubleSide, PlaneGeometry, Vector3 } from 'three';
import type { Camera, Group, Mesh, Texture } from 'three';
import { smoothstep } from '../math.ts';
import type { SongCard, Track } from '../types.ts';
import { createGuide, paintMagazine, paintSafetyCard } from './cards.ts';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { TRAY_Y } from './layout.ts';
import { addMesh, bend, slab } from './shapes.ts';

interface Sheet {
  w: number;
  h: number;
  map: Texture;
  position: readonly [x: number, y: number, z: number];
  lean: number;
  /** How far the top flops out, and how much further one corner goes than the other. */
  flop: number;
  twist: number;
}

/** A limp sheet of paper. */
function sheetGeometry({ w, h, flop, twist }: Sheet): PlaneGeometry {
  const geometry = bend(new PlaneGeometry(w, h, 14, 14), (point) => {
    const high = Math.max(0, point.y / h + 0.5 - 0.4) / 0.6;
    point.z += flop * high * high;
    point.z += twist * (point.x / w) * high;
    point.z += 0.0025 * Math.cos((point.x / w) * Math.PI) * (1 - high);
  });
  geometry.computeVertexNormals();
  return geometry;
}

/** Cuts a sheet's uneven edges, round corners, and one corner that has come off. */
function paperPaint({ w, h }: Sheet): string {
  return /* glsl */ `
    vec2 pq = (vU - .5) * vec2(${float(w)}, ${float(h)});
    vec2 pd = abs(pq) - vec2(${float(w / 2 - 0.005)}, ${float(h / 2 - 0.005)});
    pd += .0004 * sin(pq.yx * 110. + 1.);
    if (length(max(pd, 0.)) > .005) discard;
    if (pq.x + pq.y > ${float(w / 2 + h / 2 - 0.009)}) discard;
  `;
}

const SHADOW = /* glsl */ `
  vec2 e = abs(vU - .5) * 2.;
  float a = (1. - smoothstep(.74, 1., e.x)) * (1. - smoothstep(.76, 1., e.y)) * .5;
  gl_FragColor = vec4(0., 0., 0., a);
`;

const FLAP_PAINT = /* glsl */ `
  // a seam near the top
  float qy = p.y - ${float(TRAY_Y + 0.2085)};
  ao *= 1. - .4 * smoothstep(.0014, .0005, abs(qy));
  alb *= 1. + .22 * step(0., qy);
`;

function tuckIn(kit: Kit, seat: Group, sheet: Sheet): Mesh {
  const { w, h, position, lean } = sheet;
  const [x, y, z] = position;
  const paper = kit.surface({
    color: '#fff',
    map: sheet.map,
    side: DoubleSide,
    shine: 0.12,
    paint: paperPaint(sheet),
  });
  const mesh = addMesh(seat, sheetGeometry(sheet), paper, position);
  mesh.rotation.set(0, -Math.PI / 2, 0);
  mesh.rotateZ(lean);
  const shadow = addMesh(
    seat,
    new PlaneGeometry(w * 1.12, h * 1.1),
    kit.overlay({ main: SHADOW }),
    [x + 0.0008, y - 0.002, z + 0.003],
  );
  shadow.rotation.copy(mesh.rotation);
  return mesh;
}

function addFlap(kit: Kit, seat: Group): void {
  const plate = slab({ w: 0.285, h: 0.086, d: 0.022, radius: 0.026, bevel: 0.009 });
  const flap = bend(plate, (point) => {
    if (point.z <= 0) {
      return;
    }
    point.z += 0.01 * Math.cos((point.x / 0.285) * Math.PI) * smoothstep(-0.04, 0.04, point.y);
  });
  const material = kit.surface({
    color: '#43566b',
    detail: kit.fabric,
    detailScale: 26,
    detailAmount: 0.3,
    shine: 0.06,
    roughness: 0.9,
    rim: 0.12,
    paint: FLAP_PAINT,
  });
  addMesh(seat, flap, material, [-0.014, 0.176, 0]).rotation.y = -Math.PI / 2;
}

/** The booklet's top left corner. */
const CORNER = new Vector3(-0.054, 0.0595, 0);

export interface Pocket {
  /** Puts a song on the booklet. */
  show(song: Track | null): void;
  card(camera: Camera): SongCard;
}

export function createPocket(kit: Kit, seat: Group): Pocket {
  const guide = createGuide();
  let shownSong: Track | null = null;
  guide.paint(null);

  tuckIn(kit, seat, {
    w: 0.125,
    h: 0.146,
    map: paintMagazine(),
    position: [-0.0088, 0.196, -0.052],
    lean: -0.055,
    flop: 0.004,
    twist: -0.006,
  });
  const booklet = tuckIn(kit, seat, {
    w: 0.108,
    h: 0.119,
    map: guide.texture,
    position: [-0.0112, 0.2165, -0.002],
    lean: 0.085,
    flop: 0.007,
    twist: 0.007,
  });
  tuckIn(kit, seat, {
    w: 0.094,
    h: 0.098,
    map: paintSafetyCard(),
    position: [-0.0138, 0.2005, 0.078],
    lean: -0.12,
    flop: 0.005,
    twist: -0.006,
  });
  addFlap(kit, seat);

  function show(song: Track | null): void {
    if (song === shownSong) {
      return;
    }
    shownSong = song;
    guide.paint(song);
  }

  function card(camera: Camera): SongCard {
    booklet.updateWorldMatrix(true, false);
    const corner = CORNER.clone().applyMatrix4(booklet.matrixWorld).project(camera);
    return {
      song: shownSong?.title ?? null,
      shown: Math.abs(corner.x) < 1 && Math.abs(corner.y) < 1,
    };
  }

  return { show, card };
}
