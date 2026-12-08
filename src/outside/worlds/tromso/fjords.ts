/** Where the fjords lie between the mountains, over a map that repeats. The shaders and the village lights agree on it. */
import { mod } from '../../../math.ts';
import { must } from '../../../must.ts';
import { WORLD_REPEAT } from '../../uniforms.ts';

const TURN = (Math.PI * 2) / WORLD_REPEAT;

/** A channel of water: it runs along one axis, swaying on the other. All in meters, but for the waves. */
interface Fjord {
  along: 'x' | 'z';
  middle: number;
  sway: number;
  /** How many times it sways over the map. */
  waves: number;
  phase: number;
  width: number;
}

const FJORDS: Array<Fjord> = [
  { along: 'x', middle: 12_200, sway: 1500, waves: 2, phase: 0.6, width: 900 },
  { along: 'x', middle: 20_500, sway: 1900, waves: 1, phase: 2.2, width: 650 },
  { along: 'x', middle: 3600, sway: 1300, waves: 2, phase: 4.1, width: 600 },
  { along: 'z', middle: 5200, sway: 1900, waves: 1, phase: 1.1, width: 430 },
  { along: 'z', middle: 16_400, sway: 2300, waves: 1, phase: 3.9, width: 520 },
];

const middleAt = ({ middle, sway, waves, phase }: Fjord, at: number): number =>
  middle +
  sway * Math.sin(at * TURN * waves + phase) +
  sway * 0.28 * Math.sin(at * TURN * (waves * 3 + 1) + phase * 2);

const glsl = (value: number): string => value.toFixed(6);

/** GLSL: meters from the nearest shore, below 0 on the water. */
export const FJORD_DISTANCE = /* glsl */ `
float fjord(float at, float across, float middle, float sway, float waves, float phase, float width) {
  float m = middle
    + sway * sin(at * ${glsl(TURN)} * waves + phase)
    + sway * 0.28 * sin(at * ${glsl(TURN)} * (waves * 3.0 + 1.0) + phase * 2.0);
  float d = abs(mod(across - m + ${glsl(WORLD_REPEAT / 2)}, ${glsl(WORLD_REPEAT)}) - ${glsl(WORLD_REPEAT / 2)});
  return d - width;
}

float fjordDistance(vec2 p) {
  float d = 1e5;
${FJORDS.map(({ along, middle, sway, waves, phase, width }) => {
  const [at, across] = along === 'x' ? ['p.x', 'p.y'] : ['p.y', 'p.x'];
  const numbers = [middle, sway, waves, phase, width].map(glsl).join(', ');
  return `  d = min(d, fjord(${at}, ${across}, ${numbers}));`;
}).join('\n')}
  return d;
}
`;

/** A spot on a shore, as [along the route, out]. */
export function shoreSpot(random: () => number): [x: number, z: number] {
  const fjord = must(FJORDS[Math.floor(random() * FJORDS.length)]);
  const at = random() * WORLD_REPEAT;
  const side = random() < 0.5 ? -1 : 1;
  const across = mod(middleAt(fjord, at) + side * (fjord.width + 60), WORLD_REPEAT);
  return fjord.along === 'x' ? [at, across] : [across, at];
}
