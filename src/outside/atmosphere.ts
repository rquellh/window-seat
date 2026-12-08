/** What the shaders are told that is the same in every World: how the plane moves, and the cloud it meets. */
import { MathUtils, Matrix3, Matrix4 } from 'three';
import type { PerspectiveCamera } from 'three';
import { mod, smoothstep } from '../math.ts';
import type { PageSize } from './framing.ts';
import type { Moment } from './moment.ts';
import { WORLD_REPEAT } from './uniforms.ts';
import type { Uniforms } from './uniforms.ts';

/** The tall clouds go by as if they were this many times farther off, to stay by the sunset. */
const TOWER_DISTANCE = 3;
/** Meters after which they repeat. */
const TOWER_REPEAT = 16_000;

/** What a World may change, back to normal. */
function reset(uniforms: Uniforms): void {
  uniforms.uFogFold.value.set(0.72, 0.62, 0.74);
  uniforms.uFloodColor.value.set(1, 0.67, 0.3);
  uniforms.uCloudAmount.value = 1;
  uniforms.uTower.value = 1;
}

/** The sea of cloud below. */
function updateDeck(uniforms: Uniforms, m: Moment): void {
  if (!m.aloft) {
    return;
  }
  const { aboveClouds, deckOpen, time, turb } = m;
  uniforms.uCameraY.value = 345 + aboveClouds + turb * 2 * Math.sin(time * 4.4);
  uniforms.uOpen.value = deckOpen * 0.95;
  uniforms.uTowerShift.value = mod(m.flown / TOWER_DISTANCE, TOWER_REPEAT);
}

/** Sets everything that follows from the flight alone. Comes before the World's own update. */
export function updateFlight(uniforms: Uniforms, m: Moment): void {
  const { cloud, flown, height, time, turb, reduced } = m;
  reset(uniforms);
  updateDeck(uniforms, m);
  uniforms.uTime.value = reduced ? time * 0.15 : time;
  uniforms.uHeight.value = height + turb * 0.6 * Math.sin(time * 4.4);
  uniforms.uFlown.value = mod(flown, WORLD_REPEAT);
  uniforms.uSpeed.value = m.speed * (reduced ? 0.2 : 1);
  uniforms.uCloud.value = cloud;
  uniforms.uSoft.value = m.phase === 'descent' ? smoothstep(0, 0.02, cloud) : 0;
  uniforms.uRain.value = !reduced && m.alt < 2500 ? m.rain * 0.9 : 0;
}

/** Turns `world`, as the plane pitches, banks and shakes, and the sun with it. Comes after the World has placed the sun. */
export function updateAttitude(uniforms: Uniforms, m: Moment, world: Matrix4): void {
  const { time, turb } = m;
  const pitch = m.pitch + turb * (0.42 * Math.sin(time * 5.3) + 0.3 * Math.sin(time * 8.7 + 1));
  const bank = m.bank + turb * (0.75 * Math.sin(time * 3.1 + 0.5) + 0.4 * Math.sin(time * 6.1));
  world
    .makeRotationX(-bank * MathUtils.DEG2RAD)
    .multiply(new Matrix4().makeRotationZ(-pitch * MathUtils.DEG2RAD));
  const turn = new Matrix3().setFromMatrix4(world);
  uniforms.uRot.value.copy(turn).transpose();
  uniforms.uLightDir.value.copy(uniforms.uSun.value).setY(0.34).normalize();
  uniforms.uSunInCabin.value.copy(uniforms.uSun.value).applyMatrix3(turn);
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
