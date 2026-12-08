/** Falling rain, in three layers. */
export const FALLING = /* glsl */ `
vec3 falling(vec3 col, vec2 q) {
  if (uRain > 0.01) {
    float streaks = 0.0;
    for (int i = 0; i < 3; i++) {
      float k = 1.0 + float(i) * 0.7;
      vec2 s = vec2(q.x * 150.0 * k + q.y * 8.0 * k, q.y * 2.4 * k + uTime * (5.0 - float(i)));
      float h = fract(sin(floor(s.x) * 91.7 + float(i) * 13.0) * 4375.5);
      float y = fract(s.y * 0.5 + h * 7.0);
      streaks += smoothstep(0.9, 1.0, h)
        * smoothstep(0.0, 0.15, y)
        * smoothstep(0.35, 0.15, y)
        * smoothstep(0.5, 0.2, abs(fract(s.x) - 0.5));
    }
    col += streaks * 0.05 * uRain;
  }
  return col;
}
`;
