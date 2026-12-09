/** The open notebook on the tray, and the pen on it. */
import { CylinderGeometry, DoubleSide, Group } from 'three';
import { DRINK_LIGHT } from './drink.ts';
import type { Kit } from './kit.ts';
import { addMesh, roundedBox, slab, surfaceGrid } from './shapes.ts';
import { paintPages } from './textures.ts';

/** One page. */
const PAGE = { w: 0.1055, h: 0.1435 };
export const COVER = { w: PAGE.w * 2 + 0.012, h: PAGE.h + 0.01, radius: 0.008 };

/** How high the pages curve up, at a distance from the fold. */
function pageHeight(z: number): number {
  const k = Math.min(1, Math.abs(z) / PAGE.w);
  const curve = 0.0055 * Math.sin(Math.PI * k ** 0.55) * (1 - k * 0.35);
  return 0.003 + curve + 0.003 * (1 - k);
}

function createPen(kit: Kit): Group {
  const pen = new Group();
  const barrel = kit.surface({ color: '#b8502c', shine: 0.9, roughness: 0.35, rim: 0.3 });
  const metal = kit.surface({ color: '#d2b98c', shine: 1.2, roughness: 0.3 });
  addMesh(pen, new CylinderGeometry(0.0042, 0.0042, 0.105, 20), barrel);
  addMesh(pen, new CylinderGeometry(0.004, 0.0008, 0.016, 16), metal, [0, -0.0605, 0]);
  addMesh(pen, new CylinderGeometry(0.0036, 0.0042, 0.006, 16), metal, [0, 0.0555, 0]);
  addMesh(pen, roundedBox(0.0015, 0.034, 0.0022, 0.0007), metal, [0, 0.036, 0.0052]);
  pen.position.set(-0.011, 0.0135, 0.057);
  pen.rotation.set(Math.PI / 2 - 0.02, -1.02, 0, 'YXZ');
  return pen;
}

export function createNotebook(kit: Kit): Group {
  const notebook = new Group();
  const cover = slab({ ...COVER, d: 0.003, bevel: 0.0012 });
  cover.rotateX(-Math.PI / 2);
  cover.rotateY(-Math.PI / 2);
  const leather = kit.surface({ color: '#6b3a26', shine: 0.2, rim: 0.1 });
  addMesh(notebook, cover, leather, [0, 0.0016, 0]);

  const pages = surfaceGrid(40, 1, (u, v, point) => {
    const z = (u - 0.5) * 2 * PAGE.w;
    point.set((v - 0.5) * PAGE.h, pageHeight(z), z);
  });
  const written = kit.surface({
    map: paintPages(kit.random),
    color: '#fff',
    side: DoubleSide,
    shine: 0.04,
    roughness: 1,
    paint: 'if (n.y < 0.) n = -n;',
    light: DRINK_LIGHT,
  });
  addMesh(notebook, pages, written, [0, 0.001, 0]);

  const edge = surfaceGrid(40, 1, (u, v, point) => {
    const z = (u - 0.5) * 2 * PAGE.w;
    point.set(-PAGE.h / 2, 0.003 + (pageHeight(z) - 0.002) * v, z);
  });
  const stack = kit.surface({
    color: '#cdbfa2',
    side: DoubleSide,
    shine: 0,
    paint: 'alb *= .9 + .1 * sin(p.y * 7000.);',
  });
  addMesh(notebook, edge, stack);

  notebook.add(createPen(kit));
  return notebook;
}
