/** Trees painted on flat cards that turn to face you. */
import {
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
} from 'three';
import type { IUniform, Texture } from 'three';
import { createMaterial } from '../../../material.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { TREE_REPEAT } from '../../../models/trees.ts';
import { createRandom } from '../../../random.ts';
import { TREE_FRAGMENT, TREE_VERTEX } from '../shaders/trees.ts';
import type { TromsoUniforms } from '../uniforms.ts';
import { BIRCHES, KINDS, SPRUCES } from './painted.ts';

const COUNT = 4200;

interface Tree {
  at: Vec3;
  /** Meters. */
  height: number;
  /** Which painting. */
  kind: number;
}

interface WoodsOptions {
  /** Told how far along the flight they are, and where the first one stands, if they repeat. */
  repeat?: { uShift: IUniform<number>; uTreeStart: IUniform<number> };
}

/** The woods past Oslo's runway: mostly spruce, thicker in some places than others. */
export function osloTrees(): Array<Tree> {
  const random = createRandom(8);
  const trees: Array<Tree> = [];
  while (trees.length < COUNT) {
    const x = random() * TREE_REPEAT;
    const z = 172 + random() ** 1.6 * 520;
    const turn = (x / TREE_REPEAT) * Math.PI * 2;
    const thick = 0.55 + 0.3 * Math.sin(turn * 5 + z / 60) + 0.25 * Math.sin(turn * 13 + 2);
    if (random() < thick) {
      const birch = random() < 0.07;
      trees.push({
        at: [x, 0, z],
        height: birch ? 7 + random() * 4 : 11 + random() ** 1.5 * 16,
        kind: birch ? SPRUCES + Math.floor(random() * BIRCHES) : Math.floor(random() * SPRUCES),
      });
    }
  }
  return trees;
}

/** Little groves of birch and spruce at either end of the terminal at Tromsø. */
export function terminalTrees(): Array<Tree> {
  const random = createRandom(17);
  const groves: Array<[x: number, z: number, count: number]> = [
    [-42, 17, 12],
    [-64, 4, 10],
    [-84, 14, 9],
    [36, 8, 7],
    [60, 6, 9],
    [84, 14, 9],
  ];
  return groves.flatMap(([x, z, count]) =>
    Array.from({ length: count }, (): Tree => {
      const spruce = random() < 0.4;
      return {
        at: [x + (random() - 0.5) * 17, 0, z + (random() - 0.5) * 14],
        height: spruce ? 7.5 + random() * 6 : 6 + random() * 3,
        kind: spruce ? Math.floor(random() * SPRUCES) : SPRUCES + Math.floor(random() * BIRCHES),
      };
    }),
  );
}

export function createWoods(
  uniforms: TromsoUniforms,
  trees: Array<Tree>,
  painting: Texture,
  { repeat }: WoodsOptions = {},
): Mesh {
  // the farthest are drawn first, as nearer ones are see-through at their edges
  const sorted = trees.toSorted((a, b) => b.at[2] - a.at[2]);
  const card = new PlaneGeometry(1, 1);
  const geometry = new InstancedBufferGeometry();
  geometry.setIndex(card.index);
  geometry.setAttribute(
    'position',
    new Float32BufferAttribute([...card.getAttribute('position').array], 3),
  );
  const places = sorted.flatMap(({ at: [x, , z], height, kind }) => [x, z, height, kind]);
  geometry.setAttribute('aTree', new InstancedBufferAttribute(new Float32Array(places), 4));
  geometry.instanceCount = sorted.length;
  const material = createMaterial(
    uniforms,
    { vertexShader: TREE_VERTEX, fragmentShader: TREE_FRAGMENT },
    {
      uniforms: { ...uniforms, ...repeat, uTrees: { value: painting } },
      defines: { KINDS: KINDS.toFixed(1), ...(repeat && { REPEAT: TREE_REPEAT.toFixed(1) }) },
      transparent: true,
      depthTest: true,
      depthWrite: true,
    },
  );
  material.addEventListener('dispose', () => painting.dispose());
  const woods = new Mesh(geometry, material);
  woods.frustumCulled = false;
  woods.renderOrder = 4;
  return woods;
}
