/** Sets what the shaders are told about the sky, the cloud, the light and the ground. */
import { MathUtils } from 'three';
import { clamp, mix, mod, smoothstep } from '../../../math.ts';
import type { Daylight } from '../../../types.ts';
import type { Framing } from '../../framing.ts';
import type { Moment } from '../../moment.ts';
import { updatePalette } from '../../palette.ts';
import { PALETTE } from './palette.ts';
import { SNOW_BOX } from './shaders/snow.ts';
import type { TromsoUniforms } from './uniforms.ts';

/** How strong the northern lights are. They swell and fade, slowly. */
export function auroraAt({ wet, phase, k, t, sinceBreakthrough }: Moment): number {
  if (wet) {
    return 0;
  }
  const swell = 0.86 + 0.14 * Math.sin(t * 0.21 + 1.1) * Math.sin(t * 0.083);
  const bloom = smoothstep(0.4, 4.4, sinceBreakthrough);
  const settle = 1 - 0.45 * (phase === 'rollout' ? smoothstep(0.1, 1, k) : 0);
  const low = phase === 'final' || phase === 'rollout' ? 0.9 : 1;
  return bloom * swell * settle * low;
}

/** The teal glow at the top of the cloud, 0 to 1. */
function hushAt({ phase, sinceBreakthrough }: Moment): number {
  if (phase !== 'cloud' && phase !== 'climb') {
    return 0;
  }
  return smoothstep(-9, 0, sinceBreakthrough) * (1 - smoothstep(0.5, 6, sinceBreakthrough));
}

/** The wing's strobe: a double blink, soft. */
function strobeAt({ time, reduced, wet }: Moment): number {
  if (reduced || !wet) {
    return 0;
  }
  const at = mod(time, 1.5);
  return Math.exp(-(((at - 0.1) / 0.06) ** 2)) + 0.8 * Math.exp(-(((at - 0.34) / 0.07) ** 2));
}

function updateMoon(uniforms: TromsoUniforms, m: Moment, framing: Framing): void {
  const { wet, sinceBreakthrough } = m;
  const { azimuthLeft, azimuthRight, elevationTop } = framing;
  const elevation = Math.min(10.5 * MathUtils.DEG2RAD, elevationTop * 0.72);
  // out of sight on leaving the cloud, then in the window's far corner
  const across = mix(1.3, 0.8, smoothstep(6, 26, sinceBreakthrough));
  const azimuth = mix(azimuthLeft, azimuthRight, across);
  uniforms.uSun.value.set(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth),
  );
  uniforms.uSunVis.value = wet ? 0 : 0.85;
  uniforms.uSunRadius.value = wet ? -1 : 0.62;
  uniforms.uSunStrength.value = wet ? 0.05 : 0.3;
  uniforms.uStars.value = wet ? 0 : smoothstep(0, 2.5, sinceBreakthrough);
  uniforms.uCirrus.value = wet ? 1 : 0;
}

function updateAurora(uniforms: TromsoUniforms, m: Moment): void {
  uniforms.uAurora.value = auroraAt(m);
  uniforms.uUnfurl.value = smoothstep(0.2, 5.2, m.sinceBreakthrough);
  uniforms.uAuroraHeight.value = m.aloft ? 1 : 1.45;
  uniforms.uAuroraTurn.value = m.aloft ? 0 : -8;
}

function updateGround(uniforms: TromsoUniforms, m: Moment): void {
  const { wet, flown, height, plan, phase, k } = m;
  uniforms.uOslo.value = wet ? 1 : 0;
  uniforms.uApronX.value = Math.min(flown, 1e5);
  uniforms.uCityX.value = clamp(plan.landmark + 130 - flown, -1e5, 1e5);
  uniforms.uRunwayX.value = clamp(plan.touchdown - 180 - flown, -1e5, 1e5);
  uniforms.uHazeRange.value = wet ? 420 + height * 4 : 12_500;
  uniforms.uMeshHazeRange.value = wet ? 480 + height * 3 : 9000;
  uniforms.uLit.value = 1;
  uniforms.uTower.value = 0;
  uniforms.uRidge.value = phase === 'cruise2' ? smoothstep(0, 0.6, k) : Number(phase === 'descent');
  if (wet) {
    uniforms.uAmbientUp.value.set(0.34, 0.4, 0.62);
    uniforms.uAmbientDown.value.set(0.24, 0.22, 0.28);
  } else {
    uniforms.uAmbientUp.value.set(0.3, 0.39, 0.6);
    uniforms.uAmbientDown.value.set(0.16, 0.2, 0.34);
  }
}

/** Cloud at the window. */
function updateFog(uniforms: TromsoUniforms, m: Moment): void {
  const { phase, alt, sinceBreakthrough } = m;
  const color = uniforms.uFogColor.value;
  uniforms.uStrobe.value = strobeAt(m);
  uniforms.uFogFold.value.set(0.1, 0.14, 0.28);
  uniforms.uFloodColor.value.set(0.2, 0.62, 0.62);
  uniforms.uFlood.value = 0;
  uniforms.uFogSun.value = 0;
  if (phase === 'descent') {
    color.set(0.1, 0.19, 0.28);
    return;
  }
  const up = smoothstep(3500, 9000, alt) ** 1.5;
  color.set(mix(0.1, 0.11, up), mix(0.13, 0.27, up), mix(0.21, 0.34, up));
  color.multiplyScalar(1 + 0.3 * uniforms.uStrobe.value);
  uniforms.uFogSun.value = 0.3 * up * (1 - smoothstep(0, 3, sinceBreakthrough));
}

function updateSnow(uniforms: TromsoUniforms, m: Moment): void {
  const { flown, reduced, wet, rain, speed, cloud } = m;
  uniforms.uSnow.value = wet ? Math.max(rain, 0.55 * cloud) : 0;
  uniforms.uSnowShift.value = reduced ? 0 : mod(flown * 0.35, SNOW_BOX.x);
  uniforms.uSnowStreak.value = reduced ? 0 : Math.min(speed * 4, 1.8);
}

export function updateAir(uniforms: TromsoUniforms, m: Moment, framing: Framing): void {
  updatePalette(uniforms, PALETTE, { sun: m.sun, wet: m.wet, gold: hushAt(m) });
  updateMoon(uniforms, m, framing);
  updateAurora(uniforms, m);
  updateGround(uniforms, m);
  updateFog(uniforms, m);
  updateSnow(uniforms, m);
}

/** The northern lights' green on the window's edge. */
export function tuneDaylight(light: Daylight, m: Moment): void {
  const green = auroraAt(m) * (1 - m.cloud);
  light.sky.r *= 1 - 0.25 * green;
  light.sky.g += 0.06 * green;
  light.sky.b += 0.03 * green;
}
