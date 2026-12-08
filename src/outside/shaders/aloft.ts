import type { WorldShaders } from '../worlds/types.ts';
import { COLOR_MATH } from './common.ts';

const START = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv;
uniform vec3 uRight, uUp, uForward;
uniform mat3 uRot;
uniform vec2 uJitter;
uniform float uFrame, uCameraY, uOpen, uCloudAmount, uSteps, uTower, uTowerShift;
uniform sampler3D uVolume;
uniform sampler2D uWeather;
uniform vec3 uLightDir;
${COLOR_MATH}
`;

const PICTURE = /* glsl */ `
const float DECK_TOP = 440.0;
const float CLOUD_BASE = 70.0;
const float FARTHEST = 30000.0;

// How thick the cloud still is as it breaks up; below 0 is a gap.
float cover(vec3 lie) {
  return lie.b - mix(0.0, 0.88, sqrt(uOpen));
}

// Where the nearest tall cloud stands. Two of them repeat. They pass slowly, as if farther off than they are drawn.
vec4 gTower;
float gTowerFlip, gTowerSize;

void findTower(vec3 ray) {
  vec2 heading = normalize(ray.xz);
  float x = heading.x / max(heading.y, 0.1) * 16000.0 + uTowerShift;
  float middle = floor(x / 8000.0);
  float nearest = 0.0;
  vec3 spot;
  vec2 at;
  float which;
  for (float i = middle - 1.0; i < middle + 1.5; i++) {
    float kind = mod(i, 2.0);
    vec3 s = kind < 0.5 ? vec3(4300.0, 17500.0, 0.85) : vec3(3700.0, 15500.0, 1.0);
    vec2 a = vec2(i * 8000.0 + s.x - uTowerShift, s.y);
    float aligned = dot(normalize(a), heading);
    if (aligned > nearest) {
      nearest = aligned;
      spot = s;
      at = a;
      which = kind;
    }
  }
  // Let it sink from sight before it can hide the sun.
  float toSun = dot(normalize(at), normalize(uSun.xz));
  gTowerSize = 3300.0 * spot.z;
  gTower = vec4(at.x, 60.0 - smoothstep(0.9914, 0.9985, toSun) * 3400.0, at.y, uTower);
  gTowerFlip = which < 0.5 ? -1.0 : 1.0;
}

// How deep inside a ball, with the balls before it, blended.
float join(float d, vec3 p, vec4 ball) {
  float b = ball.w - length(p - ball.xyz);
  float h = clamp(0.5 + 0.5 * (b - d) / 0.07, 0.0, 1.0);
  return mix(d, b, h) + 0.07 * h * (1.0 - h);
}

float towerField(vec3 p, float lod) {
  vec3 u = (p - gTower.xyz) / gTowerSize;
  u.x *= gTowerFlip;
  float away = 0.9 - length(u - vec3(0.0, 0.45, 0.0));
  if (away < -0.1) {
    return away * gTowerSize;
  }
  float d = 0.48 - length((u - vec3(0.0, 0.0, 0.0)) * vec3(0.8, 1.4, 0.9));
  d = join(d, u, vec4(-0.02, 0.3, 0.0, 0.31));
  d = join(d, u, vec4(0.27, 0.22, -0.06, 0.23));
  d = join(d, u, vec4(-0.33, 0.14, 0.04, 0.2));
  d = join(d, u, vec4(0.05, 0.58, 0.02, 0.27));
  d = join(d, u, vec4(-0.2, 0.5, 0.06, 0.17));
  d = join(d, u, vec4(0.2, 0.76, -0.04, 0.2));
  d = join(d, u, vec4(-0.02, 0.85, 0.05, 0.17));
  d = join(d, u, vec4(0.15, 0.95, 0.0, 0.13));
  d *= gTowerSize;
  if (d < -400.0) {
    return d;
  }
  float stay = smoothstep(-400.0, -60.0, d);
  vec3 q = p - gTower.xyz + vec3(900.0, 60.0, 500.0);
  d += (textureLod(uVolume, q / 3000.0, 0.0).r - 0.5) * 640.0 * stay;
  if (lod < 1.5) {
    d += (textureLod(uVolume, q / 1000.0 + 0.3, 0.0).g - 0.5) * 130.0 * stay;
  }
  return d;
}

// Meters inside the cloud; below 0 is outside. A higher lod is coarser and cheaper.
float cloudField(vec3 p, float dist, float lod, out float billow) {
  vec3 q = vec3(p.x + uFlown, p.y, p.z);
  vec3 lie = textureLod(uWeather, q.xz / 24000.0, 0.0).rgb;
  float top = lie.r * 1000.0;
  billow = 0.22 + 0.78 * lie.g;
  float d = top - p.y;
  if (uOpen > 0.0) {
    float k = cover(lie);
    float puffs = CLOUD_BASE + 20.0 + (k > 0.0 ? 400.0 * sqrt(k) : 700.0 * k);
    d = mix(d, min(puffs, top + 120.0) - p.y, smoothstep(0.0, 0.5, uOpen));
    billow = mix(billow, 0.62 + 0.38 * smoothstep(0.0, 0.15, k), uOpen);
  }
  float a = mix(12.0, 130.0, billow);
  if (d > -a * 1.4) {
    vec4 v = textureLod(uVolume, q / 1600.0, 0.0);
    a *= 1.0 + 0.5 * uOpen;
    // Bulge less the higher above the deck, or balls would come loose.
    float near = smoothstep(-a, a * 0.1, d);
    d += (v.r - 0.53) * a * 2.5 * near;
    if (lod < 1.5) {
      float fine = smoothstep(9000.0, 4000.0, dist);
      if (fine > 0.0) {
        d += (textureLod(uVolume, q / 480.0, 0.0).g - 0.5) * mix(10.0, 92.0, billow) * (1.0 + 0.3 * uOpen) * fine * (0.2 + 0.8 * near);
      }
      if (lod < 0.5 && dist < 2200.0) {
        d += (textureLod(uVolume, q / 120.0, 0.0).b - 0.5) * mix(10.0, 30.0, billow) * smoothstep(2200.0, 900.0, dist);
      }
    }
    if (uOpen > 0.0) {
      d = min(d, (p.y - CLOUD_BASE) * 0.8 + (v.a - 0.5) * 30.0);
    }
  }
  if (gTower.w > 0.0 && dist > 11000.0) {
    d = max(d, towerField(p, lod));
  }
  return d;
}

void main() {
  vec2 screen = vUv * 2.0 - 1.0 + uJitter;
  vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
  vec3 haze = hazeColor(ray);
  vec3 eye = vec3(0.0, uCameraY, 0.0);
  float clear = 1.0;
  float depthSum = 0.0;
  float weight = 0.0;
  vec3 cloudColor = vec3(0.0);
  vec3 distantColor;
  float distantAway;
  float distantCover = distant(eye, ray, distantColor, distantAway);
  if (uCloudAmount > 0.003) {
    float ignored;
    float jitter = fract(gradientNoise(gl_FragCoord.xy) + uFrame * 0.61803399);
    findTower(ray);
    // Which stretch of the ray may hold cloud: the deck, then a tall cloud.
    float nearest = 0.0;
    float farthest = FARTHEST;
    float towerStart = 0.0;
    if (ray.y < 0.0) {
      nearest = max(0.0, (uCameraY - DECK_TOP) / -ray.y);
      farthest = min(farthest, (uCameraY - (uOpen > 0.02 ? CLOUD_BASE - 25.0 : 20.0)) / -ray.y);
    } else {
      farthest = uCameraY < DECK_TOP ? (DECK_TOP - uCameraY) / max(ray.y, 1e-4) : 0.0;
    }
    if (gTower.w > 0.0) {
      vec3 toTower = gTower.xyz + vec3(0.0, 0.45 * gTowerSize, 0.0) - eye;
      float along = dot(toTower, ray);
      float radius = gTowerSize;
      float within = radius * radius - dot(toTower, toTower) + along * along;
      if (within > 0.0) {
        within = sqrt(within);
        towerStart = along - within;
        if (ray.y >= 0.0) {
          nearest = farthest < 10.0 ? towerStart : nearest;
          farthest = along + within;
        } else {
          nearest = min(nearest, towerStart);
        }
      } else {
        gTower.w = 0.0;
      }
    }
    // Whatever rises through the deck hides the cloud behind it.
    if (distantCover > 0.5) {
      farthest = min(farthest, distantAway);
    }
    float t = nearest + jitter * (6.0 + nearest * 0.01);
    float lastStep = 0.0;
    vec3 shade = uCloudMid;
    vec2 sunward = normalize(uSun.xz);
    float towardSun = max(dot(ray, uSun), 0.0);
    float besideSun = max(dot(normalize(ray.xz), sunward), 0.0);
    float halo = pow(towardSun, 60.0);
    float path = pow(besideSun, 140.0);
    float forward = pow(besideSun, 9.0);
    int steps = int(uSteps);
    for (int i = 0; i < steps; i++) {
      if (t > farthest || clear < 0.02) {
        break;
      }
      vec3 p = eye + ray * t;
      float billow;
      float d = cloudField(p, t, 0.0, billow);
      float minStep = 3.0 + t * 0.005;
      if (d > 0.0) {
        // Just went in: find the surface by halving the last step.
        if (lastStep > 0.0) {
          float before = t - lastStep;
          float within = t;
          for (int b = 0; b < 5; b++) {
            float middle = (before + within) * 0.5;
            if (cloudField(eye + ray * middle, middle, 0.0, ignored) > 0.0) {
              within = middle;
            } else {
              before = middle;
            }
          }
          t = within + minStep * 0.2 * jitter;
          p = eye + ray * t;
          d = max(cloudField(p, t, 0.0, billow), 0.5);
        }
        float stepSize = minStep * (0.8 + 0.4 * jitter);
        lastStep = 0.0;
        // Crisp on the crowns, soft in the valleys.
        float soft = mix(70.0, 12.0, smoothstep(0.1, 0.6, billow)) + t * 0.002;
        float a = 1.0 - exp(-clamp(d / soft, 0.03, 1.0) * 0.08 * stepSize * uCloudAmount);
        // Light it, while it still shows.
        if (clear > 0.4) {
          float reach = 26.0 + t * 0.006;
          float tower = t > 11500.0 ? smoothstep(330.0, 1100.0, p.y) : 0.0;
          vec3 light = tower > 0.0
            ? normalize(mix(uLightDir, vec3(sunward.x - 1.3, 0.55, sunward.y * 0.5), tower))
            : uLightDir;
          float slope = (d - cloudField(p + light * reach, t, 0.0, ignored)) / reach;
          float broad = mix(150.0, 900.0, tower);
          float broadSlope = (
            cloudField(p, t, 2.0, ignored) - cloudField(p + light * broad, t, 2.0, ignored)
          ) / broad;
          // The shadow of whatever rises between here and the sun.
          float shadow = 0.0;
          vec3 low = mix(normalize(vec3(sunward.x, 0.17, sunward.y)), light, tower);
          for (int s = 0; s < 3; s++) {
            float away = (s == 0 ? 180.0 : s == 1 ? 480.0 : 1150.0) * (1.0 + tower);
            shadow = max(
              shadow,
              cloudField(p + low * away, t, 2.0, ignored) / (40.0 + away * 0.22)
            );
          }
          float farOff = smoothstep(5000.0, 10000.0, t);
          float lit = smoothstep(
            -0.1 + 0.2 * tower,
            0.8 + 0.1 * tower,
            slope * mix(0.5, 0.25, tower) + broadSlope * mix(0.65, 0.8, tower)
          ) * (1.0 - 0.85 * smoothstep(-0.35 - 0.3 * tower, 0.9, shadow))
            * mix(0.5 + 0.5 * smoothstep(0.22, 0.6, billow), 1.0, max(tower, farOff));
          float height = mix(
            clamp((p.y - 90.0) / 260.0, 0.0, 1.0),
            clamp((p.y - gTower.y) / 3000.0, 0.0, 1.0) * 0.8,
            tower
          );
          float open = 0.1 + 0.45 * height + 0.3 * slope;
          shade = mix(uCloudShade, uCloudMid, smoothstep(0.0, 0.75, open));
          shade = mix(shade, mix(uCloudLit, uGlow, 0.25 + 0.4 * forward * forward), lit);
          // Edges against the sun shine through.
          float thin = 1.0 - clamp(
            cloudField(p + ray * (45.0 + t * 0.012), t, 1.0, ignored) / (30.0 + t * 0.006),
            0.0,
            1.0
          );
          shade = screenBlend(
            shade,
            mix(uHorizon, uGlow, 0.6)
              * uSunVis
              * (thin * (0.1 + 0.4 * forward + 0.5 * halo) + path * (0.12 + 0.6 * lit) + 0.1 * halo)
          );
          shade = lightCloud(shade, p, ray);
          float hazeAmount = 1.0 - exp(-pow(t / 15000.0, 1.6));
          shade = mix(shade, mix(haze, uLow, 0.35), hazeAmount * mix(0.8, 0.36, smoothstep(0.0, 1.0, (p.y - 300.0) / 1500.0)));
        }
        a *= smoothstep(FARTHEST, FARTHEST * 0.75, t);
        cloudColor += clear * a * shade;
        depthSum += clear * a * t;
        weight += clear * a;
        clear *= 1.0 - a;
        t += stepSize;
      } else {
        // Keep enough steps to skim the whole deck.
        float goal = min(farthest, 13000.0);
        if (t > 1500.0 && t < goal) {
          float left = max(uSteps * 0.65 - float(i), 5.0);
          minStep = max(minStep, t * (exp(log(goal / t) / left) - 1.0));
        }
        lastStep = max(minStep, min(-d * 0.6, 900.0)) * (0.9 + 0.2 * jitter);
        if (p.y > DECK_TOP && ray.y > 0.0) {
          lastStep = max(lastStep, towerStart - t);
        }
        t += lastStep;
      }
    }
    // Out of steps over a solid deck: the rest is cloud too.
    if (ray.y < 0.0 && uOpen < 0.4 && t <= farthest) {
      float a = 1.0 - smoothstep(0.0, 0.4, uOpen);
      cloudColor += clear
        * a
        * mix(mix(uCloudMid, uCloudLit, 0.5), mix(haze, uLow, 0.35), 0.7 - 0.7 * exp(-pow(t / 9000.0, 1.6)));
      depthSum += clear * a * t;
      weight += clear * a;
      clear *= 1.0 - a;
    }
    // Mist in the valleys.
    if (ray.y < 0.0 && weight > 0.0) {
      float at = depthSum / weight;
      float thickness = 0.0016 * 50.0 / max(-ray.y, 0.004)
        * (exp(-(uCameraY + ray.y * at - 100.0) / 50.0) - exp(-(uCameraY - 100.0) / 50.0));
      float mist = (1.0 - exp(-max(thickness, 0.0))) * 0.7 * smoothstep(11000.0, 4000.0, at);
      vec3 mistColor = mix(mix(uCloudShade, uCloudMid, 0.75), haze, 0.25 + 0.3 * path);
      cloudColor = mix(cloudColor, mistColor * weight, mist);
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
      if (uOpen > 0.02) {
        // The clouds' shadows, and the blue of the air beneath them.
        vec2 shaded = ray.xz * t + vec2(uFlown, 0.0) + normalize(uSun.xz) * 500.0;
        float k = cover(textureLod(uWeather, shaded / 24000.0, 0.0).rgb);
        behind *= 1.0 - 0.4 * smoothstep(-0.06, 0.1, k) * (1.0 - hazeAmount);
        behind = mix(behind, mix(uCloudShade, uMid, 0.6), 0.5 - 0.25 * uOpen);
      }
      behind = mix(behind, mix(uMid, uLow, 0.6), smoothstep(-0.2, -0.05, ray.y) * 0.6);
      behind = mix(behind, haze, smoothstep(-0.09, -0.004, ray.y));
    } else {
      behind = sunDisc(sky(ray), ray);
    }
    if (distantCover > 0.0) {
      behind = mix(behind, distantColor, distantCover);
      behindDepth = mix(behindDepth, distantAway, step(0.5, distantCover));
    }
  } else {
    behind = haze;
  }
  float depth = weight > 0.3 ? depthSum / weight : behindDepth;
  vec3 col = cloudColor + clear * behind;
  gl_FragColor = vec4(col, depth * 0.001);
}
`;

/** The view from up high: sky, a sea of cloud and the far ground. Alpha is the distance, in kilometers. */
export function aloftFragment({ sky, land, distant }: WorldShaders): string {
  return [START, sky, land, distant, PICTURE].join('\n');
}
