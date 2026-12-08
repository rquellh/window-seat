import type { WebGLRenderer } from 'three';

/** Whether there is no graphics chip, so that the processor draws everything, very slowly. */
export function drawsInSoftware(renderer: WebGLRenderer): boolean {
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  return /swiftshader|llvmpipe|basic render/iu.test(name);
}
