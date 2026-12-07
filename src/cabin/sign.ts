/** The seat belt sign. */
import { Group } from 'three';
import type { Kit } from './kit.ts';
import { SIGN, wallZ } from './layout.ts';
import { addMesh, facingPlane, slab } from './shapes.ts';
import { paintBeltSign } from './textures.ts';

const PICTURE = /* glsl */ `
  float a = texture2D(uMap, vU).a;
  vec2 q = (vU - .5) * 2.;
  vec3 c = a * mix(vec3(.16, .14, .13), vec3(1., .74, .36), uBelt);
  c += vec3(1., .5, .15) * uBelt * .16 * exp(-dot(q, q) * 2.);
  gl_FragColor = vec4(c, a);
`;

export function addSign(kit: Kit): void {
  const sign = new Group();
  sign.position.copy(SIGN);
  // flat against the curve of the wall
  sign.rotation.x = -Math.atan((wallZ(SIGN.y - 0.01) - wallZ(SIGN.y + 0.01)) / 0.02);
  kit.scene.add(sign);
  addMesh(
    sign,
    slab({ w: 0.06, h: 0.033, d: 0.008, radius: 0.009, bevel: 0.002 }),
    kit.surface({ color: '#1d1a1c', shine: 0.6, roughness: 0.4, rim: 0.1 }),
  );
  const picture = kit.overlay({
    uniforms: { uMap: { value: paintBeltSign() } },
    declare: 'uniform sampler2D uMap;',
    main: PICTURE,
  });
  addMesh(sign, facingPlane(0.05, 0.025), picture, [0, 0, -0.0048]).renderOrder = 4;
}
