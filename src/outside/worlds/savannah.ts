/** Atlanta to Savannah: rain at the gate, gold above the clouds, dusk over the river and the marsh. */
import { ROUTES } from '../../routes.ts';
import { disposeGroup } from './dispose.ts';
import { sunlightAt, updateAir } from './savannah/air.ts';
import { Ground } from './savannah/ground.ts';
import { DISTANT } from './savannah/shaders/distant.ts';
import { FALLING } from './savannah/shaders/falling.ts';
import { LAND } from './savannah/shaders/land.ts';
import { LOW_FRAGMENT } from './savannah/shaders/low.ts';
import { SKY } from './savannah/shaders/sky.ts';
import { createOwnUniforms } from './savannah/uniforms.ts';
import type { World, WorldTools } from './types.ts';

export function createSavannah({ uniforms: shared }: WorldTools): World {
  const own = createOwnUniforms();
  const uniforms = { ...shared, ...own };
  const ground = new Ground(uniforms);
  const { weather } = ROUTES.savannah;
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
    sunlight: (m, framing) => sunlightAt(uniforms, m, framing),
    mood: () => ({ weather, lamp: 1, ambient: 1 }),
    dispose: () => disposeGroup(ground.group),
  };
}
