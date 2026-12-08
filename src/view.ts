/** One viewpoint for everything. Metres, from the passenger's eye: +X forward (nose), +Y up, +Z right, out of the window. */
import { PerspectiveCamera, Vector3 } from 'three';
import { clamp } from './math.ts';
import type { Rect } from './types.ts';

export const GEO = {
  /** Inner face of the pane. */
  wallZ: 0.5,
  /** Your window: center and size. */
  win: { x: 0.27, y: -0.04, w: 0.27, h: 0.37 },
  /** Window spacing; the next one forward is at x + pitch. */
  pitch: 0.51,
  /** Back of the seat ahead. */
  seatX: 0.7,
};

const RADIANS = Math.PI / 180;

export interface View {
  camera: PerspectiveCamera;
  resize(w: number, h: number): void;
  /** The box around some points on the page, in CSS pixels. */
  box(points: ReadonlyArray<Vector3>): Rect;
  /** Where your window is on the page. */
  rect(): Rect;
}

/** Where to look, in degrees. Yaw is from forward toward the window; 90 would be square to the wall. */
function aim(aspect: number) {
  const narrow = clamp((1.25 - aspect) / 0.7); // 0 on a desktop, 1 on a phone
  return { yaw: 47 + 11.5 * narrow, tilt: -7.5 - 6.5 * narrow, fov: 58.5 + 17 * narrow };
}

export function createView(): View {
  const camera = new PerspectiveCamera(52, 1.6, 0.02, 60_000);
  let width = 1;
  let height = 1;

  function resize(w: number, h: number): void {
    width = w;
    height = h;
    const { yaw, tilt, fov } = aim(w / h);
    const y = yaw * RADIANS;
    const t = tilt * RADIANS;
    camera.aspect = w / h;
    camera.fov = fov;
    camera.updateProjectionMatrix();
    camera.lookAt(Math.cos(y) * Math.cos(t), Math.sin(t), Math.sin(y) * Math.cos(t));
    camera.updateMatrixWorld(true);
  }

  function box(points: ReadonlyArray<Vector3>): Rect {
    const corners = points.map((point) => point.clone().project(camera));
    const xs = corners.map((corner) => ((corner.x + 1) / 2) * width);
    const ys = corners.map((corner) => ((1 - corner.y) / 2) * height);
    const left = Math.min(...xs);
    const top = Math.min(...ys);
    return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
  }

  function rect(): Rect {
    const { x, y, w, h } = GEO.win;
    const corners = [-0.5, 0.5].flatMap((i) =>
      [-0.5, 0.5].map((j) => new Vector3(x + i * w, y + j * h, GEO.wallZ)),
    );
    return box(corners);
  }

  return { camera, resize, box, rect };
}
