/** The world outside the window: sky, a sea of cloud, the ground and the wing. */
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, Scene } from 'three';
import type {
  Object3D,
  PerspectiveCamera,
  Scene as ThreeScene,
  Texture,
  WebGLRenderTarget,
  WebGLRenderer,
} from 'three';
import { clamp } from '../math.ts';
import type { CabinMood, Daylight, FrameInfo, SceneState } from '../types.ts';
import type { View } from '../view.ts';
import { locateSun, updateAttitude, updateFlight } from './atmosphere.ts';
import { createDaylight, updateDaylight } from './daylight.ts';
import { frameView } from './framing.ts';
import type { Framing, PageSize } from './framing.ts';
import { momentOf } from './moment.ts';
import type { Moment } from './moment.ts';
import { Painter } from './painter.ts';
import { Quality } from './quality.ts';
import { Stages } from './stages.ts';
import type { Stage } from './stages.ts';
import { createUniforms } from './uniforms.ts';
import { Wing } from './wing.ts';

export interface Outside {
  scene: ThreeScene;
  resize(w: number, h: number, dpr: number): void;
  prerender(s: SceneState, info: FrameInfo): void;
  /** The view without the wing, for the rain on the window to refract; null before the first frame. */
  texture(): Texture | null;
  light(): Daylight;
  mood(): CabinMood;
  seek(): void;
}

/** The painted view, on screen: one rectangle for each window. */
function createBackdrop(corners: BufferAttribute): Mesh {
  const backdrop = new Mesh(new BufferGeometry().setAttribute('position', corners));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -100;
  return backdrop;
}

/** Draws with some objects hidden. */
function withHidden(objects: Array<Object3D>, draw: () => void): void {
  const shown = objects.filter((object) => object.visible);
  for (const object of shown) {
    object.visible = false;
  }
  draw();
  for (const object of shown) {
    object.visible = true;
  }
}

/** Draws with everything in the scene showing. */
function withAllShown(scene: ThreeScene, draw: () => void): void {
  const hidden: Array<Object3D> = [];
  scene.traverse((object) => {
    if (!object.visible) {
      hidden.push(object);
    }
  });
  for (const object of hidden) {
    object.visible = true;
  }
  draw();
  for (const object of hidden) {
    object.visible = false;
  }
}

/** Draws to a texture, then to the screen, which is left clear. */
function drawEverywhere(
  renderer: WebGLRenderer,
  scene: ThreeScene,
  camera: PerspectiveCamera,
  texture: WebGLRenderTarget,
): void {
  renderer.setRenderTarget(texture);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  renderer.clear();
  renderer.render(scene, camera);
  renderer.clear();
}

export function createOutside(renderer: WebGLRenderer, view: View): Outside {
  const { camera } = view;
  const uniforms = createUniforms();
  const painter = new Painter(renderer, uniforms);
  const stages = new Stages(painter, uniforms);
  const quality = new Quality();
  const light = createDaylight();

  const scene = new Scene();
  const corners = new BufferAttribute(new Float32Array(36), 3);
  const backdrop = createBackdrop(corners);
  const turning = new Group(); // turns as the plane does
  turning.matrixAutoUpdate = false;
  const wing = new Wing(uniforms);
  scene.add(backdrop, turning, wing.group);

  let page: PageSize = { width: 1280, height: 800, dpr: 1 };
  let framing: Framing | null = null;
  let painted = false;
  let mood: CabinMood = { weather: 'rain', lamp: 1, ambient: 1 };
  let shown: Stage | null = null;
  let last = { flown: 0, rise: 0 };
  const clearColor = new Color();

  function reframe(): Framing {
    const next = frameView(view, page, uniforms, corners);
    wing.frame(next);
    return next;
  }

  function resize(w: number, h: number, dpr: number): void {
    page = { width: Math.max(1, w), height: Math.max(1, h), dpr: clamp(dpr, 0.5, 2) };
    uniforms.uDpr.value = page.dpr;
    framing = reframe();
    painter.resize(page, quality);
  }

  /** Puts a route's World outside. */
  function show(stage: Stage): void {
    turning.clear();
    turning.add(stage.world.group);
    backdrop.material = stage.backdrop;
    painter.startAfresh();
    shown = stage;
  }

  function update({ world }: Stage, m: Moment, frame: Framing): void {
    updateFlight(uniforms, m);
    world.update(m, frame);
    world.group.position.y = -uniforms.uHeight.value;
    updateAttitude(uniforms, m, turning.matrix);
    turning.matrixWorldNeedsUpdate = true;
    locateSun(uniforms, camera, page);
    wing.update(m);
    updateDaylight(light, uniforms, m);
    light.sunAmt = world.sunlight(m, frame);
    world.tuneDaylight?.(light, m);
    mood = world.mood(m);
  }

  /** Compiles every shader of a route before it is needed, for drawing to the screen and to a texture. */
  function warm(stage: Stage): void {
    painter.warm(stage);
    withAllShown(scene, () => drawEverywhere(renderer, scene, camera, painter.wingless));
    painter.resize(page, quality);
  }

  /** Tells the shaders how far the plane has moved since the last frame. */
  function updateMove({ flown, aloft }: Moment): void {
    const rise = (aloft ? uniforms.uCameraY : uniforms.uHeight).value;
    const ahead = flown - last.flown;
    if (Math.abs(ahead) > 60) {
      painter.startAfresh(2);
    }
    uniforms.uMove.value.set(ahead, Math.abs(rise - last.rise) > 60 ? 0 : rise - last.rise, 0);
    last = { flown, rise };
  }

  /** Draws the ground upside down, for wet tarmac and the river to mirror. */
  function drawReflection({ world }: Stage, m: Moment): void {
    const { reflection } = painter;
    renderer.setRenderTarget(reflection);
    renderer.setClearColor(0x00_00_00, 0);
    renderer.clear();
    if (!world.reflects(m)) {
      return;
    }
    withHidden([...world.unreflected, wing.group, backdrop], () => {
      world.group.scale.y = -1;
      uniforms.uMirror.value = 1;
      uniforms.uResolution.value.set(reflection.width, reflection.height);
      renderer.render(scene, camera);
      world.group.scale.y = 1;
      uniforms.uMirror.value = 0;
    });
  }

  function drawWingless(): void {
    const { wingless } = painter;
    withHidden([wing.group], () => {
      uniforms.uResolution.value.set(wingless.width, wingless.height);
      renderer.setRenderTarget(wingless);
      renderer.clearDepth();
      renderer.render(scene, camera);
    });
  }

  function prerender(s: SceneState, info: FrameInfo): void {
    if (quality.tick()) {
      painter.resize(page, quality);
    }
    framing ??= reframe();
    const target = renderer.getRenderTarget();
    const clearAlpha = renderer.getClearAlpha();
    renderer.getClearColor(clearColor);

    const m = momentOf(s, info);
    const stage = stages.for(m);
    if (stage !== shown) {
      show(stage);
    }
    update(stage, m, framing);
    if (!stage.warm) {
      warm(stage);
      stage.warm = true;
    }
    const frame = painter.startFrame();
    updateMove(m);
    drawReflection(stage, m);
    painter.paint(stage, m.aloft, framing.windows);
    if (frame % 3 === 0 || frame < 4) {
      drawWingless();
    }
    painted = true;

    renderer.getDrawingBufferSize(uniforms.uResolution.value);
    renderer.setClearColor(clearColor, clearAlpha);
    renderer.setRenderTarget(target);
  }

  return {
    scene,
    resize,
    prerender,
    texture: () => (painted ? painter.wingless.texture : null),
    light: () => light,
    mood: () => mood,
    seek: () => painter.startAfresh(),
  };
}
