/**
 * The shader code every material shares. It is one small lighting model: the two windows as soft lights, the sun
 * coming through them, and a reading lamp.
 */
import { GEO } from '../view.ts';
import { PANE_Z, SEAT, TRAY, TRAY_Y, WINDOW } from './layout.ts';

/** A number as GLSL writes it. */
export function float(value: number): string {
  let text = String(Number(value.toFixed(5)));
  if (!text.includes('.')) {
    text += '.';
  }
  return text.startsWith('-') ? `(${text})` : text;
}

function vec2(x: number, y: number): string {
  return `vec2(${float(x)}, ${float(y)})`;
}

export const VARYINGS = /* glsl */ `
  varying vec3 vP, vN; // position and normal, in the cabin
  varying vec2 vU;
`;

export const VERTEX = /* glsl */ `
  ${VARYINGS}
  void main() {
    vec4 w = modelMatrix * vec4(position, 1.);
    vP = w.xyz;
    vN = mat3(modelMatrix) * normal;
    vU = uv;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

// Under the tray and the seat that hangs past it.
const underTrayX1 = TRAY.x1 + 0.4;

export const COMMON = /* glsl */ `
  uniform vec3 uSky, uSun, uDir, uAmb, uLamp, uGlass;
  uniform float uShade, uOpen, uTime, uBelt;
  uniform vec2 uRes;
  uniform sampler2D uBrush;
  ${VARYINGS}

  const vec2 WIN_CENTER = ${vec2(WINDOW.x, WINDOW.y)};
  const vec2 WIN_HALF = ${vec2(WINDOW.w / 2, WINDOW.h / 2)};
  const float PANE_Z = ${float(PANE_Z)};
  const float PITCH = ${float(GEO.pitch)};
  const float TRAY_Y = ${float(TRAY_Y)};

  // Distance from the middle of a window shape with half size h: 1 at its edge.
  float squircle(vec2 p, vec2 h) {
    p = abs(p) / h;
    return pow(pow(p.x, 3.1) + pow(p.y, 3.1), .32258);
  }

  float hash(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * .1031);
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }

  // Whether the point h of the panes is inside an open window, softened by k.
  float holes(vec2 h, float k) {
    float a = 1. - smoothstep(1. - k, 1. + k, squircle(h - WIN_CENTER, WIN_HALF));
    a *= 1. - smoothstep(uShade - k * .1 - .002, uShade + k * .1 + .002, h.y);
    float b = 1. - smoothstep(1. - k, 1. + k, squircle(h - WIN_CENTER - vec2(PITCH, 0.), WIN_HALF));
    return a + b;
  }

  // How much direct sun reaches p: through a window, and not behind the seat ahead.
  float beam(vec3 p) {
    float t = (PANE_Z - p.z) / max(.05, uDir.z);
    if (t < 0.) return 0.;
    vec2 h = p.xy + uDir.xy * t;
    float m = holes(h, .03 + t * .08);
    if (p.z < .385) {
      float x = p.x + uDir.x / max(.05, uDir.z) * (.385 - p.z);
      m *= 1. - smoothstep(${float(SEAT.x - 0.03)}, ${float(SEAT.x + 0.04)}, x);
    }
    return m;
  }

  // Skylight through the windows, as four soft patches.
  float windowPatch(vec3 p, vec3 n, vec3 c, float wrap) {
    vec3 l = c - p;
    float d = dot(l, l) + .012;
    l *= inversesqrt(d);
    return max(0., (dot(n, l) + wrap) / (1. + wrap)) * (.12 + .88 * max(0., l.z)) / (d + .03);
  }
  vec3 windows(vec3 p, vec3 n, float wrap) {
    float y1 = WIN_CENTER.y + WIN_HALF.y * .5, y0 = WIN_CENTER.y - WIN_HALF.y * .5, z = PANE_Z + .01;
    float o1 = smoothstep(y1 - .07, y1 + .07, uShade), o0 = smoothstep(y0 - .09, y0 + .09, uShade);
    float s = windowPatch(p, n, vec3(WIN_CENTER.x, y1, z), wrap) * o1
      + windowPatch(p, n, vec3(WIN_CENTER.x, y0, z), wrap) * o0;
    float q = windowPatch(p, n, vec3(WIN_CENTER.x + PITCH, y1, z), wrap)
      + windowPatch(p, n, vec3(WIN_CENTER.x + PITCH, y0, z), wrap);
    return uSky * (s + q) * .05;
  }

  // How much p is in the dark under the tray.
  float underTray(vec3 p) {
    vec2 c = ${vec2((TRAY.x0 + underTrayX1) / 2, (TRAY.z0 + TRAY.z1) / 2)};
    vec2 h = ${vec2((underTrayX1 - TRAY.x0) / 2, (TRAY.z1 - TRAY.z0) / 2)};
    vec2 q = max(abs(p.xz - c) - h, 0.);
    return smoothstep(TRAY_Y - .004, TRAY_Y - .07, p.y) * (1. - smoothstep(.0, .16, length(q)));
  }

  // Darker corners, and no harsh highlights.
  vec3 finish(vec3 c) {
    vec2 v = gl_FragCoord.xy / uRes - .5;
    c *= 1. - dot(v, v) * .8;
    return 1. - exp(-c * 1.35);
  }

  vec3 grain(vec3 c) {
    float n = hash(gl_FragCoord.xy + fract(uTime * .37) * 61.) - .5;
    return c + n * .018;
  }
`;

/** How a solid surface looks. */
export interface SurfaceLook {
  /** How many times the detail pattern repeats in a meter, and how strongly it shows. */
  detailScale?: number;
  detailAmount?: number;
  /** How much of the windows it reflects, and how blurred. */
  shine?: number;
  roughness?: number;
  /** Light catching its edges. */
  rim?: number;
  /** How far window light wraps around to its far side, and how much of it counts. */
  wrap?: number;
  windowLight?: number;
  /** GLSL that may change the color `alb`, the normal `n` or the shading `ao`, or discard. */
  paint?: string;
  /** GLSL that may change the light `E` or the shading `ao`; it sees what `paint` declared. */
  light?: string;
  /** GLSL that may change the lit color `c`. */
  touchUp?: string;
}

export function surfaceFragment(look: SurfaceLook): string {
  const { detailScale = 8, detailAmount = 0, shine = 0.25, roughness = 0.5, rim = 0 } = look;
  const { wrap = 0.25, windowLight = 1, paint = '', light = '', touchUp = '' } = look;
  return /* glsl */ `
    ${COMMON}
    uniform vec3 uCol;
    uniform sampler2D uMap, uDet;

    void main() {
      vec3 p = vP, n = normalize(vN), v = normalize(p);
      if (!gl_FrontFacing) n = -n;
      float ao = 1.;

      // color
      vec3 an = abs(n);
      vec2 tu = an.y > .6 ? p.xz : (an.x > an.z ? p.zy : p.xy);
      float det = texture2D(uDet, tu * ${float(detailScale)}).r * 2. - 1.;
      float br = texture2D(uBrush, tu * 1.7 + .13).r * 2. - 1.;
      vec3 alb = uCol * texture2D(uMap, vU).rgb;
      alb *= 1. + det * ${float(detailAmount)};
      alb *= 1. + br * vec3(.09, .11, .14);
      ${paint}

      // light: the cabin, the windows, the reading lamp, the sun
      float ut = underTray(p);
      ao *= 1. - .82 * ut;
      float up = n.y * .5 + .5;
      vec3 E = uAmb * mix(.55, 1.25, up) * mix(vec3(1.), vec3(1.06, .98, .9), up);
      E += windows(p, n, ${float(wrap)}) * ${float(windowLight)};
      vec3 ll = vec3(.50, .85, .12) - p;
      float lr = length(p.xz - vec2(.50, .16));
      E += uLamp * max(0., (dot(n, normalize(ll)) + .15) / 1.15) * exp(-lr * lr * 13.);
      E += uSun * beam(p) * smoothstep(-.12, .5, dot(n, uDir)) * (1. - ut);
      ${light}
      vec3 c = alb * E * ao;

      // the windows reflected, and the rim
      float ndv = max(0., -dot(n, v)), fr = pow(1. - ndv, 4.);
      vec3 r = reflect(v, n);
      if (r.z > .02) {
        vec2 h = p.xy + r.xy * ((PANE_Z - p.z) / r.z);
        c += uSky * holes(h, ${float(roughness)}) * (.04 + .96 * fr) * ${float(shine)} * ao;
      }
      c += (uSky * .5 + uSun * .35) * pow(1. - ndv, 3.) * smoothstep(-.1, .7, n.z) * ${float(rim)} * ao;
      c *= 1. - .8 * ut;
      ${touchUp}
      gl_FragColor = vec4(finish(c), 1.);
      #include <colorspace_fragment>
      gl_FragColor.rgb = grain(gl_FragColor.rgb);
    }
  `;
}
