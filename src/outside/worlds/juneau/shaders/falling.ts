/** A fine drizzle. */
export const FALLING = /* glsl */ `
vec3 falling(vec3 col, vec2 q) {
  if (uRain > 0.01) {
    float streaks = 0.0;
    for (int i = 0; i < 3; i++) {
      float k = 1.2 + float(i) * 0.8;
      vec2 s = vec2(q.x * 170.0 * k + q.y * 14.0 * k, q.y * 4.2 * k + uTime * (4.0 - float(i) * 0.7));
      float h = fract(sin(floor(s.x) * 91.7 + float(i) * 13.0) * 4375.5);
      float y = fract(s.y * 0.5 + h * 7.0);
      streaks += smoothstep(0.88, 1.0, h)
        * smoothstep(0.0, 0.12, y)
        * smoothstep(0.28, 0.12, y)
        * smoothstep(0.5, 0.2, abs(fract(s.x) - 0.5));
    }
    col += streaks * 0.04 * uRain;
  }
  return col;
}
`;
