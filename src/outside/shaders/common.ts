export const COLOR_MATH = /* glsl */ `
// Shaders paint in display (sRGB) color; this converts for output.
vec3 toLinear(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(pow((c + 0.055) / 1.055, vec3(2.4)), c / 12.92, vec3(lessThanEqual(c, vec3(0.04045))));
}

float gradientNoise(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
}

vec3 screenBlend(vec3 a, vec3 b) {
  return 1.0 - (1.0 - a) * (1.0 - b);
}
`;

/** Ends every shader that draws to the screen: writes `col` and `alpha`. */
export const OUTPUT = /* glsl */ `
gl_FragColor = vec4(toLinear(col), alpha);
#include <colorspace_fragment>
`;

export const FULLSCREEN_VERTEX = /* glsl */ `
varying vec2 vUv;

void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

export const PALETTE_UNIFORMS = /* glsl */ `
uniform vec3 uZenith, uMid, uLow, uHorizon, uGlow;
uniform vec3 uCloudLit, uCloudMid, uCloudShade;
uniform vec3 uLandDark, uLandLight, uWing;
`;
