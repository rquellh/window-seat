/** Goes after SKY. */
export const LAND = /* glsl */ `
uniform float uMarsh, uHeight, uFootprint;

// A river runs wherever this noise crosses 0. Channel 0 is red, 1 is green.
float ribbon(vec2 p, float s, int c) {
  vec4 t = texture2D(uNoise, p / s);
  return c == 0 ? t.r : t.g;
}

// A line of half-width w at distance d, softened over f, the size of a pixel on the ground.
float stroke(float d, float w, float f) {
  return smoothstep(w + f, w - f, d) * clamp(w / f * 1.6, 0.0, 1.0);
}

// Branching tidal creeks. Each order is only as wide as its parent is near, so twigs taper out
// instead of looping. Returns how much is water, how near the bank is, and the distance to a big creek.
vec3 creeks(vec2 p, float f) {
  vec2 w = texture2D(uNoise, p / 4000.0).rg * 150.0 + texture2D(uNoise, p / 1500.0 + 0.5).rg * 52.0;
  vec2 warp2 = w * 0.55 + texture2D(uNoise, p / 600.0 + 0.2).rg * 20.0;
  float d0 = abs(ribbon(p + w * 1.6, 24000.0, 0)) * 1000.0;
  float d1 = abs(ribbon(p + w, 8000.0, 1)) * 330.0;
  float d2 = abs(ribbon(p + warp2, 3000.0, 0)) * 120.0;
  float d3 = abs(ribbon(p + warp2 * 0.8, 1200.0, 1)) * 48.0;
  float width0 = 12.0 + 22.0 * smoothstep(-0.2, 0.5, texture2D(uNoise, p / 8000.0 + 0.7).g);
  float width1 = 1.2
    + 7.0 * smoothstep(420.0, 20.0, d0)
    + 4.0 * smoothstep(0.1, 0.6, texture2D(uNoise, p / 8000.0 + 0.31).r);
  float near = min(d0 - width0, d1 - width1);
  float width2 = 4.2 * smoothstep(75.0, 0.0, near) - 0.5;
  float near2 = min(near, max(d2 - width2, near - 100.0));
  float width3 = 1.9 * smoothstep(26.0, 0.0, near2) - 0.4;
  float a = max(stroke(d0, width0, f), stroke(d1, width1, f));
  a = max(a, stroke(d2, max(width2, 0.0), f));
  a = max(a, stroke(d3, max(width3, 0.0), f));
  float e = min(
    min(d0 - width0, d1 - width1),
    min(d2 - width2 + max(0.0, -width2) * 40.0, d3 - width3 + max(0.0, -width3) * 40.0)
  );
  return vec3(clamp(a, 0.0, 1.0), smoothstep(9.0, 0.0, e), near);
}

vec3 water(vec3 ray, vec2 p, float t, float choppiness) {
  float k = choppiness / (1.0 + t * 0.0025);
  vec2 n = (
    texture2D(uNoise, p / vec2(46.0, 30.0)).rg + texture2D(uNoise, p / vec2(190.0, 120.0) + 0.2).rg
  ) * k;
  vec3 r = normalize(vec3(ray.x + n.x * 0.04, abs(ray.y) + n.y * 0.05 + 0.012, ray.z));
  r.y = abs(r.y);
  float fresnel = 0.42 + 0.58 * pow(1.0 - clamp(abs(ray.y), 0.0, 1.0), 4.0);
  vec3 s = skyGlow(skyBase(normalize(r * vec3(1.0, 0.30, 1.0))), r);
  return mix(uLandDark * 0.55 + uZenith * 0.12, s, fresnel * 0.96);
}

vec3 hazeColor(vec3 ray) {
  vec3 h = normalize(vec3(ray.x, 0.004, ray.z));
  return skyGlow(skyBase(h), h);
}

// The ground at p, seen from t meters away.
vec3 land(vec2 p, float t, vec3 ray) {
  float f = t * uFootprint / max(0.18, sqrt(max(-ray.y, 0.0004)));
  float broad = texture2D(uNoise, p / 6000.0).b;
  float medium = texture2D(uNoise, p / 1000.0).b;
  float fine = texture2D(uNoise, p / 160.0).b;
  vec3 c = mix(uLandDark * 0.82, mix(uLandDark, uLandLight, 0.32), smoothstep(0.3, 0.7, medium));
  // Farmland and a river.
  if (uMarsh < 0.99) {
    vec2 q = p / vec2(480.0, 400.0) + texture2D(uNoise, p / 6000.0).rg * 0.7;
    vec2 i = floor(q);
    vec2 r = fract(q);
    float h = fract(sin(dot(mod(i, 60.0), vec2(12.99, 78.23))) * 43758.5);
    float edge = min(min(r.x, 1.0 - r.x), min(r.y, 1.0 - r.y));
    float fields = step(0.56, h) * smoothstep(0.02, 0.05, edge) * smoothstep(0.42, 0.5, broad);
    c = mix(
      c,
      mix(uLandLight, uLandLight * 1.18 + vec3(0.04, 0.02, 0.0), fract(h * 7.3)),
      fields * 0.34 * smoothstep(90.0, 8.0, f)
    );
    c *= 0.9 + 0.2 * fine;
    float riverDistance = abs(ribbon(p + texture2D(uNoise, p / 4000.0).rg * 260.0, 24000.0, 0))
      * 1000.0;
    float riverWidth = 18.0
      + 26.0 * medium * smoothstep(-0.2, 0.4, texture2D(uNoise, p / 8000.0).g);
    c = mix(c, water(ray, p, t, 0.5), stroke(riverDistance, riverWidth, f));
  }
  // Tidal marsh.
  if (uMarsh > 0.01) {
    vec3 k = creeks(p, f);
    vec3 grassColor = mix(
      uLandDark * 0.86,
      mix(uLandDark, uLandLight, 0.62),
      smoothstep(0.36, 0.66, medium * 0.6 + fine * 0.4)
    );
    grassColor = mix(grassColor, uLandLight * 1.02, k.y * 0.28);
    grassColor += uHorizon * 0.05 * (broad - 0.4);
    float hammock = smoothstep(
      0.60,
      0.66,
      texture2D(uNoise, p / 3000.0 + 0.17).b * 0.8 + medium * 0.2
    );
    grassColor = mix(grassColor, uLandDark * 0.62, hammock * (1.0 - k.x));
    vec3 marsh = mix(grassColor, water(ray, p, t, 0.8), k.x);
    c = mix(c, marsh, smoothstep(broad * 0.6, broad * 0.6 + 0.4, uMarsh));
  }
  return c;
}
`;
