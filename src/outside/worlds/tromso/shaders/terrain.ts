import { FJORD_DISTANCE } from '../fjords.ts';

/**
 * A map of the mountains, 24 km across. Red is the height above the fjords, in kilometers; green how jagged it is, from 0
 * to 1, whether or not a fjord cuts it; blue a fine grain; alpha the meters to the shore, over 4000.
 */
export const TERRAIN_FRAGMENT = /* glsl */ `
varying vec2 vUv;
${FJORD_DISTANCE}

vec2 corner(vec2 i, float n) {
  i = mod(i, n) + n * 1.7;
  float a = fract(sin(dot(i, vec2(127.1, 311.7))) * 43758.5453) * 6.2832;
  return vec2(cos(a), sin(a));
}

float perlin(vec2 uv, float n) {
  vec2 p = uv * n;
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  return mix(
    mix(dot(corner(i, n), f), dot(corner(i + vec2(1, 0), n), f - vec2(1, 0)), u.x),
    mix(dot(corner(i + vec2(0, 1), n), f - vec2(0, 1)), dot(corner(i + vec2(1, 1), n), f - vec2(1, 1)), u.x),
    u.y
  ) * 1.5;
}

void main() {
  vec2 warp = vec2(perlin(vUv, 14.0), perlin(vUv + 0.37, 14.0)) * 0.014;
  vec2 uv = vUv + warp;
  float ridges = 0.0;
  float amplitude = 0.52;
  float keep = 1.0;
  float n = 9.0;
  for (int i = 0; i < 6; i++) {
    float r = 1.0 - abs(perlin(uv + float(i) * 0.171, n));
    r *= r;
    ridges += r * amplitude * keep;
    keep = clamp(r * 1.5, 0.0, 1.0);
    amplitude *= 0.48;
    n *= 2.0;
  }
  ridges = smoothstep(0.12, 0.95, ridges);
  float shore = fjordDistance(vUv * 24000.0 + warp * 9000.0)
    + perlin(vUv, 60.0) * 130.0 + perlin(vUv, 140.0) * 60.0;
  float height = shore < 0.0
    ? -0.02
    : 0.02 * smoothstep(0.0, 60.0, shore) + smoothstep(60.0, 2300.0, shore) * (0.12 + 1.05 * ridges);
  float grain = 0.5 + 0.5 * perlin(vUv, 190.0) + 0.3 * perlin(vUv, 320.0);
  gl_FragColor = vec4(height, ridges, grain, clamp(shore / 4000.0, -1.0, 1.0));
}
`;
