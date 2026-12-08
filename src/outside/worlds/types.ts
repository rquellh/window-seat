/**
 * What one flight shows out of the window. Each route has a World of its own, in a file here named after it, with the
 * rest of its code in a folder of the same name. The wing, the sea of cloud and the cloud at the window are shared: a
 * World colors and lights them through the shared uniforms.
 *
 * Savannah's is the example to copy from. Worlds may import its pieces, but must not change them.
 *
 * Coordinates are in CLAUDE.md: +X forward, +Y up, +Z out of the window, in meters, with the eye at the origin. The
 * ground is at y = -uHeight. The plane stays put, and the scenery slides by: something X meters down the route from the
 * gate is at x = X - m.flown.
 *
 * There are two pictures. Aloft (m.aloft) is the sea of cloud from above. The other is the low one, of everything near
 * the ground. They swap where cloud hides the change: in the cloud after takeoff, and in the layer on the way down.
 */
import type { Group, IUniform, Object3D, WebGLRenderTarget } from 'three';
import type { CabinMood, Daylight } from '../../types.ts';
import type { Framing } from '../framing.ts';
import type { Moment } from '../moment.ts';
import type { Uniforms } from '../uniforms.ts';

/**
 * A World's GLSL. All colors are in display (sRGB) values, not linear: nothing here may convert them, since the shaders
 * that draw to the screen do. Time is uTime, which slows down for visitors who want less motion.
 *
 * `low` is a whole fragment shader. The others are pieces put into shared ones, which call the functions listed. They
 * may declare any uniform, shared or the World's own, but none twice in one shader.
 */
export interface WorldShaders {
  /**
   * The sky. Goes into the aloft shader, after COLOR_MATH, and so must declare the palette (PALETTE_UNIFORMS), uSun,
   * uSunVis, uFlown and uNoise, which the pieces after it use too. An aurora or a moon belongs here.
   *
   *     vec3 sky(vec3 ray)                  // all of it but the sun's disc
   *     vec3 sunDisc(vec3 color, vec3 ray)  // the sun or moon, over a color from sky()
   *
   * `ray` is a unit vector, turned into the world.
   */
  sky: string;
  /**
   * The ground from high above, through gaps in the cloud. Goes after `sky`, and must declare uHeight and uFootprint.
   *
   *     vec3 land(vec2 p, float away, vec3 ray)  // p: meters along the route (it repeats every WORLD_REPEAT) and out
   *     vec3 hazeColor(vec3 ray)                 // what the distance fades to, that way; also behind the clouds
   */
  land: string;
  /**
   * What rises through the sea of cloud, far off, and the light on that sea. Goes after `land`.
   *
   *     float distant(vec3 eye, vec3 ray, out vec3 color, out float away)
   *     vec3 lightCloud(vec3 color, vec3 p, vec3 ray)
   *
   * distant() is for a mountain: how much of the pixel it covers, 0 to 1, its color and how many meters away it is. The
   * deck's top is near y = 340, between 0 and 440, and `eye` is (0, uCameraY, 0), from 435 to 795: both are heights above
   * the deck's own base, not the ground. Clouds nearer than `away`, up to 30000, are drawn over it, so its foot is hidden.
   * It runs for every pixel aloft, so return 0 early for rays that cannot hit.
   *
   * lightCloud() may tint a cloud's color at the point p, with the light of an aurora, say. It runs many times a pixel.
   */
  distant: string;
  /**
   * The whole low picture: sky, ground, water. It is drawn with FULLSCREEN_VERTEX, at less than the screen's resolution,
   * and smoothed over many frames. It must end with `gl_FragColor = vec4(color, meters * 0.001)`: lights are hidden behind
   * whatever is nearer than them, and smoothing needs the distance too. The ray through a pixel is
   *
   *     vec2 screen = vUv * 2.0 - 1.0 + uJitter;
   *     vec3 ray = normalize(uRot * (uForward + uRight * screen.x + uUp * screen.y));
   *
   * uReflection, at vUv, is `group` drawn upside down: see `reflects`.
   */
  low: string;
  /**
   * What falls past the window, over the painted picture. Goes after FOG (see shaders/fog.ts for what that declares).
   *
   *     vec3 falling(vec3 color, vec2 q)  // q: this pixel; 1 is the height of the picture, and x grows to the right
   *
   * uRain says how heavily: 0 up high, up to 0.9.
   */
  falling: string;
}

export interface World {
  readonly shaders: WorldShaders;
  /** Its own uniforms, if its shaders need more than the shared ones. Every piece in `shaders` gets them. */
  readonly uniforms: Record<string, IUniform>;
  /**
   * Meshes and lights, standing on the ground at y = 0 (the group itself is moved and turned for you). They are drawn over
   * the painted picture, so a cloud aloft cannot hide a mesh: show meshes only in the low picture. The picture hides lights.
   * Set frustumCulled to false on anything placed by a shader.
   */
  readonly group: Group;
  /** Parts of `group` too small or too far off to show in a reflection. */
  readonly unreflected: Array<Object3D>;
  /** Whether wet tarmac or water mirrors `group` at this moment. It is drawn twice if so: say no when you can. */
  reflects(m: Moment): boolean;
  /**
   * Sets the uniforms for this moment, and moves what is in `group`. It is called every frame, but any moment can come
   * after any other, so it must depend on nothing but the moment.
   *
   * Must set, every frame, since another World may have changed them:
   * - the palette: uZenith to uWing (see palette.ts). The shared wing and clouds are painted with it.
   * - the sun or moon: uSun (toward it; the clouds are lit from that side), uSunVis, uSunRadius, uSunStrength, uStars,
   *   uCirrus
   * - cloud at the window: uFogColor, uFogSun (how much the sun glows through), uFlood (the burst of light at the
   *   breakthrough; 0 for none)
   * - the ground: uHazeRange, uMeshHazeRange, uLit, uAmbientUp, uAmbientDown
   *
   * May set; they are put back to normal before every frame (see atmosphere.ts):
   * - uFogFold, uFloodColor (the colors of the cloud's folds, and of uFlood)
   * - uCloudAmount, uTower (how solid the sea of cloud is; its tall clouds, 1 or 0 for none)
   * - uOpen, uRain, and the rest that atmosphere.ts sets from the flight
   *
   * Must not set: uLightDir, uSunInCabin and uSunAt, which follow from uSun, or anything about the camera and the frame.
   */
  update(m: Moment, framing: Framing): void;
  /** How much direct sunlight comes into the cabin, 0 to 1: shafts of it, and bright patches. Comes after update(). */
  sunlight(m: Moment, framing: Framing): number;
  /** May change the light that comes into the cabin, worked out from the palette. Comes after sunlight(). */
  tuneDaylight?(light: Daylight, m: Moment): void;
  /** The weather on the windows, and the cabin's own lights. */
  mood(m: Moment): CabinMood;
  /** Frees everything it made: see dispose.ts for `group`. The painted picture's own shaders are freed for you. */
  dispose(): void;
}

export interface BakeOptions {
  /** Pixels along each side. */
  size?: number;
  uniforms?: Record<string, IUniform>;
}

/** What a World is made with. */
export interface WorldTools {
  /** The shared uniforms. Make every material with createMaterial(uniforms, ...), so that they all agree. */
  uniforms: Uniforms;
  /**
   * Draws a fragment shader (with vUv) once, into a texture that repeats, such as a map of mountains. Unlike code run in
   * each frame, it can be slow. Dispose of it in dispose().
   */
  bake(fragmentShader: string, options?: BakeOptions): WebGLRenderTarget;
}

export type CreateWorld = (tools: WorldTools) => World;
