import { PALETTE_UNIFORMS } from '../../../shaders/common.ts';

/** Goes after COLOR_MATH. */
export const SKY = /* glsl */ `
${PALETTE_UNIFORMS}
uniform vec3 uSun;
uniform float uSunVis, uStars, uCirrus, uFlown, uSunRadius;
uniform sampler2D uNoise;

// The sky with no sun; it turns cooler away from where the sun is.
vec3 skyBase(vec3 ray) {
  float elevation = max(asin(clamp(ray.y, -1.0, 1.0)) * 57.3, 0.0);
  vec3 c = mix(uHorizon, uLow, smoothstep(0.0, 4.2, elevation));
  c = mix(c, uMid, smoothstep(2.4, 9.5, elevation));
  c = mix(c, uZenith, smoothstep(7.0, 16.5, elevation));
  c *= 1.0 - 0.35 * smoothstep(17.0, 70.0, elevation);
  float a = dot(normalize(ray.xz + 1e-5), normalize(uSun.xz));
  c = mix(
    c,
    mix(uMid, c, 0.55),
    (1.0 - smoothstep(0.45, 0.97, a)) * (1.0 - smoothstep(4.0, 14.0, elevation)) * 0.8
  );
  return c;
}

vec3 skyGlow(vec3 c, vec3 ray) {
  float fromSun = acos(clamp(dot(ray, uSun), -1.0, 1.0)) * 57.3;
  return screenBlend(
    c,
    uGlow * uSunVis * (0.50 * exp(-fromSun * fromSun / 14.0) + 0.46 * exp(-fromSun / 7.0))
  );
}

vec3 sky(vec3 ray) {
  vec3 c = skyBase(ray);
  float elevation = asin(clamp(ray.y, -1.0, 1.0)) * 57.3;
  // Thin cirrus.
  if (elevation > 0.4) {
    vec2 q = ray.xz / (ray.y + 0.09);
    q.x += uFlown * 0.00008 * 8.0;
    vec2 w = texture2D(uNoise, q * 0.021).rg;
    float n = texture2D(uNoise, q * vec2(0.034, 0.05) + w * 0.035).b * 0.65
      + texture2D(uNoise, q * vec2(0.10, 0.19) + w * 0.06 + 0.4).b * 0.35;
    float a = smoothstep(0.43, 0.72, n) * smoothstep(0.8, 4.0, elevation);
    vec3 cc = mix(uCloudLit, uHorizon, 0.35 + 0.3 * smoothstep(8.0, 2.0, elevation));
    c = mix(c, screenBlend(c, cc * 0.62), a * uCirrus);
  }
  if (uStars > 0.0 && elevation > 2.0) {
    vec2 s = vec2(atan(ray.z, ray.x), asin(ray.y)) * 95.0;
    vec2 i = floor(s);
    vec3 h = fract(
      sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9))))
        * 43758.5453
    );
    float d = length(s - i - 0.2 - 0.6 * h.xy);
    c += uStars
      * step(0.91, h.z)
      * smoothstep(0.10, 0.02, d)
      * (h.z - 0.86)
      * 6.5
      * smoothstep(3.0, 12.0, elevation)
      * vec3(1.0, 0.96, 0.9);
  }
  return skyGlow(c, ray);
}

vec3 sunDisc(vec3 c, vec3 ray) {
  float fromSun = acos(clamp(dot(ray, uSun), -1.0, 1.0)) * 57.3;
  c = screenBlend(c, uGlow * uSunVis * 0.55 * exp(-max(fromSun - uSunRadius, 0.0) * 1.5));
  return mix(
    c,
    mix(vec3(1.0, 1.0, 0.97), vec3(1.0, 0.96, 0.82), smoothstep(0.0, 0.5, 1.0 - uSunVis)),
    smoothstep(uSunRadius + 0.07, uSunRadius - 0.07, fromSun)
      * uSunVis
      * smoothstep(-0.002, 0.018, ray.y)
  );
}
`;
