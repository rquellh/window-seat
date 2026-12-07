import { COLOR_MATH } from './common.ts';
import { LAND } from './land.ts';
import { SKY } from './sky.ts';

/** The view from up high: sky, a sea of cloud and the far ground. Alpha is the distance, in kilometers. */
export const ALOFT_FRAGMENT = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv;
uniform vec3 uRight, uUp, uForward;
uniform mat3 uRot;
uniform vec2 uJitter;
uniform float uFrame, uCameraY, uOpen, uCloudAmount, uSteps, uTower;
uniform sampler3D uVolume;
uniform vec3 uLightDir;
${COLOR_MATH}
${SKY}
${LAND}

// Above 0 is inside the cloud. A higher lod is coarser and cheaper.
float cloudField(vec3 p, float dist, float lod, out float billow) {
  vec3 q = vec3(p.x + uFlown, p.y, p.z);
  float m = texture2D(uNoise, q.xz / 12000.0).b;
  float top = 150.0 + 260.0 * (m - 0.3);
  if (dist > 4200.0 && uTower > 0.0) {
    float towers = smoothstep(0.49, 0.68, texture2D(uNoise, q.xz / 24000.0 + vec2(0.37, 0.11)).b)
      * smoothstep(4200.0, 8500.0, dist);
    vec2 heading = normalize(p.xz);
    float a = dot(heading, normalize(uSun.xz));
    towers *= 1.0 - 0.93 * smoothstep(0.978, 0.994, a);
    top += towers * uTower * 1250.0;
  }
  vec4 a = texture(uVolume, q / 1500.0);
  billow = a.r;
  float f = (top - p.y) / 150.0 + (a.r - 0.5) * 3.1 + (a.a - 0.5) * 0.8;
  if (uOpen > 0.0) {
    float c = texture2D(uNoise, q.xz / 6000.0 + 0.6).b * 0.62
      + texture2D(uNoise, q.xz / 2000.0).b * 0.38;
    f -= smoothstep(0.43, 0.62, c + uOpen * 0.05) * uOpen * 2.9 + max(0.0, uOpen - 0.7);
    f = min(f, (p.y - 60.0) / 60.0);
  }
  if (lod > 1.5 || f < -0.35) {
    return f - 0.32;
  }
  float farness = smoothstep(3500.0, 6000.0, dist);
  float b = farness < 1.0 ? texture(uVolume, q / 480.0).g : 0.0;
  if (farness > 0.0) {
    b = mix(b, texture(uVolume, q / 2400.0).g, farness);
  }
  f -= (1.0 - b) * 1.15 - 0.22;
  if (lod > 0.5 || dist > 4500.0) {
    return f - 0.06;
  }
  float c = texture(uVolume, q / 120.0).b;
  f -= ((1.0 - c) * 0.26 - 0.06) * smoothstep(4500.0, 1500.0, dist);
  return f;
}

void main() {
  vec2 screen = vUv * 2.0 - 1.0 + uJitter;
  vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
  vec3 haze = hazeColor(ray);
  float clear = 1.0;
  float depthSum = 0.0;
  float weight = 0.0;
  vec3 cloudColor = vec3(0.0);
  if (uCloudAmount > 0.003) {
    float deckTop = 430.0;
    float nearest;
    float farthest = 26000.0;
    if (ray.y < 0.0) {
      nearest = max(0.0, (uCameraY - deckTop) / -ray.y);
      nearest = min(nearest, 4200.0);
      farthest = min(farthest, (uCameraY + (uOpen > 0.02 ? -62.0 : 20.0)) / -ray.y);
    } else {
      nearest = uCameraY < deckTop ? 0.0 : 4200.0;
      farthest = min(
        farthest,
        uCameraY < deckTop && ray.y > 0.02
          ? max((1700.0 - uCameraY) / ray.y, 0.0)
          : (1700.0 - uCameraY) / max(ray.y, 0.001)
      );
    }
    if (uTower <= 0.0 && ray.y >= 0.0 && uCameraY > deckTop) {
      farthest = 0.0;
    }
    float jitter = fract(gradientNoise(gl_FragCoord.xy) + uFrame * 0.61803399);
    float t = nearest + jitter * (8.0 + nearest * 0.012);
    float lastStep = 0.0;
    vec3 shade = uCloudMid;
    vec3 hazeTint = mix(haze, uLow, 0.45);
    float rim = pow(max(dot(ray, uSun), 0.0), 24.0);
    int steps = int(uSteps * (1.0 - 0.45 * smoothstep(0.0, 0.4, uOpen)));
    for (int i = 0; i < steps; i++) {
      if (t > farthest || clear < 0.015) {
        break;
      }
      vec3 p = vec3(0.0, uCameraY, 0.0) + ray * t;
      float billow;
      float f = cloudField(p, t, 0.0, billow);
      float minStep = 5.0 + t * 0.0065;
      if (f > 0.0) {
        // Just went in: find the surface by halving the last step.
        if (lastStep > 0.0) {
          float before = t - lastStep;
          float within = t;
          float ignored;
          for (int b = 0; b < (t > 3000.0 ? 6 : 4); b++) {
            float middle = (before + within) * 0.5;
            if (cloudField(vec3(0.0, uCameraY, 0.0) + ray * middle, middle, 0.0, ignored) > 0.0) {
              within = middle;
            } else {
              before = middle;
            }
          }
          t = within + minStep * 0.25 * jitter;
          p = vec3(0.0, uCameraY, 0.0) + ray * t;
          f = max(cloudField(p, t, 0.0, billow), 0.04);
        }
        float stepSize = minStep * (0.8 + 0.4 * jitter);
        lastStep = 0.0;
        float density = clamp(f * 6.0, 0.0, 1.0) * 0.085 * uCloudAmount;
        float a = 1.0 - exp(-density * stepSize);
        // Light it, while it still shows.
        if (clear > 0.45) {
          float shadow = 0.0;
          float ignored;
          float nearField = cloudField(p + uLightDir * (20.0 + t * 0.004), t, 0.0, ignored);
          float facing = clamp(0.5 + (f - nearField) * (1.5 + t * 0.0002), 0.0, 1.0);
          shadow += max(nearField, 0.0) * 0.75;
          shadow += max(cloudField(p + uLightDir * 62.0, t, 1.0, ignored), 0.0) * 1.15;
          shadow += max(cloudField(p + uLightDir * 140.0, t, 2.0, ignored), 0.0) * 1.2;
          shadow += max(cloudField(p + uLightDir * 280.0, t, 2.0, ignored), 0.0) * 0.9;
          float lit = exp(-shadow * 1.45);
          float powder = 1.0 - 0.45 * exp(-f * 5.0);
          float up = clamp((p.y - 20.0) / 330.0, 0.0, 1.0);
          float brightness = clamp(
            lit * powder * 0.26
              + facing * 0.44 * (0.4 + 0.6 * lit)
              + 0.14 * up * up
              + (billow - 0.62) * 0.55
              - 0.05
              + 0.22 * (texture2D(uNoise, (p.xz + vec2(uFlown, 0.0)) / 4000.0).b - 0.5),
            0.0,
            1.0
          );
          shade = mix(uCloudShade, uCloudMid, smoothstep(0.10, 0.54, brightness));
          shade = mix(shade, uCloudLit, smoothstep(0.46, 0.97, brightness));
          shade = screenBlend(
            shade,
            uGlow * rim * uSunVis * (0.10 + 0.75 * lit * (1.0 - clamp(f * 1.4, 0.0, 1.0)))
          );
          float hazeAmount = 1.0 - exp(-pow(t / 11500.0, 1.5));
          shade = mix(shade, hazeTint, hazeAmount * 0.9);
        }
        float fade = smoothstep(26000.0, 19000.0, t);
        a *= fade;
        cloudColor += clear * a * shade;
        depthSum += clear * a * t;
        weight += clear * a;
        clear *= 1.0 - a;
        t += stepSize;
      } else {
        lastStep = max(minStep, min(-f * (uOpen > 0.3 ? 95.0 : 66.0), minStep + 500.0));
        t += lastStep;
      }
    }
    // Out of steps over a solid deck: the rest is cloud too.
    if (ray.y < 0.0 && uOpen < 0.4 && t <= farthest) {
      float k = 1.0 - smoothstep(0.0, 0.4, uOpen);
      float a = k * uCloudAmount;
      cloudColor += clear * a * mix(uCloudMid, haze, 1.0 - exp(-pow(t / 8800.0, 1.5)));
      depthSum += clear * a * t;
      weight += clear * a;
      clear *= 1.0 - a;
    }
  }
  vec3 behind;
  float behindDepth = 60000.0;
  if (clear > 0.012) {
    if (ray.y < -0.0015) {
      float t = uHeight / -ray.y;
      float hazeAmount = 1.0 - exp(-pow(t / (uHeight * 8.0 + 8500.0), 1.25));
      vec3 hazeLow = mix(
        mix(uMid, uLow, 0.35),
        haze,
        smoothstep(0.1, 0.95, hazeAmount)
          * (1.0 - 0.5 * smoothstep(1200.0, 3600.0, uHeight) * smoothstep(0.0, 0.2, -ray.y))
      );
      behind = mix(
        uOpen > 0.02 || uCloudAmount < 0.5
          ? land(ray.xz * t + vec2(uFlown, 0.0), t, ray)
          : uCloudShade,
        hazeLow,
        hazeAmount * 0.92
      );
      behindDepth = min(t, 60000.0);
      behind = mix(behind, haze, smoothstep(-0.02, -0.0015, ray.y));
    } else {
      behind = sunDisc(sky(ray), ray);
    }
  } else {
    behind = haze;
  }
  float depth = weight > 0.3 ? depthSum / weight : behindDepth;
  vec3 col = cloudColor + clear * behind;
  gl_FragColor = vec4(col, depth * 0.001);
}
`;
