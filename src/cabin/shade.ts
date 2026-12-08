/** The window shade. */
import { DoubleSide, Group } from 'three';
import { smoothstep } from '../math.ts';
import type { Kit } from './kit.ts';
import { PANE_Z, WINDOW } from './layout.ts';
import { addMesh, facingPlane, roundedBox } from './shapes.ts';

const SHADE_PAINT = /* glsl */ `
  // only inside the window, and down to the rail
  if (squircle(p.xy - WIN_CENTER, WIN_HALF + .0045) > 1.) discard;
  if (p.y < uShade - .003) discard;

  // ribs
  float rb = vU.y * 34., rf = fract(rb);
  n = normalize(n + vec3(0., cos(rf * 6.283) * .55, 0.));
  ao *= .80 + .20 * sin(rf * 3.1416);
`;

const SHADE_LIGHT = /* glsl */ `
  // daylight through the plastic
  vec2 hp = p.xy - WIN_CENTER;
  float ins = 1. - smoothstep(.75, 1.1, squircle(hp, WIN_HALF));
  E += (uSky * .26 + uSun * .42 * vec3(1., .78, .55)) * mix(.25, 1., ins) * (.9 + .16 * cos(rf * 6.283));
  ao = mix(ao, ao * .55, smoothstep(.9, 1.06, squircle(hp, WIN_HALF)));
`;

export interface Shade {
  /** 0 is open, 1 is closed. */
  update(closed: number): void;
}

export function createShade(kit: Kit): Shade {
  const shade = new Group();
  kit.scene.add(shade);
  const plastic = kit.surface({
    color: '#cdbfae',
    detail: kit.speckle,
    detailScale: 12,
    detailAmount: 0.05,
    shine: 0.12,
    roughness: 0.9,
    windowLight: 0.3,
    side: DoubleSide,
    paint: SHADE_PAINT,
    light: SHADE_LIGHT,
  });
  const sheetHeight = WINDOW.h + 0.06;
  const sheet = facingPlane(WINDOW.w + 0.03, sheetHeight);
  addMesh(shade, sheet, plastic, [0, sheetHeight / 2 - 0.036, 0]);

  const rail = new Group();
  shade.add(rail);
  const railMaterial = kit.surface({
    color: '#d6c6b0',
    shine: 0.5,
    rim: 0.1,
    wrap: 0.5,
    windowLight: 0.6,
    paint: 'if (squircle(p.xy - WIN_CENTER, WIN_HALF + .0035) > 1.) discard;',
  });
  addMesh(rail, roundedBox(WINDOW.w + 0.02, 0.013, 0.008, 0.004), railMaterial, [0, 0.004, -0.003]);
  addMesh(rail, roundedBox(0.075, 0.009, 0.012, 0.0045), railMaterial, [0, 0.003, -0.009]);

  function update(closed: number): void {
    const bottom = WINDOW.y + WINDOW.h / 2 + 0.014 - closed * (WINDOW.h + 0.016);
    shade.position.set(WINDOW.x, bottom, PANE_Z - 0.016);
    // rest on the sill, not sink behind it
    rail.position.y = 0.004 * smoothstep(0.8, 1, closed);
    kit.uniforms.uShade.value = bottom;
    kit.uniforms.uOpen.value = 1 - closed;
  }

  return { update };
}
