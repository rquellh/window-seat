/** A wood of one spruce, many times over, laid out as in models/trees.ts. */
import { ConeGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { ModelBuilder, place } from '../../../models/builder.ts';
import { TREE_REPEAT } from '../../../models/trees.ts';
import { createRandom } from '../../../random.ts';

const COUNT = 1900;

export function buildSpruces(): InstancedBufferGeometry {
  const model = new ModelBuilder();
  for (let i = 0; i < 4; i++) {
    const cone = new ConeGeometry(0.82 - i * 0.18, 1.15, 7, 1, true);
    model.add(cone, '#3c4a52', place([0, 0.75 + i * 0.62, 0], { turn: [0, i * 1.3, 0] }));
  }
  const tree = model.build();
  const random = createRandom(8);
  const trees: Array<number> = [];
  for (let i = 0; i < COUNT; i++) {
    const z = 172 + random() ** 1.8 * 520;
    trees.push(random() * TREE_REPEAT, 0, z, 3 + random() * random() * 4.4);
  }
  const geometry = new InstancedBufferGeometry();
  for (const [name, attribute] of Object.entries(tree.attributes)) {
    geometry.setAttribute(name, attribute);
  }
  geometry.setAttribute('aTree', new InstancedBufferAttribute(new Float32Array(trees), 4));
  geometry.instanceCount = COUNT;
  return geometry;
}
