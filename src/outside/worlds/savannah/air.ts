/** Sets what the shaders are told about the sky, the cloud, the light and the ground. */
import { MathUtils } from 'three';
import { clamp, mix, smoothstep } from '../../../math.ts';
import type { Framing } from '../../framing.ts';
import type { Moment } from '../../moment.ts';
import { updatePalette } from '../../palette.ts';
import type { Uniforms } from '../../uniforms.ts';
import { PALETTE } from './palette.ts';
import type { SavannahUniforms } from './uniforms.ts';

/** How strong the flood of gold is on the way out of the cloud. */
function goldAt({ phase, sinceBreakthrough, reduced }: Moment): number {
  if (phase !== 'cloud' && phase !== 'climb') {
    return 0;
  }
  if (phase === 'cloud' && sinceBreakthrough < -12) {
    return 0;
  }
  return (1 - smoothstep(0.8, 6, sinceBreakthrough)) * (reduced ? 0.5 : 1);
}

/** How high the sun is, in degrees. It sinks, but stays in your window. */
function sunElevation({ wet, sun }: Moment, { elevationTop }: Framing): number {
  if (wet) {
    return 6;
  }
  const high = Math.min(5.2, elevationTop * 57.3 * 0.38);
  const sunk = smoothstep(0.1, 0.9, sun) * 0.55 + clamp((sun - 0.16) / 0.84) * 0.45;
  return mix(high, -2.5, sunk);
}

function updateSun(uniforms: Uniforms, m: Moment, framing: Framing): void {
  const { wet, sun } = m;
  const elevation = sunElevation(m, framing) * MathUtils.DEG2RAD;
  // right of the wing
  const azimuth = mix(framing.azimuthLeft, framing.azimuthRight, 0.66 - 0.05 * clamp(sun));
  uniforms.uSun.value.set(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth),
  );
  uniforms.uSunVis.value = wet ? 0.12 : clamp(1.02 - smoothstep(0.45, 0.95, sun) * 0.8);
  uniforms.uSunRadius.value = wet ? -1 : mix(0.95, 1.25, smoothstep(0.2, 0.6, sun));
  uniforms.uSunStrength.value = wet ? 0.28 : clamp(1.1 - sun, 0.06, 1);
  uniforms.uStars.value = wet ? 0 : smoothstep(0.72, 1, sun);
  uniforms.uCirrus.value = wet ? 0.28 : 1;
}

function marshAt({ phase, k }: Moment): number {
  if (phase === 'descent') {
    return smoothstep(0.25, 0.62, k);
  }
  return phase === 'final' || phase === 'rollout' ? 1 : 0;
}

function updateGround(uniforms: SavannahUniforms, m: Moment): void {
  const { wet, flown, height, plan } = m;
  uniforms.uMarsh.value = marshAt(m);
  uniforms.uAtlanta.value = wet ? 1 : 0;
  uniforms.uApronX.value = Math.min(flown, 1e5);
  uniforms.uBridgeX.value = clamp(plan.landmark + 455 - flown, -1e5, 1e5);
  uniforms.uRunwayX.value = clamp(plan.touchdown - 180 - flown, -1e5, 1e5);
  uniforms.uHazeRange.value = wet ? 620 + height * 5 : 8500 + height * 8;
  uniforms.uMeshHazeRange.value = wet ? 520 + height * 4 : 6000;
  uniforms.uLit.value = wet ? 0.92 : Math.max(0.35, m.lights);
  if (wet) {
    uniforms.uAmbientUp.value.set(0.92, 0.93, 0.93);
    uniforms.uAmbientDown.value.set(0.5, 0.5, 0.52);
  } else {
    const mid = uniforms.uMid.value;
    const low = uniforms.uLow.value;
    uniforms.uAmbientUp.value.set(mid.x * 0.6 + 0.34, mid.y * 0.62 + 0.36, mid.z * 0.6 + 0.4);
    uniforms.uAmbientDown.value.set(low.x * 0.35 + 0.3, low.y * 0.3 + 0.32, low.z * 0.3 + 0.4);
  }
}

/** How strong the burst of light is, as the plane breaks out of the cloud. */
function floodAt({ phase, sinceBreakthrough, reduced }: Moment): number {
  const calm = reduced ? 0.45 : 1;
  if (phase === 'cloud') {
    return smoothstep(-3.2, 0, sinceBreakthrough) * 0.35 * calm;
  }
  if (phase !== 'climb') {
    return 0;
  }
  const rise = mix(0.35, 1, smoothstep(0, 1.2, sinceBreakthrough));
  return rise * (1 - smoothstep(0.9, 4.8, sinceBreakthrough)) * calm;
}

/** Cloud at the window. */
function updateFog(uniforms: Uniforms, m: Moment): void {
  const { phase, alt } = m;
  const descending = phase === 'descent';
  uniforms.uFlood.value = floodAt(m);

  const color = uniforms.uFogColor.value;
  if (descending) {
    color.copy(uniforms.uMid.value).lerp(uniforms.uLow.value, 0.65);
  } else if (phase === 'climb') {
    color.set(0.99, 0.83, 0.58);
  } else {
    const up = smoothstep(600, 9000, alt) ** 2;
    color.set(mix(0.57, 0.97, up), mix(0.6, 0.825, up), mix(0.63, 0.6, up));
  }

  uniforms.uFogSun.value = 1;
  if (descending) {
    uniforms.uFogSun.value = 0.4;
  }
  if (phase === 'cloud') {
    uniforms.uFogSun.value = smoothstep(0.35, 1, m.k);
  }
}

export function updateAir(uniforms: SavannahUniforms, m: Moment, framing: Framing): void {
  updatePalette(uniforms, PALETTE, { sun: m.sun, wet: m.wet, gold: goldAt(m) });
  updateSun(uniforms, m, framing);
  updateGround(uniforms, m);
  updateFog(uniforms, m);
}

/** How much direct sun comes into the cabin. */
export function sunlightAt(uniforms: Uniforms, m: Moment, framing: Framing): number {
  if (m.phase === 'cloud') {
    return 0.25 * smoothstep(600, 9000, m.alt);
  }
  if (m.wet) {
    return 0.08;
  }
  const up = smoothstep(-1.2, 1.6, sunElevation(m, framing));
  const direct = (1 - m.cloud) * up * mix(1, 0.75, smoothstep(0.2, 0.6, m.sun));
  return clamp(direct + uniforms.uFlood.value * 0.25);
}
