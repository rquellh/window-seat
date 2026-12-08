/** Seattle to Juneau: drizzle at dawn, Mount Rainier above the clouds, a clear morning on the fjord. */
import { Color } from 'three';
import type { WebGLRenderTarget } from 'three';
import { ROUTES } from '../../routes.ts';
import { disposeGroup } from './dispose.ts';
import { sunlightAt, updateAir } from './juneau/air.ts';
import { Ground } from './juneau/ground.ts';
import { DISTANT } from './juneau/shaders/distant.ts';
import { FALLING } from './juneau/shaders/falling.ts';
import { LAND } from './juneau/shaders/land.ts';
import { LOW_FRAGMENT } from './juneau/shaders/low.ts';
import {
  FJORD_SHAPE,
  FJORD_SIZE,
  PASSAGE_SHAPE,
  PASSAGE_SIZE,
  RANGE_PAINTED,
  litMap,
} from './juneau/shaders/maps.ts';
import { RAINIER_PAINTED, RAINIER_SHAPE } from './juneau/shaders/rainier.ts';
import { SKY } from './juneau/shaders/sky.ts';
import { createOwnUniforms } from './juneau/uniforms.ts';
import type { World, WorldTools } from './types.ts';

/** What the morning sun lends the cabin. */
const MORNING = new Color(0.8, 0.76, 0.68);

/** Bakes a shape, then a picture of it. */
function bakeLit(
  tools: WorldTools,
  shape: string,
  picture: string,
  size = 1024,
): WebGLRenderTarget {
  const sculpted = tools.bake(shape, { size });
  const lit = tools.bake(picture, { size, uniforms: { uShape: { value: sculpted.texture } } });
  sculpted.dispose();
  return lit;
}

export function createJuneau(tools: WorldTools): World {
  const own = createOwnUniforms();
  const uniforms = { ...tools.uniforms, ...own };
  const rainier = bakeLit(tools, RAINIER_SHAPE, RAINIER_PAINTED);
  const passage = bakeLit(
    tools,
    PASSAGE_SHAPE,
    litMap(PASSAGE_SIZE, 'vec3(-0.5, 0.42, 0.45)'),
    1536,
  );
  const fjord = bakeLit(tools, FJORD_SHAPE, litMap(FJORD_SIZE, 'vec3(-0.62, 0.5, -0.5)'), 1536);
  const range = tools.bake(RANGE_PAINTED, {
    size: 1024,
    uniforms: { uFjord: { value: fjord.texture } },
  });
  own.uRange.value = range.texture;
  own.uRainier.value = rainier.texture;
  own.uPassage.value = passage.texture;
  own.uFjord.value = fjord.texture;
  const ground = new Ground(uniforms);
  const { weather } = ROUTES.juneau;
  return {
    shaders: { sky: SKY, land: LAND, distant: DISTANT, low: LOW_FRAGMENT, falling: FALLING },
    uniforms: own,
    group: ground.group,
    unreflected: ground.unreflected,
    reflects: (m) => ground.reflects(m),
    update(m, framing) {
      updateAir(uniforms, m, framing);
      ground.update(m, framing);
    },
    sunlight: (m) => sunlightAt(uniforms, m),
    tuneDaylight(light, m) {
      if (!m.aloft && !m.wet) {
        light.sky.lerp(MORNING, 0.5);
      }
    },
    mood: () => ({ weather, lamp: 1, ambient: 1 }),
    dispose() {
      disposeGroup(ground.group);
      for (const picture of [rainier, passage, fjord, range]) {
        picture.dispose();
      }
    },
  };
}
