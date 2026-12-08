import { COLOR_MATH } from '../../../shaders/common.ts';
import { MASTS, MAST_Z } from '../models/oslo.ts';
import { LAND } from './land.ts';
import { SKY } from './sky.ts';

const START = /* glsl */ `
varying vec2 vUv;
uniform vec3 uRight, uUp, uForward;
uniform mat3 uRot;
uniform vec2 uJitter;
uniform float uTerminalX, uApronX, uCityX, uRunwayX, uSpeed, uHazeRange;
uniform sampler2D uReflection;
${COLOR_MATH}
${SKY}
${LAND}

// 1 between a and b, softened over blur.
float band(float z, float a, float b, float blur) {
  return smoothstep(a - blur, a + blur, z) * (1.0 - smoothstep(b - blur, b + blur, z));
}

vec4 reflection(vec2 ripple, float spread) {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    sum += texture2D(uReflection, vUv + ripple + vec2(0.0, (float(i) - 2.0) * spread));
  }
  return sum / 5.0;
}

vec3 snowfield(vec2 p, float lit) {
  float drifts = texture2D(uNoise, p / vec2(70.0, 34.0)).b * 0.6 + texture2D(uNoise, p / vec2(21.0, 11.0)).b * 0.4;
  drifts = mix(drifts, texture2D(uNoise, vec2(p.x / 900.0, p.y / 22.0)).b, smoothstep(0.03, 0.16, uSpeed));
  return mix(mix(uLandDark, uLandLight, 0.34), uLandLight, smoothstep(0.32, 0.72, drifts) * lit);
}
`;

/** Plowed, wet tarmac between banks of snow, under floodlights. */
const OSLO = /* glsl */ `
float floodlight(vec2 field) {
  float sum = 0.0;
${MASTS.map((x) => `  { vec2 d = (field - vec2(${x}.0, ${MAST_Z - 6}.0)) / vec2(25.0, 30.0); sum += exp(-dot(d, d)); }`).join('\n')}
  return sum;
}

vec3 oslo(vec3 ray, vec2 q, vec2 p, float t, float blur) {
  float fieldX = q.x + uApronX;
  float z = q.y;
  float fresnel = 0.10 + 0.90 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 5.0);
  float apron = 1.0 - smoothstep(168.0, 186.0, fieldX + z * 0.2);
  float edge = texture2D(uNoise, p / 46.0).r * 1.6 + texture2D(uNoise, p / 13.0).g * 0.6;
  float light = floodlight(vec2(fieldX, z));
  vec3 snow = snowfield(p, 0.75);
  snow = mix(snow, uLandDark, smoothstep(150.0, 240.0, z) * 0.75);
  float paved = max(
    max(1.0 - smoothstep(27.0 - blur, 27.0 + blur, z + edge), band(z + edge, 66.0, 92.0, blur)),
    apron * (1.0 - smoothstep(150.0, 152.0, z))
  );
  float fine = mix(
    texture2D(uNoise, p / 9.0).b,
    texture2D(uNoise, vec2(p.x / 420.0, p.y / 9.0)).b,
    smoothstep(0.015, 0.12, uSpeed)
  );
  // Left behind by the plows: long scrapes, and a dusting blown over them.
  float scrapes = smoothstep(0.50, 0.72, texture2D(uNoise, vec2(p.x / 60.0, p.y / 7.0) + 0.2).b);
  float drifted = smoothstep(0.53, 0.72, texture2D(uNoise, p / vec2(52.0, 17.0) + 0.6).b);
  vec3 asphalt = mix(uLandDark * 0.62, mix(uLandDark, uLandLight, 0.16), fine * 0.6 + 0.2);
  asphalt = mix(
    asphalt,
    vec3(0.66, 0.50, 0.24),
    max(apron * band(z, 13.0, 13.4, blur * 0.5) * clamp(0.4 / blur, 0.0, 1.0), (1.0 - apron) * band(z, 78.6, 79.3, blur) * clamp(0.7 / blur, 0.0, 1.0)) * 0.6
  );
  asphalt = mix(
    asphalt,
    vec3(0.62, 0.66, 0.76),
    (1.0 - apron) * band(z, 22.0, 22.9, blur * 0.5) * clamp(0.9 / blur, 0.0, 1.0) * 0.6
  );
  float puddle = smoothstep(0.38, 0.62, texture2D(uNoise, p / vec2(34.0, 15.0)).b);
  vec2 ripple = texture2D(uNoise, p / 2.1).rg * mix(0.8, 0.22, puddle);
  vec4 mirrored = reflection(ripple * vec2(0.004, 0.011), mix(0.012, 0.004, puddle));
  vec3 up = normalize(vec3(ray.x, -ray.y + 0.02, ray.z));
  vec3 sheen = mix(skyBase(up), mirrored.rgb / max(mirrored.a, 0.001), mirrored.a);
  asphalt = mix(asphalt, sheen, clamp(mix(0.34, 0.74, puddle) * mix(0.6, 1.0, fresnel), 0.0, 0.85));
  asphalt = mix(asphalt, mix(uLandDark, uLandLight, 0.62), max(scrapes * 0.34, drifted * 0.62) * (1.0 - 0.5 * puddle));
  vec3 c = mix(snow, asphalt, paved);
  c = screenBlend(c, vec3(0.98, 0.66, 0.34) * min(light, 1.0) * mix(0.62, 0.40, paved));
  return screenBlend(c, vec3(0.95, 0.60, 0.28) * apron * band(z, 70.0, 100.0, 16.0) * 0.16);
}
`;

/** A fjord, the mountains over it, and the airfield on its shore. */
const TROMSO = /* glsl */ `
float coast(float x) {
  return 1560.0 + 150.0 * sin(x / 1300.0 + 1.0) + 60.0 * sin(x / 390.0);
}

// How high the far shore rises. x is from the city, z out from the plane's path.
float hill(vec2 a) {
  float inland = a.y - coast(a.x);
  if (inland < 0.0) {
    return -4.0;
  }
  float ridge = textureLod(uTerrain, a / 9000.0 + vec2(0.21, 0.4), 1.2).g;
  float inValley = (a.x - 640.0 - inland * 0.24) / (420.0 + inland * 0.10);
  float valley = 1.0 - 0.80 * exp(-inValley * inValley);
  return 9.0 * smoothstep(0.0, 30.0, inland) + smoothstep(40.0, 2300.0, inland) * (110.0 + 600.0 * ridge) * valley;
}

vec3 paintHill(vec2 a, float t, vec3 haze) {
  float e = 9.0 + t * 0.0022;
  float h = hill(a);
  vec3 normal = normalize(vec3(h - hill(a + vec2(e, 0.0)), e, h - hill(a + vec2(0.0, e))));
  float gullies = texture2D(uNoise, vec2((a.x + a.y * 0.4) / 150.0, h / 900.0)).b;
  float grain = texture2D(uNoise, a / 420.0).b * 0.5 + gullies * 0.5;
  vec3 c = mountain(normal, grain, h * 0.001 + 0.07);
  float inland = a.y - coast(a.x);
  // Dark woods on the lower slopes.
  float woods = smoothstep(0.46, 0.60, texture2D(uNoise, a / vec2(1500.0, 900.0)).b * 0.65 + grain * 0.35)
    * smoothstep(260.0, 60.0, h) * smoothstep(5.0, 9.0, h);
  c = mix(c, mix(uLandDark, uLandLight, 0.2), woods * 0.6);
  // Snow on the roofs and streets, warm with their lamps.
  float town = exp(-pow((a.x - 150.0) / 1150.0, 2.0)) * smoothstep(420.0, 0.0, inland);
  c = mix(c, mix(uLandDark, uLandLight, 0.6), town * 0.6);
  c = screenBlend(c, vec3(1.0, 0.62, 0.30) * town * (0.10 + 0.30 * smoothstep(0.45, 0.7, texture2D(uNoise, a / 190.0).b)));
  float hazeAmount = 1.0 - exp(-pow(t / uHazeRange, 1.3));
  c = mix(c, mix(mix(uMid, uLow, 0.5), haze, 0.4), hazeAmount);
  // Mist along the water.
  return mix(c, mix(uLow, uHorizon, 0.45), 0.34 * exp(-h / 26.0) * smoothstep(1200.0, 2600.0, t));
}

// How far along a ray from height y the far shore is; below 0 if it misses.
float meetHills(vec2 from, float y, vec3 ray, int steps, float least) {
  if (ray.z < 0.12 || ray.y > 0.19) {
    return -1.0;
  }
  float z = 1330.0;
  float before = z;
  for (int i = 0; i < steps; i++) {
    float t = (z - from.y) / ray.z;
    float high = y + ray.y * t;
    if (z > 14000.0 || high > 730.0 && ray.y > 0.0) {
      return -1.0;
    }
    float gap = high - hill(vec2(from.x + ray.x * t, z));
    if (gap < 0.0) {
      for (int b = 0; b < 6; b++) {
        float middle = (before + z) * 0.5;
        float tm = (middle - from.y) / ray.z;
        if (y + ray.y * tm < hill(vec2(from.x + ray.x * tm, middle))) {
          z = middle;
        } else {
          before = middle;
        }
      }
      return (z - from.y) / ray.z;
    }
    before = z;
    z += clamp(gap * 0.42, least + z * 0.004, 700.0);
  }
  return -1.0;
}

// The fjord, like a dark mirror.
vec3 fjordWater(vec3 ray, vec2 q, vec2 p, float t) {
  float calm = 1.0 / (1.0 + t * 0.0012);
  vec2 turned = vec2(p.x * 0.8 + p.y * 0.6, p.y * 0.8 - p.x * 0.6);
  vec2 n = texture2D(uNoise, p / vec2(1300.0, 620.0) + uTime * 0.004).rg * 0.6
    + texture2D(uNoise, turned / vec2(430.0, 260.0) - uTime * 0.006).rg * 0.4;
  // Cat's paws, where the wind roughens it.
  float wind = smoothstep(0.42, 0.66, texture2D(uNoise, p / vec2(900.0, 260.0)).b);
  n *= mix(0.35, 1.0, wind);
  vec3 up = normalize(vec3(ray.x + n.x * 0.03 * calm, -ray.y + 0.008 + abs(n.y) * 0.06 * calm, ray.z));
  float fresnel = 0.30 + 0.70 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 4.0);
  float hit = meetHills(vec2(q.x - uCityX, q.y), 0.0, up, 40, 25.0);
  vec3 seen = skyGlow(skyBase(up), up);
  if (hit > 0.0) {
    seen = paintHill(vec2(q.x - uCityX, q.y) + up.xz * hit, hit + t, hazeColor(up));
  }
  vec4 mirrored = reflection(n * vec2(0.003, 0.009), 0.005);
  float over = hit > 0.0 ? mirrored.a : 1.0;
  seen = screenBlend(seen * (1.0 - mirrored.a), mirrored.rgb * over);
  vec3 deep = mix(uLandDark * 0.4, uZenith * 0.5, 0.4);
  vec3 c = mix(deep, seen, fresnel * 0.92);
  c = mix(c, mix(uLow, uMid, 0.5), wind * 0.10);
  // Moonlight on the ripples.
  float glade = pow(max(dot(normalize(ray.xz), normalize(uSun.xz)), 0.0), 60.0);
  float spark = smoothstep(0.52, 0.80, texture2D(uNoise, p / vec2(900.0, 210.0) + uTime * 0.002).b);
  return screenBlend(c, uGlow * uSunVis * glade * (0.05 + 0.4 * spark) * smoothstep(60.0, 900.0, t));
}

vec3 airfield(vec3 ray, vec2 q, vec2 p, float blur) {
  float z = q.y;
  float fromRunway = q.x - uRunwayX;
  float fresnel = 0.10 + 0.90 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 5.0);
  float edge = texture2D(uNoise, p / 46.0).r * 1.5 + texture2D(uNoise, p / 13.0).g * 0.5;
  vec3 c = snowfield(p, 1.0);
  float paved = max(
    (1.0 - smoothstep(27.0 - blur, 27.0 + blur, z + edge)) * step(0.0, fromRunway),
    band(z + edge, 50.0, 70.0, blur) * smoothstep(-100.0, -90.0, fromRunway)
  );
  float blown = smoothstep(0.42, 0.75, texture2D(uNoise, vec2(p.x / 240.0, p.y / 12.0)).b);
  vec3 asphalt = mix(mix(uLandDark, uLandLight, 0.10), mix(uLandDark, uLandLight, 0.48), blown);
  asphalt = mix(asphalt, vec3(0.70, 0.75, 0.86), band(z, 21.6, 22.6, blur * 0.5) * clamp(1.0 / blur, 0.0, 1.0) * 0.6);
  asphalt = mix(
    asphalt,
    vec3(0.72, 0.56, 0.26),
    band(z, 7.2, 7.5, blur * 0.5) * smoothstep(0.2, 0.0, uSpeed) * clamp(0.3 / blur, 0.0, 1.0) * 0.6
  );
  vec3 up = normalize(vec3(ray.x, -ray.y + 0.02, ray.z));
  asphalt = mix(asphalt, skyGlow(skyBase(up), up), 0.12 + fresnel * 0.4);
  c = mix(c, asphalt, paved);
  // Banks left by the plows: lit on top, with a shadow at the foot.
  for (int i = 0; i < 3; i++) {
    float at = i == 0 ? 29.5 : i == 1 ? 47.0 : 73.0;
    float lump = edge * 0.6;
    c = mix(c, uLandLight * 1.12, band(z + lump, at - 0.2, at + 2.0, blur * 0.5) * 0.7);
    c = mix(c, uLandDark, band(z + lump, at - 1.4, at - 0.2, blur * 0.5) * 0.5);
  }
  vec2 fromSign = (vec2(q.x - uTerminalX, z) - vec2(0.0, 76.0)) * vec2(0.026, 0.055);
  return screenBlend(c, vec3(1.0, 0.64, 0.30) * 0.75 * exp(-dot(fromSign, fromSign)));
}

vec4 tromso(vec3 ray) {
  vec3 haze = hazeColor(ray);
  float down = ray.y < -0.0006 ? uHeight / -ray.y : 1e6;
  vec2 q = ray.xz * down;
  vec2 fromCity = vec2(q.x - uCityX, q.y);
  bool overLand = down < 9e5 && q.y > 1300.0 && fromCity.y > coast(fromCity.x);
  if (overLand || down > 9e5) {
    float hit = meetHills(vec2(-uCityX, 0.0), uHeight, ray, 120, 5.0);
    if (hit > 0.0) {
      return vec4(paintHill(vec2(-uCityX, 0.0) + ray.xz * hit, hit, haze), hit);
    }
    if (down > 9e5) {
      return vec4(sunDisc(sky(ray), ray), 60000.0);
    }
    return vec4(haze, min(down, 60000.0));
  }
  vec2 p = q + vec2(uFlown, 0.0);
  float blur = down * uFootprint / max(0.06, -ray.y) * 0.6;
  float wander = texture2D(uNoise, p / 900.0).r * 60.0 + texture2D(uNoise, p / 210.0).g * 18.0;
  float ashore = smoothstep(-6.0 - blur, 6.0 + blur, q.x - uRunwayX + 170.0 + wander - max(q.y - 60.0, 0.0) * 0.5)
    * smoothstep(8.0 + blur, -8.0 - blur, q.y - 250.0 - wander);
  vec3 c;
  if (ashore < 0.999) {
    c = fjordWater(ray, q, p, down);
    float hazeAmount = 1.0 - exp(-pow(down / uHazeRange, 1.3));
    c = mix(c, mix(mix(uMid, uLow, 0.5), haze, 0.4), hazeAmount);
  }
  if (ashore > 0.001) {
    vec3 field = airfield(ray, q, p, blur);
    c = mix(c, field, ashore);
  }
  return vec4(c, min(down, 60000.0));
}
`;

const END = /* glsl */ `
void main() {
  vec2 screen = vUv * 2.0 - 1.0 + uJitter;
  vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
  if (uOslo < 0.5) {
    vec4 c = tromso(ray);
    gl_FragColor = vec4(c.rgb, c.a * 0.001);
    return;
  }
  if (ray.y >= -0.0006) {
    gl_FragColor = vec4(sky(ray), 60.0);
    return;
  }
  float t = uHeight / -ray.y;
  vec2 q = ray.xz * t;
  float blur = t * uFootprint / max(0.06, -ray.y) * 0.6;
  vec3 c = oslo(ray, q, q + vec2(uFlown, 0.0), t, blur);
  vec3 haze = hazeColor(ray);
  c = mix(c, haze, 1.0 - exp(-pow(t / uHazeRange, 1.25)));
  c = mix(c, haze, smoothstep(-0.012, -0.0006, ray.y) * 0.95);
  gl_FragColor = vec4(c, min(t, 60000.0) * 0.001);
}
`;

/** The view from near the ground. Alpha is the distance, in kilometers. */
export const LOW_FRAGMENT = [START, OSLO, TROMSO, END].join('\n');
