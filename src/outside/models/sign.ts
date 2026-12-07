import { CanvasTexture, DoubleSide, Mesh, PlaneGeometry } from 'three';
/** The lit SAVANNAH sign on the terminal. */
import { must } from '../../must.ts';
import { createMaterial } from '../material.ts';
import { SIGN_FRAGMENT, SIGN_VERTEX } from '../shaders/sign.ts';
import type { Uniforms } from '../uniforms.ts';

function drawSign(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const context = must(canvas.getContext('2d'));
  context.fillStyle = '#fff';
  context.font = '600 100px Georgia, serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  for (const [i, letter] of 'SAVANNAH'.split('').entries()) {
    context.fillText(letter, 120 + i * 112, 68);
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 8;
  return texture;
}

export function createSign(uniforms: Uniforms): Mesh {
  const material = createMaterial(
    uniforms,
    { vertexShader: SIGN_VERTEX, fragmentShader: SIGN_FRAGMENT },
    {
      uniforms: { uSign: { value: drawSign() } },
      transparent: true,
      depthTest: true,
      side: DoubleSide,
    },
  );
  const sign = new Mesh(new PlaneGeometry(17.5, 2.19), material);
  sign.rotation.y = Math.PI;
  sign.position.set(9, 6.65, -10.12);
  return sign;
}
