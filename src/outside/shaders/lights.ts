import { COLOR_MATH, OUTPUT } from './common.ts';
import { FOG } from './fog.ts';

/** Lights on the ground. */
export const LIGHTS_VERTEX = /* glsl */ `
attribute vec4 aLight;
attribute vec2 aSpacing;
uniform float uShift, uDpr, uBrightness, uFar;
uniform sampler2D uPicture;
varying vec4 vLight;

void main() {
  vec3 p = position;
  // Lights repeat along the flight, every aSpacing.x meters.
  if (aSpacing.x > 0.0) {
    p.x = mod(p.x - uShift, aSpacing.x) - aSpacing.x * 0.35;
  }
  vec4 world = modelMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
  float away = length(world.xyz);
  float ideal = aSpacing.y * 820.0 * uDpr / away;
  float size = clamp(ideal, 1.7 * uDpr, 26.0 * uDpr);
  vLight = vec4(
    aLight.rgb,
    aLight.a * uBrightness * exp(-away / uFar) * min(1.0, 0.35 + ideal / (1.7 * uDpr))
  );
  vec2 at = gl_Position.xy / gl_Position.w * 0.5 + 0.5;
  // Hide it if something nearer is in the way.
  float depth = texture2D(uPicture, at).a * 1000.0;
  if (depth < away * 0.82) {
    vLight.a = 0.0;
  }
  gl_PointSize = vLight.a < 0.01 ? 0.0 : size * 1.8;
}
`;

export const LIGHTS_FRAGMENT = /* glsl */ `
varying vec4 vLight;
${COLOR_MATH}
${FOG}

void main() {
  float fromCenter = length(gl_PointCoord - 0.5) * 2.0;
  float glow = pow(max(1.0 - fromCenter, 0.0), 2.2) + 0.9 * smoothstep(0.42, 0.2, fromCenter);
  vec3 col = vLight.rgb;
  float alpha = clamp(glow * vLight.a * (1.0 - uCloud), 0.0, 1.0);
${OUTPUT}
}
`;

/** The green light on the wingtip. */
export const NAV_VERTEX = /* glsl */ `
uniform float uDpr;
uniform vec3 uNav;

void main() {
  gl_Position = projectionMatrix * viewMatrix * vec4(uNav, 1.0);
  gl_PointSize = 34.0 * uDpr;
}
`;

export const NAV_FRAGMENT = /* glsl */ `
uniform float uNavLight;
${COLOR_MATH}
${FOG}

void main() {
  float fromCenter = length(gl_PointCoord - 0.5) * 2.0;
  vec3 col = mix(vec3(0.16, 1.0, 0.62), vec3(0.9, 1.0, 0.95), smoothstep(0.16, 0.04, fromCenter));
  float glow = pow(max(1.0 - fromCenter, 0.0), 3.0) * 0.75 + smoothstep(0.17, 0.06, fromCenter);
  float alpha = glow * uNavLight * (1.0 - 0.88 * uCloud);
${OUTPUT}
}
`;
