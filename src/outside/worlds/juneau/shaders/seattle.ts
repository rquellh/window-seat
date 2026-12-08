/** Seattle's airport: wet tarmac, and firs in the mist. Goes after FIELD. */
export const SEATTLE = /* glsl */ `
vec3 seattle(vec3 ray, out float depth) {
  vec3 haze = hazeColor(ray);
  vec3 col;
  depth = 60000.0;
  if (ray.y >= -0.0006) {
    col = sky(ray);
  } else {
    float t = min(uHeight / -ray.y, 60000.0);
    depth = t;
    vec2 q = ray.xz * t;
    vec2 p = q + vec2(uFlown, 0.0);
    float z = q.y;
    float blur = t * uFootprint / max(0.06, -ray.y) * 0.6;
    float rushing = smoothstep(0.015, 0.12, uSpeed);
    float fine = mix(
      texture2D(uNoise, p / 9.0).b,
      texture2D(uNoise, vec2(p.x / 420.0, p.y / 9.0)).b,
      rushing
    );
    float patches = texture2D(uNoise, p / vec2(90.0, 60.0)).b;
    vec3 up = normalize(vec3(ray.x, -ray.y + 0.02, ray.z));
    vec3 skyReflection = skyGlow(skyBase(up), up);
    float fresnel = 0.10 + 0.90 * pow(1.0 - clamp(-ray.y, 0.0, 1.0), 5.5);
    float fieldX = q.x + uApronX;
    float apron = 1.0 - smoothstep(150.0, 190.0, fieldX + z * 0.3);
    vec3 grass = mix(uLandDark, uLandLight, 0.3 + 0.7 * texture2D(uNoise, p / 300.0).b)
      * (0.8 + 0.36 * mix(texture2D(uNoise, p / 26.0).b, texture2D(uNoise, vec2(p.x / 900.0, p.y / 24.0)).b, rushing));
    vec3 forest = uLandDark * (0.7 + 0.5 * texture2D(uNoise, p / 120.0).b);
    vec3 field = mix(grass, forest, smoothstep(150.0, 230.0, z));
    vec3 asphalt = mix(vec3(0.31, 0.36, 0.42), vec3(0.42, 0.47, 0.52), patches * 0.7 + fine * 0.3);
    float paved = max(
      max(1.0 - smoothstep(27.0 - blur, 27.0 + blur, z), band(z, 66.0, 92.0, blur)),
      apron * (1.0 - smoothstep(150.0, 152.0, z))
    );
    float paint = band(z, 22.0, 22.9, blur * 0.5) * clamp(0.9 / blur, 0.0, 1.0);
    paint = max(paint, band(z, 6.0, 8.6, blur * 0.5) * step(fract(fieldX / 150.0), 0.3));
    asphalt = mix(asphalt, vec3(0.86, 0.88, 0.88), paint * (1.0 - apron) * 0.8);
    float yellow = band(z, 78.6, 79.2, blur) * (1.0 - apron) * clamp(0.6 / blur, 0.0, 1.0)
      + apron * band(z, 13.0, 13.35, blur * 0.5) * clamp(0.35 / blur, 0.0, 1.0);
    asphalt = mix(asphalt, vec3(0.86, 0.74, 0.4), yellow * 0.75);
    vec2 joints = abs(fract(p / 7.5) - 0.5);
    asphalt *= 1.0
      - 0.16 * apron * smoothstep(0.485, 0.498, max(joints.x, joints.y)) * smoothstep(60.0, 20.0, t);
    // rain on it
    float puddle = smoothstep(0.38, 0.6, texture2D(uNoise, p / vec2(34.0, 16.0)).b);
    vec2 ripple = texture2D(uNoise, p / 1.7).rg * mix(0.7, 0.25, puddle);
    vec4 mirrored = mirror(ripple * vec2(0.004, 0.010), mix(0.010, 0.003, puddle));
    vec3 sheen = mix(skyReflection, mirrored.rgb, mirrored.a);
    float wet = mix(0.4, 0.78, puddle) * mix(0.55, 1.0, fresnel);
    asphalt = mix(asphalt * 0.8, sheen, clamp(wet + fresnel * 0.12, 0.0, 0.88));
    asphalt *= 0.84 + 0.34 * fine;
    field = mix(field, skyReflection, fresnel * 0.16);
    col = mix(field, asphalt, paved);
    col = mix(col, haze, 1.0 - exp(-pow(t / uHazeRange, 1.25)));
    col = mix(col, haze, smoothstep(-0.012, -0.0006, ray.y) * 0.95);
  }
  // firs, each row paler than the one before it, with mist at their feet
  if (ray.z > 0.1 && ray.y < 0.25) {
    for (int i = 0; i < 4; i++) {
      float away = i == 0 ? 900.0 : i == 1 ? 560.0 : i == 2 ? 370.0 : 245.0;
      float t = away / ray.z;
      float x = ray.x * t + uFlown;
      float y = uHeight + ray.y * t;
      float hill = (5.0 + 30.0 * texture2D(uNoise, vec2(x / 2600.0, float(i) * 0.21)).b * float(3 - i) * 0.5);
      float a = firs(x, y - hill, 44.0, float(i) * 17.0, t * uFootprint * 0.7);
      a = max(a, step(0.0, y) * smoothstep(hill + 1.0, hill, y));
      if (a > 0.0) {
        float mist = texture2D(uNoise, vec2(x / 420.0 + uTime * 0.004, y / 120.0 + float(i) * 0.37)).b;
        float foot = smoothstep(26.0, 0.0, y - hill * 0.5 + (mist - 0.5) * 34.0);
        vec3 fir = mix(uLandDark * 0.82, uLandLight * 0.75, smoothstep(10.0, 30.0, y - hill) * 0.4);
        fir = mix(fir, haze, 1.0 - exp(-pow(t / (uHazeRange * 1.1), 1.1)));
        col = mix(col, mix(fir, mix(haze, uCloudLit, 0.4), foot * 0.75), a);
        depth = a > 0.5 ? t : depth;
      }
    }
  }
  // low cloud drifting over the field
  float drift = texture2D(uNoise, vec2(ray.x / max(ray.z, 0.1) * 0.35 + uTime * 0.002, ray.y * 2.2)).b;
  float veil = smoothstep(0.35, 0.7, drift) * smoothstep(0.17, 0.04, abs(ray.y - 0.09));
  return mix(col, mix(haze, uCloudLit, 0.5), veil * 0.45 * step(200.0, depth));
}
`;
