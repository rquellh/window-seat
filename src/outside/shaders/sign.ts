import { COLOR_MATH, OUTPUT } from './common.ts';

export const SIGN_VERTEX = /* glsl */ `
varying vec2 vSignUv;

void main() {
  vSignUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const SIGN_FRAGMENT = /* glsl */ `
varying vec2 vSignUv;
uniform sampler2D uSign;
${COLOR_MATH}

void main() {
  vec3 col = vec3(1.0, 0.93, 0.70);
  float alpha = texture2D(uSign, vSignUv).a;
${OUTPUT}
}
`;
