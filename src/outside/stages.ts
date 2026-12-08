/** The Worlds in use, each with the shaders that paint it. */
import type { ShaderMaterial } from 'three';
import type { RouteId } from '../types.ts';
import { createMaterial } from './material.ts';
import type { Moment } from './moment.ts';
import type { Painter } from './painter.ts';
import { aloftFragment } from './shaders/aloft.ts';
import { backdropFragment } from './shaders/backdrop.ts';
import { FULLSCREEN_VERTEX } from './shaders/common.ts';
import type { Uniforms } from './uniforms.ts';
import { WORLDS } from './worlds/index.ts';
import type { World } from './worlds/types.ts';

export interface Stage {
  world: World;
  aloft: ShaderMaterial;
  low: ShaderMaterial;
  backdrop: ShaderMaterial;
  /** Whether its shaders are compiled. */
  warm: boolean;
}

export class Stages {
  readonly #painter: Painter;
  readonly #uniforms: Uniforms;
  readonly #stages = new Map<RouteId, Stage>();

  constructor(painter: Painter, uniforms: Uniforms) {
    this.#painter = painter;
    this.#uniforms = uniforms;
  }

  /** The stage for this moment. Those you look at from the gate are kept until the flight starts. */
  for({ route, t }: Moment): Stage {
    const stage = this.#stages.get(route) ?? this.#create(route);
    this.#stages.set(route, stage);
    if (t > 0) {
      this.#keepOnly(route);
    }
    return stage;
  }

  #create(route: RouteId): Stage {
    const uniforms = this.#uniforms;
    const world = WORLDS[route]({
      uniforms,
      bake: (fragmentShader, options) => this.#painter.bake(fragmentShader, options),
    });
    const paint = (fragmentShader: string): ShaderMaterial =>
      createMaterial(
        uniforms,
        { vertexShader: FULLSCREEN_VERTEX, fragmentShader },
        { uniforms: { ...uniforms, ...world.uniforms } },
      );
    return {
      world,
      aloft: paint(aloftFragment(world.shaders)),
      low: paint(world.shaders.low),
      backdrop: paint(backdropFragment(world.shaders)),
      warm: false,
    };
  }

  #keepOnly(kept: RouteId): void {
    for (const [route, { world, aloft, low, backdrop }] of this.#stages) {
      if (route !== kept) {
        this.#stages.delete(route);
        world.dispose();
        for (const material of [aloft, low, backdrop]) {
          material.dispose();
        }
      }
    }
  }
}
