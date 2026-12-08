/** Mount Rainier, alone above the clouds. Goes after LAND. */
export const DISTANT = /* glsl */ `
uniform sampler2D uRainier, uRange;
uniform vec3 uRainierAt;
uniform vec2 uRangeAt;

const float RAINIER_AWAY = 26000.0;

// A cap of still cloud: a lens, flat below. Returns how much it hides, and how far up it, 0 to 1.
vec2 lens(vec2 at, vec2 middle, float width, float thick) {
  vec2 d = at - middle;
  float bulge = 1.0 - d.x * d.x / (width * width);
  if (bulge < 0.0) {
    return vec2(0.0);
  }
  float up = (d.y + 0.3 * thick * bulge) / (1.3 * thick * bulge);
  float streak = texture2D(uNoise, vec2(d.x * 0.5, d.y * 5.0) + middle).b - 0.5;
  up += streak * 0.3;
  return vec2(smoothstep(0.0, 0.5, up) * smoothstep(1.0, 0.6, up) * smoothstep(0.0, 0.5, bulge), clamp(up, 0.0, 1.0));
}

// A line of snowy peaks on the horizon. uRangeAt is how clear they are, and how far around they have slid.
float range(vec3 ray, out vec3 color) {
  float up = ray.y / length(ray.xz) / 0.075;
  color = vec3(0.0);
  if (uRangeAt.x < 0.01 || up < 0.0 || up > 1.0) {
    return 0.0;
  }
  vec4 s = textureLod(uRange, vec2(uRangeAt.y - atan(ray.z, ray.x) * 1.3, up), 0.0);
  vec3 shade = mix(uRockShade, uSnowShade, 0.25 + 0.75 * s.g);
  vec3 sunny = mix(mix(uRockShade, uRockLit, 0.5), uSnowLit, s.g);
  color = mix(mix(shade, sunny, s.r), mix(uMid, uLow, 0.3), 0.25 + 0.3 * s.b);
  color = mix(color, hazeColor(ray), smoothstep(0.45, 0.02, up) * 0.95);
  return s.a * uRangeAt.x * smoothstep(0.0, 0.08, up);
}

float distant(vec3 eye, vec3 ray, out vec3 color, out float away) {
  color = vec3(0.0);
  away = 60000.0;
  // uRainierAt: which way it is (ahead, then out), and how much the air hides it
  vec2 heading = uRainierAt.xy;
  float depth = dot(ray.xz, heading);
  vec2 at = vec2(ray.z * heading.x - ray.x * heading.y, ray.y) / max(depth, 0.05) / RAINIER_SIZE;
  if (uRainierAt.z > 0.99 || abs(at.x) > 1.15 || at.y < -0.13 || at.y > 0.64) {
    return range(ray, color);
  }
  vec3 air = hazeColor(ray);
  float cover = 0.0;
  vec2 cap = lens(at, vec2(0.03, 0.478), 0.34, 0.085);
  vec2 higher = lens(at, vec2(0.08, 0.56), 0.18, 0.045);
  cap = higher.x > cap.x ? higher : cap;
  if (cap.x > 0.0) {
    cover = cap.x * 0.85;
    color = mix(mix(uCloudMid, uMid, 0.35), mix(uCloudLit, uSnowLit, 0.5), smoothstep(0.1, 0.9, cap.y + at.x));
  }
  vec2 uv = vec2(at.x / 2.3 + 0.5, (at.y + 0.13) / 0.62);
  vec4 s = uv.y < 1.0 ? textureLod(uRainier, uv, RAINIER_LOD) : vec4(0.0);
  if (s.a > 0.004) {
    float lit = smoothstep(0.06, 0.6, s.r);
    vec3 shade = mix(uSnowShade, uRockShade, s.g) * (0.5 + 0.62 * s.b);
    // the hollows and cracks in the ice are blue, even in the sun
    vec3 sunny = mix(mix(uSnowShade * 1.12, uSnowLit, smoothstep(0.35, 0.68, s.b)), uRockLit * (0.6 + 0.5 * s.b), s.g);
    vec3 body = mix(shade, sunny, lit);
    // more air toward its foot, and cloud lapping at it
    float mist = texture2D(uNoise, vec2(uv.x * 1.4 + uFlown * 0.00001, uv.y * 1.1)).b * 0.6
      + texture2D(uNoise, vec2(uv.x * 4.0 - uFlown * 0.00002, uv.y * 2.6)).b * 0.4;
    float foot = 1.0 - smoothstep(0.02, 0.26, uv.y - 0.15 - 0.6 * uRainierAt.z + (mist - 0.5) * 0.34);
    body = mix(body, mix(uMid, air, 0.5), 0.06 + 0.26 * (1.0 - smoothstep(0.15, 0.85, uv.y)));
    body = mix(body, mix(mix(uCloudMid, uCloudLit, 0.6), air, 0.45), foot);
    color = mix(body, color, cover);
    cover = mix(cover, 1.0, s.a * smoothstep(0.0, 0.2, uv.y) * smoothstep(1.12, 0.85, abs(at.x)));
    away = RAINIER_AWAY;
  }
  vec3 peaks;
  float far = range(ray, peaks) * (1.0 - cover * (1.0 - uRainierAt.z));
  color = mix(mix(skyGlow(skyBase(ray), ray), peaks, far), color, cover * (1.0 - uRainierAt.z));
  return max(cover * (1.0 - smoothstep(0.75, 1.0, uRainierAt.z)), far);
}

vec3 lightCloud(vec3 color, vec3 p, vec3 ray) {
  return color;
}
`
  .replaceAll('RAINIER_SIZE', '0.29')
  .replaceAll('RAINIER_LOD', '0.0');
