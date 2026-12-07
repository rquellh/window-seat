/** A shaft of sun in the air, from the window ahead. */
import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { Mesh } from 'three';
import { float, VARYINGS } from './glsl.ts';
import type { Kit } from './kit.ts';
import { PANE_Z, WINDOW, WINDOW_XS } from './layout.ts';
import { addMesh, windowOutline } from './shapes.ts';

const LAYERS = 7;
const SIDES = 48;

/** Tubes the shape of the window, one inside another. Z runs from 0 at the window to 1 at the far end. */
function shaftGeometry(): BufferGeometry {
  const positions: Array<number> = [];
  const uvs: Array<number> = [];
  const indices: Array<number> = [];
  for (let layer = 0; layer < LAYERS; layer++) {
    const scale = 0.97 - layer * 0.11;
    for (const end of [0, 1]) {
      for (let i = 0; i <= SIDES; i++) {
        const { x, y } = windowOutline((i / SIDES) * Math.PI * 2, 0);
        positions.push(scale * x, scale * y, end);
        uvs.push(i / SIDES, end);
      }
    }
    const first = layer * 2 * (SIDES + 1);
    for (let i = 0; i < SIDES; i++) {
      const a = first + i;
      const b = a + SIDES + 1;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
}

const VERTEX = /* glsl */ `
  uniform vec3 uDir;
  ${VARYINGS}
  void main() {
    vec3 start = vec3(
      ${float(WINDOW_XS[1])} + position.x,
      ${float(WINDOW.y)} + position.y,
      ${float(PANE_Z - 0.02)}
    );
    vP = start - uDir / max(.05, uDir.z) * position.z * .42;
    vU = uv;
    gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.);
  }
`;

const MAIN = /* glsl */ `
  float k = vU.y;
  float m = sin(vP.x * 31. + vP.y * 23. + uTime * .1) * .12 + .88;
  gl_FragColor = vec4(uSun * .005 * smoothstep(0., .12, k) * pow(1. - k, 1.6) * m, 1.);
`;

export function addSunshaft(kit: Kit): Mesh {
  const light = kit.overlay({ glow: true, vertex: VERTEX, main: MAIN });
  const shaft = addMesh(kit.scene, shaftGeometry(), light);
  shaft.frustumCulled = false; // the shader moves it
  shaft.renderOrder = 7;
  return shaft;
}
