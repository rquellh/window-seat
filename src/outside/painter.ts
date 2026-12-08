import {
  Camera,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  LinearSRGBColorSpace,
  Mesh,
  PlaneGeometry,
  RGBAFormat,
  RepeatWrapping,
  Scene,
  ShaderMaterial,
  UnsignedByteType,
  WebGL3DRenderTarget,
  WebGLRenderTarget,
} from 'three';
import type { Data3DTexture, Texture, WebGLRenderer } from 'three';
/** Paints the view in shaders: sky, cloud and ground, a bit smoother with every frame. */
import { must } from '../must.ts';
import type { Area, PageSize } from './framing.ts';
import { createMaterial } from './material.ts';
import type { Quality } from './quality.ts';
import { ALOFT_FRAGMENT } from './shaders/aloft.ts';
import { ANTIALIAS_FRAGMENT } from './shaders/antialias.ts';
import { FULLSCREEN_VERTEX } from './shaders/common.ts';
import { LOW_FRAGMENT } from './shaders/low.ts';
import { NOISE_MAP_FRAGMENT, NOISE_VOLUME_FRAGMENT, WEATHER_FRAGMENT } from './shaders/noise.ts';
import type { Uniforms } from './uniforms.ts';

/** Number `i` of a sequence that fills 0 to 1 evenly. */
function halton(i: number, base: number): number {
  let share = 1;
  let sum = 0;
  for (let n = i; n > 0; n = Math.floor(n / base)) {
    share /= base;
    sum += share * (n % base);
  }
  return sum;
}

/** Where in its pixel each frame looks, from the pixel's middle. */
const JITTER = Array.from({ length: 16 }, (_, i): [number, number] => [
  halton(i + 1, 2) - 0.5,
  halton(i + 1, 3) - 0.5,
]);

function createTarget(depthBuffer = false): WebGLRenderTarget {
  return new WebGLRenderTarget(4, 4, {
    type: HalfFloatType,
    depthBuffer,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
  });
}

function resizeTarget(target: WebGLRenderTarget, { width, height }: PageSize, scale: number): void {
  target.setSize(Math.max(8, Math.round(width * scale)), Math.max(8, Math.round(height * scale)));
}

export class Painter {
  /** The picture without the wing, for drops and reflections in the cabin. */
  readonly wingless = createTarget(true);
  /** What wet tarmac and the river mirror. */
  readonly reflection = createTarget(true);
  readonly #renderer: WebGLRenderer;
  readonly #uniforms: Uniforms;
  readonly #scene = new Scene();
  readonly #camera = new Camera();
  readonly #screen = new Mesh(new PlaneGeometry(2, 2));
  readonly #current = createTarget();
  /** The smooth picture: the newest, then the one before, which is painted over next. */
  #pictures: [WebGLRenderTarget, WebGLRenderTarget] = [createTarget(), createTarget()];
  readonly #aloft: ShaderMaterial;
  readonly #low: ShaderMaterial;
  readonly #antialias: ShaderMaterial;
  #frame = 0;
  /** How many more frames start the picture afresh. */
  #fresh = 3;

  constructor(renderer: WebGLRenderer, uniforms: Uniforms) {
    this.#renderer = renderer;
    this.#uniforms = uniforms;
    this.#screen.frustumCulled = false;
    this.#scene.add(this.#screen);
    uniforms.uNoise.value = this.#bakeMap(NOISE_MAP_FRAGMENT);
    uniforms.uWeather.value = this.#bakeMap(WEATHER_FRAGMENT);
    uniforms.uVolume.value = this.#bakeNoiseVolume();
    renderer.setRenderTarget(null);
    this.wingless.texture.colorSpace = LinearSRGBColorSpace;
    uniforms.uReflection.value = this.reflection.texture;
    uniforms.uCurrent.value = this.#current.texture;
    const vertexShader = FULLSCREEN_VERTEX;
    this.#aloft = createMaterial(uniforms, { vertexShader, fragmentShader: ALOFT_FRAGMENT });
    this.#low = createMaterial(uniforms, { vertexShader, fragmentShader: LOW_FRAGMENT });
    this.#antialias = createMaterial(uniforms, {
      vertexShader,
      fragmentShader: ANTIALIAS_FRAGMENT,
    });
  }

  resize(page: PageSize, { settings }: Quality): void {
    resizeTarget(this.#current, page, Math.min(settings.frameScale, page.dpr * 0.8));
    this.#uniforms.uPixel.value.set(1 / this.#current.width, 1 / this.#current.height);
    for (const picture of this.#pictures) {
      resizeTarget(picture, page, Math.min(page.dpr, settings.pictureScale));
    }
    resizeTarget(this.wingless, page, 0.6);
    resizeTarget(this.reflection, page, 0.6);
    this.#uniforms.uSteps.value = settings.steps;
    this.startAfresh();
  }

  /** Forget earlier frames, after a jump. */
  startAfresh(frames = 3): void {
    this.#fresh = Math.max(this.#fresh, frames);
  }

  /** Compiles every shader before it is needed. Resize afterward. */
  warm(): void {
    const [picture, target] = this.#pictures;
    this.#uniforms.uPicture.value = picture.texture;
    this.#uniforms.uHistory.value = picture.texture;
    this.#current.setSize(8, 8);
    this.#pass(this.#aloft, this.#current);
    this.#pass(this.#low, this.#current);
    this.#pass(this.#antialias, target);
  }

  /** Call before anything is drawn for a frame. Returns the frame's number, from 1. */
  startFrame(): number {
    this.#frame++;
    const { uFrame, uJitter, uPixel } = this.#uniforms;
    uFrame.value = this.#frame % 64;
    const [x, y] = must(JITTER[this.#frame % JITTER.length]);
    uJitter.value.set(x * 2 * uPixel.value.x, y * 2 * uPixel.value.y);
    return this.#frame;
  }

  paint(aloft: boolean, windows: Array<Area>): void {
    const uniforms = this.#uniforms;
    uniforms.uBlend.value = aloft ? 0.06 : 0.16;
    if (this.#fresh > 0) {
      uniforms.uBlend.value = 1;
      this.#fresh--;
    }
    uniforms.uClip.value = aloft ? 1.5 : 1;
    this.#paintWindows(aloft ? this.#aloft : this.#low, this.#current, windows);

    const [before, next] = this.#pictures;
    this.#pictures = [next, before];
    uniforms.uHistory.value = before.texture;
    this.#paintWindows(this.#antialias, next, windows);
    uniforms.uPicture.value = next.texture;
    uniforms.uPrevious.value.copy(uniforms.uRot.value).transpose();
  }

  #pass(material: ShaderMaterial, target: WebGLRenderTarget, layer = 0): void {
    this.#screen.material = material;
    this.#renderer.setRenderTarget(target, layer);
    this.#renderer.render(this.#scene, this.#camera);
  }

  /** Paints only what shows through the windows. */
  #paintWindows(material: ShaderMaterial, target: WebGLRenderTarget, windows: Array<Area>): void {
    const { width, height } = target;
    target.scissorTest = true;
    for (const { left, right, bottom, top } of windows) {
      const x = Math.floor(left * width);
      const y = Math.floor(bottom * height);
      target.scissor.set(x, y, Math.ceil(right * width) - x, Math.ceil(top * height) - y);
      this.#pass(material, target);
    }
    target.scissorTest = false;
  }

  #bakeMap(fragmentShader: string): Texture {
    const target = new WebGLRenderTarget(512, 512, {
      type: HalfFloatType,
      depthBuffer: false,
      wrapS: RepeatWrapping,
      wrapT: RepeatWrapping,
      generateMipmaps: true,
      minFilter: LinearMipmapLinearFilter,
      magFilter: LinearFilter,
      anisotropy: 8,
    });
    const material = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader,
      depthTest: false,
    });
    this.#pass(material, target);
    material.dispose();
    return target.texture;
  }

  #bakeNoiseVolume(): Data3DTexture {
    const size = 96;
    const target = new WebGL3DRenderTarget(size, size, size);
    target.depthBuffer = false;
    const { texture } = target;
    texture.type = UnsignedByteType;
    texture.format = RGBAFormat;
    texture.wrapS = RepeatWrapping;
    texture.wrapT = RepeatWrapping;
    texture.wrapR = RepeatWrapping;
    texture.minFilter = LinearFilter;
    texture.magFilter = LinearFilter;
    const uZ = { value: 0 };
    const material = new ShaderMaterial({
      vertexShader: FULLSCREEN_VERTEX,
      fragmentShader: NOISE_VOLUME_FRAGMENT,
      uniforms: { uZ },
      depthTest: false,
    });
    for (let z = 0; z < size; z++) {
      uZ.value = (z + 0.5) / size;
      this.#pass(material, target, z);
    }
    material.dispose();
    return texture;
  }
}
