import { COLOR_MATH, OUTPUT } from './common.ts';
import { FOG } from './fog.ts';

/** Puts the painted view on the screen, with rain and cloud over it. */
export const BACKDROP_FRAGMENT = /* glsl */ `
uniform sampler2D uPicture;
${COLOR_MATH}
${FOG}

void main() {
  vec2 at = gl_FragCoord.xy / uResolution;
  vec3 col = texture2D(uPicture, at).rgb;
  vec2 q = fogPoint();
  float alpha = 1.0;
  // Falling rain, in three layers.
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
  if (uCloud > 0.002) {
    float n = wisp(q);
    col = mix(col, fogColor(q, n), fogAmount(n));
  }
  if (uFlood > 0.002) {
    col = flood(col, q);
  }
  col += (gradientNoise(gl_FragCoord.xy) - 0.5) / 200.0;
${OUTPUT}
}
`;
