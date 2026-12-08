import { COLOR_MATH } from '../../../shaders/common.ts';
import { LAND } from './land.ts';
import { SKY } from './sky.ts';

/** The view from near the ground: sky, airfields, river and marsh. Alpha is the distance, in kilometers. */
export const LOW_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform vec3 uRight, uUp, uForward;
uniform mat3 uRot;
uniform vec2 uJitter;
uniform float uTerminalX, uAtlanta, uApronX, uBridgeX, uRunwayX, uSpeed, uHazeRange;
uniform sampler2D uReflection;
${COLOR_MATH}
${SKY}
${LAND}

vec3 grass(vec2 p) {
  vec3 color = mix(uLandDark, uLandLight, 0.35 + 0.75 * texture2D(uNoise, p / 300.0).b);
  float grain = mix(
    texture2D(uNoise, p / 26.0).b,
    texture2D(uNoise, vec2(p.x / 900.0, p.y / 24.0)).b,
    smoothstep(0.02, 0.16, uSpeed)
  );
  return color * (0.8 + 0.36 * grain);
}

// 1 between a and b, softened over f.
float band(float z, float a, float b, float blur) {
  return smoothstep(a - blur, a + blur, z) * (1.0 - smoothstep(b - blur, b + blur, z));
}

void main() {
  vec2 screen = vUv * 2.0 - 1.0 + uJitter;
  vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
  vec3 haze = hazeColor(ray);
  vec3 col;
  float depth = 60000.0;
  if (ray.y >= -0.0006) {
    col = sunDisc(sky(ray), ray);
  } else {
    float t = uHeight / -ray.y;
    vec2 q = ray.xz * t;
    vec2 p = q + vec2(uFlown, 0.0);
    depth = min(t, 60000.0);
    float blur = t * uFootprint / max(0.06, -ray.y) * 0.6;
    float z = q.y;
    float fine = mix(
      texture2D(uNoise, p / 9.0).b,
      texture2D(uNoise, vec2(p.x / 420.0, p.y / 9.0)).b,
      smoothstep(0.015, 0.12, uSpeed)
    );
    float patches = texture2D(uNoise, p / vec2(90.0, 60.0)).b;
    vec3 mirrored = normalize(vec3(ray.x, -ray.y + 0.02, ray.z));
    vec3 skyReflection = skyGlow(skyBase(mirrored), mirrored);
    float fresnel = 0.10 + 0.90 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 5.5);
    if (uAtlanta > 0.5) {
      // Wet tarmac at Atlanta.
      float fieldX = q.x + uApronX;
      float apron = 1.0 - smoothstep(150.0, 190.0, fieldX + z * 0.3);
      vec3 field = grass(p);
      vec3 forest = mix(
        uLandDark * 0.82,
        uLandLight * 0.8,
        smoothstep(0.35, 0.7, texture2D(uNoise, p / 220.0).b)
      );
      field = mix(field, forest, smoothstep(150.0, 240.0, z));
      vec3 asphalt = mix(
        vec3(0.36, 0.39, 0.42),
        vec3(0.47, 0.49, 0.50),
        patches * 0.7 + fine * 0.3
      );
      float paved = max(
        max(1.0 - smoothstep(27.0 - blur, 27.0 + blur, z), band(z, 66.0, 92.0, blur)),
        apron * (1.0 - smoothstep(150.0, 152.0, z))
      );
      asphalt = mix(
        asphalt,
        vec3(0.86, 0.85, 0.78),
        max(band(z, 22.0, 22.9, blur * 0.5) * (1.0 - apron) * clamp(0.9 / blur, 0.0, 1.0), 0.0)
          * 0.8
      );
      asphalt = mix(
        asphalt,
        vec3(0.86, 0.70, 0.30),
        band(z, 78.6, 79.2, blur) * (1.0 - apron) * clamp(0.6 / blur, 0.0, 1.0) * 0.8
      );
      asphalt = mix(
        asphalt,
        vec3(0.88, 0.72, 0.28),
        apron * band(z, 13.0, 13.35, blur * 0.5) * clamp(0.35 / blur, 0.0, 1.0) * 0.8
      );
      vec2 joints = abs(fract(p / 7.5) - 0.5);
      asphalt *= 1.0
        - 0.18
          * apron
          * smoothstep(0.485, 0.498, max(joints.x, joints.y))
          * smoothstep(60.0, 20.0, t);
      asphalt = mix(
        asphalt,
        vec3(0.84, 0.83, 0.77),
        (1.0 - apron)
          * band(z, 6.0, 8.6, blur * 0.5)
          * smoothstep(0.0, 0.01, fract(fieldX / 150.0))
          * smoothstep(0.3, 0.29, fract(fieldX / 150.0))
          * 0.75
      );
      float puddle = smoothstep(0.40, 0.62, texture2D(uNoise, p / vec2(34.0, 16.0)).b);
      vec2 ripple = texture2D(uNoise, p / 1.7).rg * mix(0.7, 0.25, puddle);
      vec4 reflected = vec4(0.0);
      vec2 reflectedAt = vUv + ripple * vec2(0.004, 0.010);
      for (int i = 0; i < 5; i++) {
        reflected += texture2D(
          uReflection,
          reflectedAt + vec2(0.0, (float(i) - 2.0) * mix(0.010, 0.003, puddle))
        );
      }
      reflected /= 5.0;
      vec3 sheen = mix(skyReflection, reflected.rgb / max(reflected.a, 0.001), reflected.a);
      float wet = mix(0.34, 0.72, puddle) * mix(0.55, 1.0, fresnel);
      asphalt = mix(asphalt * 0.82, sheen, clamp(wet + fresnel * 0.12, 0.0, 0.86));
      asphalt *= 0.80 + 0.42 * fine;
      asphalt = mix(
        asphalt,
        mix(uHorizon, uLow, 0.4),
        (1.0 - apron)
          * 0.17
          * smoothstep(0.5, 0.72, texture2D(uNoise, vec2(p.x / 260.0, p.y / 18.0)).b)
      );
      field = mix(field, skyReflection, fresnel * 0.16);
      col = mix(field, asphalt, paved);
    } else {
      // River and marsh on the way into Savannah, then its airfield.
      float fromBridge = q.x - uBridgeX;
      float fromRunway = q.x - uRunwayX;
      float shore = texture2D(uNoise, p / 1500.0).r * 110.0 + texture2D(uNoise, p / 400.0).g * 26.0;
      float river = smoothstep(-6.0, 6.0 + blur, z - 190.0 - shore)
        * (1.0 - smoothstep(1490.0, 1494.0 + blur, z + shore * 0.15))
        * smoothstep(-690.0, -680.0, fromBridge + shore * 0.6 + max(0.0, z - 1080.0) * 1.5)
        * (1.0 - smoothstep(820.0, 830.0 + blur, fromBridge + shore * 0.8))
        * (1.0 - smoothstep(-440.0, -430.0 + blur, fromRunway + shore * 1.2 - z * 0.8));
      vec3 ground = land(p, t, ray);
      ground = mix(
        ground,
        uLandDark * 0.6,
        smoothstep(1490.0, 1500.0, z) * smoothstep(1800.0, 0.0, abs(fromBridge))
      );
      if (river > 0.003) {
        vec3 w = water(ray, p, t, 1.0);
        vec2 ripple = texture2D(uNoise, p / vec2(60.0, 26.0)).rg;
        vec2 reflectedAt = vUv + ripple * vec2(0.0016, 0.0035);
        vec4 reflected = vec4(0.0);
        for (int i = 0; i < 5; i++) {
          reflected += texture2D(uReflection, reflectedAt + vec2(0.0, (float(i) - 2.0) * 0.0035));
        }
        reflected /= 5.0;
        w = mix(w, reflected.rgb / max(reflected.a, 0.001), reflected.a * 0.72);
        float glint = texture2D(uNoise, p / vec2(150.0, 50.0)).b;
        w *= 0.93 + 0.14 * glint;
        ground = mix(ground, w, river);
        float bank = smoothstep(26.0, 0.0, abs(z - 190.0 - shore)) * (1.0 - river);
        ground = mix(ground, uLandLight * 1.1, bank * 0.4);
      }
      float airfield = smoothstep(-330.0, -200.0, fromRunway + shore * 0.4 - z * 0.12);
      if (airfield > 0.002) {
        vec3 field = grass(p) * 0.92;
        field = mix(field, uLandDark * 0.8, smoothstep(120.0, 220.0, z));
        vec3 asphalt = mix(uLandLight * 0.82, uLandLight, fine * 0.6 + patches * 0.4);
        float onRunway = step(0.0, fromRunway);
        float paved = max(
          (1.0 - smoothstep(27.0 - blur, 27.0 + blur, z)) * onRunway,
          band(z, 52.0, 66.0, blur) * smoothstep(-250.0, -240.0, fromRunway)
        );
        asphalt = mix(
          asphalt,
          vec3(0.86, 0.84, 0.92) * (0.45 + 0.4 * uHorizon.g),
          band(z, 21.6, 22.6, blur * 0.5) * onRunway * clamp(1.0 / blur, 0.0, 1.0) * 0.9
        );
        asphalt *= 0.88
          + 0.3 * smoothstep(0.35, 0.7, texture2D(uNoise, vec2(p.x / 300.0, p.y / 7.0)).b);
        vec2 joints = abs(fract(p / vec2(12.0, 8.0)) - 0.5);
        asphalt *= 1.0
          - 0.16
            * smoothstep(0.488, 0.497, max(joints.x, joints.y))
            * smoothstep(50.0, 12.0, t)
            * smoothstep(0.12, 0.0, uSpeed);
        asphalt = mix(asphalt, skyReflection, 0.10 + fresnel * 0.4);
        field = mix(field, asphalt, paved);
        vec2 fromSign = (vec2(q.x - uTerminalX, z) - vec2(0.0, 74.0)) * vec2(0.028, 0.06);
        field = screenBlend(field, vec3(1.0, 0.62, 0.28) * 0.42 * exp(-dot(fromSign, fromSign)));
        field = mix(
          field,
          vec3(0.9, 0.72, 0.36) * 0.7,
          paved
            * band(z, 7.2, 7.45, blur * 0.5)
            * smoothstep(0.2, 0.0, uSpeed)
            * clamp(0.25 / blur, 0.0, 1.0)
            * 0.8
        );
        ground = mix(ground, field, airfield);
      }
      col = ground;
    }
    float hazeAmount = 1.0 - exp(-pow(t / uHazeRange, 1.25));
    col = mix(
      col,
      uAtlanta > 0.5 ? haze : mix(mix(uMid, uLow, 0.35), haze, smoothstep(0.1, 0.95, hazeAmount)),
      hazeAmount * (uAtlanta > 0.5 ? 1.0 : 0.92)
    );
    col = mix(col, haze, smoothstep(uAtlanta > 0.5 ? -0.012 : -0.02, -0.0006, ray.y) * 0.95);
  }
  gl_FragColor = vec4(col, depth * 0.001);
}
`;
