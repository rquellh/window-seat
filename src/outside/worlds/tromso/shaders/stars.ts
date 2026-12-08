import { COLOR_MATH, OUTPUT } from '../../../shaders/common.ts';
import { FOG } from '../../../shaders/fog.ts';

/** Stars. A position is a direction. aStar is the color, then the brightness; aSize is in CSS pixels. */
export const STARS_VERTEX = /* glsl */ `
attribute vec4 aStar;
attribute float aSize;
uniform float uDpr, uStars, uMirror, uTime, uAurora;
uniform vec3 uSun;
uniform sampler2D uPicture;
varying vec4 vStar;

void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(mat3(modelMatrix) * position * 30000.0, 1.0);
  vec2 at = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
  float clear = uMirror > 0.5 ? 0.5 : smoothstep(50.0, 59.0, texture2D(uPicture, at).a);
  clear *= step(dot(normalize(position), uSun), 0.9996); // none on the moon
  float twinkle = 0.88 + 0.12 * sin(uTime * (0.7 + fract(aSize * 37.0)) + aStar.a * 90.0);
  vStar = vec4(aStar.rgb, aStar.a * uStars * clear * twinkle * smoothstep(0.005, 0.07, position.y) * (1.0 - 0.25 * uAurora));
  gl_PointSize = vStar.a < 0.01 ? 0.0 : aSize * uDpr;
}
`;

export const STARS_FRAGMENT = /* glsl */ `
varying vec4 vStar;
${COLOR_MATH}
${FOG}

void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  vec3 col = vStar.rgb;
  float alpha = (pow(max(1.0 - d, 0.0), 2.0) * 0.6 + smoothstep(0.5, 0.1, d) * 0.7) * vStar.a * (1.0 - uCloud);
${OUTPUT}
}
`;
