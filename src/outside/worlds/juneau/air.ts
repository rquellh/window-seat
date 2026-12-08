/** Sets what the shaders are told about the sky, the cloud and the light. */
import { MathUtils, Vector3 } from 'three';
import { clamp, mix, smoothstep } from '../../../math.ts';
import type { Framing } from '../../framing.ts';
import type { Moment } from '../../moment.ts';
import { hexToRgb, updatePalette } from '../../palette.ts';
import type { Uniforms } from '../../uniforms.ts';
import { PALETTE } from './palette.ts';
import type { JuneauUniforms } from './uniforms.ts';

/** How far the morning has come above the clouds: 0 is alpenglow, 1 clear day. */
const morningAt = ({ sun }: Moment): number => clamp((sun - 0.1) / 0.3);

/** How peachy everything is on the way out of the cloud. */
function peachAt({ phase, sinceBreakthrough, reduced }: Moment): number {
  if (phase !== 'climb' && (phase !== 'cloud' || sinceBreakthrough < -12)) {
    return 0;
  }
  return (1 - smoothstep(0.3, 3.2, sinceBreakthrough)) * (reduced ? 0.4 : 0.8);
}

/** The sun rises just past the right edge of your window. */
function updateSun(uniforms: Uniforms, m: Moment, { azimuthRight }: Framing): void {
  const elevation = (m.wet ? 8 : mix(5.5, 14, morningAt(m))) * MathUtils.DEG2RAD;
  const azimuth = azimuthRight + 12 * MathUtils.DEG2RAD;
  uniforms.uSun.value.set(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth),
  );
  uniforms.uSunVis.value = m.wet ? 0.15 : 0.95;
  uniforms.uSunRadius.value = m.wet ? -1 : 1;
  uniforms.uSunStrength.value = m.wet ? 0.25 : 1;
  uniforms.uStars.value = 0;
  uniforms.uCirrus.value = m.wet ? 0.3 : 0.85;
}

const SNOW_LIT = ['#ffc9ac', '#ffe9d2', '#fffaf0'];
const SNOW_SHADE = ['#8794cf', '#8ba6dc', '#9db9e4'];
const ROCK_LIT = ['#c08078', '#ab9390', '#a0a0a8'];
const ROCK_SHADE = ['#4c5490', '#4f6098', '#58709e'];

const blend = (hexes: Array<string>): ((k: number, into: Vector3) => void) => {
  const colors = hexes.map((hex) => new Vector3(...hexToRgb(hex)));
  return (k, into) => {
    const at = clamp(k) * (colors.length - 1);
    const i = Math.min(Math.floor(at), colors.length - 2);
    const [a, b] = colors.slice(i);
    if (a && b) {
      into.lerpVectors(a, b, at - i);
    }
  };
};

const snowLit = blend(SNOW_LIT);
const snowShade = blend(SNOW_SHADE);
const rockLit = blend(ROCK_LIT);
const rockShade = blend(ROCK_SHADE);

/** How far Rainier has slid across the window: 0 at the breakthrough, 1 on starting down. */
function slideOf({ flown, plan }: Moment): number {
  const start = plan.distanceAt(plan.breakthrough);
  return (flown - start) / (plan.descent - start);
}

function updateRainier(uniforms: JuneauUniforms, m: Moment, framing: Framing): void {
  const k = morningAt(m);
  snowLit(k, uniforms.uSnowLit.value);
  snowShade(k, uniforms.uSnowShade.value);
  rockLit(k, uniforms.uRockLit.value);
  rockShade(k, uniforms.uRockShade.value);
  const slide = slideOf(m);
  const azimuth = mix(framing.azimuthLeft, framing.azimuthRight, mix(0.56, 1.0, slide));
  // gone before the deck breaks up enough to show land
  const air = smoothstep(0.11, 0.31, m.deckOpen);
  uniforms.uRainierAt.value.set(Math.cos(azimuth), Math.sin(azimuth), air);
  uniforms.uRangeAt.value.set(smoothstep(0.26, 0.6, m.deckOpen), 0.12 * slide);
}

/** How strong the burst of light is, as the plane breaks out of the cloud. */
function floodAt({ phase, sinceBreakthrough, reduced }: Moment): number {
  const calm = reduced ? 0.4 : 0.85;
  if (phase === 'cloud') {
    return smoothstep(-3.2, 0, sinceBreakthrough) * 0.35 * calm;
  }
  if (phase !== 'climb') {
    return 0;
  }
  const rise = mix(0.35, 1, smoothstep(0, 1, sinceBreakthrough));
  return rise * (1 - smoothstep(0.7, 3.2, sinceBreakthrough)) * calm;
}

/** Cloud at the window. */
function updateFog(uniforms: Uniforms, m: Moment): void {
  const { phase, alt } = m;
  uniforms.uFlood.value = floodAt(m);
  uniforms.uFloodColor.value.set(1, 0.8, 0.64);
  uniforms.uFogFold.value.set(0.7, 0.72, 0.82);
  const color = uniforms.uFogColor.value;
  if (phase === 'descent') {
    // brighter than white: the soft layer is darkened in the shader
    color.set(1.16, 1.2, 1.12);
  } else if (phase === 'climb') {
    color.set(0.9, 0.82, 0.8);
  } else {
    const up = smoothstep(600, 9000, alt) ** 2;
    color.set(mix(0.64, 0.9, up), mix(0.7, 0.82, up), mix(0.75, 0.8, up));
  }
  uniforms.uFogSun.value = 0.2;
  if (phase === 'cloud') {
    uniforms.uFogSun.value = 0.9 * smoothstep(0.45, 1, m.k);
  }
  if (phase === 'climb') {
    uniforms.uFogSun.value = 0.9;
  }
}

/** The air near the ground, and the light on what stands there. */
function updateGroundLight(uniforms: Uniforms, { wet, height }: Moment): void {
  uniforms.uHazeRange.value = wet ? 560 + height * 5 : 14_000;
  uniforms.uMeshHazeRange.value = wet ? 470 + height * 4 : 9000;
  uniforms.uLit.value = wet ? 0.95 : 0.15;
  if (wet) {
    uniforms.uAmbientUp.value.set(0.84, 0.91, 0.98);
    uniforms.uAmbientDown.value.set(0.44, 0.5, 0.56);
  } else {
    uniforms.uAmbientUp.value.set(0.86, 0.92, 1.0);
    uniforms.uAmbientDown.value.set(0.66, 0.66, 0.68);
  }
}

export function updateAir(uniforms: JuneauUniforms, m: Moment, framing: Framing): void {
  updatePalette(uniforms, PALETTE, { sun: m.sun, wet: m.wet, gold: peachAt(m) });
  updateSun(uniforms, m, framing);
  updateRainier(uniforms, m, framing);
  updateFog(uniforms, m);
  updateGroundLight(uniforms, m);
  uniforms.uTower.value = 0;
}

/** How much direct sun comes into the cabin. */
export function sunlightAt(uniforms: Uniforms, m: Moment): number {
  if (m.phase === 'cloud') {
    return 0.2 * smoothstep(600, 9000, m.alt);
  }
  if (m.wet) {
    return 0.05;
  }
  return clamp((1 - m.cloud) * mix(0.8, 0.95, morningAt(m)) + uniforms.uFlood.value * 0.2);
}
