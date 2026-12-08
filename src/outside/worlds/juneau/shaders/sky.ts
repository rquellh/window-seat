import { PALETTE_UNIFORMS } from '../../../shaders/common.ts';

/** Goes after COLOR_MATH. */
export const SKY = /* glsl */ `
${PALETTE_UNIFORMS}
uniform vec3 uSun;
uniform float uSunVis, uCirrus, uFlown, uSunRadius;
uniform sampler2D uNoise;

// The sky with no sun; it is warmer toward it.
vec3 skyBase(vec3 ray) {
  float elevation = max(asin(clamp(ray.y, -1.0, 1.0)) * 57.3, 0.0);
  float toSun = dot(normalize(ray.xz + 1e-5), normalize(uSun.xz));
  float warm = smoothstep(0.5, 1.0, toSun);
  vec3 c = mix(mix(uLow, uHorizon, 0.55 + 0.45 * warm), uLow, smoothstep(0.0, 4.5, elevation));
  c = mix(c, uMid, smoothstep(1.0, 8.5 + 3.0 * warm, elevation) * (1.0 - 0.15 * warm));
  c = mix(c, uZenith, smoothstep(5.0, 19.0 + 5.0 * warm, elevation));
  return c * (1.0 - 0.3 * smoothstep(20.0, 70.0, elevation));
}

vec3 skyGlow(vec3 c, vec3 ray) {
  float fromSun = acos(clamp(dot(ray, uSun), -1.0, 1.0)) * 57.3;
  return screenBlend(
    c,
    uGlow * uSunVis * (0.4 * exp(-fromSun * fromSun / 30.0) + 0.42 * exp(-fromSun / 9.0))
  );
}

vec3 sky(vec3 ray) {
  vec3 c = skyBase(ray);
  float elevation = asin(clamp(ray.y, -1.0, 1.0)) * 57.3;
  // thin cirrus
  if (elevation > 0.4 && uCirrus > 0.0) {
    vec2 q = ray.xz / (ray.y + 0.09);
    q.x += uFlown * 0.0006;
    vec2 w = texture2D(uNoise, q * 0.021).rg;
    float n = texture2D(uNoise, q * vec2(0.034, 0.05) + w * 0.035).b * 0.65
      + texture2D(uNoise, q * vec2(0.10, 0.19) + w * 0.06 + 0.4).b * 0.35;
    float a = smoothstep(0.43, 0.72, n) * smoothstep(0.8, 5.0, elevation);
    vec3 wisps = mix(uCloudLit, uHorizon, 0.2 + 0.4 * smoothstep(9.0, 2.0, elevation));
    c = mix(c, screenBlend(c, wisps * 0.6), a * uCirrus);
  }
  return skyGlow(c, ray);
}

vec3 sunDisc(vec3 c, vec3 ray) {
  float fromSun = acos(clamp(dot(ray, uSun), -1.0, 1.0)) * 57.3;
  c = screenBlend(c, uGlow * uSunVis * 0.5 * exp(-max(fromSun - uSunRadius, 0.0) * 1.2));
  return mix(
    c,
    vec3(1.0, 0.99, 0.95),
    smoothstep(uSunRadius + 0.07, uSunRadius - 0.07, fromSun)
      * uSunVis
      * smoothstep(-0.002, 0.018, ray.y)
  );
}
`;
