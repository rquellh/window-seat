import { COLOR_MATH, OUTPUT, PALETTE_UNIFORMS } from './common.ts';
import { FOG } from './fog.ts';

/** TREE draws many copies of one tree, which repeat along the flight. */
export const MESH_VERTEX = /* glsl */ `
attribute float aGlow;
attribute vec3 aColor;
varying vec3 vColor, vNormal, vPosition, vLocal;
varying float vGlow;
#ifdef TREE
uniform vec3 uLandDark, uLandLight;
attribute vec4 aTree;
uniform float uShift, uTreeStart;
#endif

void main() {
  vec3 p = position;
  vColor = aColor;
  vGlow = aGlow;
  vNormal = normalize(mat3(modelMatrix) * normal);
#ifdef TREE
  float x = mod(aTree.x - uShift, 1600.0) - 500.0;
  float k = smoothstep(uTreeStart, uTreeStart + 60.0, x);
  p = p * aTree.w * vec3(1.0, 0.9 + 0.4 * fract(aTree.x * 1.7), 1.0) * k + vec3(x, 0.0, aTree.z);
  vColor = mix(uLandDark, uLandLight, vColor.g * 1.5 - 0.42 + 0.22 * fract(aTree.x * 7.13))
    * (0.72 + 0.3 * position.y / 1.6);
#endif
  vLocal = p;
  vec4 world = modelMatrix * vec4(p, 1.0);
  vPosition = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** Painted meshes: vertex color, light from sky and ground, a low sun, haze. */
export const MESH_FRAGMENT = /* glsl */ `
varying vec3 vColor, vNormal, vPosition, vLocal;
varying float vGlow;
uniform vec3 uSunInCabin, uAmbientUp, uAmbientDown;
uniform float uMeshHazeRange, uLit, uSunStrength, uMirror;
${PALETTE_UNIFORMS}
${COLOR_MATH}
${FOG}

void main() {
  vec3 normal = normalize(vNormal);
  if (dot(normal, vPosition) > 0.0) {
    normal = -normal;
  }
  vec3 ambient = mix(uAmbientDown, uAmbientUp, normal.y * 0.5 + 0.5);
  float sunlight = max(dot(normal, uSunInCabin), 0.0);
  vec3 col = vColor * (ambient + uHorizon * sunlight * uSunStrength);
  vec3 view = normalize(vPosition);
  float fresnel = pow(1.0 - abs(dot(normal, view)), 3.0);
  col += uHorizon * fresnel * 0.10 * uSunStrength;
  vec3 windowLight = vec3(1.0, 0.80, 0.48);
  // Glow: 1 shines, 2 has small lit windows, 3 large ones.
  if (vGlow > 1.5 && abs(normal.y) < 0.6) {
    vec2 g = vGlow > 2.5
      ? vec2(vLocal.x + vLocal.z * 0.7, vLocal.y) / vec2(9.0, 7.0)
      : vec2(vLocal.x + vLocal.z, vLocal.y) / vec2(2.6, 3.2);
    vec2 i = floor(g);
    vec2 r = fract(g);
    float h = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5);
    float a = smoothstep(0.16, 0.2, r.x)
      * smoothstep(0.84, 0.8, r.x)
      * smoothstep(0.2, 0.26, r.y)
      * smoothstep(0.8, 0.74, r.y);
    col = mix(col, windowLight * (0.7 + 0.35 * h), a * step(vGlow > 2.5 ? 0.5 : 0.2, h) * uLit);
  } else if (vGlow > 0.5 && vGlow < 1.5) {
    col = mix(col, vColor, max(uLit, 0.75));
  }
  float haze = 1.0 - exp(-pow(length(vPosition) / uMeshHazeRange, 1.2));
  col = mix(col, mix(uHorizon, uLow, 0.35), haze);
  vec2 q = fogPoint();
  float alpha = 1.0;
  if (uMirror > 0.5) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  if (uCloud > 0.002) {
    float w = wisp(q);
    col = mix(col, fogColor(q, w), fogAmount(w));
  }
  if (uFlood > 0.002) {
    col = flood(col, q);
  }
${OUTPUT}
}
`;
