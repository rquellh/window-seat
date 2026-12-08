import { Vector3 } from 'three';
import { clamp } from '../math.ts';
/** The colors of the sky, cloud, land and wing as the sun goes down. */
import { must } from '../must.ts';
import type { Uniforms } from './uniforms.ts';

export type PaletteName =
  | 'uZenith'
  | 'uMid'
  | 'uLow'
  | 'uHorizon'
  | 'uGlow'
  | 'uCloudLit'
  | 'uCloudMid'
  | 'uCloudShade'
  | 'uLandDark'
  | 'uLandLight'
  | 'uWing';

type Rgb = [number, number, number];

/** A color in display (sRGB) values. */
export function hexToRgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export interface Swatch {
  name: PaletteName;
  /** At each of the palette's sunKeys. */
  dry: Array<Vector3>;
  /** Under the clouds before takeoff. */
  wet: Vector3;
  /** In the flood of gold on breaking out of the cloud. */
  gold: Vector3 | null;
}

const vector = (hex: string): Vector3 => new Vector3(...hexToRgb(hex));

/** A color as it changes: at each of the sunKeys, under the clouds, and in the flood of gold. */
export function swatch(name: PaletteName, dry: Array<string>, wet: string, gold?: string): Swatch {
  return { name, dry: dry.map(vector), wet: vector(wet), gold: gold ? vector(gold) : null };
}

/** A flight's colors. */
export interface Palette {
  /** Moments of `FlightState.sun` that have colors of their own, in order; between them the colors blend. */
  sunKeys: Array<number>;
  swatches: Array<Swatch>;
}

/** How a palette stands right now. */
interface Light {
  sun: number;
  wet: boolean;
  /** How strong the flood of gold is. */
  gold: number;
}

/** Sets the colors. */
export function updatePalette(
  uniforms: Uniforms,
  palette: Palette,
  { sun, wet, gold }: Light,
): void {
  const { sunKeys, swatches } = palette;
  const at = clamp(sun, sunKeys[0], sunKeys.at(-1));
  let i = 0;
  while (i < sunKeys.length - 2 && at > must(sunKeys[i + 1])) {
    i++;
  }
  const k = (at - must(sunKeys[i])) / (must(sunKeys[i + 1]) - must(sunKeys[i]));
  for (const { name, dry, wet: wetColor, gold: goldColor } of swatches) {
    const color = uniforms[name].value;
    if (wet) {
      color.copy(wetColor);
    } else {
      color.lerpVectors(must(dry[i]), must(dry[i + 1]), k);
    }
    if (goldColor) {
      color.lerp(goldColor, gold * (name === 'uZenith' ? 0.7 : 0.85));
    }
  }
}
