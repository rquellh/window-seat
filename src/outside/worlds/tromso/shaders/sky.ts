import { PALETTE_UNIFORMS } from '../../../shaders/common.ts';

/** Night. Goes after COLOR_MATH. The stars and the northern lights are drawn over it: see lights.ts and aurora.ts. */
export const SKY = /* glsl */ `
${PALETTE_UNIFORMS}
uniform vec3 uSun;
uniform float uSunVis, uStars, uCirrus, uFlown, uSunRadius;
uniform float uAurora, uAuroraHeight, uOslo, uRidge, uTime;
uniform sampler2D uNoise, uTerrain;

const vec3 AURORA = vec3(0.16, 0.86, 0.56);

vec3 skyBase(vec3 ray) {
  float elevation = max(asin(clamp(ray.y, -1.0, 1.0)) * 57.3, 0.0);
  vec3 c = mix(uLow, uHorizon, exp(-elevation * elevation / 3.0 - elevation * 0.25));
  c = mix(c, uMid, smoothstep(2.0, 10.0, elevation));
  return mix(c, uZenith, smoothstep(6.0, 24.0, elevation));
}

// The air's own light: the moon's halo, and the green cast of the northern lights.
vec3 skyGlow(vec3 c, vec3 ray) {
  float fromMoon = acos(clamp(dot(ray, uSun), -1.0, 1.0)) * 57.3;
  c = screenBlend(
    c,
    uGlow * uSunVis * (0.30 * exp(-fromMoon * fromMoon / 9.0) + 0.24 * exp(-fromMoon / 6.0))
  );
  float elevation = asin(clamp(ray.y, -1.0, 1.0)) * 57.3;
  float above = (elevation - 9.0 * uAuroraHeight) / 7.0;
  float along = 0.72 + 0.28 * sin(atan(ray.z, ray.x) * 5.0 + uTime * 0.05);
  return screenBlend(c, AURORA * uAurora * 0.09 * exp(-above * above) * along);
}

vec3 sky(vec3 ray) {
  vec3 c = skyBase(ray);
  float elevation = asin(clamp(ray.y, -1.0, 1.0)) * 57.3;
  if (uCirrus > 0.0) {
    // The underside of the snow clouds, lit by the airport.
    vec2 q = ray.xz / (max(ray.y, 0.0) + 0.12);
    float n = texture2D(uNoise, q * 0.030 + vec2(uTime * 0.0012, 0.0)).b * 0.65
      + texture2D(uNoise, q * 0.085 + 0.4).b * 0.35;
    c = mix(c, mix(uCloudShade, uCloudLit, smoothstep(0.35, 0.68, n)), uCirrus * smoothstep(0.0, 5.0, elevation) * 0.55);
  }
  if (uStars > 0.0) {
    // The Milky Way.
    vec3 axis = normalize(vec3(0.62, -0.60, 0.42));
    float off = dot(ray, axis) - 0.46;
    float band = exp(-off * off * 90.0);
    vec2 q = vec2(atan(ray.z, ray.x), ray.y) * 1.3;
    float dust = texture2D(uNoise, q * 0.9).b * 0.6 + texture2D(uNoise, q * 2.6 + 0.3).b * 0.4;
    float rift = smoothstep(0.1, 0.0, abs(off + (dust - 0.5) * 0.12)) * smoothstep(0.4, 0.6, dust);
    c = screenBlend(
      c,
      mix(vec3(0.34, 0.40, 0.66), vec3(0.62, 0.52, 0.66), dust) * uStars * band
        * (0.10 + 0.42 * smoothstep(0.36, 0.72, dust)) * (1.0 - 0.6 * rift) * smoothstep(2.0, 11.0, elevation) * 0.62
    );
  }
  return skyGlow(c, ray);
}

vec2 onPicture(vec3 ray) {
  vec3 p = ray * uRot;
  return vec2(dot(p, normalize(uRight)), dot(p, normalize(uUp))) / dot(p, uForward);
}

// The moon.
vec3 sunDisc(vec3 c, vec3 ray) {
  if (uSunRadius < 0.0 || dot(ray, uSun) < 0.998) {
    return c;
  }
  // Measured on the picture, so that it is round there.
  vec2 face = (onPicture(ray) - onPicture(uSun)) * 57.3 * 0.92 / uSunRadius;
  float fromMoon = length(face) * uSunRadius;
  float seas = smoothstep(0.42, 0.62, texture2D(uNoise, face * 0.04 + 0.12).b);
  vec3 disc = mix(vec3(0.99, 0.98, 0.93), vec3(0.80, 0.85, 0.92), seas * 0.5);
  return mix(c, disc, smoothstep(uSunRadius + 0.04, uSunRadius - 0.04, fromMoon) * uSunVis);
}
`;
