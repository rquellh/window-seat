import { ConeGeometry, InstancedBufferAttribute, InstancedBufferGeometry } from 'three';
import { ModelBuilder, place } from '../../../models/builder.ts';
import type { Vec3 } from '../../../models/builder.ts';
import { TREE_REPEAT } from '../../../models/trees.ts';
import { createRandom } from '../../../random.ts';

const COUNT = 1500;

const TIERS: Array<{ y: number; radius: number; height: number; color: string }> = [
  { y: 0.75, radius: 0.72, height: 1.1, color: '#3a4d45' },
  { y: 1.35, radius: 0.6, height: 1.05, color: '#42564a' },
  { y: 1.95, radius: 0.46, height: 1, color: '#4a5f50' },
  { y: 2.55, radius: 0.31, height: 1, color: '#536a56' },
];

/** Adds one fir. It is about 3 times as tall as `size`. */
export function addFir(model: ModelBuilder, [x, y, z]: Vec3, size: number, colors?: string): void {
  for (const tier of TIERS) {
    const cone = new ConeGeometry(tier.radius, tier.height, 7, 1, true);
    const scale: Vec3 = [size, size, size];
    const matrix = place([x, y + tier.y * size, z], { turn: [0, tier.y * 3, 0], scale });
    model.add(cone, colors ?? tier.color, matrix);
  }
}

/** A woods of one fir, many times over: see buildTrees. They stand in clumps. */
export function buildFirs(): InstancedBufferGeometry {
  const fir = new ModelBuilder();
  addFir(fir, [0, 0, 0], 1);
  const random = createRandom(17);
  const at: Array<number> = [];
  while (at.length < COUNT * 4) {
    const x = random() * TREE_REPEAT;
    const z = 190 + random() ** 1.5 * 380;
    const clump = Math.sin(x / 61) + Math.sin(x / 23.3 + z / 40) + Math.sin(z / 31);
    if (clump > 0.35) {
      at.push(x, 0, z, 1.8 + random() ** 2 * 1.7);
    }
  }
  const geometry = new InstancedBufferGeometry();
  for (const [name, attribute] of Object.entries(fir.build().attributes)) {
    geometry.setAttribute(name, attribute);
  }
  geometry.setAttribute('aTree', new InstancedBufferAttribute(new Float32Array(at), 4));
  geometry.instanceCount = COUNT;
  return geometry;
}
