/** Snowy mountains and black fjords from high above. Goes after SKY. */
export const LAND = /* glsl */ `
uniform float uHeight, uFootprint;

vec3 hazeColor(vec3 ray) {
  vec3 h = normalize(vec3(ray.x, 0.004, ray.z));
  return skyGlow(skyBase(h), h);
}

// Snow or bare rock on a slope, by moonlight.
vec3 mountain(vec3 normal, float grain, float high) {
  vec3 moon = normalize(vec3(-0.75, 0.42, -0.2));
  float lit = clamp(0.12 + 0.95 * dot(normal, moon) + (grain - 0.5) * 0.18, 0.0, 1.0);
  vec3 c = mix(mix(uLandDark, uCloudMid, 0.22), uLandLight, lit);
  float rock = smoothstep(0.60, 0.36, normal.y + (grain - 0.5) * 0.7);
  c = mix(c, mix(uLandDark * 0.75, uLandLight * 0.42, lit), rock * 0.6);
  // Birch woods below the snow line.
  c = mix(c, uLandDark * 0.9, smoothstep(0.16, 0.03, high + (grain - 0.5) * 0.12) * 0.62);
  return screenBlend(c, AURORA * uAurora * 0.10 * smoothstep(0.3, 1.0, normal.y));
}

vec3 terrainNormal(vec2 uv, float lod, float steep) {
  float e = 0.001 * exp2(lod);
  float h = textureLod(uTerrain, uv, lod).r;
  float dx = textureLod(uTerrain, uv + vec2(e, 0.0), lod).r - h;
  float dz = textureLod(uTerrain, uv + vec2(0.0, e), lod).r - h;
  return normalize(vec3(-dx, e * 24.0 / steep, -dz));
}

vec3 land(vec2 p, float t, vec3 ray) {
  // Come down along the ray until it meets a mountain, then halve the last step.
  float lod = clamp(log2(t * uFootprint * 0.05 / max(-ray.y, 0.1)), 0.0, 4.0);
  vec2 back = ray.xz / max(-ray.y, 0.12);
  float high = 1100.0;
  for (int i = 0; i < 11 && high > 0.0; i++) {
    if (textureLod(uTerrain, (p - back * high) / 24000.0, lod + 1.0).r * 1000.0 > high) {
      break;
    }
    high -= 100.0;
  }
  float size = 50.0;
  for (int i = 0; i < 4; i++) {
    bool under = textureLod(uTerrain, (p - back * high) / 24000.0, lod + 1.0).r * 1000.0 > high;
    high += under ? size : -size;
    size *= 0.5;
  }
  vec2 at = p - back * max(high, 0.0);
  vec2 uv = at / 24000.0;
  vec4 here = textureLod(uTerrain, uv, lod);
  vec3 c = mountain(terrainNormal(uv, lod, 1.0), here.b, here.r + 0.08) * 1.4;
  float f = t * uFootprint / 4000.0 * 4.0;
  float water = smoothstep(f + 0.004, -f - 0.004, here.a);
  vec2 heading = normalize(ray.xz);
  float glade = pow(max(dot(heading, normalize(uSun.xz)), 0.0), 30.0) * uSunVis;
  vec3 sea = mix(uLandDark * 0.42, uMid, 0.16);
  sea = screenBlend(sea, AURORA * uAurora * 0.07 + uGlow * glade * 0.16);
  c = mix(c, uLandLight * 0.9, smoothstep(0.03, 0.0, here.a) * 0.35);
  return mix(c, sea, water);
}
`;
