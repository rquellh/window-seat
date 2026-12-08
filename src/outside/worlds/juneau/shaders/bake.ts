/** Noise for maps that are drawn once. */
export const BAKE_NOISE = /* glsl */ `
precision highp float;
precision highp int;

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p))) * uvec2(1597334673u, 3812015801u);
  return float((q.x ^ q.y) * 1597334673u) / 4294967295.0;
}

vec2 slopeAt(vec2 p) {
  float a = hash(p) * 6.2831853;
  return vec2(cos(a), sin(a));
}

// Smooth noise, about -0.7 to 0.7. It repeats every n cells, if n is above 0.
float noise(vec2 p, float n) {
  vec2 i = floor(p);
  vec2 f = p - i;
  vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 a = i;
  vec2 b = i + 1.0;
  if (n > 0.0) {
    a = mod(a, n);
    b = mod(b, n);
  }
  return mix(
    mix(dot(slopeAt(a), f), dot(slopeAt(vec2(b.x, a.y)), f - vec2(1.0, 0.0)), u.x),
    mix(
      dot(slopeAt(vec2(a.x, b.y)), f - vec2(0.0, 1.0)),
      dot(slopeAt(b), f - 1.0),
      u.x
    ),
    u.y
  );
}

float noise(vec2 p) {
  return noise(p, 0.0);
}

float fbm(vec2 p) {
  float sum = 0.0;
  float size = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += size * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.3;
    size *= 0.5;
  }
  return sum;
}

// Sharp crests, 0 to 1.
float crests(vec2 p) {
  float sum = 0.0;
  float size = 0.5;
  float above = 1.0;
  for (int i = 0; i < 6; i++) {
    float n = 1.0 - abs(noise(p)) * 1.9;
    n *= n;
    sum += size * n * above;
    above = clamp(n * 1.4, 0.0, 1.0);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7;
    size *= 0.5;
  }
  return sum;
}
`;
