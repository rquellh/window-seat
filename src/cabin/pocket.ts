/** The seat pocket: a magazine, the music booklet and the safety card, tucked behind its cloth. */
import { DoubleSide, PlaneGeometry, Vector3 } from 'three';
import type { Group, Mesh, Texture } from 'three';
import { must } from '../must.ts';
import type { SongCard, Track } from '../types.ts';
import type { View } from '../view.ts';
import { createGuide, paintMagazine, paintSafetyCard } from './cards.ts';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { bandGeometry, POUCH, pouchGeometry } from './seatback.ts';
import { addMesh, bend } from './shapes.ts';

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

const POUCH_PAINT = /* glsl */ `
  // gathered under the band at its mouth, with a row of stitches
  vec2 pk = vec2((vU.x * 2. - 1.) * ${float(POUCH.half)}, (1. - vU.y) * ${float(POUCH.top - POUCH.bottom)});
  ao *= 1. + .07 * sin(pk.x * 150. + 2. * sin(pk.x * 41.)) * smoothstep(.05, .0, pk.y);
  float dash = smoothstep(.16, .26, abs(fract(pk.x * 190.) - .5));
  float row = smoothstep(.0013, .0005, abs(pk.y - .0085));
  alb *= 1. - .25 * row + .85 * row * dash;
  ao *= .6 + .4 * smoothstep(.08, .05, pk.y);
  ao *= .7 + .3 * smoothstep(${float(POUCH.half)}, ${float(POUCH.half - 0.02)}, abs(pk.x));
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

/** The pocket itself. */
export function addPouch(kit: Kit, seat: Group): void {
  const look = {
    detail: kit.fabric,
    detailScale: 26,
    detailAmount: 0.3,
    shine: 0.05,
    roughness: 1,
    rim: 0.15,
    wrap: 0.3,
    side: DoubleSide,
  };
  const cloth = kit.surface({ ...look, color: '#3d4f64', paint: POUCH_PAINT });
  addMesh(seat, pouchGeometry(), cloth);
  addMesh(seat, bandGeometry(), kit.surface({ ...look, color: '#55697f' }));
}

/** The corners of the part of the booklet above the pocket, the top left one first. */
const CORNERS = [
  [-0.054, 0.0595],
  [0.054, 0.0595],
  [-0.054, 0.012],
  [0.054, 0.012],
] as const;

export interface Pocket {
  /** Puts a song on the booklet. */
  show(song: Track | null): void;
  card(view: View): SongCard;
}

export function createPocket(kit: Kit, seat: Group): Pocket {
  const guide = createGuide();
  let shownSong: Track | null = null;
  guide.paint(null);

  tuckIn(kit, seat, {
    w: 0.125,
    h: 0.118,
    map: paintMagazine(),
    position: [-0.005, 0.192, -0.052],
    lean: -0.055,
    flop: 0.004,
    twist: -0.006,
  });
  const booklet = tuckIn(kit, seat, {
    w: 0.108,
    h: 0.119,
    map: guide.texture,
    position: [-0.0165, 0.1985, -0.002],
    lean: 0.085,
    flop: 0.007,
    twist: 0.007,
  });
  tuckIn(kit, seat, {
    w: 0.094,
    h: 0.098,
    map: paintSafetyCard(),
    position: [-0.007, 0.1835, 0.075],
    lean: -0.12,
    flop: 0.005,
    twist: -0.006,
  });
  addPouch(kit, seat);

  function show(song: Track | null): void {
    if (song === shownSong) {
      return;
    }
    shownSong = song;
    guide.paint(song);
  }

  function card(view: View): SongCard {
    booklet.updateWorldMatrix(true, false);
    const corners = CORNERS.map(([x, y]) => new Vector3(x, y, 0).applyMatrix4(booklet.matrixWorld));
    const corner = must(corners[0]).clone().project(view.camera);
    return {
      song: shownSong?.title ?? null,
      shown: Math.abs(corner.x) < 1 && Math.abs(corner.y) < 1,
      rect: view.box(corners),
    };
  }

  return { show, card };
}
