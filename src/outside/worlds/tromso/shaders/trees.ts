import { COLOR_MATH, OUTPUT, PALETTE_UNIFORMS } from '../../../shaders/common.ts';
import { FOG } from '../../../shaders/fog.ts';
import { HANGARS } from '../models/oslo.ts';

/** A painted tree on a card: see models/woods.ts. REPEAT is the meters after which they repeat along the flight. */
export const TREE_VERTEX = /* glsl */ `
attribute vec4 aTree;
varying vec2 vAt;
varying vec3 vPosition;
varying float vShade;
#ifdef REPEAT
uniform float uShift, uTreeStart, uApronX;
#endif

void main() {
  vec2 at = aTree.xy;
  float height = aTree.z;
  float luck = fract(aTree.x * 7.13);
#ifdef REPEAT
  at.x = mod(at.x - uShift, REPEAT) - 500.0;
  height *= smoothstep(uTreeStart, uTreeStart + 60.0, at.x);
  // none in front of a hangar, or in it
  float field = at.x + uApronX;
${HANGARS.map(
  ({ x, z, width }) =>
    `  if (abs(field - ${x}.0) < ${width / 2 + 4}.0 && at.y < ${z + 26}.0) {
    height = 0.0;
  }`,
).join('\n')}
#endif
  float side = luck > 0.5 ? 1.0 : -1.0;
  vAt = vec2((aTree.w + 0.5 + position.x * side) / KINDS, position.y + 0.5);
  vShade = 0.82 + 0.3 * fract(aTree.x * 3.7);
  vec4 foot = modelMatrix * vec4(at.x, 0.0, at.y, 1.0);
  vec3 up = normalize(mat3(modelMatrix) * vec3(0.0, 1.0, 0.0));
  vec3 right = normalize(cross(foot.xyz, up));
  foot.xyz += right * position.x * height * 0.56 + up * (position.y + 0.48) * height;
  vPosition = foot.xyz;
  gl_Position = projectionMatrix * viewMatrix * foot;
}
`;

export const TREE_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec3 vPosition;
varying float vShade;
uniform sampler2D uTrees;
uniform float uMeshHazeRange, uAurora;
${PALETTE_UNIFORMS}
${COLOR_MATH}
${FOG}

void main() {
  vec4 tree = texture2D(uTrees, vAt);
  float alpha = tree.a;
  if (alpha < 0.1) {
    discard;
  }
  float snow = clamp(tree.r / alpha, 0.0, 1.0);
  vec3 needles = mix(uLandDark, vec3(0.06, 0.13, 0.17), 0.4);
  // less light reaches the boughs near the ground
  vec3 col = mix(needles, uLandLight, snow * 0.7) * vShade * (0.78 + 0.26 * vAt.y);
  col += vec3(0.16, 0.86, 0.56) * uAurora * snow * 0.07;
  float haze = 1.0 - exp(-pow(length(vPosition) * 0.8 / uMeshHazeRange, 1.2));
  col = mix(col, mix(uHorizon, uLow, 0.35), haze);
  vec2 q = fogPoint();
  if (uCloud > 0.002) {
    float w = wisp(q);
    col = mix(col, fogColor(q, w), fogAmount(w));
  }
${OUTPUT}
}
`;
