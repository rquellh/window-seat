/** The light that comes in through the window. */
import { Color, SRGBColorSpace, Vector3 } from 'three';
import { clamp } from '../math.ts';
import type { Daylight } from '../types.ts';
import type { Moment } from './moment.ts';
import type { Uniforms } from './uniforms.ts';

export function createDaylight(): Daylight {
  return {
    sky: new Color(),
    sun: new Color(),
    sunDir: new Vector3(0.4, 0.1, 0.9),
    sunAmt: 0,
  };
}

const FLOOD_LIGHT = new Vector3(1, 0.87, 0.6);

/** Sets all of it but the amount of sun, which is up to the World. */
export function updateDaylight(light: Daylight, uniforms: Uniforms, m: Moment): void {
  const horizon = uniforms.uHorizon.value;
  const below = m.aloft ? uniforms.uCloudMid.value : uniforms.uLandLight.value;
  const sky = new Vector3()
    .addScaledVector(uniforms.uLow.value, 0.34)
    .addScaledVector(uniforms.uMid.value, 0.24)
    .addScaledVector(horizon, 0.16)
    .addScaledVector(below, 0.26)
    .lerp(uniforms.uFogColor.value.clone().multiplyScalar(0.92), m.cloud)
    .lerp(FLOOD_LIGHT, clamp(uniforms.uFlood.value) * 0.7);
  light.sky.setRGB(sky.x, sky.y, sky.z, SRGBColorSpace);

  const sun = uniforms.uGlow.value.clone().lerp(horizon, 0.45);
  light.sun.setRGB(sun.x, sun.y, sun.z, SRGBColorSpace);
  light.sunDir.copy(uniforms.uSunInCabin.value);
}
