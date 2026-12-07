/** Where things are on the page, in CSS pixels. */
import { clamp } from '../math.ts';

export interface Layout {
  w: number;
  h: number;
  dpr: number;
  /** The height above the controls. */
  clearH: number;
  phone: boolean;
  wide: boolean;
  /** The height of a window; most things are sized by it. */
  unit: number;
  /** The middle of your window. */
  cx: number;
  cy: number;
  /** Half the width of a window. */
  halfW: number;
  /** From one window to the next. */
  pitch: number;
  /** The middles of the windows, yours first. */
  windows: Array<number>;
  /** The edges of the view through all the windows, from the middle of yours. */
  left: number;
  right: number;
  /** The same, with room to tilt. */
  viewLeft: number;
  viewRight: number;
  tray: { y: number; right: number; glassX: number; glassH: number };
  /** The right edge of the seat in front; 0 hides it. */
  seatX: number;
  /** The seat belt sign. */
  sign: { x: number; y: number };
}

type WindowPlace = Pick<Layout, 'unit' | 'cx' | 'cy'>;

function placeWindow(w: number, clearH: number): WindowPlace {
  if (w < 560) {
    const unit = Math.min(clearH * 0.6, w * 1.09);
    return { unit, cx: w / 2, cy: Math.max(64, clearH * 0.085) + unit * 0.58 };
  }
  if (w < 980) {
    return { unit: Math.min(clearH * 0.76, w * 0.86), cx: w * 0.53, cy: clearH * 0.47 };
  }
  const unit = Math.min(clearH * 0.79, w * 0.56);
  const outerW = unit * 0.7 + unit * 0.17;
  const cx = Math.max(w * 0.565, 370 + outerW / 2 + 70);
  return { unit, cx: Math.min(cx, w - outerW / 2 - 30), cy: clearH * 0.485 };
}

function placeTray(w: number, clearH: number, windowLeft: number): Layout['tray'] {
  if (w < 560) {
    const right = w * 0.74;
    return { y: clearH - 46, right, glassX: right - 46, glassH: 62 };
  }
  const right = Math.min(windowLeft, w * 0.52);
  return {
    y: clearH - Math.max(34, clearH * 0.052),
    right,
    glassX: right - 70,
    glassH: Math.min(104, clearH * 0.125),
  };
}

function placeSign(w: number, x: number, y: number): Layout['sign'] {
  if (w < 560) {
    return { x: w - 46, y: 34 };
  }
  if (x > w - 40) {
    return { x: w - 46, y: 30 };
  }
  return { x, y: Math.max(26, y) };
}

function placeSeat(phone: boolean, wide: boolean): number {
  if (phone) {
    return 0;
  }
  return wide ? 76 : 46;
}

export function computeLayout(w: number, h: number, dpr: number, inset: number): Layout {
  const clearH = Math.max(200, h - inset);
  const phone = w < 560;
  const wide = w >= 980;
  const { unit, cx, cy } = placeWindow(w, clearH);
  const halfW = unit * 0.35;
  const pitch = unit * 0.95;
  const windows = [cx];
  if (!phone && cx + pitch - halfW < w + 20) {
    windows.push(cx + pitch);
  }
  if (!phone && !wide && cx - pitch + halfW > 0) {
    windows.push(cx - pitch);
  }
  let left = -halfW - 4;
  let right = halfW + 4;
  for (const x of windows) {
    left = Math.min(left, Math.max(-cx, x - cx - halfW));
    right = Math.max(right, Math.min(w - cx, x - cx + halfW));
  }
  return {
    w,
    h,
    dpr: clamp(dpr, 1, 2),
    clearH,
    phone,
    wide,
    unit,
    cx,
    cy,
    halfW,
    pitch,
    windows,
    left,
    right,
    viewLeft: left - unit * 0.12,
    viewRight: right + unit * 0.12,
    tray: placeTray(w, clearH, cx - halfW * 0.55),
    seatX: placeSeat(phone, wide),
    sign: placeSign(w, cx + pitch / 2, cy - unit * 0.5),
  };
}
