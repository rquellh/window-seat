/** Cloud swallowing the plane, and the flood of gold on breaking out. Shared by everything drawn. */
export const FOG = /* glsl */ `
uniform vec2 uResolution;
uniform vec3 uFogColor, uFloodColor;
uniform float uSoft, uCloud, uFlood, uTime, uFogSun, uRain;
uniform vec4 uSunAt;
uniform sampler2D uNoise;

// Streaming cloud: 0 is thin, 1 is thick.
float wisp(vec2 q) {
  vec2 drift = vec2(q.x - uTime * 0.55, q.y * 1.5);
  float thickness = texture2D(uNoise, drift * 0.5).b * 0.62
    + texture2D(uNoise, vec2(drift.x - uTime * 0.5, drift.y) * 0.85 + 0.3).b * 0.38;
  thickness += 0.12 * (texture2D(uNoise, vec2(drift.x * 0.3 - uTime * 0.4, drift.y * 1.1)).b - 0.5);
  return clamp((thickness - 0.5) * 3.4 + 0.38, 0.0, 1.0);
}

// This pixel, where 1 is the height of the picture.
vec2 fogPoint() {
  vec2 at = gl_FragCoord.xy / uResolution;
  return vec2(at.x * uResolution.x / uResolution.y, at.y);
}

// How much the cloud hides, at this thickness.
float fogAmount(float thickness) {
  return mix(
    smoothstep(thickness * 0.72, thickness * 0.72 + 0.28, uCloud),
    smoothstep(thickness * 0.6 - 0.3, thickness * 0.6 + 0.4, uCloud)
      * mix(0.6, 1.0, smoothstep(0.6, 1.0, uCloud))
      * smoothstep(0.0, 0.2, uCloud),
    uSoft
  );
}

vec3 fogColor(vec2 q, float thickness) {
  float fromSun = length(q - uSunAt.xy);
  vec3 tint = mix(
    uFogColor * vec3(1.04, 1.05, 1.12),
    mix(uFogColor, vec3(0.72, 0.62, 0.74), 0.30) * vec3(0.9, 0.9, 0.98),
    smoothstep(0.1, 0.95, thickness)
  );
  // Dusk in the soft layer: darker below, and in its folds.
  vec3 dusk = mix(vec3(0.56, 0.55, 0.74), vec3(0.94, 0.9, 0.92), smoothstep(0.15, 0.62, q.y))
    * mix(1.06, 0.86, thickness);
  tint *= mix(vec3(1.0), dusk, uSoft);
  return screenBlend(
    tint,
    uFloodColor * uFogSun * (exp(-fromSun * fromSun * 14.0) * 0.7 + exp(-fromSun * 2.4) * 0.35)
  );
}

// The flood of gold on breaking out.
vec3 flood(vec3 c, vec2 q) {
  float fromSun = length(q - uSunAt.xy);
  c = mix(c, c * vec3(1.14, 0.95, 0.82), uFlood * 0.75 * exp(-fromSun * 0.8));
  return screenBlend(
    c,
    uFloodColor
      * uFlood
      * clamp(exp(-fromSun * fromSun * 30.0) * 0.85 + exp(-fromSun * 3.4) * 0.42, 0.0, 1.0)
  );
}
`;
