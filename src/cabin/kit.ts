/** What the cabin is built from: the shared light, and the materials it falls on. */
import {
  AddEquation,
  Color,
  CustomBlending,
  DataTexture,
  DoubleSide,
  FrontSide,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Scene,
  ShaderMaterial,
  Vector2,
  Vector3,
} from 'three';
import type { IUniform, Side, Texture } from 'three';
import { createRandom } from './canvas.ts';
import type { Random } from './canvas.ts';
import { COMMON, surfaceFragment, VERTEX } from './glsl.ts';
import type { SurfaceLook } from './glsl.ts';
import { paintBrushwork, paintFabric, paintSpeckle } from './textures.ts';

/** The light and motion that every material shares. */
function createUniforms(random: Random) {
  return {
    uSky: { value: new Color(0.4, 0.4, 0.4) },
    uSun: { value: new Color(0, 0, 0) },
    /** Toward the sun. */
    uDir: { value: new Vector3(0.6, 0.4, 0.7) },
    /** Height of the shade's bottom edge, and how open it is. */
    uShade: { value: 9 },
    uOpen: { value: 1 },
    uAmb: { value: new Color(0.1, 0.08, 0.06) },
    uLamp: { value: new Color(0.3, 0.2, 0.1) },
    /** The size of the picture, in pixels. */
    uRes: { value: new Vector2(1, 1) },
    uTime: { value: 0 },
    uBrush: { value: paintBrushwork(random) },
    /** Where the drink stands. */
    uGlass: { value: new Vector3() },
    /** How the drink tilts. */
    uSlosh: { value: new Vector2() },
    /** How lit the seat belt sign is. */
    uBelt: { value: 0 },
  };
}

export interface SurfaceOptions extends SurfaceLook {
  color: string;
  map?: Texture;
  /** A pattern that tiles over the surface. */
  detail?: Texture;
  side?: Side;
}

export interface OverlayOptions {
  /** GLSL for the body of `main`, and for what goes before it. */
  main: string;
  declare?: string;
  vertex?: string;
  uniforms?: Record<string, IUniform>;
  /** Whether it only adds light. */
  glow?: boolean;
  side?: Side;
}

export interface Kit {
  scene: Scene;
  random: Random;
  uniforms: ReturnType<typeof createUniforms>;
  /** Patterns for `detail`. */
  speckle: Texture;
  fabric: Texture;
  /** A material for something solid. */
  surface(options: SurfaceOptions): ShaderMaterial;
  /** A see-through material: glass, rain, glows. */
  overlay(options: OverlayOptions): ShaderMaterial;
}

function plainTexture(level: number): DataTexture {
  const texture = new DataTexture(new Uint8Array([level, level, level, 255]), 1, 1);
  texture.needsUpdate = true;
  return texture;
}

export function createKit(): Kit {
  // The order things are painted in decides which random numbers each one gets.
  const random = createRandom(77);
  const uniforms = createUniforms(random);
  const white = plainTexture(255);
  const grey = plainTexture(128);

  function surface(options: SurfaceOptions): ShaderMaterial {
    const { color, map = white, detail = grey, side = FrontSide, ...look } = options;
    return new ShaderMaterial({
      uniforms: {
        ...uniforms,
        uCol: { value: new Color(color) },
        uMap: { value: map },
        uDet: { value: detail },
      },
      side,
      vertexShader: VERTEX,
      fragmentShader: surfaceFragment(look),
    });
  }

  function overlay(options: OverlayOptions): ShaderMaterial {
    const { main, declare = '', vertex = VERTEX, glow = false, side = DoubleSide } = options;
    return new ShaderMaterial({
      uniforms: { ...uniforms, ...options.uniforms },
      transparent: true,
      depthWrite: false,
      side,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: glow ? OneFactor : OneMinusSrcAlphaFactor,
      vertexShader: vertex,
      fragmentShader: `${COMMON}\n${declare}\nvoid main() {\n${main}\n}`,
    });
  }

  const speckle = paintSpeckle(random);
  const fabric = paintFabric(random);
  return { scene: new Scene(), random, uniforms, speckle, fabric, surface, overlay };
}
