import { COLOR_MATH, OUTPUT } from '../../../shaders/common.ts';

/** Flakes in a box outside the window. It repeats, so they never run out. */
export const SNOW_BOX = { x: 48, y: 22, z: 44 };

export const SNOW_VERTEX = /* glsl */ `
attribute vec4 aFlake;
uniform float uSnow, uSnowShift, uSnowStreak, uTime, uHeight, uDpr, uStrobe, uOslo, uCloud;
uniform vec3 uNav, uFogColor;
varying vec2 vAt;
varying vec4 vFlake;

const vec3 BOX = vec3(${SNOW_BOX.x}.0, ${SNOW_BOX.y}.0, ${SNOW_BOX.z}.0);

void main() {
  vAt = position.xy;
  float phase = aFlake.w * 6.2832;
  vec3 p = aFlake.xyz * BOX;
  p.x -= uSnowShift - 0.5 * sin(uTime * 0.6 + phase);
  p.y -= uTime * (0.75 + 0.5 * aFlake.w);
  p.z += 0.4 * sin(uTime * 0.43 + phase * 1.7);
  p = mod(p, BOX) + vec3(-8.0, -BOX.y * 0.5, 1.1);
  vec4 center = viewMatrix * vec4(p, 1.0);
  vec4 tail = viewMatrix * vec4(p + vec3(uSnowStreak * (0.7 + 0.6 * aFlake.w), 0.0, 0.0), 1.0);
  float size = 0.014 + 0.028 * fract(aFlake.w * 13.7);
  // Turned along the way it streaks, as you see it.
  vec2 along = tail.xy / -tail.z - center.xy / -center.z;
  float reach = length(along) * -center.z * 0.5;
  along = reach > 0.001 ? normalize(along) : vec2(1.0, 0.0);
  float px = -center.z * 0.0011;
  float wide = max(size, px * 1.5);
  vec3 middle = (center.xyz + tail.xyz) * 0.5;
  middle.xy += along * position.x * (wide + reach) + vec2(-along.y, along.x) * position.y * wide;
  float fade = smoothstep(1.2, 2.6, p.z) * smoothstep(BOX.z, BOX.z * 0.6, p.z)
    * smoothstep(-8.0, -2.0, p.x) * smoothstep(40.0, 34.0, p.x)
    * smoothstep(-uHeight, -uHeight + 0.5, p.y);
  float thin = wide / (wide + reach * 0.6) * min(1.0, size / wide * 1.2 + 0.2);
  // Lit by the airport, or in the cloud by the wing's own lights.
  vec3 fromNav = p - uNav;
  float near = 1.0 / (1.0 + dot(fromNav, fromNav) * 0.16);
  vec3 ground = mix(vec3(0.66, 0.73, 0.92), vec3(1.0, 0.83, 0.60), smoothstep(6.0, 30.0, p.z) * 0.75);
  vec3 murk = uFogColor * 1.7 + vec3(0.10, 0.75, 0.45) * near * 1.4 + vec3(0.8, 0.9, 1.0) * uStrobe * (0.10 + near);
  vec3 color = mix(ground, min(murk, vec3(1.0)), uCloud);
  vFlake = vec4(color, uSnow * fade * thin * mix(0.9, 0.55, uCloud));
  gl_Position = projectionMatrix * vec4(middle, 1.0);
  if (vFlake.a < 0.01) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  }
}
`;

export const SNOW_FRAGMENT = /* glsl */ `
varying vec2 vAt;
varying vec4 vFlake;
${COLOR_MATH}

void main() {
  vec3 col = vFlake.rgb;
  float d = length(vAt);
  float alpha = smoothstep(1.0, 0.15, d) * vFlake.a;
${OUTPUT}
}
`;
