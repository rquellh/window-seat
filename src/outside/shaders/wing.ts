import { COLOR_MATH, OUTPUT, PALETTE_UNIFORMS } from './common.ts';
import { FOG } from './fog.ts';

export const WING_VERTEX = /* glsl */ `
attribute vec2 aChart;
attribute float aPart;
varying vec2 vChart;
varying float vPart;
centroid varying vec3 vNormal, vPosition;
uniform float uFlex, uTipZ;

void main() {
  vChart = aChart;
  vPart = aPart;
  vec4 world = modelMatrix * vec4(position, 1.0);
  float span = clamp(world.z / uTipZ, 0.0, 1.2);
  world.y += uFlex * span * span;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vPosition = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

export const WING_FRAGMENT = /* glsl */ `
varying vec2 vChart;
varying float vPart;
centroid varying vec3 vNormal, vPosition;
uniform vec3 uSunInCabin, uNav;
uniform float uSunStrength, uNavLight, uTipZ;
${PALETTE_UNIFORMS}
${COLOR_MATH}
${FOG}

// A seam, kept thin and faint when it is under a pixel wide.
float panelLine(float x, float at, float w) {
  float f = fwidth(x);
  return (1.0 - smoothstep(w, w + f * 1.2, abs(x - at))) * clamp(w * 3.0 / max(f, 1e-5), 0.0, 1.0);
}

void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(vPosition);
  float away = dot(normal, view);
  if (away > 0.3) {
    normal = -normal;
  } else if (away > 0.0) {
    normal = normalize(normal - view * away);
  }
  float up = normal.y * 0.5 + 0.5;
  vec3 col = mix(uCloudShade * 0.50, uWing, smoothstep(0.2, 0.95, up));
  vec3 mirrored = reflect(view, normal);
  float elevation = max(mirrored.y, 0.0);
  vec3 reflected = mix(uHorizon, uMid, smoothstep(0.02, 0.22, elevation));
  reflected = mix(reflected, uZenith, smoothstep(0.15, 0.6, elevation));
  float fresnel = 0.06 + 0.94 * pow(1.0 - clamp(-dot(view, normal), 0.0, 1.0), 4.0);
  col = mix(col, reflected, fresnel * 0.42 * smoothstep(-0.2, 0.4, normal.y));
  float sunlight = max(dot(normal, uSunInCabin), 0.0);
  col = screenBlend(col, uHorizon * sunlight * uSunStrength * 0.55);
  float shine = pow(max(dot(mirrored, uSunInCabin), 0.0), 22.0);
  col = screenBlend(col, uGlow * shine * uSunStrength * 0.8);
  // Parts: 0 is the skin, 1 a flap or spoiler, 2 a flap track fairing, 3 the winglet, 4 the hole under a spoiler.
  // On a flap vChart is how far forward it is, and how many meters out from under the wing.
  float underWing = 1.0 - smoothstep(-0.01, 0.2, vChart.y);
  if (vPart < 0.5) {
    float lines = panelLine(vChart.y, 0.15, 0.0022) * 0.7 + panelLine(vChart.y, 0.66, 0.0016);
    lines += panelLine(fract(vChart.x * 9.0), 0.5, 0.006) * 0.8 * step(0.17, vChart.y);
    lines += panelLine(fract(vChart.x * 9.0 + 0.5), 0.5, 0.004) * step(0.66, vChart.y);
    lines += panelLine(vChart.y, 0.84, 0.0012) * step(0.389, vChart.x) * step(vChart.x, 0.722);
    col *= 1.0 - 0.42 * clamp(lines, 0.0, 1.0) * smoothstep(0.2, 0.8, up);
    col = mix(col, mix(col, uLow, 0.55), (1.0 - smoothstep(0.0, 0.15, vChart.y)) * 0.65 * up);
    col *= 0.93 + 0.14 * texture2D(uNoise, vChart * vec2(1.2, 0.5)).b;
    col = mix(
      col,
      screenBlend(col, uHorizon * 0.5),
      smoothstep(0.96, 1.0, vChart.y) * (0.35 + 0.5 * uSunStrength)
    );
  } else if (vPart < 1.5) {
    if (vChart.x > 1.5) {
      // a spoiler; its underside gets some light back from the wing
      col = mix(col, uWing * 0.62, 0.55 * (1.0 - smoothstep(0.3, 0.6, up)));
    }
    float back = 1.0 - smoothstep(0.0, 0.03, vChart.x);
    col *= 0.93 - 0.2 * panelLine(vChart.x, 0.3, 0.0016) * smoothstep(0.2, 0.8, up);
    col = mix(col, screenBlend(col, uHorizon * 0.5), back * up * (0.2 + 0.4 * uSunStrength));
    col *= 1.0 - underWing * (0.2 + 0.35 * underWing);
  } else if (vPart < 2.5) {
    col = mix(col, uWing * 0.6, 0.35) * 0.72 * (1.0 - 0.25 * underWing);
  } else if (vPart < 3.5) {
    col = mix(col * 0.82, uWing * 0.62 + uZenith * 0.12, 0.6);
    col = screenBlend(col, uHorizon * pow(1.0 - abs(dot(normal, view)), 2.0) * 0.3 * uSunStrength);
  } else {
    col *= 0.36;
  }
  vec3 fromNav = vPosition - uNav;
  col += vec3(0.15, 1.0, 0.62) * uNavLight * 0.55 / (1.0 + dot(fromNav, fromNav) * 34.0);
  vec2 q = fogPoint();
  float alpha = 1.0;
  if (uCloud > 0.002) {
    float w = wisp(q);
    float u = clamp(vPosition.z / uTipZ, 0.0, 1.1);
    float a = fogAmount(w) * smoothstep(0.0, 0.75, u * u * 0.9 + uCloud * 0.25) * mix(0.82, 1.0, u) * mix(1.0, 0.82, uSoft);
    if (vPart > 1.5 && vPart < 2.5) {
      a = 1.0 - (1.0 - a) * (1.0 - 0.8 * a); // so dark that it would show through
    }
    col = mix(col, fogColor(q, w), clamp(a, 0.0, 0.985));
  }
  if (uFlood > 0.002) {
    col = flood(col, q) * 0.5 + col * 0.5;
  }
${OUTPUT}
}
`;
