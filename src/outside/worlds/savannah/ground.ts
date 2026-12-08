/** What stands on the ground, and the lights on it. */
import { DoubleSide, Group, Mesh } from 'three';
import type { BufferGeometry, IUniform, Object3D, ShaderMaterial } from 'three';
import { mix, mod, smoothstep } from '../../../math.ts';
import type { Framing } from '../../framing.ts';
import {
  RUNWAY_REPEAT,
  STREET_REPEAT,
  createLights,
  runwayLights,
  streetLights,
  townLights,
} from '../../lights.ts';
import type { Lights } from '../../lights.ts';
import { createMaterial } from '../../material.ts';
import { createSign } from '../../models/sign.ts';
import { TREE_REPEAT, buildTrees } from '../../models/trees.ts';
import type { Moment } from '../../moment.ts';
import { MESH_FRAGMENT, MESH_VERTEX } from '../../shaders/mesh.ts';
import { WORLD_REPEAT } from '../../uniforms.ts';
import { rampLights, terminalLights, waterfrontLights } from './lights.ts';
import { buildAtlanta } from './models/atlanta.ts';
import { buildBridge } from './models/bridge.ts';
import { buildCity } from './models/city.ts';
import { buildTerminal } from './models/terminal.ts';
import type { SavannahUniforms } from './uniforms.ts';

export class Ground {
  readonly group = new Group();
  readonly #uniforms: SavannahUniforms;
  readonly #atlanta: Mesh;
  readonly #bridge: Mesh;
  readonly #city: Mesh;
  readonly #terminal: Mesh;
  readonly #trees: Mesh;
  readonly #treeShift: IUniform<number> = { value: 0 };
  readonly #treeStart: IUniform<number> = { value: -1e4 };
  readonly #towns: Lights;
  readonly #streets: Lights;
  readonly #runway: Lights;
  readonly #waterfront: Lights;
  readonly #ramp: Lights;
  readonly #terminalLights: Lights;

  constructor(uniforms: SavannahUniforms) {
    this.#uniforms = uniforms;
    const shaders = { vertexShader: MESH_VERTEX, fragmentShader: MESH_FRAGMENT };
    const solid = { depthTest: true, depthWrite: true };
    const painted = createMaterial(uniforms, shaders, { ...solid, side: DoubleSide });
    this.#atlanta = this.#addMesh(buildAtlanta(), painted);
    this.#bridge = this.#addMesh(buildBridge(), painted);
    this.#bridge.rotation.y = 0.16;
    this.#city = this.#addMesh(buildCity(), painted);
    this.#terminal = this.#addMesh(buildTerminal(), painted);
    const sign = createSign(uniforms, 'SAVANNAH');
    sign.position.set(9, 6.65, -10.12);
    this.#terminal.add(sign);
    const leafy = createMaterial(uniforms, shaders, {
      ...solid,
      uniforms: { ...uniforms, uShift: this.#treeShift, uTreeStart: this.#treeStart },
      defines: { TREE: 1 },
    });
    this.#trees = this.#addMesh(buildTrees(), leafy);

    this.#towns = createLights(uniforms, townLights(), { far: 26_000, repeat: WORLD_REPEAT });
    this.#streets = createLights(uniforms, streetLights(), { far: 6000, repeat: STREET_REPEAT });
    this.#runway = createLights(uniforms, runwayLights(), { far: 2600, repeat: RUNWAY_REPEAT });
    this.#waterfront = createLights(uniforms, waterfrontLights(), { far: 9000 });
    this.#ramp = createLights(uniforms, rampLights(), { far: 2500 });
    this.#terminalLights = createLights(uniforms, terminalLights(), { far: 2500 });
    for (const { points } of [
      this.#towns,
      this.#streets,
      this.#runway,
      this.#waterfront,
      this.#ramp,
      this.#terminalLights,
    ]) {
      this.group.add(points);
    }
  }

  /** Too small or too far off to show in a reflection. */
  get unreflected(): Array<Object3D> {
    return [this.#trees, this.#towns.points, this.#streets.points, this.#runway.points];
  }

  /** Whether wet tarmac or the river mirrors anything. */
  reflects({ aloft, wet, flown }: Moment): boolean {
    if (aloft) {
      return false;
    }
    return wet ? flown < 1300 : this.#bridge.visible || this.#city.visible;
  }

  update(m: Moment, framing: Framing): void {
    this.#updateLandmarks(m, framing);
    this.#updateTrees(m);
    this.#updateLights(m);
  }

  #addMesh(geometry: BufferGeometry, material: ShaderMaterial): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  #updateLandmarks({ aloft, wet, flown, plan }: Moment, framing: Framing): void {
    const landing = !aloft && !wet;
    this.#atlanta.visible = !aloft && wet && flown < 1600;
    this.#atlanta.position.x = -flown;

    const bridgeX = this.#uniforms.uBridgeX.value;
    this.#bridge.visible = landing && bridgeX > -1500 && bridgeX < 6000;
    this.#bridge.position.set(bridgeX, 0, 860);
    this.#city.visible = landing && bridgeX > -3500 && bridgeX < 9000;
    this.#city.position.set(bridgeX + 120, 0, 1510);

    // the terminal ends up in your window, right of the wing
    const toEnd = plan.end - flown;
    const azimuth = mix(framing.azimuthLeft, framing.azimuthRight, 0.66);
    this.#terminal.visible = landing && toEnd < 1500;
    this.#terminal.position.set(toEnd + 92 / Math.tan(azimuth) - 9, 0, 92);
    this.#uniforms.uTerminalX.value = this.#terminal.position.x;

    const lit: Array<[Lights, Mesh]> = [
      [this.#ramp, this.#atlanta],
      [this.#waterfront, this.#city],
      [this.#terminalLights, this.#terminal],
    ];
    for (const [{ points }, mesh] of lit) {
      points.visible = mesh.visible;
      points.position.copy(mesh.position);
    }
  }

  #updateTrees({ aloft, wet, flown }: Moment): void {
    const runwayX = this.#uniforms.uRunwayX.value;
    this.#trees.visible = !aloft && (wet ? flown > 60 : runwayX < 2600);
    this.#treeShift.value = mod(flown, TREE_REPEAT);
    this.#treeStart.value = wet ? 420 - flown : Math.max(runwayX - 60, -600);
  }

  #updateLights({ aloft, wet, flown, alt, lights }: Moment): void {
    const runwayX = this.#uniforms.uRunwayX.value;
    this.#towns.points.visible = lights > 0.01 && !wet && alt > 1200;
    this.#towns.shift.value = mod(flown, WORLD_REPEAT);
    this.#towns.brightness.value = lights * smoothstep(1200, 3000, alt);

    this.#streets.points.visible = !aloft && (!wet || flown > 250);
    this.#streets.shift.value = mod(flown, STREET_REPEAT);
    this.#streets.brightness.value = wet
      ? 0.8 * smoothstep(0, 250, alt)
      : 0.9 * lights * smoothstep(60, 500, alt) * (1 - smoothstep(1800, 4200, alt));

    this.#runway.points.visible = !aloft && (wet ? flown > 90 : runwayX < 900);
    this.#runway.shift.value = mod(flown, RUNWAY_REPEAT);
    this.#runway.brightness.value = wet
      ? 0.85 * smoothstep(90, 260, flown)
      : smoothstep(850, 100, runwayX);

    this.#waterfront.brightness.value = lights;
  }
}
