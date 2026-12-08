/** Sets what the shaders are told about the sky, the cloud, the light and where the plane is. */
import { MathUtils, Matrix3, Matrix4 } from 'three';
import type { PerspectiveCamera } from 'three';
import { clamp, mix, mod, smoothstep } from '../math.ts';
import type { Framing, PageSize } from './framing.ts';
import { goldAt } from './moment.ts';
import type { Moment } from './moment.ts';
import { updatePalette } from './palette.ts';
import { WORLD_REPEAT } from './uniforms.ts';
import type { Uniforms } from './uniforms.ts';

/** The tall clouds go by as if they were this many times farther off, to stay by the sunset. */
const TOWER_DISTANCE = 3;
/** Meters after which they repeat. */
const TOWER_REPEAT = 16_000;

/** How high the sun is, in degrees. It sinks, but stays in your window. */
export function sunElevation({ wet, sun }: Moment, { elevationTop }: Framing): number {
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

/** Turns the world, as the plane pitches, banks and shakes. */
function updateAttitude(uniforms: Uniforms, m: Moment, world: Matrix4): void {
  const { time, turb } = m;
  const pitch = m.pitch + turb * (0.42 * Math.sin(time * 5.3) + 0.3 * Math.sin(time * 8.7 + 1));
  const bank = m.bank + turb * (0.75 * Math.sin(time * 3.1 + 0.5) + 0.4 * Math.sin(time * 6.1));
  world
    .makeRotationX(-bank * MathUtils.DEG2RAD)
    .multiply(new Matrix4().makeRotationZ(-pitch * MathUtils.DEG2RAD));
  const turn = new Matrix3().setFromMatrix4(world);
  uniforms.uRot.value.copy(turn).transpose();
  uniforms.uSunInCabin.value.copy(uniforms.uSun.value).applyMatrix3(turn);
}

/** The sea of cloud below. */
function updateDeck(uniforms: Uniforms, m: Moment): void {
  if (!m.aloft) {
    return;
  }
  const { alt, above, deckOpen, time, turb } = m;
  const descending = m.phase === 'descent';
  const gap = descending
    ? mix(360, 450, smoothstep(0, 1, above))
    : 70 + 380 * smoothstep(8500, 19_000, alt);
  uniforms.uCameraY.value = 345 + gap + turb * 2 * Math.sin(time * 4.4);
  uniforms.uOpen.value = deckOpen * 0.95;
  uniforms.uTowerShift.value = mod(m.flown / TOWER_DISTANCE, TOWER_REPEAT);
  uniforms.uLightDir.value.copy(uniforms.uSun.value).setY(0.34).normalize();
}

function marshAt({ phase, k }: Moment): number {
  if (phase === 'descent') {
    return smoothstep(0.25, 0.62, k);
  }
  return phase === 'final' || phase === 'rollout' ? 1 : 0;
}

function updateGround(uniforms: Uniforms, m: Moment): void {
  const { wet, flown, height, plan, time, turb } = m;
  uniforms.uHeight.value = height + turb * 0.6 * Math.sin(time * 4.4);
  uniforms.uFlown.value = mod(flown, WORLD_REPEAT);
  uniforms.uSpeed.value = m.speed * (m.reduced ? 0.2 : 1);
  uniforms.uMarsh.value = marshAt(m);
  uniforms.uAtlanta.value = wet ? 1 : 0;
  uniforms.uApronX.value = Math.min(flown, 1e5);
  uniforms.uBridgeX.value = clamp(plan.bridge + 455 - flown, -1e5, 1e5);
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
  const { phase, cloud, alt, time, reduced } = m;
  const descending = phase === 'descent';
  uniforms.uTime.value = reduced ? time * 0.15 : time;
  uniforms.uCloud.value = cloud;
  uniforms.uSoft.value = descending ? smoothstep(0, 0.02, cloud) : 0;
  uniforms.uRain.value = !reduced && alt < 2500 ? m.rain * 0.9 : 0;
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

/** Sets everything but the wing, and turns `world` the way the plane has. */
export function updateAtmosphere(
  uniforms: Uniforms,
  m: Moment,
  framing: Framing,
  world: Matrix4,
): void {
  updatePalette(uniforms, m.sun, m.wet, goldAt(m));
  updateSun(uniforms, m, framing);
  updateAttitude(uniforms, m, world);
  updateGround(uniforms, m);
  updateDeck(uniforms, m);
  updateFog(uniforms, m);
}

/** Tells the shaders where on the picture the sun is. */
export function locateSun(
  uniforms: Uniforms,
  camera: PerspectiveCamera,
  { width, height }: PageSize,
): void {
  const at = uniforms.uSunInCabin.value
    .clone()
    .multiplyScalar(100)
    .add(camera.position)
    .project(camera);
  uniforms.uSunAt.value.set(((at.x * 0.5 + 0.5) * width) / height, at.y * 0.5 + 0.5, 0, 0);
}
