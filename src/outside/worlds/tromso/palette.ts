/** Deep blue night: amber and violet under Oslo's snow clouds, then moonlight and green. */
import { swatch } from '../../palette.ts';
import type { Palette } from '../../palette.ts';

/** On coming out of the cloud, in cruise, on the way in, and on landing. The last color of each is the hush at the top of the cloud. */
const sunKeys = [0.1, 0.4, 0.8, 1];
const swatches = [
  swatch('uZenith', ['#060c28', '#070e2c', '#070f2c', '#070e28'], '#0f1738', '#050a24'),
  swatch('uMid', ['#0b1c44', '#0d1c49', '#0d1d46', '#0d1c40'], '#202a55', '#092039'),
  swatch('uLow', ['#0e2850', '#102a56', '#112952', '#12284b'], '#4a4f7c', '#0b2848'),
  swatch('uHorizon', ['#1d4a66', '#244e74', '#274d6e', '#284a64'], '#8d738a', '#1c5064'),
  swatch('uGlow', ['#7fa8c8', '#86a6d2', '#8aa8d0', '#8aa4c8'], '#b88a60', '#74c0bc'),
  swatch('uCloudLit', ['#466c8c', '#5878ac', '#5074a6', '#476492'], '#5a5678', '#4f94a0'),
  swatch('uCloudMid', ['#22406a', '#263d76', '#22386c', '#1e305c'], '#3d4268', '#265a6c'),
  swatch('uCloudShade', ['#0d1a3e', '#0d1638', '#0c1534', '#0c1430'], '#232a50', '#0c2840'),
  swatch('uLandDark', ['#0a1430', '#0a1430', '#0b1632', '#0c1734'], '#151d3c'),
  swatch('uLandLight', ['#7c96c8', '#7c96c8', '#7590c2', '#6a84b4'], '#6c7ba8'),
  swatch('uWing', ['#263c62', '#2b4070', '#283b66', '#26375c'], '#3a4668', '#234c5c'),
];

export const PALETTE: Palette = { sunKeys, swatches };
