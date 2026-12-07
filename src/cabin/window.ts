/** The window frames and the glass. */
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Vector3 } from 'three';
import { float } from './glsl.ts';
import type { Kit } from './kit.ts';
import { PANE_Z, WINDOW, WINDOW_XS, wallZ } from './layout.ts';
import { addMesh, facingPlane, windowOutline } from './shapes.ts';
import { paintScratches } from './textures.ts';

/** How far a window's frame reaches past its pane. */
export const FRAME = 0.052;

/** A step of the frame's cross section. */
type Step = readonly [margin: number, depth: number, v: number];

/**
 * The frame's cross section, from the wall to the pane: how far past the pane's edge, how deep (0 is the wall, 1 the
 * pane), and the v it is painted with.
 */
const PROFILE: ReadonlyArray<Step> = [
  [FRAME, 0.04, 0],
  [FRAME - 0.001, -0.1, 0.06],
  [FRAME - 0.004, -0.17, 0.12],
  [FRAME - 0.01, -0.19, 0.2],
  [FRAME - 0.017, -0.15, 0.27],
  [FRAME - 0.022, -0.06, 0.33],
  [FRAME - 0.0245, 0.06, 0.38],
  [0.0215, 0.28, 0.46],
  [0.015, 0.5, 0.56],
  [0.0095, 0.68, 0.65],
  [0.0065, 0.8, 0.72],
  [0.005, 0.87, 0.77],
  [0.0046, 0.905, 0.82],
  [0.003, 0.915, 0.86],
  [0.001, 0.9, 0.89],
  [-0.0015, 0.93, 0.94],
  [-0.002, 1.02, 1],
];

const FRAME_PAINT = /* glsl */ `
  // the rubber seal round the pane
  float gk = smoothstep(.865, .875, vU.y);
  alb = mix(alb, vec3(.075, .062, .058), gk);
  ao *= mix(1., .82, smoothstep(.45, .2, vU.y));
  ao *= 1. - .35 * smoothstep(.06, 0., abs(vU.y - .36));

  // only your own window has a shade to darken it
  vec2 wq = p.xy - WIN_CENTER;
  float own = 1.;
  if (wq.x > PITCH * .5) {
    wq.x -= PITCH;
    own = 0.;
  }
  float lit = mix(1., smoothstep(p.y - .06, p.y + .05, uShade) * smoothstep(0., .2, uOpen), own);
`;

const FRAME_LIGHT = /* glsl */ `
  E += uSky * smoothstep(.30, .84, vU.y) * (.62 + .55 * smoothstep(.1, -.2, wq.y)) * lit * 1.15;
  E += (uSky * .27 + uSun * vec3(.035, .025, .015)) * mix(1., uOpen, own) * smoothstep(.5, .3, vU.y);
`;

const SIDES = 128;

/** A frame, from the wall in to the pane. */
function frameGeometry(centerX: number): BufferGeometry {
  const positions: Array<number> = [];
  const uvs: Array<number> = [];
  const indices: Array<number> = [];
  for (const [margin, depth, v] of PROFILE) {
    for (let i = 0; i <= SIDES; i++) {
      const outline = windowOutline(((i % SIDES) / SIDES) * Math.PI * 2, margin);
      const y = WINDOW.y + outline.y;
      const wall = wallZ(y);
      positions.push(centerX + outline.x, y, wall + (PANE_Z - wall) * depth);
      uvs.push(i / SIDES, v);
    }
  }
  for (let ring = 0; ring < PROFILE.length - 1; ring++) {
    for (let i = 0; i < SIDES; i++) {
      const a = ring * (SIDES + 1) + i;
      const b = a + SIDES + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Smooth over the seam where each ring's ends meet.
  const normals = geometry.getAttribute('normal');
  for (let ring = 0; ring < PROFILE.length; ring++) {
    const first = ring * (SIDES + 1);
    const last = first + SIDES;
    const normal = new Vector3().fromBufferAttribute(normals, first);
    normal.add(new Vector3().fromBufferAttribute(normals, last)).normalize();
    normals.setXYZ(first, normal.x, normal.y, normal.z);
    normals.setXYZ(last, normal.x, normal.y, normal.z);
  }
  return geometry;
}

export function addWindowFrames(kit: Kit): void {
  const material = kit.surface({
    color: '#cbbba6',
    detail: kit.speckle,
    detailScale: 12,
    detailAmount: 0.05,
    side: DoubleSide,
    shine: 0.5,
    roughness: 0.7,
    rim: 0.05,
    wrap: 0.5,
    windowLight: 0.5,
    paint: FRAME_PAINT,
    light: FRAME_LIGHT,
  });
  for (const x of WINDOW_XS) {
    addMesh(kit.scene, frameGeometry(x), material);
  }
}

const PANE = /* glsl */ `
  // scratches, and a ghost of the cabin
  vec2 h = (vU - .5) * 2.;
  float e = squircle(h, vec2(1.));
  float s = texture2D(uMap, vU).a;
  vec3 c = uSky * s * .10;
  float k = vU.x * .8 + vU.y;
  float ghost = smoothstep(.62, .66, k) * smoothstep(.86, .8, k)
    + .5 * smoothstep(.9, .91, k) * smoothstep(.96, .94, k);
  c += vec3(1., .93, .84) * ghost * .022;

  // the breather hole
  vec2 b = (vU - vec2(.5, .085)) * vec2(WIN_HALF.x, WIN_HALF.y) * 2.;
  float r = length(b);
  float dk = smoothstep(.0052, .0046, r) * .35 + smoothstep(.0030, .0022, r) * .5;
  c *= 1. - dk;
  c += uSky * smoothstep(.0010, .0, abs(r - .0046)) * smoothstep(-.4, .9, -b.y / max(r, .0001)) * .45;
  gl_FragColor = vec4(c, dk) * smoothstep(1., .98, e);
`;

/** A soft glow round a window. `own` is 1 for yours, which its shade dims. */
function bloom(own: number): string {
  return /* glsl */ `
    vec2 q = vP.xy - WIN_CENTER;
    q.x -= PITCH * ${float(1 - own)};
    float e = squircle(q, WIN_HALF), d = max(0., e - 1.) * .16;
    float a = (e < 1. ? .035 : .035 * exp(-d * 26.)) * mix(1., uOpen, ${float(own)});
    float ed = smoothstep(1., .6, max(abs(vU.x - .5), abs(vU.y - .5)) * 2.);
    gl_FragColor = vec4((uSky + uSun * .35) * a * ed, 1.);
  `;
}

/** The panes, and the glow round them. */
export function addGlass(kit: Kit): void {
  const { scene } = kit;
  const pane = kit.overlay({
    uniforms: { uMap: { value: paintScratches(kit.random) } },
    declare: 'uniform sampler2D uMap;',
    main: PANE,
  });
  for (const x of WINDOW_XS) {
    const mesh = addMesh(scene, facingPlane(WINDOW.w, WINDOW.h), pane, [
      x,
      WINDOW.y,
      PANE_Z - 0.004,
    ]);
    mesh.renderOrder = 3;
  }
  for (const x of WINDOW_XS) {
    const glow = kit.overlay({ glow: true, main: bloom(x === WINDOW.x ? 1 : 0) });
    const plane = facingPlane(WINDOW.w * 2.6, WINDOW.h * 2.2);
    addMesh(scene, plane, glow, [x, WINDOW.y, 0.405]).renderOrder = 8;
  }
}
