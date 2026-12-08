/** What the shaders are told. Almost all of them share this one set. */
import { Matrix3, Vector2, Vector3, Vector4 } from 'three';
import type { IUniform, Texture } from 'three';

/** How far out the wingtip is. */
export const WINGTIP_Z = 11.4;
/** Meters after which the land repeats. */
export const WORLD_REPEAT = 24_000;

function uniform<T>(value: T): IUniform<T> {
  return { value };
}

const color = (): IUniform<Vector3> => uniform(new Vector3());
const vector = (x = 0, y = 0, z = 0): IUniform<Vector3> => uniform(new Vector3(x, y, z));
const texture = (): IUniform<Texture | null> => uniform<Texture | null>(null);

function paletteUniforms() {
  return {
    uZenith: color(),
    uMid: color(),
    uLow: color(),
    uHorizon: color(),
    uGlow: color(),
    uCloudLit: color(),
    uCloudMid: color(),
    uCloudShade: color(),
    uLandDark: color(),
    uLandLight: color(),
    uWing: color(),
  };
}

/** The sky, and cloud in front of the window. */
function skyUniforms() {
  return {
    /** Toward the sun, in the world. */
    uSun: vector(0.4, 0.1, 0.9),
    /** Toward the sun, as the cabin sees it. */
    uSunInCabin: vector(0, 0, 1),
    /** Where the sun is on the picture; 1 is the picture's height. */
    uSunAt: uniform(new Vector4()),
    uSunVis: uniform(1),
    /** Degrees; below 0 hides it. */
    uSunRadius: uniform(1.05),
    uSunStrength: uniform(1),
    uStars: uniform(0),
    uCirrus: uniform(1),
    uFogColor: vector(0.6, 0.62, 0.64),
    uFloodColor: vector(1, 0.67, 0.3),
    uCloud: uniform(0),
    uFlood: uniform(0),
    /** 1 is a soft layer, which hides everything only at its thickest. */
    uSoft: uniform(0),
    uFogSun: uniform(0),
    uRain: uniform(0),
  };
}

/** The sea of cloud. */
function deckUniforms() {
  return {
    uCameraY: uniform(600),
    /** How broken up it is. */
    uOpen: uniform(0),
    uCloudAmount: uniform(1),
    /** The tall clouds far off. */
    uTower: uniform(1),
    /** How far they have moved, in meters. */
    uTowerShift: uniform(0),
    uSteps: uniform(64),
    uVolume: texture(),
    uWeather: texture(),
    uLightDir: vector(0, 1, 0),
  };
}

/** The ground, and what stands on it. An X is meters ahead of you. */
function groundUniforms() {
  return {
    /** Meters flown, up to WORLD_REPEAT. */
    uFlown: uniform(0),
    uHeight: uniform(100),
    uSpeed: uniform(0),
    uMarsh: uniform(0),
    /** 1 at Atlanta, 0 on the way into Savannah. */
    uAtlanta: uniform(1),
    /** Meters flown from the gate. */
    uApronX: uniform(0),
    uBridgeX: uniform(1e5),
    uRunwayX: uniform(1e5),
    uTerminalX: uniform(1e5),
    uHazeRange: uniform(900),
    uMeshHazeRange: uniform(1000),
    uReflection: texture(),
    /** 1 while drawing reflections. */
    uMirror: uniform(0),
    /** How brightly windows and lamps glow. */
    uLit: uniform(1),
    uAmbientUp: vector(1, 1, 1),
    uAmbientDown: vector(0.5, 0.5, 0.5),
  };
}

function wingUniforms() {
  return {
    uFlex: uniform(0),
    uTipZ: uniform(WINGTIP_Z),
    /** Where the navigation light is. */
    uNav: vector(),
    uNavLight: uniform(1),
  };
}

/** The camera, and drawing one frame. */
function frameUniforms() {
  return {
    uTime: uniform(0),
    uFrame: uniform(0),
    uDpr: uniform(2),
    uResolution: uniform(new Vector2(1, 1)),
    uNoise: texture(),
    uRight: vector(),
    uUp: vector(),
    uForward: vector(),
    uTangents: uniform(new Vector4()),
    /** The angle one pixel covers. */
    uFootprint: uniform(0.001),
    /** From the cabin to the world, now and, the other way around, a frame ago. */
    uRot: uniform(new Matrix3()),
    uPrevious: uniform(new Matrix3()),
    uJitter: uniform(new Vector2()),
    uCurrent: texture(),
    uHistory: texture(),
    uPixel: uniform(new Vector2()),
    /** Meters moved since the last frame. */
    uMove: vector(),
    uBlend: uniform(1),
    uClip: uniform(1),
    uYourWindow: uniform(new Vector4()),
    uNextWindow: uniform(new Vector4()),
    uPicture: texture(),
  };
}

export function createUniforms() {
  return {
    ...paletteUniforms(),
    ...skyUniforms(),
    ...deckUniforms(),
    ...groundUniforms(),
    ...wingUniforms(),
    ...frameUniforms(),
  };
}

export type Uniforms = ReturnType<typeof createUniforms>;
