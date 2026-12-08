/** What stands on the ground, the lights on it, and what hangs in the sky over it. */
import { DoubleSide, Group, Mesh } from 'three';
import type { BufferGeometry, IUniform, Object3D, ShaderMaterial } from 'three';
import { clamp, mix, mod, smoothstep } from '../../../math.ts';
import type { Framing } from '../../framing.ts';
import { RUNWAY_REPEAT, createLights } from '../../lights.ts';
import type { Lights } from '../../lights.ts';
import { createMaterial } from '../../material.ts';
import { createSign } from '../../models/sign.ts';
import { TREE_REPEAT } from '../../models/trees.ts';
import type { Moment } from '../../moment.ts';
import { MESH_VERTEX } from '../../shaders/mesh.ts';
import { WORLD_REPEAT } from '../../uniforms.ts';
import {
  beaconLights,
  bridgeLights,
  cathedralLights,
  rampLights,
  runwayLamps,
  shoreLights,
  terminalLights,
  villageLights,
} from './lights.ts';
import {
  BRIDGE,
  CATHEDRAL,
  buildBridge,
  buildCathedral,
  buildCathedralFront,
  buildHouses,
} from './models/city.ts';
import { buildOslo } from './models/oslo.ts';
import { paintTrees } from './models/painted.ts';
import { buildTerminal } from './models/terminal.ts';
import { createWoods, osloTrees, terminalTrees } from './models/woods.ts';
import { createAurora, createSnow, createStars } from './night.ts';
import { NIGHT_MESH_FRAGMENT } from './shaders/mesh.ts';
import type { TromsoUniforms } from './uniforms.ts';

/** The cathedral is drawn larger than life, to be seen from across the sound. */
const CATHEDRAL_SCALE = 2;

export class Ground {
  readonly group = new Group();
  readonly #uniforms: TromsoUniforms;
  readonly #oslo = new Group();
  readonly #city = new Group();
  readonly #terminal = new Group();
  readonly #woods: Mesh;
  readonly #grove: Mesh;
  readonly #treeShift: IUniform<number> = { value: 0 };
  readonly #treeStart: IUniform<number> = { value: -1e4 };
  readonly #villages: Lights;
  readonly #runway: Lights;
  readonly #ramp: Lights;
  readonly #beacons: Lights;
  readonly #shore: Lights;
  readonly #aurora: Array<Object3D>;
  readonly #stars: Object3D;
  readonly #snow: Object3D;

  constructor(uniforms: TromsoUniforms) {
    this.#uniforms = uniforms;
    const shaders = { vertexShader: MESH_VERTEX, fragmentShader: NIGHT_MESH_FRAGMENT };
    const solid = { depthTest: true, depthWrite: true, side: DoubleSide };
    const painted = createMaterial(uniforms, shaders, solid);
    const floodlit = createMaterial(uniforms, shaders, { ...solid, defines: { FLOODLIT: 1 } });

    addMesh(this.#oslo, buildOslo(), floodlit);
    this.#ramp = createLights(uniforms, rampLights(), { far: 900 });
    this.#beacons = createLights(uniforms, beaconLights(), { far: 900 });
    this.#oslo.add(this.#ramp.points, this.#beacons.points);

    this.#shore = createLights(uniforms, shoreLights(), { far: 11_000 });
    this.#addCity(painted);

    addMesh(this.#terminal, buildTerminal(), painted);
    const sign = createSign(uniforms, 'TROMSØ');
    sign.position.set(9, 8.9, -4.3);
    this.#terminal.add(sign, createLights(uniforms, terminalLights(), { far: 2500 }).points);

    const painting = paintTrees();
    this.#woods = createWoods(uniforms, osloTrees(), painting, {
      repeat: { uShift: this.#treeShift, uTreeStart: this.#treeStart },
    });
    this.#grove = createWoods(uniforms, terminalTrees(), painting);
    this.#terminal.add(this.#grove);
    this.#villages = createLights(uniforms, villageLights(), { far: 30_000, repeat: WORLD_REPEAT });
    this.#runway = createLights(uniforms, runwayLamps(), { far: 2600, repeat: RUNWAY_REPEAT });
    this.#aurora = createAurora(uniforms);
    this.#stars = createStars(uniforms);
    this.#snow = createSnow(uniforms);
    this.group.add(
      this.#woods,
      this.#oslo,
      this.#city,
      this.#terminal,
      this.#villages.points,
      this.#runway.points,
      ...this.#aurora,
      this.#stars,
      this.#snow,
    );
  }

  get unreflected(): Array<Object3D> {
    return [
      this.#woods,
      this.#grove,
      this.#villages.points,
      this.#runway.points,
      this.#snow,
      this.#stars,
    ];
  }

  /** Wet tarmac mirrors Oslo; the fjord mirrors the city and the northern lights. */
  reflects({ aloft, wet, flown }: Moment): boolean {
    return !aloft && (!wet || flown < 1300);
  }

  update(m: Moment, framing: Framing): void {
    const { aloft, wet, flown } = m;
    const { uAurora, uStars, uSnow } = this.#uniforms;
    this.#oslo.visible = !aloft && wet && flown < 1600;
    this.#oslo.position.x = -flown;
    this.#updateLanding(m, framing);
    this.#updateLights(m);

    this.#woods.visible = !aloft && wet;
    this.#treeShift.value = mod(flown, TREE_REPEAT);
    this.#treeStart.value = 190 - flown;

    for (const curtain of this.#aurora) {
      curtain.visible = uAurora.value > 0.004;
    }
    this.#stars.visible = uStars.value > 0.01;
    this.#snow.visible = uSnow.value > 0.01;
  }

  #addCity(material: ShaderMaterial): void {
    const { x, z, turn } = BRIDGE;
    const bridge = new Group();
    bridge.position.set(x, 0, z);
    bridge.rotation.y = turn;
    addMesh(bridge, buildBridge(), material);
    const uniforms = this.#uniforms;
    bridge.add(createLights(uniforms, bridgeLights(), { far: 9000 }).points);
    const { vertexShader, fragmentShader } = material;
    const cathedral = new Group();
    addMesh(cathedral, buildCathedral(), material);
    for (const [i, geometry] of buildCathedralFront().entries()) {
      const front = createMaterial(
        uniforms,
        { vertexShader, fragmentShader },
        {
          depthTest: true,
          depthWrite: true,
          side: DoubleSide,
          polygonOffset: true,
          polygonOffsetUnits: -6 * (i + 1),
        },
      );
      addMesh(cathedral, geometry, front);
    }
    cathedral.position.set(...CATHEDRAL);
    cathedral.rotation.y = 0.35;
    cathedral.scale.setScalar(CATHEDRAL_SCALE);
    this.#city.add(cathedral);
    addMesh(this.#city, buildHouses(), material);
    const glow = createLights(uniforms, cathedralLights(), { far: 9000 }).points;
    this.#city.add(bridge, glow, this.#shore.points);
  }

  #updateLanding({ aloft, wet, flown, plan }: Moment, framing: Framing): void {
    const landing = !aloft && !wet;
    const cityX = this.#uniforms.uCityX.value;
    this.#city.visible = landing;
    this.#city.position.x = cityX;

    // the terminal ends up in your window, right of the wing
    const toEnd = plan.end - flown;
    const azimuth = mix(framing.azimuthLeft, framing.azimuthRight, 0.6);
    this.#terminal.visible = landing && toEnd < 1500;
    this.#terminal.position.set(toEnd + 92 / Math.tan(azimuth) - 9, 0, 92);
    this.#uniforms.uTerminalX.value = this.#terminal.position.x;
  }

  #updateLights({ aloft, wet, flown, time, reduced, deckOpen }: Moment): void {
    const runwayX = this.#uniforms.uRunwayX.value;
    this.#villages.points.visible = aloft && deckOpen > 0.02;
    this.#villages.shift.value = mod(flown, WORLD_REPEAT);
    this.#villages.brightness.value = smoothstep(0, 0.4, deckOpen);

    this.#runway.points.visible = !aloft && (wet ? flown > 90 : runwayX < 900);
    this.#runway.shift.value = mod(flown, RUNWAY_REPEAT);
    this.#runway.brightness.value = wet
      ? smoothstep(90, 260, flown)
      : smoothstep(850, 100, runwayX);

    const spin = reduced ? 0.6 : 0.25 + 0.75 * clamp(Math.sin(time * 5.2) * 1.6) ** 2;
    this.#beacons.brightness.value = spin;
  }
}

function addMesh(parent: Group, geometry: BufferGeometry, material: ShaderMaterial): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}
