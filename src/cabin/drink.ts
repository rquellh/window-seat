/** The iced drink on the tray. */
import { BackSide, CircleGeometry, Group, LatheGeometry, Vector2 } from 'three';
import type { Mesh } from 'three';
import { clamp } from '../math.ts';
import type { SceneState } from '../types.ts';
import { float, VARYINGS } from './glsl.ts';
import type { Kit } from './kit.ts';
import { addMesh, roundedBox } from './shapes.ts';

const GLASS_HEIGHT = 0.098;
const DRINK_HEIGHT = 0.058;
const BOTTOM_RADIUS = 0.0275;
const TOP_RADIUS = 0.0335;
/** How far inside the glass the drink starts. */
const THICKNESS = 0.0022;

/** The glass's radius at a height. */
function radiusAt(y: number): number {
  return BOTTOM_RADIUS + ((TOP_RADIUS - BOTTOM_RADIUS) * y) / GLASS_HEIGHT;
}

/** For `light` on what the drink stands on: its shadow, and the amber light the sun throws through it. */
export const DRINK_LIGHT = /* glsl */ `
  vec2 cq = p.xz - uGlass.xz;
  vec2 cd = -normalize(uDir.xz);
  float ca = dot(cq, cd), cb = abs(dot(cq, vec2(-cd.y, cd.x))); // along and across the sunlight
  float cs = exp(-pow(cb / (.011 + ca * .10), 2.)) * smoothstep(.012, .05, ca) * exp(-ca * 11.);
  E += vec3(1., .42, .07) * (uSun * .8 + uSky * .16) * cs * 1.7;
  float gs = smoothstep(.042, .02, cb) * smoothstep(.0, .05, ca) * exp(-ca * 5.);
  E *= 1. - .28 * gs * (1. - cs);
`;

/** Tilts the top of the drink. */
const SLOSH_VERTEX = /* glsl */ `
  uniform vec2 uSlosh;
  ${VARYINGS}
  void main() {
    vec3 q = position;
    float k = smoothstep(.3, 1., q.y / ${float(DRINK_HEIGHT)});
    q.y += k * dot(q.xz, uSlosh);
    vec4 w = modelMatrix * vec4(q, 1.);
    vP = w.xyz;
    vN = mat3(modelMatrix) * normal;
    vU = uv;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

const DRINK = /* glsl */ `
  vec3 p = vP, n = normalize(vN), v = normalize(p);
  float h = clamp((p.y - TRAY_Y) / ${float(DRINK_HEIGHT)}, 0., 1.);
  float ndv = abs(dot(n, v));
  vec3 side = normalize(cross(v, vec3(0., 1., 0.)));
  float a = dot(n, side); // across the glass, as you see it
  vec3 L = uSky * (.55 + .55 * smoothstep(.9, -.3, abs(a - .25))) + uLamp * .28 + uAmb * 1.2
    + uSun * .45 * max(.25, beam(p + vec3(0., 0., .03)));
  vec3 deep = vec3(.30, .055, .006), hot = vec3(1.1, .33, .035);
  vec3 c = mix(deep, hot, pow(ndv, 1.1) * (.35 + .65 * h));
  c *= L;
  c += vec3(1., .5, .12) * (uSky * .35 + uSun * .4) * exp(-pow((a + .55) / .16, 2.)) * .45 * (1. - h * .4);
  float al = .84;
  gl_FragColor = vec4(finish(c), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb = gl_FragColor.rgb * al;
  gl_FragColor.a = al;
`;

/** The top of the drink, which reflects the windows. */
const SURFACE = /* glsl */ `
  vec3 p = vP, v = normalize(p);
  vec2 q = (vU - .5) * 2.;
  float r = length(q);
  vec3 c = vec3(.85, .28, .035) * (uSky * .55 + uLamp * .5 + uAmb + uSun * .3);
  vec3 ripple = vec3(sin(q.y * 9. + uTime * 2.) * .015, 1., sin(q.x * 8. + uTime * 1.7) * .015);
  vec3 R = reflect(v, normalize(ripple));
  vec2 h = p.xy + R.xy * ((PANE_Z - p.z) / max(.02, R.z));
  c += uSky * holes(h, .2) * .45;
  c += uSky * smoothstep(.86, 1., r) * .5 * vec3(1., .6, .25);
  float al = .72;
  gl_FragColor = vec4(finish(c), 1.);
  #include <colorspace_fragment>
  gl_FragColor.rgb *= al;
  gl_FragColor.a = al;
`;

/** `sheen` is how much sky its edges catch. */
function glassMain(sheen: number): string {
  return /* glsl */ `
    vec3 p = vP, n = normalize(vN), v = normalize(p);
    float ndv = abs(dot(n, v)), fr = pow(1. - ndv, 2.6);
    vec3 side = normalize(cross(v, vec3(0., 1., 0.)));
    float a = dot(n, side); // across the glass, as you see it
    float y = (p.y - TRAY_Y) / ${float(GLASS_HEIGHT)};
    vec3 c = uSky * fr * ${float(sheen)} + uLamp * fr * .08;
    // two bright streaks down the sides, then the rim and the base
    c += (uSky * .55 + uSun * .4) * exp(-pow((a - .62) / .085, 2.))
      * smoothstep(.06, .2, y) * smoothstep(1., .86, y) * .5;
    c += uSky * exp(-pow((a + .74) / .04, 2.)) * .35;
    c += (uSky * .22 + uSun * .15) * smoothstep(.975, .99, y);
    c += uSky * smoothstep(.06, .02, y) * (.03 + .14 * abs(a));
    float dk = fr * .22 + smoothstep(.05, 0., y) * .15;
    gl_FragColor = vec4(finish(c), 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb *= .5;
    gl_FragColor.a = dk;
  `;
}

function addLiquid(kit: Kit, group: Group): void {
  const profile = [new Vector2(0, 0.0068)];
  for (let i = 0; i <= 10; i++) {
    const y = 0.007 + ((DRINK_HEIGHT - 0.007) * i) / 10;
    profile.push(new Vector2(radiusAt(y) - THICKNESS, y));
  }
  const liquid = kit.overlay({ vertex: SLOSH_VERTEX, main: DRINK });
  addMesh(group, new LatheGeometry(profile, 48), liquid).renderOrder = 4;

  const disc = new CircleGeometry(radiusAt(DRINK_HEIGHT) - THICKNESS, 48);
  disc.rotateX(-Math.PI / 2);
  disc.translate(0, DRINK_HEIGHT, 0);
  const surface = kit.overlay({ vertex: SLOSH_VERTEX, main: SURFACE });
  addMesh(group, disc, surface).renderOrder = 5;
}

function addGlass(kit: Kit, group: Group): void {
  const profile = [
    new Vector2(0, 0.0004),
    new Vector2(BOTTOM_RADIUS - 0.003, 0.0004),
    new Vector2(BOTTOM_RADIUS - 0.0006, 0.0016),
    new Vector2(radiusAt(0.004), 0.004),
  ];
  for (let i = 1; i <= 12; i++) {
    const y = 0.004 + ((GLASS_HEIGHT - 0.006) * i) / 12;
    profile.push(new Vector2(radiusAt(y), y));
  }
  profile.push(
    new Vector2(TOP_RADIUS - 0.0006, GLASS_HEIGHT),
    new Vector2(TOP_RADIUS - 0.0018, GLASS_HEIGHT - 0.0012),
  );
  const geometry = new LatheGeometry(profile, 64);

  // The far side is drawn behind the drink, then both sides in front of it.
  const behind = kit.overlay({ side: BackSide, main: glassMain(0.1) });
  addMesh(group, geometry, behind).renderOrder = 3;
  const front = kit.overlay({ main: glassMain(0.24) });
  addMesh(group, geometry, front).renderOrder = 6;
}

interface IceCube {
  x: number;
  y: number;
  z: number;
  turn: number;
}

const ICE: ReadonlyArray<IceCube> = [
  { x: -0.006, y: 0.0535, z: 0.01, turn: 0.4 },
  { x: 0.011, y: 0.049, z: -0.007, turn: 1.1 },
  { x: -0.011, y: 0.04, z: -0.01, turn: 2 },
  { x: 0.006, y: 0.03, z: 0.011, turn: 2.9 },
];

interface FloatingIce extends IceCube {
  mesh: Mesh;
}

function addIce(kit: Kit, group: Group): Array<FloatingIce> {
  const material = kit.surface({
    color: '#e8e6e0',
    shine: 1.3,
    roughness: 0.35,
    rim: 0.6,
    wrap: 0.9,
    touchUp: 'c = mix(c, c * vec3(1., .62, .26), .35); c += uSky * .10;',
  });
  return ICE.map((cube) => {
    const { x, y, z, turn } = cube;
    const mesh = addMesh(group, roundedBox(0.0185, 0.017, 0.018, 0.0045), material, [x, y, z]);
    mesh.rotation.set(turn * 0.5, turn, turn * 0.3);
    return { ...cube, mesh };
  });
}

export interface Drink {
  group: Group;
  /** `shake` is how hard the tray is shaking; 1 is a landing. */
  update(s: SceneState, frame: { time: number; dt: number; reduced: boolean }, shake: number): void;
  /** Stops it sloshing. */
  settle(): void;
}

export function createDrink(kit: Kit): Drink {
  const group = new Group();
  const ice = addIce(kit, group);
  addLiquid(kit, group);
  addGlass(kit, group);

  // It sloshes like a weight on a spring.
  let tilt = 0;
  let speed = 0;

  function settle(): void {
    tilt = 0;
    speed = 0;
  }

  function swing(time: number, dt: number, turb: number, shake: number): void {
    const bumps = turb * (Math.sin(time * 9.1) + Math.sin(time * 13.7 + 1)) * 9;
    const push = bumps + shake * Math.sin(time * 24) * 22;
    const step = Math.min(dt, 0.033);
    speed += (push - tilt * 190 - speed * 4.5) * step;
    tilt = clamp(tilt + speed * step, -0.16, 0.16);
  }

  return {
    group,
    settle,
    update(s, { time, dt, reduced }, shake) {
      if (reduced) {
        settle();
      } else {
        swing(time, dt, s.turb, shake);
      }

      const idle = reduced ? 0 : 0.006;
      const slosh = kit.uniforms.uSlosh.value;
      slosh.set(
        tilt * 0.9 + Math.sin(time * 1.3) * idle,
        -s.bank * 0.004 + tilt * 0.5 + Math.cos(time * 1.1) * idle,
      );
      for (const [i, { mesh, x, y, z, turn }] of ice.entries()) {
        const bob = reduced ? 0 : Math.sin(time * 1.2 + i * 2) * 0.0004;
        mesh.position.y = y + x * slosh.x + z * slosh.y + bob;
        mesh.rotation.z = turn * 0.3 + tilt * 1.6;
        mesh.rotation.y = turn + tilt * 0.8;
      }
    },
  };
}
