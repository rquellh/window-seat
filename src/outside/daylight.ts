/** The light that comes in through the window. */
import { Color, SRGBColorSpace, Vector3 } from 'three';
import { clamp, mix, smoothstep } from '../math.ts';
import type { Daylight } from '../types.ts';
import { sunElevation } from './atmosphere.ts';
import type { Framing } from './framing.ts';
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

function sunAmount(uniforms: Uniforms, m: Moment, framing: Framing): number {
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

const FLOOD_LIGHT = new Vector3(1, 0.87, 0.6);

export function updateDaylight(
  light: Daylight,
  uniforms: Uniforms,
  m: Moment,
  framing: Framing,
): void {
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
  light.sunAmt = sunAmount(uniforms, m, framing);
}
