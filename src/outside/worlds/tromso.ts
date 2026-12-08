/** Oslo to Tromsø: a snowy night, then the northern lights over a sea of cloud, and a fjord below them. */
import { ROUTES } from '../../routes.ts';
import { disposeGroup } from './dispose.ts';
import { tuneDaylight, updateAir } from './tromso/air.ts';
import { Ground } from './tromso/ground.ts';
import { DISTANT } from './tromso/shaders/distant.ts';
import { FALLING } from './tromso/shaders/falling.ts';
import { LAND } from './tromso/shaders/land.ts';
import { LOW_FRAGMENT } from './tromso/shaders/low.ts';
import { SKY } from './tromso/shaders/sky.ts';
import { TERRAIN_FRAGMENT } from './tromso/shaders/terrain.ts';
import { createOwnUniforms } from './tromso/uniforms.ts';
import type { World, WorldTools } from './types.ts';

export function createTromso(tools: WorldTools): World {
  const { uniforms: shared } = tools;
  const own = createOwnUniforms();
  const terrain = tools.bake(TERRAIN_FRAGMENT, { size: 1024 });
  own.uTerrain.value = terrain.texture;
  const uniforms = { ...shared, ...own };
  const ground = new Ground(uniforms);
  const { weather } = ROUTES.tromso;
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
    sunlight: () => 0,
    tuneDaylight: (light, m) => tuneDaylight(light, m),
    mood: (m) => ({ weather, lamp: m.wet ? 1 : 1.15, ambient: m.wet ? 0.8 : 0.66 }),
    dispose() {
      disposeGroup(ground.group);
      terrain.dispose();
    },
  };
}
