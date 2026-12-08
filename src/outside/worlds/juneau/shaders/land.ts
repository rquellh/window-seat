import { FJORD_SIZE, PASSAGE_SIZE } from './maps.ts';
import { TERRAIN } from './terrain.ts';

/** The Inside Passage from high above. Goes after SKY. */
export const LAND = /* glsl */ `
uniform float uHeight, uFootprint;
uniform sampler2D uPassage;
${TERRAIN}

vec4 passageAt(vec2 p, float lod) {
  return textureLod(uPassage, p / ${PASSAGE_SIZE.toFixed(1)}, lod);
}

vec3 land(vec2 p, float t, vec3 ray) {
  // how far the mountains hide what is behind them
  vec2 back = -ray.xz / max(-ray.y, 0.05);
  float y = 800.0;
  float above = y;
  vec4 s;
  for (int i = 0; i < 16; i++) {
    s = passageAt(p + back * y, 1.0);
    if (s.r * 1000.0 > y) {
      break;
    }
    above = y;
    y -= 50.0;
  }
  for (int i = 0; i < 4; i++) {
    float middle = (above + y) * 0.5;
    if (passageAt(p + back * middle, 0.0).r * 1000.0 > middle) {
      y = middle;
    } else {
      above = middle;
    }
  }
  y = max(y, 0.0);
  vec2 at = p + back * y;
  float blur = t * uFootprint / max(0.18, -ray.y);
  s = passageAt(at, log2(max(blur / 23.0, 1.0)));
  float height = max(s.r, 0.0) * 1000.0;
  float open = clamp(0.5 + (s.r - passageAt(at, 4.5).r) * 5.0, 0.0, 1.0);
  vec3 ground = mountain(s, at, height, open, blur);
  // steel-blue water, greener in the shallows
  vec3 mirrored = normalize(vec3(ray.x, -ray.y * 0.5 + 0.02, ray.z));
  vec3 water = mix(vec3(0.14, 0.29, 0.42), uMid, 0.12);
  water = mix(water, vec3(0.3, 0.5, 0.54), smoothstep(-0.03, 0.0, s.r) * 0.5);
  water = mix(water, skyGlow(skyBase(mirrored), mirrored), 0.22);
  float shore = 0.003 + blur * 0.0001;
  vec3 c = mix(water, vec3(0.6, 0.64, 0.62), smoothstep(-shore, 0.0, s.r) * 0.5);
  c = mix(c, ground * 0.8, smoothstep(0.0, shore, s.r - 0.004));
  // stronger than life, as the air above will pale it
  return max(c * 1.45 - 0.42 * mix(uCloudShade, uMid, 0.6), 0.0);
}
`;

/** The fjord, for the view from near the ground. Goes after SKY. */
export const FJORD = /* glsl */ `
precision highp sampler3D;
uniform sampler3D uVolume;
uniform sampler2D uFjord;
uniform float uFjordX, uFootprint;
${TERRAIN}

vec4 fjordAt(vec2 p, float lod) {
  return textureLod(uFjord, vec2(p.x, p.y) / ${FJORD_SIZE.toFixed(1)}, lod);
}

// How far along a ray the mountains are; below 0 if it misses them. The point and the ray are in the map's meters. Each
// step is at least \`stride\` of the way out.
float findMountain(vec3 from, vec3 ray, int steps, float stride, float lod) {
  float jitter = fract(gradientNoise(gl_FragCoord.xy) + uFrame * 0.61803399);
  float t = max((880.0 - from.z) / ray.z, 1.0) * (1.0 + stride * jitter);
  float before = t;
  for (int i = 0; i < steps; i++) {
    vec3 p = from + ray * t;
    if (p.z > 10500.0 || p.y > 1700.0) {
      return -1.0;
    }
    float ground = fjordAt(p.xz, lod).r * 1000.0;
    if (p.y < 0.0 && ground < 0.0) {
      return -1.0;
    }
    float gap = p.y - ground;
    if (gap < 0.0) {
      for (int b = 0; b < 6; b++) {
        float middle = (before + t) * 0.5;
        vec3 q = from + ray * middle;
        if (q.y < fjordAt(q.xz, lod).r * 1000.0) {
          t = middle;
        } else {
          before = middle;
        }
      }
      return t;
    }
    before = t;
    t += clamp(gap * 0.5, p.z * stride / ray.z, 300.0);
  }
  return -1.0;
}

// The floor of the glacier's valley: meadows, a braided river, and the milky lake the ice ends in.
vec3 valleyFloor(vec3 c, vec3 p, float steep, float ice) {
  float level = smoothstep(1250.0, 1400.0, p.z) * smoothstep(2500.0, 2400.0, p.z) * smoothstep(85.0, 65.0, p.y);
  // where the ice ends is steep, but still shore
  level *= smoothstep(0.16, 0.05, steep * smoothstep(2270.0, 2200.0, p.z));
  if (level < 0.01) {
    return c;
  }
  float z = p.z / 1000.0;
  float off = mod(p.x - 360.0 * z - 240.0 * sin(z * 1.25 + 0.4) + 6000.0, 12000.0) - 6000.0;
  vec4 n = lumps(vec3(p.x, 0.0, p.z), 700.0);
  vec4 fine = lumps(vec3(p.x, 0.0, p.z), 150.0);
  vec3 grass = mix(vec3(0.36, 0.48, 0.31), vec3(0.56, 0.6, 0.36), smoothstep(0.35, 0.65, n.r));
  // groves stand in the meadows
  float grove = smoothstep(0.5, 0.56, n.a + (fine.g - 0.5) * 0.35);
  vec3 ground = mix(grass * (0.9 + 0.2 * fine.r), mix(uLandDark, uLandLight, 0.2 + 0.3 * fine.g), grove);
  vec3 water = mix(vec3(0.5, 0.71, 0.76), uMid, 0.3);
  float bend = off + 70.0 * sin(p.z / 95.0) + 60.0 * (n.g - 0.5);
  float river = min(abs(bend), abs(bend - 45.0 * sin(p.z / 61.0 + 1.0)));
  ground = mix(ground, vec3(0.62, 0.63, 0.6), smoothstep(34.0, 26.0, river));
  ground = mix(ground, water, smoothstep(13.0, 9.0, river));
  float lake = length(vec2(off / 1.1, (p.z - 2130.0) * 0.85)) + 70.0 * (n.r - 0.5) + 22.0 * (fine.r - 0.5);
  ground = mix(ground, vec3(0.6, 0.62, 0.6), smoothstep(238.0, 228.0, lake));
  ground = mix(ground, water, smoothstep(222.0, 214.0, lake));
  return mix(c, ground, level * (1.0 - smoothstep(0.1, 0.4, ice)));
}

// A mountain at p, t meters away, in the air between.
vec3 paintMountain(vec3 p, float t, vec3 ray) {
  vec4 s = fjordAt(p.xz, log2(max(t * uFootprint / 8.0, 1.0)));
  float open = clamp(0.5 + (s.r - fjordAt(p.xz, 4.5).r) * 9.0, 0.0, 1.0);
  vec3 c = mountain(s, p.xz, p.y, open, t * uFootprint);
  c = valleyFloor(c, p, s.b, s.a);
  vec3 air = mix(mix(uMid, uLow, 0.45), hazeColor(ray), 0.3);
  c = mix(c, air, 1.0 - exp(-pow(t / 9500.0, 1.25)));
  // scarves of mist, halfway up
  float drift = uTime * 1.5;
  float scarf = texture2D(uNoise, vec2((p.x + drift) / 2600.0, p.y / 900.0 + p.z / 5000.0)).b;
  float wisp = texture2D(uNoise, vec2((p.x + drift * 1.6) / 700.0, p.y / 260.0)).b;
  float height = p.y - 190.0 - 120.0 * (scarf - 0.5) - p.z * 0.02;
  float mist = smoothstep(90.0, 10.0, abs(height) + (wisp - 0.5) * 70.0) * smoothstep(0.44, 0.62, scarf);
  return mix(c, mix(uCloudLit, air, 0.25), mist * 0.85);
}
`;
