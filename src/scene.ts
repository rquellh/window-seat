/** The picture: the world outside, then the cabin in front of it. */
import { NoToneMapping, SRGBColorSpace, WebGLRenderer } from 'three';
import { createCabin } from './cabin/index.ts';
import { createOutside } from './outside/index.ts';
import { createScene2d } from './scene2d/index.ts';
import type { Scene } from './types.ts';
import { createView } from './view.ts';

function createScene3d(canvas: HTMLCanvasElement): Scene {
  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = NoToneMapping;
  renderer.autoClear = false;
  const view = createView();
  const outside = createOutside(renderer, view);
  const cabin = createCabin(renderer, view);
  return {
    picture: '3d',
    resize(w, h, dpr) {
      renderer.setPixelRatio(Math.min(2, dpr));
      renderer.setSize(w, h, false);
      view.resize(w, h);
      outside.resize(w, h, dpr);
      cabin.resize(w, h);
    },
    draw(s, info) {
      outside.prerender(s, info);
      cabin.update(s, {
        ...info,
        light: outside.light(),
        mood: outside.mood(),
        outside: outside.texture(),
      });
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(outside.scene, view.camera);
      renderer.clearDepth();
      renderer.render(cabin.scene, view.camera);
    },
    event: (name) => cabin.event(name),
    seek() {
      outside.seek();
      cabin.seek();
    },
    shadeRect: () => view.rect(),
    card: () => cabin.card(),
  };
}

/** In 3D, or painted in 2D in a browser without WebGL. */
export function createScene(canvas: HTMLCanvasElement): Scene {
  try {
    return createScene3d(canvas);
  } catch (error) {
    console.warn('No 3D picture, so it is drawn in 2D.', error);
    return createScene2d(canvas);
  }
}
