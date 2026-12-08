/** Golden hour, sinking to a blue and rose dusk. */
import { swatch } from '../../palette.ts';
import type { Palette } from '../../palette.ts';

const sunKeys = [0.16, 0.42, 0.58, 0.8, 1];
const swatches = [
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
    '#eeae88',
  ),
  swatch(
    'uCloudShade',
    ['#6668ac', '#5f62a6', '#595ca2', '#363b72', '#1c2650'],
    '#7a8288',
    '#8d6aa2',
  ),
  swatch('uLandDark', ['#2e4f58', '#2c4254', '#272f4c', '#202546', '#151e42'], '#37463f'),
  swatch('uLandLight', ['#6f7a62', '#6a6670', '#524e6e', '#3a3a5e', '#39426e'], '#66735f'),
  swatch('uWing', ['#7d9fd6', '#6f88c8', '#6474b8', '#46559e', '#2b3868'], '#8d9aa8'),
];

export const PALETTE: Palette = { sunKeys, swatches };
