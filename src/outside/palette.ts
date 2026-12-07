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

interface Swatch {
  name: PaletteName;
  /** At each of SUN_KEYS. */
  dry: Array<Vector3>;
  /** Under the rain clouds at Atlanta. */
  wet: Vector3;
  /** In the flood of gold on breaking out of the cloud. */
  gold: Vector3 | null;
}

const vector = (hex: string): Vector3 => new Vector3(...hexToRgb(hex));

function swatch(name: PaletteName, dry: Array<string>, wet: string, gold?: string): Swatch {
  return { name, dry: dry.map(vector), wet: vector(wet), gold: gold ? vector(gold) : null };
}

const SUN_KEYS = [0.16, 0.42, 0.58, 0.8, 1];
const SWATCHES = [
  swatch('uZenith', ['#3579bd', '#4169ae', '#3a4f98', '#2c3a80', '#1a2a5e'], '#6b7b88', '#d98f4a'),
  swatch('uMid', ['#86b9d8', '#939cc8', '#8a70b4', '#6a52a2', '#454c94'], '#939a9e', '#f7b860'),
  swatch('uLow', ['#fbe0a0', '#fbbf98', '#ee949c', '#c76a96', '#a5729e'], '#cdb88f', '#ffd678'),
  swatch('uHorizon', ['#ffc258', '#ff9f5e', '#ff8f66', '#f98a68', '#f09a86'], '#f6c672', '#ffbe4e'),
  swatch('uGlow', ['#ffe7a0', '#ffd28a', '#ffb676', '#d87a60', '#7a4a50'], '#a8854e', '#ffe9a0'),
  swatch(
    'uCloudLit',
    ['#fff2d4', '#ffdcbc', '#ffc2aa', '#c489aa', '#6c6690'],
    '#c8c4b8',
    '#ffeab8',
  ),
  swatch(
    'uCloudMid',
    ['#d2a5b4', '#bf93b4', '#b088c0', '#6a5a98', '#3a4070'],
    '#a0a4a6',
    '#f2b98c',
  ),
  swatch(
    'uCloudShade',
    ['#6668ac', '#5f62a6', '#595ca2', '#363b72', '#1c2650'],
    '#7a8288',
    '#a97fa6',
  ),
  swatch('uLandDark', ['#2e4f58', '#2c4254', '#272f4c', '#202546', '#151e42'], '#37463f'),
  swatch('uLandLight', ['#6f7a62', '#6a6670', '#524e6e', '#3a3a5e', '#39426e'], '#66735f'),
  swatch('uWing', ['#7d9fd6', '#6f88c8', '#6474b8', '#46559e', '#2b3868'], '#8d9aa8'),
];

/** Sets the palette. `gold` is how strong the flood of gold is. */
export function updatePalette(uniforms: Uniforms, sun: number, wet: boolean, gold: number): void {
  const at = clamp(sun, SUN_KEYS[0], SUN_KEYS.at(-1));
  let i = 0;
  while (i < SUN_KEYS.length - 2 && at > must(SUN_KEYS[i + 1])) {
    i++;
  }
  const k = (at - must(SUN_KEYS[i])) / (must(SUN_KEYS[i + 1]) - must(SUN_KEYS[i]));
  for (const { name, dry, wet: wetColor, gold: goldColor } of SWATCHES) {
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
