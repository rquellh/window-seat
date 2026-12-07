import { IcosahedronGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { createRandom } from '../random.ts';
import { ModelBuilder, place } from './builder.ts';

const COUNT = 2600;
/** Meters after which the trees repeat along the flight. */
export const TREE_REPEAT = 1600;

/** A woods of one tree, many times over. `aTree` holds where each one stands, and its size. */
export function buildTrees(): InstancedBufferGeometry {
  const tree = new ModelBuilder()
    .add(new IcosahedronGeometry(1, 1), '#45564b', place([0, 0.9, 0], { scale: [1, 1.05, 1] }))
    .add(new IcosahedronGeometry(0.72, 0), '#50624f', place([0.55, 1.35, 0.2]))
    .add(new IcosahedronGeometry(0.66, 0), '#3b4b43', place([-0.6, 1.1, -0.25]))
    .build();
  const random = createRandom(3);
  const trees: Array<number> = [];
  for (let i = 0; i < COUNT; i++) {
    const z = 168 + random() ** 1.7 * 700;
    trees.push(random() * TREE_REPEAT, 0, z, 2.6 + random() * random() * 4.2);
  }
  const geometry = new InstancedBufferGeometry();
  for (const [name, attribute] of Object.entries(tree.attributes)) {
    geometry.setAttribute(name, attribute);
  }
  geometry.setAttribute('aTree', new InstancedBufferAttribute(new Float32Array(trees), 4));
  geometry.instanceCount = COUNT;
  return geometry;
}
