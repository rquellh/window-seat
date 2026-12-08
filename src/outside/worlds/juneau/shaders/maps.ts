/** Maps of Alaska, drawn once: heights first, then the light on them. Both repeat. */
import { BAKE_NOISE } from './bake.ts';

/** Meters across each map. */
export const PASSAGE_SIZE = 24_000;
export const FJORD_SIZE = 12_000;

const MAP_START = /* glsl */ `
varying vec2 vUv;
${BAKE_NOISE}

// Smooth noise that repeats across the map, n cells to it.
float waves(vec2 uv, float n, float seed) {
  return noise(uv * n + floor(seed) , n) * 1.5;
}

// Ridges like a folded sheet, with flat faces, 0 to 1.
float folds(vec2 uv, float n, float seed) {
  float sum = 0.0;
  float size = 0.56;
  float above = 1.0;
  for (int i = 0; i < 6; i++) {
    float k = clamp(1.0 - abs(noise(uv * n + seed + float(i) * 5.0, n)) * 1.9, 0.0, 1.0);
    sum += size * k * above;
    above = 0.35 + 0.65 * k;
    n *= 2.0;
    size *= 0.43;
  }
  return sum;
}
`;

/** Ends a map: `vec2 shape(vec2 uv)` is the height in kilometers, below 0 for water, and where there is glacier. */
const mapEnd = (size: number): string => /* glsl */ `
void main() {
  vec2 here = shape(vUv);
  float e = 0.0006;
  float slopeX = shape(vUv + vec2(e, 0.0)).x - shape(vUv - vec2(e, 0.0)).x;
  float slopeZ = shape(vUv + vec2(0.0, e)).x - shape(vUv - vec2(0.0, e)).x;
  gl_FragColor = vec4(here.x, vec2(slopeX, slopeZ) / (2.0 * e * ${(size / 1000).toFixed(1)}), here.y);
}
`;

/** The Inside Passage: islands, channels, and an icefield with glaciers winding down. */
export const PASSAGE_SHAPE = /* glsl */ `
${MAP_START}

vec2 shape(vec2 uv) {
  vec2 bent = uv + vec2(waves(uv, 6.0, 1.0), waves(uv, 6.0, 40.0)) * 0.035
    + vec2(waves(uv, 18.0, 2.0), waves(uv, 18.0, 30.0)) * 0.008;
  // islands lie along the passage
  vec2 lie = vec2(bent.x, bent.y + bent.x);
  float broad = waves(lie, 4.0, 9.0) * 0.75 + waves(lie, 9.0, 3.0) * 0.5 + waves(bent, 20.0, 8.0) * 0.18
    + waves(bent, 46.0, 5.0) * 0.07 + waves(bent, 100.0, 6.0) * 0.035 + 0.02;
  float land = smoothstep(0.0, 0.5, broad);
  float crest = folds(bent, 11.0, 4.0);
  float h = broad < 0.0 ? broad * 0.4 : land * (0.08 + 0.8 * crest * crest * (0.2 + 0.8 * land)) + 0.02;
  float ice = 0.0;
  // glaciers fill the valleys
  float valley = abs(waves(bent, 7.0, 21.0) + 0.2 * waves(bent, 20.0, 11.0));
  float tongue = smoothstep(0.13, 0.03, valley) * smoothstep(0.26, 0.48, broad);
  h = mix(h, 0.04 + 0.42 * land * land, tongue * 0.92);
  ice = smoothstep(0.35, 0.75, tongue);
  return vec2(h, ice);
}
${mapEnd(PASSAGE_SIZE)}
`;

/**
 * The fjord you land beside. X is meters ahead of where you stop, and Z meters out. The water ends about 950 m out, at a
 * wall of mountains, and the glacier comes down a valley that points at you when you stop.
 */
export const FJORD_SHAPE = /* glsl */ `
${MAP_START}

vec2 shape(vec2 uv) {
  vec2 bent = uv + vec2(waves(uv, 10.0, 1.0), waves(uv, 10.0, 40.0)) * 0.02
    + vec2(waves(uv, 32.0, 2.0), waves(uv, 32.0, 30.0)) * 0.004;
  float x = uv.x * 12.0;
  float z = uv.y * 12.0;
  float shore = 0.95 + 0.022 * waves(vec2(uv.x, 0.31), 20.0, 5.0) + 0.008 * waves(vec2(uv.x, 0.77), 50.0, 5.0);
  float back = z - shore;
  if (back < 0.0) {
    return vec2(max(back, -0.1), 0.0);
  }
  float crest = folds(bent, 8.0, 4.0);
  float broad = waves(vec2(uv.x, uv.y * 0.5), 8.0, 13.0);
  float wall = 0.48 * pow(clamp(back / 2.5, 0.0, 1.0), 0.95) + 0.55 * smoothstep(3.6, 8.0, z);
  float h = wall * (0.3 + 1.05 * crest) * (0.95 + 0.45 * broad) + 0.04 * min(back, 3.0);
  // spurs and gullies down to the water
  float spurs = folds(vec2(bent.x, uv.y * 0.5), 20.0, 2.0);
  h += (spurs - 0.6) * 0.3 * smoothstep(0.1, 0.9, back) * (1.0 - 0.7 * smoothstep(2.0, 4.0, back));
  // a shelf at the water's edge, where the town is
  h = mix(0.16 * back, h, smoothstep(0.12, 0.42, back));
  // the glacier's valley
  float middle = 0.36 * z + 0.24 * sin(z * 1.25 + 0.4);
  float off = mod(x - middle + 6.0, 12.0) - 6.0;
  float side = abs(off) + 0.04 * waves(uv, 40.0, 3.0) + 0.1 * (crest - 0.6);
  float width = 0.13 + 0.022 * z;
  float ground = 0.012 + 0.135 * max(z - 2.3, 0.0) + 0.03 * smoothstep(2.3, 2.42, z);
  float rise = max(side - width, 0.0) / 0.9;
  float flanks = ground + rise * rise * 0.8 + rise * (0.05 + 0.5 * crest);
  // peaks stand around its head
  flanks += 1.5 * smoothstep(7.0, 8.6, z);
  float k = clamp(0.5 + 0.5 * (flanks - h) / 0.08, 0.0, 1.0);
  h = mix(flanks, h, k) - 0.08 * k * (1.0 - k);
  float ice = (1.0 - smoothstep(width - 0.06, width + 0.02, side)) * smoothstep(2.33, 2.4, z) * (1.0 - smoothstep(7.2, 8.0, z));
  h += ice * (0.02 * (1.0 - side * side / (width * width)) + 0.006 * waves(uv, 90.0, 6.0));
  // lines of rubble down it
  float rubble = (off - width * (0.3 + 0.12 * sin(z * 2.1))) / 0.022;
  ice *= 1.0 - 0.45 * exp(-rubble * rubble) * smoothstep(2.4, 2.9, z);
  return vec2(max(h, mix(0.003, 0.016, smoothstep(1.0, 1.3, z))), ice);
}
${mapEnd(FJORD_SIZE)}
`;

/**
 * Adds the light to a map. Red stays the height; green becomes how sunlit it is, blue how steep, and alpha is glacier.
 * `sun` is toward it.
 */
export const litMap = (size: number, sun: string): string => /* glsl */ `
varying vec2 vUv;
uniform sampler2D uShape;

void main() {
  vec4 s = textureLod(uShape, vUv, 0.0);
  vec3 normal = normalize(vec3(-s.g, 1.0, -s.b));
  vec3 sun = normalize(${sun});
  float shadow = 1.0;
  for (int i = 1; i < 90; i++) {
    float away = float(i) * 0.022;
    vec2 at = vUv + sun.xz * away / ${(size / 1000).toFixed(1)};
    float gap = max(s.r, 0.0) + sun.y * away - textureLod(uShape, at, 0.0).r;
    shadow = min(shadow, 0.6 + gap / (0.01 + away * 0.08));
  }
  float direct = max(dot(normal, sun), 0.0) * clamp(shadow, 0.0, 1.0);
  gl_FragColor = vec4(s.r, direct, length(s.gb), s.a);
}
`;

/**
 * The fjord's mountains from far out at sea: a line of snowy peaks, which repeats. Red is how sunlit, green how snowy,
 * blue how far, and alpha where there is mountain at all.
 */
export const RANGE_PAINTED = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uFjord;

vec4 paint(vec2 uv) {
  float z = 1.5;
  for (int i = 0; i < 900 && z < 10.5; i++) {
    vec4 s = textureLod(uFjord, vec2(uv.x, z / 12.0), 0.0);
    float clear = 0.28 + (z + 9.0) * uv.y * 0.09 - s.r;
    if (clear < 0.0) {
      float back = (z - 1.5) / 9.0;
      float snow = smoothstep(0.28, 0.42, s.r) * smoothstep(3.0, 1.6, s.b);
      return vec4(smoothstep(0.1, 0.9, s.g), max(snow, s.a), back, 1.0);
    }
    z += max(0.01, clear * 0.2); // farther in open air, which is quicker
  }
  return vec4(0.0);
}

void main() {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    sum += paint(vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * 0.5 / 1024.0);
  }
  gl_FragColor = sum.a > 0.0 ? vec4(sum.rgb / sum.a, sum.a * 0.25) : vec4(0.0);
}
`;
