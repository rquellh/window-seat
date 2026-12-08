/** Peaks far off, and the northern lights' color on the clouds. Goes after LAND. */
export const DISTANT = /* glsl */ `
// How high the far range stands, in the deck's own meters. p is along the route, and out.
float range(vec2 p) {
  float out_ = smoothstep(14000.0, 18500.0, p.y);
  float massif = 0.82 + 0.36 * sin(p.x * 0.0007854) + 0.12 * sin(p.x * 0.0018326 + 2.0);
  return (massif * 1700.0 * textureLod(uTerrain, p / 24000.0 + vec2(0.0, 0.11), 2.2).g * out_ + 350.0 * out_ - 250.0) * uRidge;
}

float distant(vec3 eye, vec3 ray, out vec3 color, out float away) {
  color = vec3(0.0);
  away = 60000.0;
  if (uRidge < 0.01 || ray.y > 0.07 || ray.y < -0.045 || ray.z < 0.25) {
    return 0.0;
  }
  float z = 14500.0;
  float before = z;
  for (int i = 0; i < 32; i++) {
    float t = z / ray.z;
    float gap = eye.y + ray.y * t - range(vec2(ray.x * t + uFlown, z));
    if (gap < 0.0) {
      for (int b = 0; b < 4; b++) {
        float middle = (before + z) * 0.5;
        t = middle / ray.z;
        if (eye.y + ray.y * t < range(vec2(ray.x * t + uFlown, middle))) {
          z = middle;
        } else {
          before = middle;
        }
      }
      away = z / ray.z;
      vec2 p = vec2(ray.x * away + uFlown, z);
      float h = range(p);
      vec3 normal = normalize(vec3(h - range(p + vec2(70.0, 0.0)), 70.0, h - range(p + vec2(0.0, 70.0))));
      vec3 c = mountain(normal, 0.5, 1.0);
      color = mix(c, mix(uMid, hazeColor(ray), 0.5), 0.25 + 0.5 * smoothstep(14000.0, 34000.0, away));
      return 1.0;
    }
    before = z;
    z += clamp(gap * 0.8, 170.0, 1500.0);
    if (z > 25000.0) {
      break;
    }
  }
  return 0.0;
}

vec3 lightCloud(vec3 color, vec3 p, vec3 ray) {
  if (uAurora < 0.01) {
    return color;
  }
  float far = length(p.xz);
  float sweep = 0.6 + 0.4 * sin(p.x * 0.0011 + p.z * 0.0007 + uTime * 0.09 + sin(p.z * 0.0013) * 1.5);
  float crown = smoothstep(130.0, 400.0, p.y);
  return screenBlend(color, AURORA * uAurora * crown * sweep * (0.07 + 0.22 * exp(-far / 4500.0)));
}
`;
