import { clamp, mix } from '../math.ts';
/** Colors, and how they change as the sun sinks. */
import { must } from '../must.ts';

export type Rgb = readonly [number, number, number];
/** A color as '#rrggbb' or as three numbers up to 255. */
export type Paint = string | Rgb;

const parsed = new Map<string, Rgb>();

function parseHex(hex: string): Rgb {
  let color = parsed.get(hex);
  if (!color) {
    const channel = (at: number): number => Number.parseInt(hex.slice(at, at + 2), 16);
    color = [channel(1), channel(3), channel(5)];
    parsed.set(hex, color);
  }
  return color;
}

export function toRgb(paint: Paint): Rgb {
  return typeof paint === 'string' ? parseHex(paint) : paint;
}

export function blend(from: Paint, to: Paint, k: number): Rgb {
  const a = toRgb(from);
  const b = toRgb(to);
  return [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)];
}

/** The color as a canvas takes it. */
export function css(paint: Paint, alpha = 1): string {
  const [r, g, b] = toRgb(paint);
  // A tiny number would be written with an exponent.
  const a = alpha < 0.0005 ? 0 : Math.min(1, alpha);
  return `rgba(${Math.trunc(r)},${Math.trunc(g)},${Math.trunc(b)},${a.toFixed(4)})`;
}

/** How far down the sun is at each column of the color script. */
const SUN_KEYS = [0.06, 0.2, 0.37, 0.55, 0.8, 1];

const SCRIPT = {
  // The sky, from the top down.
  zenith: ['#174f98', '#1f4f95', '#254d8e', '#233c78', '#132452', '#0a1533'],
  upper: ['#4287c2', '#4f7fb6', '#5572ac', '#4b5794', '#2b3873', '#18284f'],
  middle: ['#9cc4d3', '#a7b9c6', '#a694b4', '#9272a0', '#5f5089', '#33426f'],
  lower: ['#f8d9a2', '#fbc793', '#eda88f', '#df8186', '#a65e82', '#5f5d87'],
  glow: ['#ffc468', '#ffb05f', '#ff9d66', '#ff8560', '#e6786a', '#a97883'],
  horizon: ['#ffab48', '#ff9a45', '#ff9152', '#ff9457', '#ffa163', '#eaa27c'],
  // Clouds and land, from sunlit to deep shadow.
  lit: ['#ffedc0', '#ffdda6', '#ffc290', '#ffa98f', '#d9808c', '#7f7496'],
  mid: ['#fbbd8e', '#f4a88a', '#dc9498', '#bd7897', '#7a5f90', '#465381'],
  shadow: ['#8a8fc4', '#7f82ba', '#7375ac', '#5c609c', '#3f4a82', '#283762'],
  deep: ['#6f83b9', '#6271ab', '#4f5d9a', '#3f4c86', '#2a376b', '#182448'],
  haze: ['#ffd08a', '#ffbd7c', '#fba987', '#f19080', '#c97881', '#8f7690'],
  sun: ['#fff3cf', '#ffe9b5', '#ffd28c', '#ffae6a', '#ff8f5e', '#e8927c'],
  /** What the window throws into the cabin. */
  cast: ['#ffc98a', '#ffb877', '#ff9868', '#f58074', '#a06a92', '#586aa4'],
} satisfies Record<string, Array<string>>;

export type Palette = Record<keyof typeof SCRIPT, Rgb>;

export function paletteAt(sun: number): Palette {
  let i = 0;
  while (i < SUN_KEYS.length - 2 && sun > must(SUN_KEYS[i + 1])) {
    i++;
  }
  const k = clamp((sun - must(SUN_KEYS[i])) / (must(SUN_KEYS[i + 1]) - must(SUN_KEYS[i])));
  const at = (colors: Array<string>): Rgb => blend(must(colors[i]), must(colors[i + 1]), k);
  return {
    zenith: at(SCRIPT.zenith),
    upper: at(SCRIPT.upper),
    middle: at(SCRIPT.middle),
    lower: at(SCRIPT.lower),
    glow: at(SCRIPT.glow),
    horizon: at(SCRIPT.horizon),
    lit: at(SCRIPT.lit),
    mid: at(SCRIPT.mid),
    shadow: at(SCRIPT.shadow),
    deep: at(SCRIPT.deep),
    haze: at(SCRIPT.haze),
    sun: at(SCRIPT.sun),
    cast: at(SCRIPT.cast),
  };
}

/** The sky under the rain clouds, and the light it throws into the cabin. */
export const RAIN = {
  zenith: '#566069',
  upper: '#6f767b',
  middle: '#8f8f8a',
  lower: '#b3a58d',
  glow: '#dfb87c',
  horizon: '#f2c27c',
  cast: '#b59c80',
};
