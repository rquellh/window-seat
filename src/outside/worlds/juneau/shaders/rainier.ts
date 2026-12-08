/** Mount Rainier. It is sculpted as a map of heights, then painted from afar, once: in flight it is a picture. */
import { BAKE_NOISE } from './bake.ts';

/**
 * The mountain from above, 2.6 across, with its top in the middle and you below. Red is the height, green and blue how
 * steeply it climbs to the right and away from you, and alpha how near the crest of a rib of rock.
 */
export const RAINIER_SHAPE = /* glsl */ `
varying vec2 vUv;
${BAKE_NOISE}

const float TOP = 0.5;

// How far around the mountain, how far down it starts, how much it stands out, and how wide it is.
const vec4 RIBS[12] = vec4[12](
  vec4(-2.7, 0.3, 0.06, 0.3),
  vec4(-2.1, 0.28, 0.05, 0.24),
  vec4(-1.42, 0.2, 0.045, 0.2),
  vec4(-0.95, 0.5, 0.085, 0.34),
  vec4(-0.4, 0.2, 0.07, 0.2),
  vec4(0.06, 0.13, 0.05, 0.14),
  vec4(0.42, 0.3, 0.06, 0.2),
  vec4(0.8, 0.12, 0.07, 0.2),
  vec4(1.25, 0.34, 0.06, 0.24),
  vec4(1.65, 0.2, 0.06, 0.22),
  vec4(2.2, 0.3, 0.06, 0.3),
  vec4(2.8, 0.3, 0.06, 0.3)
);

float hump(vec2 p, vec2 at, float size) {
  vec2 d = (p - at) / size;
  return exp(-dot(d, d));
}

// Height, and how near the crest of a rib.
vec2 shape(vec2 p) {
  vec2 bent = p + vec2(noise(p * 4.0), noise(p * 4.0 + 9.0)) * 0.035;
  bent += vec2(noise(p * 11.0), noise(p * 11.0 + 5.0)) * 0.01;
  float r = length(bent * vec2(0.83, 1.0));
  float around = atan(bent.x, -bent.y);
  // a broad dome on a wide skirt
  float out3 = pow(r * r * r + 0.0055, 1.0 / 3.0);
  float h = TOP * pow(max(1.0 - out3 / 1.45, 0.0), 2.4) / 0.716;
  // three blunt tops
  h += 0.02 * hump(p, vec2(-0.02, 0.0), 0.075) + 0.016 * hump(p, vec2(0.14, -0.02), 0.05);
  h += 0.014 * hump(p, vec2(-0.16, 0.06), 0.06);
  float ribs = 0.0;
  float crest = 0.0;
  for (int i = 0; i < 12; i++) {
    vec4 rib = RIBS[i];
    float turn = around - rib.x + 0.16 * noise(vec2(r * 5.0, float(i) * 3.1));
    turn = abs(mod(turn + 3.14159, 6.28318) - 3.14159);
    float k = max(1.0 - turn * r / (rib.w * (0.2 + 0.55 * r)), 0.0);
    k *= smoothstep(rib.y, rib.y + 0.16, r) * (1.0 - 0.5 * smoothstep(0.8, 1.2, r));
    ribs = max(ribs, rib.z * pow(k, 1.25));
    crest = max(crest, k);
  }
  h += ribs;
  // cirques under the summit, with walls of rock at their heads
  h -= 0.075 * exp(-pow((around + 0.16) / 0.2, 2.0)) * smoothstep(0.17, 0.25, r) * (1.0 - smoothstep(0.3, 0.95, r));
  h -= 0.05 * exp(-pow((around - 0.6) / 0.17, 2.0)) * smoothstep(0.2, 0.27, r) * (1.0 - smoothstep(0.35, 0.9, r));
  h -= 0.035 * exp(-pow((around - 1.4) / 0.16, 2.0)) * smoothstep(0.22, 0.3, r) * (1.0 - smoothstep(0.35, 0.9, r));
  // gullies that run downhill
  float flutes = crests(vec2(around * 4.2, log(r + 0.12) * 1.7) + 2.0);
  h += (flutes - 0.5) * 0.05 * smoothstep(0.12, 0.5, r) * (0.3 + 0.7 * smoothstep(0.1, 0.6, crest));
  h += (crests(p * 9.0) - 0.5) * 0.02 * smoothstep(0.15, 0.45, r) * (0.15 + 0.85 * smoothstep(0.1, 0.5, crest));
  h += fbm(p * 14.0) * 0.004;
  // Little Tahoma, a fin of rock on the left shoulder
  vec2 q = p - vec2(-0.6, -0.12);
  q += vec2(noise(p * 13.0), noise(p * 13.0 + 4.0)) * 0.016;
  float fin = 0.335
    - max(q.x * 2.1, max(-q.x * 0.55, -q.x * 1.5 - 0.06))
    - abs(q.y) * 0.75
    + (crests(p * 9.0) - 0.5) * 0.07;
  crest = mix(crest, 1.0, smoothstep(-0.01, 0.02, fin - h));
  h = max(h, fin);
  return vec2(h, crest);
}

void main() {
  vec2 p = (vUv - 0.5) * 2.6;
  vec2 here = shape(p);
  float e = 0.0012;
  float right = (shape(p + vec2(e, 0.0)).x - shape(p - vec2(e, 0.0)).x) / (2.0 * e);
  float up = (shape(p + vec2(0.0, e)).x - shape(p - vec2(0.0, e)).x) / (2.0 * e);
  gl_FragColor = vec4(here.x, right, up, here.y);
}
`;

/**
 * The mountain from your side, with the sun low on the right. Red is how sunlit, green how rocky, blue how much light
 * the sky gives it, and alpha where there is mountain at all. See RAINIER_AT for where on it a pixel is.
 */
export const RAINIER_PAINTED = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uShape;
${BAKE_NOISE}

vec4 at(vec2 p) {
  return textureLod(uShape, p / 2.6 + 0.5, 0.0);
}

float broadHeight(vec2 p, float lod) {
  return textureLod(uShape, p / 2.6 + 0.5, lod).r;
}

vec4 paint(vec2 uv) {
  vec3 eye = vec3(0.0, 0.06, -6.0);
  vec3 ray = vec3((uv.x * 2.0 - 1.0) * 1.15, uv.y * 0.62 - 0.07, 0.0) - eye;
  ray /= ray.z;
  float z = 4.75;
  float before = z;
  bool hit = false;
  for (int i = 0; i < 480 && z < 7.15; i++) {
    vec3 p = eye + ray * z;
    float clear = p.y - at(p.xz).r;
    if (clear < 0.0) {
      hit = true;
      break;
    }
    before = z;
    z += max(0.005, clear * 0.25); // farther in open air, which is quicker
  }
  if (!hit) {
    return vec4(0.0);
  }
  for (int i = 0; i < 7; i++) {
    float middle = (before + z) * 0.5;
    vec3 p = eye + ray * middle;
    if (at(p.xz).r > p.y) {
      z = middle;
    } else {
      before = middle;
    }
  }
  vec3 p = eye + ray * z;
  vec4 s = at(p.xz);
  vec3 normal = normalize(vec3(-s.g, 1.0, -s.b));
  vec3 sun = normalize(vec3(0.8, 0.3, -0.42));
  float shadow = 1.0;
  for (int i = 1; i < 70; i++) {
    float far = float(i) * 0.01;
    vec3 q = p + sun * far;
    shadow = min(shadow, 0.5 + (q.y - at(q.xz).r) / (0.004 + far * 0.1));
  }
  float direct = max(dot(normal, sun), 0.0) * clamp(shadow, 0.0, 1.0);
  float steep = length(s.gb);
  // what stands out gets more of the sky's light than what lies in a hollow
  float open = clamp(0.5 + (p.y - broadHeight(p.xz, 4.5)) * 14.0, 0.0, 1.0) * 0.5
    + clamp(0.5 + (p.y - broadHeight(p.xz, 6.0)) * 6.0, 0.0, 1.0) * 0.5;
  float rough = fbm(p.xz * 22.0);
  float around = atan(p.x, -p.z);
  // streaks of snow down the gullies
  float streaks = noise(vec2(around * 34.0, length(p.xz) * 9.0)) + 0.6 * noise(vec2(around * 80.0, length(p.xz) * 22.0));
  float rock = smoothstep(0.62, 0.95, s.a * 0.72 + rough * 0.5 + (steep - 0.8) * 0.8 + streaks * 0.22);
  rock = max(rock, smoothstep(1.15, 1.6, steep + rough * 0.5 + streaks * 0.35));
  float r = length(p.xz);
  float ice = (1.0 - rock) * smoothstep(0.16, 0.3, r) * (1.0 - smoothstep(0.35, 0.7, s.a));
  // crevasses, across the flow of the ice
  float across = r * 46.0 + noise(p.xz * 9.0) * 3.5;
  float cracks = smoothstep(0.45, 0.95, sin(across * 6.2832)) * smoothstep(-0.05, 0.2, noise(p.xz * 7.0 + 3.0))
    * smoothstep(0.1, 0.35, noise(p.xz * 26.0) + 0.25);
  float light = 0.35 + 0.3 * open + 0.35 * normal.y + 0.1 * rough;
  light += rock * (streaks * 0.45 + noise(vec2(p.x * 6.0, p.y * 80.0)) * 0.25);
  light -= 0.28 * cracks * ice;
  direct *= 1.0 - 0.3 * cracks * ice;
  return vec4(direct, rock, light, 1.0);
}

void main() {
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 4; i++) {
    sum += paint(vUv + (vec2(float(i & 1), float(i >> 1)) - 0.5) * 0.5 / 1024.0);
  }
  gl_FragColor = sum.a > 0.0 ? vec4(sum.rgb / sum.a, sum.a * 0.25) : vec4(0.0);
}
`;
