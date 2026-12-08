import { COLOR_MATH, OUTPUT, PALETTE_UNIFORMS } from '../../../shaders/common.ts';
import { FOG } from '../../../shaders/fog.ts';
import { MASTS, MAST_Z } from '../models/oslo.ts';

/**
 * Painted meshes at night: light from the sky and the snow, snow lying on top, and haze. Draw with MESH_VERTEX. FLOODLIT
 * is for Oslo, under its lamps. BARE lets no snow lie.
 */
export const NIGHT_MESH_FRAGMENT = /* glsl */ `
varying vec3 vColor, vNormal, vPosition, vLocal;
varying float vGlow;
uniform vec3 uSunInCabin, uAmbientUp, uAmbientDown;
uniform float uMeshHazeRange, uLit, uSunStrength, uMirror, uAurora;
${PALETTE_UNIFORMS}
${COLOR_MATH}
${FOG}

void main() {
  vec3 normal = normalize(vNormal);
  float top = uMirror > 0.5 ? -normal.y : normal.y;
  if (dot(normal, vPosition) > 0.0) {
    normal = -normal;
  }
  vec3 base = vColor;
#ifndef BARE
  float lying = smoothstep(0.34, 0.62, top + (texture2D(uNoise, vLocal.xz / 9.0).b - 0.5) * 0.5);
  base = mix(base, vec3(0.86, 0.90, 1.0), vGlow > 0.5 && vGlow < 1.5 ? 0.0 : lying * 0.92);
#endif
  float upward = normal.y * 0.5 + 0.5;
  vec3 light = mix(uAmbientDown, uAmbientUp, upward);
  light += uGlow * max(dot(normal, uSunInCabin), 0.0) * uSunStrength;
  light += vec3(0.16, 0.86, 0.56) * uAurora * upward * 0.10;
#ifdef FLOODLIT
  // Lamps on tall masts, and the glow of the snow all around.
  light += vec3(0.30, 0.25, 0.22) * exp(-max(vLocal.x - 150.0, 0.0) / 40.0);
${MASTS.map(
  (x) => `  {
    vec3 to = vec3(${x}.0, 19.0, ${MAST_Z}.0) - vLocal;
    float d = dot(to, to);
    vec3 l = to * inversesqrt(d);
    l.y = uMirror > 0.5 ? -l.y : l.y;
    light += vec3(1.0, 0.74, 0.42) * (0.25 + 0.75 * max(dot(normal, l), 0.0)) * 0.85 / (1.0 + d * 0.0011);
  }`,
).join('\n')}
#endif
  vec3 col = 1.0 - exp(-base * light * 1.25);
  vec3 windowLight = vec3(1.0, 0.74, 0.38);
  // Glow: 1 shines, 2 has small lit windows, 3 large ones.
  if (vGlow > 1.5 && abs(normal.y) < 0.6) {
    vec2 g = vGlow > 2.5
      ? vec2(vLocal.x + vLocal.z * 0.7, vLocal.y) / vec2(5.4, 4.8)
      : vec2(vLocal.x + vLocal.z, vLocal.y) / vec2(2.6, 3.2);
    vec2 i = floor(g);
    vec2 r = fract(g);
    float h = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5);
    float a = smoothstep(0.16, 0.2, r.x) * smoothstep(0.84, 0.8, r.x) * smoothstep(0.2, 0.26, r.y) * smoothstep(0.8, 0.74, r.y);
    col = mix(col, windowLight * (0.6 + 0.4 * h), a * step(vGlow > 2.5 ? 0.58 : 0.3, h) * uLit);
  } else if (vGlow > 0.5 && vGlow < 1.5) {
    col = mix(col, vColor, uLit);
  }
  float haze = 1.0 - exp(-pow(length(vPosition) / uMeshHazeRange, 1.2));
  col = mix(col, mix(uHorizon, uLow, 0.35), haze * (vGlow > 0.5 && vGlow < 1.5 ? 0.6 : 1.0));
  if (uMirror > 0.5) {
    gl_FragColor = vec4(col, 1.0);
    return;
  }
  vec2 q = fogPoint();
  float alpha = 1.0;
  if (uCloud > 0.002) {
    float w = wisp(q);
    col = mix(col, fogColor(q, w), fogAmount(w));
  }
${OUTPUT}
}
`;
