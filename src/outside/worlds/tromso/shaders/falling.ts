/** Snow too far off to have flakes. The nearer flakes are in snow.ts. */
export const FALLING = /* glsl */ `
uniform float uSpeed;

vec3 falling(vec3 col, vec2 q) {
  float amount = uRain * (1.0 - smoothstep(0.06, 0.2, uSpeed));
  if (amount > 0.01) {
    for (int i = 0; i < 3; i++) {
      float k = 24.0 + float(i) * 17.0;
      float sway = sin(uTime * 0.3 + float(i) * 2.0 + q.y * 4.0) * 0.35;
      vec2 s = q * k + vec2(q.y * 2.0 + sway, uTime * (1.5 + 0.35 * float(i)));
      s.x += uTime * 0.16;
      vec2 cell = floor(s);
      vec3 h = fract(
        sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9))) + float(i) * 7.0)
          * 43758.5
      );
      float size = 0.07 + 0.12 * h.z * h.z;
      float d = length(fract(s) - 0.2 - 0.6 * h.xy);
      col = screenBlend(
        col,
        vec3(0.66, 0.70, 0.86) * smoothstep(size, size * 0.2, d) * step(0.52, fract(h.x * 17.3)) * amount * (0.24 + 0.22 * h.z)
      );
    }
  }
  return col;
}
`;
