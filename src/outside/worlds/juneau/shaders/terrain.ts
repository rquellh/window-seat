/** Painting Alaska's mountains and water. Goes after SKY. */
export const TERRAIN = /* glsl */ `
uniform vec3 uSnowLit, uSnowShade, uRockLit, uRockShade;

vec3 hazeColor(vec3 ray) {
  vec3 h = normalize(vec3(ray.x, 0.004, ray.z));
  return skyGlow(skyBase(h), h);
}

// Lumps in space, so that nothing on a slope is stretched: big ones in red, small ones in green.
vec4 lumps(vec3 p, float size) {
  return textureLod(uVolume, p / size, 0.0);
}

const vec3 SUNWARD = vec3(-0.66, 0.53, -0.53);

// Firs: the light on their crowns, about 1.
float firsAt(vec3 p, float blur) {
  vec3 q = p * vec3(1.0, 0.62, 1.0);
  // stands of trees, with light on the sides toward the sun
  float stands = lumps(q, 520.0).r - lumps(q + SUNWARD * 22.0, 520.0).r;
  float c = 0.94 + stands * 1.9 * smoothstep(70.0, 20.0, blur);
  if (blur < 13.0) {
    float groves = lumps(q, 173.0).g - lumps(q + SUNWARD * 7.0, 173.0).g;
    c += groves * 1.1 * smoothstep(13.0, 4.0, blur);
  }
  if (blur < 4.0) {
    float crowns = lumps(q, 61.0).g - lumps(q + SUNWARD * 3.0, 61.0).g;
    c += crowns * 0.75 * smoothstep(4.0, 1.2, blur);
  }
  return clamp(c, 0.5, 1.6);
}

// A mountainside: s is from a map (see maps.ts), p meters across it, y its height, open how far it stands out.
vec3 mountain(vec4 s, vec2 p, float y, float open, float blur) {
  vec3 at = vec3(p.x, y, p.y);
  float lit = smoothstep(0.16, 0.78, s.g);
  float broad = lumps(at, 4100.0).a;
  vec4 medium = lumps(at, 1300.0);
  vec4 small = lumps(at, 330.0);
  // a few darker stands, and cool shadow in the gullies
  float stand = smoothstep(0.5, 0.62, medium.a);
  vec3 cool = mix(uLandDark, uMid, 0.12);
  vec3 sunny = mix(mix(uLandDark, uLandLight, 0.72), vec3(0.47, 0.56, 0.3), 0.22 * smoothstep(0.4, 0.6, broad));
  vec3 forest = mix(cool, sunny, lit * (0.45 + 0.55 * open) * (1.0 - 0.45 * stand));
  // the treeline is ragged: firs climb the ribs, and meadow runs down the gullies
  float line = y + (medium.a - 0.5) * 150.0 + (small.r - 0.5) * 110.0 - (open - 0.5) * 60.0;
  vec3 meadow = mix(mix(uLandDark, uRockShade, 0.4), mix(uLandLight, vec3(0.62, 0.64, 0.42), 0.5), 0.2 + 0.7 * lit);
  meadow *= 0.85 + 0.3 * small.r;
  if (line < 315.0) {
    forest *= firsAt(at, blur) * (0.82 + 0.3 * open);
  }
  vec3 c = mix(forest, meadow, smoothstep(285.0, 315.0, line));
  vec3 rock = mix(uRockShade * 0.9, mix(uRockLit, uLandDark, 0.22), lit) * (0.82 + 0.3 * small.g);
  float bare = smoothstep(0.95, 1.2, s.b + (small.r - 0.5) * 0.4) * smoothstep(250.0, 330.0, line);
  c = mix(c, rock, max(bare, smoothstep(385.0, 430.0, line) * 0.75));
  float snow = smoothstep(395.0, 455.0, line + (small.g - 0.5) * 90.0) * smoothstep(1.75, 1.3, s.b + (small.r - 0.5) * 0.3);
  c = mix(c, mix(uSnowShade, uSnowLit, lit), snow);
  if (s.a > 0.01) {
    vec3 ice = mix(uSnowShade * vec3(0.82, 1.05, 1.08), vec3(0.86, 0.96, 1.0), 0.25 + 0.65 * lit);
    float cracks = lumps(at * vec3(1.0, 1.0, 1.6), 900.0).g;
    ice = mix(ice, vec3(0.5, 0.74, 0.88), 0.55 * smoothstep(0.5, 0.36, cracks) + 0.2 * (small.r - 0.5));
    // rubble along its sides, and in lines down it
    ice = mix(ice, uRockShade * 1.15, 0.6 * smoothstep(0.75, 0.5, s.a));
    c = mix(c, ice, smoothstep(0.2, 0.55, s.a));
  }
  // a pale beach
  return mix(c, vec3(0.66, 0.65, 0.6), smoothstep(7.0, 2.0, y + (small.r - 0.5) * 6.0) * (1.0 - s.a) * 0.6);
}
`;
