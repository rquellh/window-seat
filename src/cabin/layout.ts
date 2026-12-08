/** Where things are in the cabin. */
import { Vector3 } from 'three';
import { GEO } from '../view.ts';

export const WINDOW = GEO.win;
export const PANE_Z = GEO.wallZ;

/** The middle of each window along the cabin: yours, then the next one forward. */
export const WINDOW_XS = [WINDOW.x, WINDOW.x + GEO.pitch] as const;

/** How square the windows are: the power of their superellipse. 2 would be an ellipse. */
export const SQUARENESS = 3.1;

/** The seat ahead: how far it leans back, and how far inboard the one beside it is. */
export const SEAT = { x: GEO.seatX, z: 0.145, lean: 0.085, spacing: 0.5 };

/** The tray, seen from above, and the height of its top. It fits the hollow it stows in. */
export const TRAY = {
  x0: SEAT.x - 0.345,
  x1: SEAT.x - 0.018,
  z0: SEAT.z - 0.174,
  z1: SEAT.z + 0.174,
  radius: 0.028,
};
export const TRAY_Y = -0.222;

/** How far into the cabin the wall reaches at a height: curved above, with a ledge below. */
export function wallZ(y: number): number {
  if (y > 0.06) {
    const above = y - 0.06;
    return 0.442 - 0.62 * above * above - 0.5 * above * above * above;
  }
  if (y > -0.315) {
    return 0.442;
  }
  if (y > -0.345) {
    const k = (-0.315 - y) / 0.03;
    return 0.442 - 0.05 * Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k)));
  }
  return 0.392 + Math.min(0.02, (-0.345 - y) * 0.3);
}

const SIGN_Y = 0.203;

/** The seat belt sign, on the wall between the windows. */
export const SIGN = new Vector3(WINDOW.x + GEO.pitch / 2, SIGN_Y, wallZ(SIGN_Y) - 0.004);
