import { MathUtils, Vector3 } from 'three';
import type { BufferAttribute, PerspectiveCamera } from 'three';
import { clamp } from '../math.ts';
/** What the camera sees: where the windows are on the page, and which way they look. */
import { must } from '../must.ts';
import type { Rect } from '../types.ts';
import { GEO } from '../view.ts';
import type { View } from '../view.ts';
import type { Uniforms } from './uniforms.ts';

/** Part of the picture: 0 to 1, from the bottom left. */
export interface Area {
  left: number;
  right: number;
  bottom: number;
  top: number;
}

/** How big the page is, in CSS pixels, and how many real pixels each is. */
export interface PageSize {
  width: number;
  height: number;
  dpr: number;
}

export interface Framing {
  /** The windows that are in view: yours, then the next one forward. */
  windows: Array<Area>;
  /** Directions near your window's edges, in radians from forward. */
  azimuthLeft: number;
  azimuthRight: number;
  /** How far up you can see, in radians. */
  elevationTop: number;
}

const OUT_OF_VIEW: Area = { left: 2, right: 2, bottom: 2, top: 2 };

/** The box around the next window forward, in CSS pixels. */
function nextWindowRect(camera: PerspectiveCamera, { width, height }: PageSize): Rect {
  const { x, y, w, h } = GEO.win;
  const corners = [-0.5, 0.5].flatMap((i) =>
    [-0.5, 0.5].map((j) =>
      new Vector3(x + GEO.pitch + i * w, y + j * h, GEO.wallZ).project(camera),
    ),
  );
  const xs = corners.map((corner) => ((corner.x + 1) / 2) * width);
  const ys = corners.map((corner) => ((1 - corner.y) / 2) * height);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: left, y: top, w: Math.max(...xs) - left, h: Math.max(...ys) - top };
}

/** The part of the picture a window takes up, with a margin; null if it is out of view. */
function areaOf({ x, y, w, h }: Rect, { width, height }: PageSize): Area | null {
  const margin = Math.max(6, w * 0.05);
  const x0 = clamp(x - margin, 0, width);
  const x1 = clamp(x + w + margin, 0, width);
  const y0 = clamp(y - margin, 0, height);
  const y1 = clamp(y + h + margin, 0, height);
  const inView = x1 - x0 > 2 && y1 - y0 > 2;
  if (!inView) {
    return null;
  }
  return { left: x0 / width, right: x1 / width, bottom: 1 - y1 / height, top: 1 - y0 / height };
}

/** Makes six corners, from `start` on, cover an area of the picture. */
function coverArea(corners: BufferAttribute, start: number, area: Area): void {
  const x0 = area.left * 2 - 1;
  const x1 = area.right * 2 - 1;
  const y0 = area.bottom * 2 - 1;
  const y1 = area.top * 2 - 1;
  corners.setXYZ(start, x0, y0, 0);
  corners.setXYZ(start + 1, x1, y0, 0);
  corners.setXYZ(start + 2, x1, y1, 0);
  corners.setXYZ(start + 3, x0, y0, 0);
  corners.setXYZ(start + 4, x1, y1, 0);
  corners.setXYZ(start + 5, x0, y1, 0);
  corners.needsUpdate = true;
}

const azimuth = ({ x, z }: Vector3): number => Math.atan2(z, x);

/** Works out the framing, tells the shaders, and fits the backdrop's corners to the windows. */
export function frameView(
  view: View,
  page: PageSize,
  uniforms: Uniforms,
  corners: BufferAttribute,
): Framing {
  const { camera } = view;
  camera.updateMatrixWorld();
  const tangentY = Math.tan((camera.fov * MathUtils.DEG2RAD) / 2);
  const tangentX = tangentY * camera.aspect;
  const { uRight, uUp, uForward } = uniforms;
  camera.matrixWorld.extractBasis(uRight.value, uUp.value, uForward.value);
  uRight.value.multiplyScalar(tangentX);
  uUp.value.multiplyScalar(tangentY);
  uForward.value.negate();
  uniforms.uTangents.value.set(tangentX * tangentX, tangentY * tangentY, 0, 0);
  const pixelAngle = (camera.fov * MathUtils.DEG2RAD) / (page.height * Math.min(page.dpr, 2));
  uniforms.uFootprint.value = pixelAngle * 1.3;

  const yours = view.rect();
  const areas = [areaOf(yours, page), areaOf(nextWindowRect(camera, page), page)];
  const areaUniforms = [uniforms.uYourWindow, uniforms.uNextWindow];
  for (const [i, area] of areas.entries()) {
    const { left, right, bottom, top } = area ?? OUT_OF_VIEW;
    must(areaUniforms[i]).value.set(left, bottom, right, top);
    coverArea(corners, i * 6, area ?? OUT_OF_VIEW);
  }

  /** The direction through a point of your window. */
  const through = (x: number, y: number): Vector3 =>
    new Vector3(
      ((yours.x + yours.w * x) / page.width) * 2 - 1,
      1 - ((yours.y + yours.h * y) / page.height) * 2,
      0.5,
    )
      .unproject(camera)
      .sub(camera.position)
      .normalize();
  return {
    windows: areas.filter((area) => area !== null),
    azimuthLeft: azimuth(through(0.05, 0.5)),
    azimuthRight: azimuth(through(0.95, 0.5)),
    elevationTop: Math.asin(through(0.62, 0.03).y),
  };
}
