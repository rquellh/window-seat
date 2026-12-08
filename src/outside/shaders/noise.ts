/** Noise that repeats, so it tiles. */
const NOISE = /* glsl */ `
vec3 hash3(vec3 p) {
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453);
}

float worley(vec3 p, float n) {
  vec3 i = floor(p * n);
  vec3 f = fract(p * n);
  float d = 9.0;
  for (int x = -1; x < 2; x++) {
    for (int y = -1; y < 2; y++) {
      for (int z = -1; z < 2; z++) {
        vec3 g = vec3(float(x), float(y), float(z));
        vec3 r = g + hash3(mod(i + g, n) + n) - f;
        d = min(d, dot(r, r));
      }
    }
  }
  return 1.0 - clamp(sqrt(d), 0.0, 1.0);
}

float perlin(vec3 p, float n) {
  vec3 i = floor(p * n);
  vec3 f = fract(p * n);
  vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float r[8];
  for (int k = 0; k < 8; k++) {
    vec3 g = vec3(float(k & 1), float((k >> 1) & 1), float(k >> 2));
    vec3 v = normalize(hash3(mod(i + g, n) + n * 3.7) - 0.5);
    r[k] = dot(v, f - g);
  }
  return mix(
    mix(mix(r[0], r[1], u.x), mix(r[2], r[3], u.x), u.y),
    mix(mix(r[4], r[5], u.x), mix(r[6], r[7], u.x), u.y),
    u.z
  );
}
`;

/** One slice of the 3D noise: cloud billows, puffs, wisps and soft lumps. */
export const NOISE_VOLUME_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform float uZ;
${NOISE}

void main() {
  vec3 p = vec3(vUv, uZ);
  float soft = perlin(p, 4.0) + 0.5 * perlin(p, 8.0) + 0.25 * perlin(p, 16.0);
  float billows = worley(p, 5.0) * 0.62 + worley(p, 10.0) * 0.26 + worley(p, 20.0) * 0.12;
  float puffs = worley(p, 6.0) * 0.64 + worley(p, 12.0) * 0.25 + worley(p, 24.0) * 0.11;
  float wisps = worley(p, 8.0) * 0.65 + worley(p, 16.0) * 0.35;
  gl_FragColor = vec4(
    clamp(billows * 1.15 + soft * 0.18 - 0.05, 0.0, 1.0),
    puffs,
    wisps,
    clamp(0.5 + soft * 0.6, 0.0, 1.0)
  );
}
`;

/** The flat noise: two signed noises in red and green, soft clumps in blue. */
export const NOISE_MAP_FRAGMENT = /* glsl */ `
varying vec2 vUv;
${NOISE}

void main() {
  vec3 p = vec3(vUv, 0.0);
  float sum = 0.0;
  float amplitude = 0.5;
  float cells = 4.0;
  for (int i = 0; i < 6; i++) {
    sum += amplitude * perlin(vec3(vUv, 0.13 + float(i) * 0.21), cells);
    amplitude *= 0.5;
    cells *= 2.0;
  }
  gl_FragColor = vec4(
    perlin(vec3(vUv, 0.317), 16.0) * 1.35,
    perlin(vec3(vUv, 0.771), 16.0) * 1.35,
    clamp(0.5 + sum * 0.95, 0.0, 1.0),
    worley(p, 16.0)
  );
}
`;

/**
 * The lie of the sea of cloud, over 24 km. Red is how high it rises, in kilometers; green how much it billows; blue
 * how thick it stays as it breaks up.
 */
export const WEATHER_FRAGMENT = /* glsl */ `
varying vec2 vUv;
${NOISE}

// Round heaps, n of them across the map.
float domes(vec2 at, float n, float seed) {
  float away = 1.0 - worley(vec3(at, seed), n);
  return sqrt(max(0.0, 1.0 - away * away / 0.8));
}

float waves(float n, float seed) {
  return perlin(vec3(vUv, seed), n) * 1.6;
}

void main() {
  vec2 at = vUv + vec2(perlin(vec3(vUv, 0.4), 24.0), perlin(vec3(vUv, 0.6), 24.0)) * 0.012;
  float broad = waves(5.0, 0.13);
  float heaps = smoothstep(-0.2, 0.4, broad * 0.7 + waves(11.0, 0.71) * 0.8);
  // Crowns to skim on coming out of the cloud, in the full flight.
  vec2 from = (vUv - vec2(0.2, 0.045)) / 0.06;
  heaps = max(heaps, exp(-dot(from, from)));
  float large = domes(at, 15.0, 0.21);
  float small = domes(at, 34.0, 0.57);
  float rise = 0.13 + 0.045 * broad + heaps * (0.12 * large + 0.075 * small) + 0.02 * small;
  float billow = heaps * smoothstep(0.1, 0.9, large * 0.65 + small * 0.35);
  float thick = 0.48 * domes(at, 21.0, 0.83) + 0.42 * domes(at, 41.0, 0.39) + 0.45 * waves(7.0, 0.3);
  gl_FragColor = vec4(rise, billow, thick, 1.0);
}
`;
