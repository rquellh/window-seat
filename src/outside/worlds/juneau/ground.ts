/** What stands on the ground, and the lights on it. */
import { DoubleSide, Group, Mesh } from 'three';
import type { BufferGeometry, IUniform, Object3D, ShaderMaterial } from 'three';
import { clamp, mix, mod, smoothstep } from '../../../math.ts';
import { must } from '../../../must.ts';
import type { Framing } from '../../framing.ts';
import { RUNWAY_REPEAT, createLights, runwayLights } from '../../lights.ts';
import type { Lights } from '../../lights.ts';
import { createMaterial } from '../../material.ts';
import { createSign } from '../../models/sign.ts';
import { TREE_REPEAT } from '../../models/trees.ts';
import type { Moment } from '../../moment.ts';
import { MESH_FRAGMENT, MESH_VERTEX } from '../../shaders/mesh.ts';
import { rampLights } from './lights.ts';
import { buildFirs } from './models/firs.ts';
import { buildSeattle } from './models/seattle.ts';
import { buildTerminal } from './models/terminal.ts';
import { TOWN_Z, buildBoat, buildTown } from './models/town.ts';
import type { JuneauUniforms } from './uniforms.ts';

/** Each fishing boat: X from the landmark when the plane comes out of the cloud, Z, which way it goes. */
const BOATS = [
  { x: 130, z: 430, way: 1, hull: '#2f5f86' },
  { x: 900, z: 640, way: -1, hull: '#b0463b' },
  { x: -420, z: 560, way: 1, hull: '#2f6f5d' },
] as const;
/** Meters a second. */
const BOAT_SPEED = 4;

export class Ground {
  readonly group = new Group();
  readonly #uniforms: JuneauUniforms;
  readonly #seattle: Mesh;
  readonly #town: Mesh;
  readonly #boats: Array<Mesh>;
  readonly #terminal: Mesh;
  readonly #firs: Mesh;
  readonly #treeShift: IUniform<number> = { value: 0 };
  readonly #treeStart: IUniform<number> = { value: -1e4 };
  readonly #runway: Lights;
  readonly #ramp: Lights;

  constructor(uniforms: JuneauUniforms) {
    this.#uniforms = uniforms;
    const shaders = { vertexShader: MESH_VERTEX, fragmentShader: MESH_FRAGMENT };
    const solid = { depthTest: true, depthWrite: true };
    const painted = createMaterial(uniforms, shaders, { ...solid, side: DoubleSide });
    this.#seattle = this.#addMesh(buildSeattle(), painted);
    this.#town = this.#addMesh(buildTown(), painted);
    this.#boats = BOATS.map(({ hull }) => this.#addMesh(buildBoat(hull), painted));
    this.#terminal = this.#addMesh(buildTerminal(), painted);
    const sign = createSign(uniforms, 'JUNEAU');
    sign.position.set(0, 8.42, -13.2);
    sign.scale.setScalar(0.95);
    this.#terminal.add(sign);
    const leafy = createMaterial(uniforms, shaders, {
      ...solid,
      uniforms: { ...uniforms, uShift: this.#treeShift, uTreeStart: this.#treeStart },
      defines: { TREE: 1 },
    });
    this.#firs = this.#addMesh(buildFirs(), leafy);
    this.#runway = createLights(uniforms, runwayLights(), { far: 2600, repeat: RUNWAY_REPEAT });
    this.#ramp = createLights(uniforms, rampLights(), { far: 2500 });
    this.group.add(this.#runway.points, this.#ramp.points);
  }

  /** Too small or too far off to show in a reflection. */
  get unreflected(): Array<Object3D> {
    return [this.#firs, this.#runway.points];
  }

  /** Whether wet tarmac or the fjord mirrors anything. */
  reflects({ aloft, wet, flown }: Moment): boolean {
    return !aloft && (wet ? flown < 1300 : this.#town.visible);
  }

  update(m: Moment, framing: Framing): void {
    const { aloft, wet, flown, plan } = m;
    const landing = !aloft && !wet;
    const runwayX = clamp(plan.touchdown - 180 - flown, -1e5, 1e5);
    const toEnd = plan.end - flown;
    this.#uniforms.uSeattle.value = wet ? 1 : 0;
    this.#uniforms.uApronX.value = Math.min(flown, 1e5);
    this.#uniforms.uRunwayX.value = runwayX;
    this.#uniforms.uFjordX.value = Math.min(toEnd, 1e5);

    this.#seattle.visible = !aloft && wet && flown < 1600;
    this.#seattle.position.x = -flown;
    this.#ramp.points.visible = this.#seattle.visible;
    this.#ramp.points.position.x = -flown;

    const townX = plan.landmark + 360 - flown;
    this.#town.visible = landing && Math.abs(townX) < 6000;
    this.#town.position.set(townX, 0, TOWN_Z);
    this.#updateBoats(m, landing);

    // the terminal ends up in your window, right of the wing
    const azimuth = mix(framing.azimuthLeft, framing.azimuthRight, 0.36);
    this.#terminal.visible = landing && toEnd < 1500;
    this.#terminal.position.set(toEnd + 102 / Math.tan(azimuth), 0, 102);
    this.#uniforms.uTerminalX.value = this.#terminal.position.x;

    this.#firs.visible = !aloft && (wet ? flown > 60 : runwayX < 2600);
    this.#treeShift.value = mod(flown, TREE_REPEAT);
    this.#treeStart.value = wet ? 420 - flown : Math.max(runwayX - 60, -600);

    this.#runway.points.visible = !aloft && wet && flown > 90;
    this.#runway.shift.value = mod(flown, RUNWAY_REPEAT);
    this.#runway.brightness.value = 0.8 * smoothstep(90, 260, flown);
  }

  #addMesh(geometry: BufferGeometry, material: ShaderMaterial): Mesh {
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    this.group.add(mesh);
    return mesh;
  }

  #updateBoats({ flown, plan, t, time, reduced }: Moment, landing: boolean): void {
    for (const [i, { x, z, way }] of BOATS.entries()) {
      const boat = must(this.#boats[i]);
      const sailed = way * BOAT_SPEED * (t - plan.layer);
      const atX = plan.landmark + x + sailed - flown;
      boat.visible = landing && Math.abs(atX) < 5000;
      boat.position.set(atX, -0.6, z);
      boat.rotation.y = way > 0 ? 0 : Math.PI;
      boat.rotation.x = reduced ? 0 : 0.03 * Math.sin(time * 0.9 + i * 2);
      must(this.#uniforms.uBoats.value[i]).set(atX, z, way);
    }
  }
}
