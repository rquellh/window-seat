/** Painting on canvases, for textures. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

export type Random = () => number;

/** Random numbers from 0 to 1, the same ones every time for a seed. */
export function createRandom(seed: number): Random {
  let state = seed;
  return () => {
    state = (state * 16_807 + 11) % 2_147_483_647;
    return state / 2_147_483_647;
  };
}

/** A new canvas, as the context that paints on it. */
export function createCanvas(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('This browser cannot paint on a canvas.');
  }
  return context;
}

/** A texture of amounts rather than colors. */
export function dataTexture(g: CanvasRenderingContext2D): CanvasTexture {
  const texture = new CanvasTexture(g.canvas);
  texture.anisotropy = 8;
  return texture;
}

/** A texture of amounts that repeats. */
export function tilingTexture(g: CanvasRenderingContext2D): CanvasTexture {
  const texture = dataTexture(g);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  return texture;
}

export function colorTexture(g: CanvasRenderingContext2D): CanvasTexture {
  const texture = dataTexture(g);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** Fills in a gradient's colors, each with its place from 0 to 1. */
export function withStops(
  gradient: CanvasGradient,
  stops: ReadonlyArray<readonly [place: number, color: string]>,
): CanvasGradient {
  for (const [place, color] of stops) {
    gradient.addColorStop(place, color);
  }
  return gradient;
}
