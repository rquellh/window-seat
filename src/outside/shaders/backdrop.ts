import type { WorldShaders } from '../worlds/types.ts';
import { COLOR_MATH, OUTPUT } from './common.ts';
import { FOG } from './fog.ts';

/** Puts the painted view on the screen, with rain or snow, and cloud, over it. */
export function backdropFragment({ falling }: WorldShaders): string {
  return /* glsl */ `
uniform sampler2D uPicture;
${COLOR_MATH}
${FOG}
${falling}

void main() {
  vec2 at = gl_FragCoord.xy / uResolution;
  vec3 col = texture2D(uPicture, at).rgb;
  vec2 q = fogPoint();
  float alpha = 1.0;
  col = falling(col, q);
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
}
