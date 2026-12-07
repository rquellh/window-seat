import { DoubleSide, PlaneGeometry } from 'three';
/** The sidewall, and the parts of the cabin only ever glimpsed. */
import { must } from '../must.ts';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { SIGN, wallZ } from './layout.ts';
import { addMesh, surfaceGrid } from './shapes.ts';
import { FRAME } from './window.ts';

const WALL_PAINT = /* glsl */ `
  // holes for the windows, hidden under their frames
  vec2 w0 = p.xy - WIN_CENTER, w1 = w0 - vec2(PITCH, 0.);
  vec2 OH = WIN_HALF + ${float(FRAME - 0.012)};
  float s0 = squircle(w0, OH), s1 = squircle(w1, OH);
  if (p.z > .3 && min(s0, s1) < 1.) discard;

  // darker below the ledge
  float dado = smoothstep(-.338, -.35, p.y);
  alb = mix(alb, uCol * vec3(.62, .56, .55) * (1. + det * .2), dado);

  // panel seams, halfway between windows
  float sx = abs(mod(p.x - (WIN_CENTER.x + PITCH * .5) + PITCH * .5, PITCH) - PITCH * .5);
  float fw = fwidth(p.x) * .7;
  alb *= 1. - .55 * smoothstep(.0016 + fw, .0006, sx) * (1. - dado);
  alb *= 1. + .10 * smoothstep(.0055 + fw, .003, abs(sx - .004));
  float sy = abs(p.y - .262), fy = fwidth(p.y) * .7;
  alb *= 1. - .4 * smoothstep(.0018 + fy, .0006, sy);

  // shade at the ledge, lower down, by the seat ahead and round the frames
  ao *= 1. - .5 * smoothstep(.2, 0., abs(p.y + .36)) * smoothstep(-.28, -.33, p.y);
  ao *= 1. - .5 * smoothstep(-.31, -.8, p.y);
  ao *= mix(1., .5, smoothstep(.62, .86, p.x) * smoothstep(.14, -.12, p.y));
  ao *= 1. - .42 * smoothstep(.04, .008, (min(s0, s1) - 1.) * .17);
`;

const WALL_LIGHT = /* glsl */ `
  // a glow round the windows
  float d0 = max(0., s0 - 1.) * .175, d1 = max(0., s1 - 1.) * .175;
  float g0 = uOpen * (exp(-d0 * 9.) * .42 + exp(-d0 * 32.) * .26);
  float g1 = exp(-d1 * 9.) * .42 + exp(-d1 * 32.) * .26;
  E += (uSky + uSun * vec3(.20, .15, .10)) * (g0 + g1) * (1. - .4 * dado);

  // and round the seat belt sign
  vec3 sg = p - vec3(${float(SIGN.x)}, ${float(SIGN.y)}, ${float(SIGN.z)});
  E += vec3(1., .55, .2) * uBelt * .34 * exp(-dot(sg, sg) * 260.);

  E *= mix(1., .55, smoothstep(.9, 2.6, p.x));
`;

/** Heights to bend the wall at, closest together where it curves most. */
function wallHeights(): Array<number> {
  const heights: Array<number> = [];
  for (let y = -1.15; y < -0.36; y += 0.1) {
    heights.push(y);
  }
  for (let y = -0.36; y < -0.31; y += 0.0025) {
    heights.push(y);
  }
  for (let y = -0.31; y < 0.06; y += 0.06) {
    heights.push(y);
  }
  for (let y = 0.06; y < 0.72; y += 0.03) {
    heights.push(y);
  }
  return heights;
}

export function addWall(kit: Kit): void {
  const { scene } = kit;
  const heights = wallHeights();
  const rows = heights.length - 1;
  addMesh(
    scene,
    surfaceGrid(40, rows, (u, v, point) => {
      const y = must(heights[Math.round(v * rows)]);
      point.set(5.2 - u * 6.4, y, wallZ(y));
    }),
    kit.surface({
      color: '#a28f7d',
      detail: kit.speckle,
      detailScale: 9,
      detailAmount: 0.1,
      side: DoubleSide,
      shine: 0.1,
      roughness: 0.9,
      windowLight: 0.25,
      paint: WALL_PAINT,
      light: WALL_LIGHT,
    }),
  );

  const dim = kit.surface({ color: '#75675c', side: DoubleSide, shine: 0, paint: 'ao *= .6;' });
  const ceiling = addMesh(scene, new PlaneGeometry(6.4, 2), dim, [2, 0.7, -0.8]);
  ceiling.rotation.x = Math.PI / 2;
  const farEnd = addMesh(scene, new PlaneGeometry(3, 3), dim, [5.1, 0, -0.6]);
  farEnd.rotation.y = -Math.PI / 2;
  const carpet = kit.surface({ color: '#2c2830', side: DoubleSide, shine: 0 });
  const floor = addMesh(scene, new PlaneGeometry(7, 3), carpet, [2, -1.1, -0.6]);
  floor.rotation.x = -Math.PI / 2;
}
