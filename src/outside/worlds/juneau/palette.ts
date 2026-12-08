/** A silver dawn, then alpenglow, then a clear morning. */
import { swatch } from '../../palette.ts';
import type { Palette } from '../../palette.ts';

const sunKeys = [0.1, 0.2, 0.3, 0.4];
const swatches = [
  swatch('uZenith', ['#2f66bd', '#2f72c6', '#317ac9', '#3a82cb'], '#6f8398', '#8fa6d8'),
  swatch('uMid', ['#8aaae2', '#86b6e8', '#8ac2ec', '#94c8ec'], '#93a5b5', '#eec5c0'),
  swatch('uLow', ['#fbcfc6', '#fbdccb', '#ecebe6', '#d9eaf2'], '#b9c6cd', '#ffd9bf'),
  swatch('uHorizon', ['#ffb79e', '#ffcda6', '#f8e8d2', '#f2eee4'], '#cfd8da', '#ffc9a0'),
  swatch('uGlow', ['#ffe0b8', '#ffeecb', '#fff5de', '#fffaf0'], '#b9c6cc', '#fff0d4'),
  swatch('uCloudLit', ['#ffeade', '#fff4ea', '#fffaf4', '#ffffff'], '#c9d2d8', '#fff0e2'),
  swatch('uCloudMid', ['#d8b6cb', '#cfc3dd', '#c8d1e8', '#c8d8ec'], '#9aa8b4', '#e6bcb9'),
  swatch('uCloudShade', ['#7d88c4', '#7d95cf', '#86a3d4', '#8cacd8'], '#74838f', '#a79cc8'),
  swatch('uLandDark', ['#15343a', '#123438', '#0f3032', '#0f312e'], '#22373a'),
  swatch('uLandLight', ['#4a6a5c', '#4c6f58', '#507850', '#567f4e'], '#53685f'),
  swatch('uWing', ['#93abd8', '#9fb9e0', '#abc4e4', '#b4cae6'], '#8c9cac'),
];

export const PALETTE: Palette = { sunKeys, swatches };
