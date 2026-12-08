/** The cabin: the wall and its windows, the seat ahead and its tray, and everything the window light falls on. */
import { Color } from 'three';
import type { Scene as ThreeScene, WebGLRenderer } from 'three';
import { clamp, smoothstep } from '../math.ts';
import type { CabinFrame, EventName, SceneState, SongCard } from '../types.ts';
import type { View } from '../view.ts';
import { createKit } from './kit.ts';
import type { Kit } from './kit.ts';
import { createRain } from './rain.ts';
import { addArmrests, addSeats, createPlastics } from './seat.ts';
import { createShade } from './shade.ts';
import { addSign } from './sign.ts';
import { addSunshaft } from './sunshaft.ts';
import { createTray } from './tray.ts';
import { addWall } from './wall.ts';
import { addGlass, addWindowFrames } from './window.ts';

export interface Cabin {
  scene: ThreeScene;
  resize(w: number, h: number): void;
  update(s: SceneState, frame: CabinFrame): void;
  event(name: EventName): void;
  seek(): void;
  card(): SongCard;
}

const LAMP = new Color('#ffb877');

/** Lights the cabin from the sky, the sun, and the lamps inside. */
function setLight({ uniforms }: Kit, s: SceneState, { light, mood }: CabinFrame): void {
  const { sky, sun, sunDir } = light;
  // A bright sky is held down, so that the cabin stays cozy.
  const brightness = sky.r * 0.3 + sky.g * 0.59 + sky.b * 0.11;
  const hold = brightness > 0.85 ? 0.85 / brightness : 1;
  uniforms.uSky.value.copy(sky).multiplyScalar(hold * 1.05);
  uniforms.uSun.value.copy(sun).multiplyScalar(clamp(light.sunAmt) * 2.1);

  // The sun's own bearing, kept to the range that reaches the tray.
  const z = Math.max(0.2, sunDir.z);
  const x = clamp(sunDir.x / z, 0.45, 1);
  const y = clamp(0.34 + (sunDir.y / z) * 0.6, 0.22, 0.75);
  uniforms.uDir.value.set(x, y, 1).normalize();

  // Warm, with a little of the sky in it; the reading lamp comes up as the sun goes down.
  const fromSky = uniforms.uSky.value.clone().multiplyScalar(0.05 * (1 - 0.6 * s.shade));
  const ambient = uniforms.uAmb.value.setRGB(0.112, 0.085, 0.068);
  ambient
    .multiplyScalar(1 - 0.22 * s.shade)
    .add(fromSky)
    .multiplyScalar(mood.ambient);
  const lamp = 0.3 + 0.34 * smoothstep(0.3, 0.9, s.sun) + 0.1 * s.shade;
  uniforms.uLamp.value.copy(LAMP).multiplyScalar(lamp * mood.lamp);
}

export function createCabin(renderer: WebGLRenderer, view: View): Cabin {
  const kit = createKit();
  const { scene, uniforms } = kit;
  addWall(kit);
  addWindowFrames(kit);
  const rain = createRain(kit);
  addGlass(kit);
  const shade = createShade(kit);
  addSign(kit);
  const plastics = createPlastics(kit);
  const pocket = addSeats(kit, plastics);
  const armrest = addArmrests(kit, plastics);
  const tray = createTray(kit, plastics);
  const sunshaft = addSunshaft(kit);
  let jumped = true;

  function resize(w: number, h: number): void {
    const aspect = w / h;
    const narrow = clamp((1.25 - aspect) / 0.7);
    renderer.getDrawingBufferSize(uniforms.uRes.value);
    tray.resize(narrow, aspect < 0.7);
    armrest.visible = narrow > 0.2;
  }

  function update(s: SceneState, frame: CabinFrame): void {
    const { time, reduced } = frame;
    const dt = clamp(frame.dt, 0, 0.1);
    uniforms.uTime.value = reduced ? 0 : time % 1000;
    setLight(kit, s, frame);
    sunshaft.visible = frame.light.sunAmt > 0.02;
    shade.update(s.shade);

    const belt = s.belt ? 1 : 0;
    const signRate = jumped ? 1 : Math.min(1, dt * 5);
    uniforms.uBelt.value += (belt - uniforms.uBelt.value) * signRate;

    pocket.show(frame.song);
    tray.update(s, { time, dt, reduced });
    rain.update(s, { time, dt, reduced, jumped, weather: frame.mood.weather });
    jumped = false;
  }

  function event(name: EventName): void {
    if (name === 'touchdown') {
      tray.jolt(1);
    } else if (name === 'gear') {
      tray.jolt(0.25);
    }
  }

  function seek(): void {
    jumped = true;
    tray.settle();
  }

  return { scene, resize, update, event, seek, card: () => pocket.card(view) };
}
