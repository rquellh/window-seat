import { COLOR_MATH } from '../../../shaders/common.ts';
import { FOG } from '../../../shaders/fog.ts';

/**
 * One curtain of the northern lights: rays that rise from a winding line, the hem. The line is a curve through uFrom, uBy
 * and uTo, in degrees from forward and above the horizon, folded by waves. A vertex is how far along the line it is,
 * whether it is at the top, and which of the curtain's thin sheets it is in, -1 to 1. The sheets fold a little apart, so
 * that where the curtain doubles back, its edge is soft.
 */
export const AURORA_VERTEX = /* glsl */ `
uniform vec2 uFrom, uBy, uTo;
uniform float uFold, uSeed, uTall, uTime, uAuroraHeight, uAuroraTurn;
uniform sampler2D uNoise;
varying vec3 vAt;
varying float vAlong, vDepth, vLevel, vSheet;
varying vec2 vRays;

const float FAR = 30000.0;
const float BELOW = 1.2;

vec2 hem(float u, float sheet) {
  float w = 1.0 - u;
  vec2 p = uFrom * w * w + uBy * 2.0 * u * w + uTo * u * u;
  // Nearer, so larger, higher up.
  float size = uFold * (0.55 + 0.07 * clamp(p.y, 0.0, 14.0));
  float a = u * 11.0 + uSeed + sheet * 0.3;
  float t = uTime * 0.11;
  float fan = 1.0 + sheet * 0.22;
  p.x += size * fan * (sin(a - t) + 0.34 * sin(a * 2.3 + t * 0.8 + uSeed) + 0.07 * sin(a * 5.1 - t * 1.7));
  p.y += size * (0.42 * cos(a - t + 0.5) + 0.2 * sin(a * 1.63 + t * 0.6) + 0.1 * sin(a * 3.7 - t * 1.3 + uSeed)
    + 0.035 * sin(a * 8.3 + t * 2.0));
  return p;
}

void main() {
  float u = position.x;
  float sheet = position.z;
  vec2 at = hem(u, sheet);
  vec2 along = hem(u + 0.002, sheet) - hem(u - 0.002, sheet);
  float run = abs(along.x) / 0.004 / abs(uTo.x - uFrom.x);
  // Its rim is fainter where it is steep, or doubles back.
  vLevel = smoothstep(0.1, 0.8, abs(along.x) / length(along)) * smoothstep(0.1, 1.1, run) * (along.x * (uTo.x - uFrom.x) > 0.0 ? 1.0 : 0.3);
  // Seen along the sheet, there is more light to look through.
  vDepth = min(1.0 / sqrt(run + 0.08), 1.9) * smoothstep(0.0, 0.8, run) * (1.35 - sheet * sheet);
  // Round where it turns.
  float turn = 1.0 - smoothstep(0.0, 1.0, run);
  at.y += turn * turn * 0.4 * uFold;
  // No more of it than the windows show.
  float up = mix(-BELOW, clamp(24.0 - at.y * uAuroraHeight, 0.0, uTall * 0.8), position.y);
  vAt = vec3(u, up, at.y);
  vSheet = sheet;
  vAlong = at.x * 0.11 + u * 1.7 + uSeed * 3.7;
  // The broad rays.
  vRays.x = textureLod(uNoise, vec2(u * 0.75 + uSeed * 0.31 + uTime * 0.0016, 0.13 + uTime * 0.0021), 2.0).b;
  vRays.y = textureLod(uNoise, vec2(vAlong * 0.24 - uTime * 0.0030, 0.57), 2.0).b;
  at.x += uAuroraTurn;
  // The rays lean apart.
  at.x -= (at.x - 56.0) * 0.014 * up;
  vec2 angle = radians(vec2(clamp(at.x, 30.0, 82.0), at.y * uAuroraHeight + sheet * 0.3 + up));
  vec3 p = vec3(cos(angle.x) * cos(angle.y), sin(angle.y), sin(angle.x) * cos(angle.y));
  // Turned with the world, but never any nearer.
  gl_Position = projectionMatrix * viewMatrix * vec4(mat3(modelMatrix) * p * FAR, 1.0);
}
`;

export const AURORA_FRAGMENT = /* glsl */ `
varying vec3 vAt;
varying float vAlong, vDepth, vLevel, vSheet;
varying vec2 vRays;
uniform sampler2D uPicture;
uniform float uGain, uSeed, uAurora, uUnfurl, uMirror, uTall;
${COLOR_MATH}
${FOG}

void main() {
  // None in front of anything, or on the cabin's wall.
  float clear = uMirror > 0.5 ? 1.0 : texture2D(uPicture, gl_FragCoord.xy / uResolution).a;
  clear = (uMirror > 0.5 ? 1.0 : smoothstep(40.0, 58.0, clear)) * (1.0 - uCloud);
  if (clear * uAurora < 0.004) {
    discard;
  }
  float u = vAt.x;
  // Rays: broad ones, and fine ones within them, sliding past one another.
  float s = vAlong;
  float broad = vRays.x;
  float middle = vRays.y;
  float fine = texture2D(uNoise, vec2(s * 0.95 + uTime * 0.0045, 0.91 + vSheet * 0.02)).b;
  float threads = texture2D(uNoise, vec2(s * 3.1 - uTime * 0.008, 0.33 + vSheet * 0.04)).b;
  float rays = clamp((middle - 0.5) * 2.2 + (fine - 0.5) * 1.9 + (threads - 0.5) * 1.0 + 0.48, 0.0, 1.0);
  float strong = smoothstep(0.34, 0.62, broad + (middle - 0.5) * 0.25);
  // It unfurls from one end, and upward.
  float open = smoothstep(0.0, 0.35, uUnfurl * 1.35 - u);
  // It frays at its ends.
  float ends = smoothstep(0.0, 0.3, u + (fine - 0.5) * 0.3) * smoothstep(1.0, 0.72, u + (fine - 0.5) * 0.3)
    * smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.94, u);

  float h = vAt.y - (middle - 0.5) * 0.9 - (fine - 0.5) * 0.3;
  float reach = uTall * mix(0.10, 0.44, rays * mix(0.45, 1.0, strong)) * (0.25 + 0.75 * open);
  float over = max(h, 0.0);
  float edge = smoothstep(-0.12, mix(3.2, 0.22, vLevel), h);
  float body = edge * exp(-over * over / (reach * reach) * 0.5 - over / reach * 0.7) * mix(0.16, 1.0, rays);
  float rim = vLevel * edge * exp(-over * 2.1) * mix(0.35, 1.0, rays);
  float under = exp(-max(-h, 0.0) * 3.2) * (1.0 - edge);
  float light = body * 0.7 + (rim * 0.75 + under * vLevel * 0.07) * mix(0.15, 1.0, strong);
  light *= mix(0.18, 1.0, strong) * vDepth * ends * smoothstep(uTall * 0.8, uTall * 0.5, vAt.y) * smoothstep(-1.2, -0.5, vAt.y);

  float tint = h + (broad - 0.5) * 2.0;
  vec3 color = mix(vec3(0.22, 1.0, 0.46), vec3(0.08, 0.80, 0.62), smoothstep(0.8, 3.4, tint));
  color = mix(color, vec3(0.30, 0.42, 1.0), smoothstep(2.6, 5.6, tint));
  color = mix(color, vec3(0.86, 0.30, 0.92) * 1.15, smoothstep(4.2, 8.5, tint));
  color = mix(color, vec3(0.70, 1.0, 0.70), rim * 0.5 * strong);
  vec3 col = color * light * uGain * uAurora * open * clear;
  col = 1.0 - exp(-col * 1.5);
  if (uMirror > 0.5) {
    gl_FragColor = vec4(col, 0.0);
    return;
  }
  gl_FragColor = vec4(toLinear(col), 1.0);
#include <colorspace_fragment>
}
`;
