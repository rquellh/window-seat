/** Blends each frame into the ones before it, which smooths edges and the grain in the clouds. */
export const ANTIALIAS_FRAGMENT = /* glsl */ `
varying vec2 vUv;
uniform sampler2D uCurrent, uHistory;
uniform vec2 uJitter, uPixel;
uniform vec3 uRight, uUp, uForward, uMove;
uniform vec4 uTangents;
uniform mat3 uRot, uPrevious;
uniform float uBlend, uClip;
uniform vec4 uYourWindow, uNextWindow;

bool inside(vec2 uv, vec4 r) {
  return uv.x > r.x && uv.y > r.y && uv.x < r.z && uv.y < r.w;
}

void main() {
  vec2 uv = vUv - uJitter * 0.5;
  vec4 now = texture2D(uCurrent, uv);
  vec4 a = texture2D(uCurrent, uv + vec2(uPixel.x, 0.0));
  vec4 b = texture2D(uCurrent, uv - vec2(uPixel.x, 0.0));
  vec4 d = texture2D(uCurrent, uv + vec2(0.0, uPixel.y));
  vec4 e = texture2D(uCurrent, uv - vec2(0.0, uPixel.y));
  vec4 a2 = texture2D(uCurrent, uv + uPixel);
  vec4 b2 = texture2D(uCurrent, uv - uPixel);
  vec4 d2 = texture2D(uCurrent, uv + uPixel * vec2(1.0, -1.0));
  vec4 e2 = texture2D(uCurrent, uv - uPixel * vec2(1.0, -1.0));
  vec3 mean = (now.rgb + a.rgb + b.rgb + d.rgb + e.rgb + a2.rgb + b2.rgb + d2.rgb + e2.rgb) / 9.0;
  vec3 squares = (
    now.rgb * now.rgb
      + a.rgb * a.rgb
      + b.rgb * b.rgb
      + d.rgb * d.rgb
      + e.rgb * e.rgb
      + a2.rgb * a2.rgb
      + b2.rgb * b2.rgb
      + d2.rgb * d2.rgb
      + e2.rgb * e2.rgb
  ) / 9.0;
  vec3 spread = sqrt(max(squares - mean * mean, 0.0)) * 1.5 + 0.003;
  vec2 screen = vUv * 2.0 - 1.0;
  // Where this spot was in the last frame.
  vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
  vec3 p = ray * now.a * 1000.0 + (now.a > 59.0 ? vec3(0.0) : uMove);
  vec3 q = uPrevious * p;
  float w = dot(q, uForward);
  vec2 before = vec2(dot(q, uRight) / uTangents.x, dot(q, uUp) / uTangents.y) / w;
  vec2 beforeUv = before * 0.5 + 0.5;
  float blend = uBlend;
  if (w <= 0.0 || !(inside(beforeUv, uYourWindow) || inside(beforeUv, uNextWindow))) {
    blend = 1.0;
  }
  vec4 history = blend >= 1.0 ? now : texture2D(uHistory, beforeUv);
  // Keep history within what is near here now, so nothing smears.
  history.rgb = clamp(history.rgb, mean - spread * uClip, mean + spread * uClip);
  vec2 fromCenter = fract(uv / uPixel) - 0.5;
  float sharpness = 1.0 - 0.75 * clamp(dot(fromCenter, fromCenter) * 4.0, 0.0, 1.0);
  blend = blend >= 1.0 ? 1.0 : clamp(blend * (0.5 + sharpness), 0.03, 1.0);
  gl_FragColor = vec4(mix(history.rgb, now.rgb, blend), now.a);
}
`;
