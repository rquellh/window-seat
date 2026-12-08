import { CanvasTexture, DoubleSide, Mesh, PlaneGeometry } from 'three';
/** The lit name on a terminal. */
import { must } from '../../must.ts';
import { createMaterial } from '../material.ts';
import { SIGN_FRAGMENT, SIGN_VERTEX } from '../shaders/sign.ts';
import type { Uniforms } from '../uniforms.ts';

function drawSign(text: string): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const context = must(canvas.getContext('2d'));
  context.fillStyle = '#fff';
  context.font = '600 100px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  const letters = text.split('');
  for (const [i, letter] of letters.entries()) {
    context.fillText(letter, 512 + (i - (letters.length - 1) / 2) * 112, 68);
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

/** Up to nine letters, 17.5 meters wide, facing the plane. */
export function createSign(uniforms: Uniforms, text: string): Mesh {
  const texture = drawSign(text);
  const material = createMaterial(
    uniforms,
    { vertexShader: SIGN_VERTEX, fragmentShader: SIGN_FRAGMENT },
    {
      uniforms: { uSign: { value: texture } },
      transparent: true,
      depthTest: true,
      side: DoubleSide,
    },
  );
  material.addEventListener('dispose', () => texture.dispose());
  const sign = new Mesh(new PlaneGeometry(17.5, 2.19), material);
  sign.rotation.y = Math.PI;
  return sign;
}
