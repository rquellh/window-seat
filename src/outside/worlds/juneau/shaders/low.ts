import { COLOR_MATH } from '../../../shaders/common.ts';
import { FJORD } from './land.ts';
import { SEATTLE } from './seattle.ts';
import { SKY } from './sky.ts';

const FIELD = /* glsl */ `
// 1 between a and b, softened over f.
float band(float z, float a, float b, float blur) {
  return smoothstep(a - blur, a + blur, z) * (1.0 - smoothstep(b - blur, b + blur, z));
}

// What \`group\` looks like upside down here, smeared up and down.
vec4 mirror(vec2 ripple, float smear) {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 5; i++) {
    sum += texture2D(uReflection, vUv + ripple + vec2(0.0, (float(i) - 2.0) * smear));
  }
  return vec4(sum.rgb / max(sum.a, 0.001), sum.a / 5.0);
}

float random1(float n) {
  return fract(sin(n * 91.7) * 4375.85);
}

// A row of firs, up to \`tall\` meters: 1 inside.
float firs(float x, float y, float tall, float seed, float soft) {
  if (y < 0.0 || y > tall) {
    return 0.0;
  }
  float cell = tall * 0.2;
  float a = smoothstep(0.34, 0.2, y / tall + 0.1 * sin(x / cell * 1.7 + seed));
  float middle = floor(x / cell);
  for (float i = middle - 1.0; i < middle + 1.5; i++) {
    float h = random1(i + seed);
    float top = tall * (0.5 + 0.5 * h * h);
    float k = y / top;
    if (k > 1.0) {
      continue;
    }
    float off = abs(x - (i + 0.5 + 0.7 * (random1(i + seed + 40.0) - 0.5)) * cell);
    float reach = top * 0.17 * (1.0 - k) * (1.12 - 0.5 * fract(k * 8.0 + h * 3.0));
    a = max(a, smoothstep(soft, -soft, off - reach));
  }
  return a;
}
`;

/** The way into Juneau: the fjord, then the airfield by the wetlands. */
const JUNEAU = /* glsl */ `
vec3 juneau(vec3 ray, out float depth) {
  vec3 from = vec3(-uFjordX, uHeight, 0.0);
  vec3 col;
  depth = 60000.0;
  vec3 haze = hazeColor(ray);
  float far = ray.z > 0.05 && ray.y < 0.32 ? findMountain(from, ray, 170, 0.011, 0.0) : -1.0;
  if (far > 0.0) {
    col = paintMountain(from + ray * far, far, ray);
    depth = far;
  } else if (ray.y >= -0.0006) {
    return sunDisc(sky(ray), ray);
  } else {
    float t = min(uHeight / -ray.y, 60000.0);
    vec2 q = ray.xz * t;
    vec2 p = q + vec2(uFlown, 0.0);
    depth = t;
    float blur = t * uFootprint / max(0.06, -ray.y) * 0.6;
    float z = q.y;
    float fromRunway = q.x - uRunwayX;
    float shore = texture2D(uNoise, p / 1500.0).r * 120.0 + texture2D(uNoise, p / 400.0).g * 30.0;
    float ground = smoothstep(-6.0, 6.0 + blur, fromRunway + 230.0 - shore - z * 0.25)
      * (1.0 - smoothstep(-6.0, 6.0 + blur, z - 560.0 - shore));
    vec3 water = vec3(0.0);
    float pools = 0.0;
    if (ground > 0.0) {
      // the wetlands wind through the sedge
      float winding = abs(texture2D(uNoise, p / 900.0).r + 0.5 * texture2D(uNoise, p / 310.0).g);
      pools = smoothstep(0.1, 0.06, winding) * smoothstep(100.0, 135.0, z);
    }
    if (ground < 1.0 || pools > 0.0) {
      // still water: it mirrors the mountains, but where a breeze has crossed it
      float calm = 1.0 / (1.0 + t * 0.002);
      vec2 n = texture2D(uNoise, p / vec2(34.0, 22.0) + uTime * 0.006).rg * calm
        + texture2D(uNoise, p / vec2(240.0, 120.0)).rg * 0.6;
      vec3 r = normalize(vec3(ray.x + n.x * 0.012, -ray.y + abs(n.y) * 0.02, ray.z));
      vec3 at = from + ray * t;
      float there = findMountain(at, r, 44, 0.055, 1.0);
      vec3 seen = there > 0.0 ? paintMountain(at + r * there, there + t, r) : skyGlow(skyBase(r), r);
      float breeze = smoothstep(0.5, 0.62, texture2D(uNoise, p / vec2(2600.0, 260.0)).b);
      seen = mix(seen, mix(uMid, uLow, 0.4), breeze * 0.35);
      float fresnel = 0.3 + 0.7 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 4.0);
      water = mix(mix(vec3(0.1, 0.26, 0.31), uMid, 0.12), seen * vec3(0.9, 0.95, 1.0), fresnel * 0.9);
      vec4 mirrored = mirror(n * vec2(0.0012, 0.003), 0.003);
      water = mix(water, mirrored.rgb, mirrored.a * 0.65);
      // the boats' wakes
      for (int i = 0; i < 3; i++) {
        vec3 boat = uBoats[i];
        float behind = (boat.x - q.x) * boat.z;
        float off = abs(z - boat.y);
        if (behind > 0.0 && behind < 420.0) {
          float fade = exp(-behind / 170.0);
          float arms = smoothstep(2.5 + behind * 0.03, 0.0, abs(off - behind * 0.2 - 1.0));
          float churn = smoothstep(3.0 + behind * 0.02, 0.0, off);
          water = mix(water, vec3(0.94, 0.97, 1.0), (arms * 0.75 + churn * 0.6) * fade);
        }
      }
    }
    col = water;
    if (ground > 0.0) {
      float grain = mix(
        texture2D(uNoise, p / 22.0).b,
        texture2D(uNoise, vec2(p.x / 900.0, p.y / 24.0)).b,
        smoothstep(0.02, 0.16, uSpeed)
      );
      float patches = texture2D(uNoise, p / vec2(260.0, 150.0)).b;
      vec3 sedge = mix(vec3(0.36, 0.48, 0.3), vec3(0.62, 0.62, 0.4), smoothstep(0.35, 0.65, patches));
      vec3 field = mix(sedge, uLandLight, 0.35) * (0.78 + 0.4 * grain);
      field = mix(field, water, clamp(pools, 0.0, 1.0));
      vec3 asphalt = vec3(0.47, 0.51, 0.55) * (0.85 + 0.3 * grain);
      float onRunway = step(0.0, fromRunway);
      float paved = max(
        (1.0 - smoothstep(27.0 - blur, 27.0 + blur, z)) * onRunway,
        band(z, 48.0, 84.0, blur) * smoothstep(-260.0, -240.0, q.x - uTerminalX + 200.0)
      );
      float line = band(z, 21.6, 22.6, blur * 0.5) * onRunway * clamp(1.0 / blur, 0.0, 1.0);
      asphalt = mix(asphalt, vec3(0.94, 0.95, 0.96), line * 0.85);
      float yellow = band(z, 56.0, 56.4, blur * 0.5) * clamp(0.4 / blur, 0.0, 1.0);
      asphalt = mix(asphalt, vec3(0.9, 0.74, 0.34), yellow * 0.8);
      field = mix(field, asphalt, paved);
      col = mix(col, field, ground);
    }
    float hazeAmount = 1.0 - exp(-pow(t / uHazeRange, 1.25));
    col = mix(col, mix(mix(uMid, uLow, 0.45), haze, 0.3), hazeAmount * 0.9);
  }
  return col;
}
`;

/** The view from near the ground. Alpha is the distance, in kilometers. */
export const LOW_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform vec3 uRight, uUp, uForward;
uniform mat3 uRot;
uniform vec2 uJitter;
uniform float uHeight, uTime, uFrame, uSpeed, uHazeRange, uSeattle, uApronX, uRunwayX, uTerminalX;
uniform vec3 uBoats[3];
uniform sampler2D uReflection;
${COLOR_MATH}
${SKY}
${FJORD}
${FIELD}
${SEATTLE}
${JUNEAU}

void main() {
  vec2 screen = vUv * 2.0 - 1.0 + uJitter;
  vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
  float depth;
  vec3 col = uSeattle > 0.5 ? seattle(ray, depth) : juneau(ray, depth);
  gl_FragColor = vec4(col, depth * 0.001);
}
`;
