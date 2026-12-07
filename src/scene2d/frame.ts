/** What the parts of the picture share. */
import { mix, smoothstep } from '../math.ts';
import type { FrameInfo, SceneState } from '../types.ts';
import type { Art, Scatter } from './art.ts';
import type { AtlantaStrips } from './atlanta.ts';
import type { CabinArt } from './cabin-art.ts';
import type { Context } from './canvas.ts';
import type { Palette, Rgb } from './color.ts';
import { RAIN, blend, paletteAt } from './color.ts';
import type { Layers } from './layers.ts';
import type { Layout } from './layout.ts';
import type { SavannahStrips } from './savannah.ts';

/** Everything painted ahead, and the canvas to draw it on. */
export interface Stage {
  ctx: Context;
  layout: Layout;
  art: Art;
  scatter: Scatter;
  grain: CanvasPattern;
  layers: Layers;
  cabin: CabinArt;
  atlanta: AtlantaStrips;
  savannah: SavannahStrips;
}

/** What builds up from frame to frame. */
export interface Motion {
  /** How far the clouds have gone by. */
  air: number;
  /** How far the land has gone by, seen from high up. */
  land: number;
  /** How far the airfield has gone by. */
  field: number;
  /** How far the rain has streamed along the window. */
  rain: number;
  /** How the drink tilts in the glass. */
  slosh: number;
  /** A bump, dying away from 1. */
  jolt: number;
  /** How bright the seat belt sign is. */
  belt: number;
}

export type FrameTiming = Omit<FrameInfo, 'song'>;

/** The flight jumped here. */
export function jumpTo(s: SceneState): Motion {
  let field = s.t * 2.1;
  if (s.phase === 'boarding') {
    field = 0;
  }
  if (s.phase === 'taxi') {
    field = s.k * 0.9;
  }
  return {
    air: s.t * 0.06 + 2,
    land: s.t * 0.03,
    field,
    rain: s.t * 0.02,
    slosh: 0,
    jolt: 0,
    belt: s.belt ? 1 : 0,
  };
}

/** Moves on by a frame. */
export function advance(motion: Motion, s: SceneState, { time, dt, reduced }: FrameTiming): void {
  const low = 1 / (1 + s.alt / 260);
  const overMarsh = s.phase === 'final' || (s.phase === 'descent' && s.k > 0.4);
  const turb = reduced ? 0 : s.turb;
  motion.air += dt * 0.075 * s.speed * (reduced ? 0.7 : 1);
  motion.field += dt * s.speed * mix(2.5, reduced ? 7.5 : 15, low);
  motion.land += dt * s.speed * (overMarsh ? mix(0.42, 0.3, smoothstep(0, 1, s.k)) : 0.19);
  motion.rain += dt * s.speed ** 2 * 3.2;
  motion.jolt *= Math.exp(-dt * 3.2);
  motion.belt += (Number(s.belt) - motion.belt) * Math.min(1, dt * 5);
  const sway =
    (Math.sin(time * 6.1) + Math.sin(time * 9.7)) * 0.05 * turb +
    (reduced ? 0 : Math.sin(time * 0.9) * 0.004);
  motion.slosh += (sway - motion.slosh) * Math.min(1, dt * 8);
}

/** The light coming in at the window. */
export interface WindowLight {
  color: Rgb;
  bright: number;
}

/** One moment, worked out for drawing. */
export interface Frame {
  s: SceneState;
  time: number;
  reduced: boolean;
  motion: Motion;
  /** 0 with reduced motion. */
  turb: number;
  shakeX: number;
  shakeY: number;
  palette: Palette;
  /** Before the breakthrough: in the rain or in cloud. */
  inRain: boolean;
  /** How bright it is getting in the cloud, just before the breakthrough. */
  dawn: number;
  /** Seconds since the breakthrough; negative before it, large once it is long past. */
  sinceBreak: number;
  /** The flare of sunlight at the breakthrough. */
  bloom: number;
  light: WindowLight;
  /** The sun, from the point on the horizon straight out from your window. */
  sunX: number;
  sunY: number;
  /** The horizon straight out from your window, on the page. */
  horizonY: number;
  /** Radians. */
  tilt: number;
  /** How far down the view goes, from the horizon. */
  bottom: number;
}

const RAINY_PHASES = new Set(['boarding', 'taxi', 'roll', 'cloud']);
/** The light inside the top of a cloud. */
const CLOUD_LIGHT = '#f2dcb4';

type Weather = Pick<Frame, 's' | 'palette' | 'inRain' | 'dawn' | 'sinceBreak'>;

function windowLight({ s, palette, inRain, dawn, sinceBreak }: Weather): WindowLight {
  if (inRain) {
    const bright = mix(0.34, 0.75, dawn) * (s.phase === 'roll' ? 0.9 : 1);
    return { color: blend(RAIN.cast, CLOUD_LIGHT, dawn), bright };
  }
  const out = s.phase === 'climb' ? smoothstep(0, 1.5, sinceBreak) : 1;
  const dusk = (1 - smoothstep(0.5, 1, s.sun)) * 0.72 + 0.28;
  return { color: blend(CLOUD_LIGHT, palette.cast, out), bright: mix(0.64, dusk, out) };
}

function secondsSinceBreak(s: SceneState, inRain: boolean): number {
  if (s.phase === 'climb' || s.above >= 1) {
    return s.sky;
  }
  return inRain ? -1 : 99;
}

function bloomAt(sinceBreak: number, reduced: boolean): number {
  if (sinceBreak < 0) {
    return 0;
  }
  const flare = smoothstep(0.1, 1.5, sinceBreak) * (1 - smoothstep(1.5, 5.5, sinceBreak));
  return flare * (reduced ? 0.35 : 1);
}

/** How much the wheels on the runway shake the view. */
function rumbleAt(s: SceneState): number {
  const rolling = s.phase === 'rollout' || (s.phase === 'roll' && s.alt <= 0);
  return rolling ? s.speed : 0;
}

export function makeFrame(
  s: SceneState,
  { time, reduced }: FrameTiming,
  motion: Motion,
  { unit, cy }: Layout,
): Frame {
  const moving = reduced ? 0 : 1;
  const turb = s.turb * moving;
  const shakeX = Math.sin(time * 11.3) * 0.5 + Math.sin(time * 17.1) * 0.3;
  const shakeY =
    Math.sin(time * 9.2) * 0.5 + Math.sin(time * 14.6) * 0.35 + Math.sin(time * 5.3) * 0.4;
  const bounce = shakeY * turb * 0.008 + motion.jolt * Math.sin(time * 30) * 0.012 * moving;
  const rumble = Math.sin(time * 41) * rumbleAt(s) * moving * unit * 0.0035;
  const inRain = RAINY_PHASES.has(s.phase);
  const sinceBreak = secondsSinceBreak(s, inRain);
  const palette = paletteAt(s.sun);
  const dawn = s.phase === 'cloud' ? smoothstep(0.3, 1, s.k) : 0;
  return {
    s,
    time,
    reduced,
    motion,
    turb,
    shakeX,
    shakeY,
    palette,
    inRain,
    dawn,
    sinceBreak,
    bloom: bloomAt(sinceBreak, reduced),
    light: windowLight({ s, palette, inRain, dawn, sinceBreak }),
    sunX: unit * 0.145,
    sunY: -unit * (0.225 - 0.335 * s.sun),
    horizonY: cy + unit * (0.07 - s.bank * 0.0135 + bounce) + rumble,
    tilt: (-(s.pitch * 0.8 + shakeX * turb * 0.35) * Math.PI) / 180,
    bottom: Math.min(unit * 0.8, unit * (0.46 + s.bank * 0.0135) + unit * 0.14),
  };
}
