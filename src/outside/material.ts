import { ShaderMaterial } from 'three';
import type { ShaderMaterialParameters } from 'three';
import type { Uniforms } from './uniforms.ts';

interface Shaders {
  vertexShader: string;
  fragmentShader: string;
}

/** A material told what `uniforms` says. It ignores depth unless `parameters` says otherwise. */
export function createMaterial(
  uniforms: Uniforms,
  shaders: Shaders,
  parameters: ShaderMaterialParameters = {},
): ShaderMaterial {
  return new ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    ...shaders,
    ...parameters,
  });
}
