/**
 * The shapes of a seat's back: one padded body with everything else laid on it. Meters, from the middle of the seat at
 * the height of the tray; the back faces -X, toward you.
 */
import { CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import type { BufferGeometry } from 'three';
import { clamp, mix, smoothstep } from '../math.ts';
import { float } from './glsl.ts';
import { SEAT, TRAY, TRAY_Y } from './layout.ts';
import { roundedRect, surfaceGrid } from './shapes.ts';

/** The top and bottom, and where the top starts to round over. */
const TOP = 0.378;
const ROUND = 0.295;
const BOTTOM = -0.69;

/** The middle of the body, seen from above. */
const MIDDLE = 0.055;

/** The seam under the headrest: its height in the middle, and how it sags to the sides. */
export const SEAM = { y: 0.278, sag: 0.45 };

/** The cloth over the headrest: half its width, and the height of its hem. */
export const COVER = { half: 0.116, hem: 0.301, round: 0.014 };

/** The pocket, as seen: half its width, its bottom and top, and how far it stands out. */
export const POUCH = { half: 0.155, bottom: 0.104, top: 0.199, bow: 0.03 };

/** How wide the lip round the tray's hollow is, with a little play. */
const LIP = 0.013;

/** Where the tray stows: half its width, its top and bottom, and the radius of its corners. */
export const HOUSING = {
  half: (TRAY.z1 - TRAY.z0) / 2 + LIP,
  top: 0.082,
  bottom: 0.082 - (TRAY.x1 - TRAY.x0) - 2 * LIP,
  radius: TRAY.radius + LIP,
};

/** GLSL for `q`, where `p` is on the back of either seat. */
export const ON_SEAT = /* glsl */ `
  vec3 q = p - vec3(${float(SEAT.x)}, ${float(TRAY_Y)}, ${float(SEAT.z)});
  q.xy = mat2(${float(Math.cos(SEAT.lean))}, ${float(-Math.sin(SEAT.lean))},
    ${float(Math.sin(SEAT.lean))}, ${float(Math.cos(SEAT.lean))}) * q.xy;
  if (q.z < -.25) q.z += ${float(SEAT.spacing)};
`;

/** How much of its full size the body has at a height: all of it, until the top rounds over. */
function rounding(y: number, square: number): number {
  const k = clamp((y - ROUND) / (TOP - ROUND));
  return (1 - k ** square) ** (1 / square);
}

/** Half the width: broad shoulders, narrowing to a headrest with slight wings. */
function halfWidth(y: number): number {
  const shoulders = 0.203 + 0.008 * smoothstep(-0.15, 0.1, y);
  const full = shoulders - 0.051 * smoothstep(0.1, 0.285, y) + 0.009 * smoothstep(0.275, 0.335, y);
  return full * rounding(y, 2.7);
}

/** How square the body is, seen from above: flatter where the tray stows. */
function squareness(y: number): number {
  return mix(5, 2.7, smoothstep(0.08, 0.24, y));
}

/** Half the thickness. The headrest is fuller, and the seam pulls in. */
function halfDepth(y: number, z: number): number {
  const seam = (y - SEAM.y + SEAM.sag * z * z) / 0.011;
  const full = MIDDLE + 0.009 * smoothstep(SEAM.y, 0.33, y) - 0.006 * Math.exp(-seam * seam);
  return full * rounding(y, 2.6);
}

function thickness(y: number, z: number): number {
  const side = clamp(Math.abs(z) / Math.max(1e-6, halfWidth(y)));
  const square = squareness(y);
  return halfDepth(y, z) * (1 - side ** square) ** (1 / square);
}

/** How far forward the back's cloth is at a place on it. */
export function backX(y: number, z: number): number {
  return MIDDLE - thickness(y, z);
}

function power(v: number, square: number): number {
  return Math.sign(v) * Math.abs(v) ** (2 / square);
}

export function bodyGeometry(): BufferGeometry {
  return surfaceGrid(96, 130, (u, v, point) => {
    let y = mix(BOTTOM, 0, v / 0.15);
    if (v > 0.65) {
      y = mix(ROUND, TOP, Math.sin((clamp((v - 0.65) / 0.35) * Math.PI) / 2));
    } else if (v > 0.15) {
      y = mix(0, ROUND, (v - 0.15) / 0.5);
    }
    const square = squareness(y);
    const angle = (2 * u - 1) * Math.PI;
    const z = halfWidth(y) * power(Math.sin(angle), square);
    point.set(MIDDLE - halfDepth(y, z) * power(Math.cos(angle), square), y, z);
  });
}

/** The cord sewn along the edge, up one side, over the top and down the other. */
export function pipingGeometry(): BufferGeometry {
  const side: Array<Vector3> = [];
  for (let i = 0; i <= 60; i++) {
    const k = i / 60;
    const y = k < 0.75 ? mix(-0.4, ROUND, k / 0.75) : mix(ROUND, TOP, Math.sin((k - 0.75) * 6.283));
    const z = 0.965 * halfWidth(y);
    side.push(new Vector3(backX(y, z) - 0.0005, y, z));
  }
  const other = side.slice(0, -1).map(({ x, y, z }) => new Vector3(x, y, -z));
  const path = new CatmullRomCurve3([...side, ...other.toReversed()]);
  return new TubeGeometry(path, 360, 0.0026, 8);
}

/** The height of the top of the body, off to one side. */
function topAt(z: number): number {
  let low = ROUND;
  let high = TOP;
  for (let i = 0; i < 30; i++) {
    const y = (low + high) / 2;
    if (halfWidth(y) > Math.abs(z)) {
      low = y;
    } else {
      high = y;
    }
  }
  return low;
}

/** A thin cloth laid over the headrest. */
export function coverGeometry(): BufferGeometry {
  return surfaceGrid(56, 56, (u, v, point) => {
    const across = 2 * u - 1;
    const z = across * COVER.half;
    const angle = v * 2.6;
    const high = Math.sin(angle);
    // its corners are round, and it hangs in soft waves, a little free of the headrest
    const hem = COVER.hem + COVER.round * Math.abs(across) ** 12 + 0.001 * Math.cos(z * 34 + 0.6);
    const y = mix(hem, topAt(z), high);
    const free = 0.002 + (0.0025 + 0.002 * Math.cos(z * 52 + 1)) * (1 - high);
    const deep = thickness(y, z) + free * (1 - 0.6 * high);
    point.set(MIDDLE + (angle < Math.PI / 2 ? -deep : deep), y + 0.002 * high, z);
  });
}

/** Where the pocket's cloth goes: `across` is -1 to 1, and `up` is 0 to 1. */
function placePouch(across: number, up: number, point: Vector3): Vector3 {
  const side = Math.abs(across);
  const z = across * POUCH.half;
  const bottom = POUCH.bottom + 0.032 * side ** 7;
  const y = mix(bottom, POUCH.top - 0.004 * (1 - side * side) - 0.011 * side ** 9, up);
  const full = (1 - side ** 5) * Math.sin((Math.min(1, up / 0.42) * Math.PI) / 2) - 0.03 * up * up;
  return point.set(backX(y, z) + 0.002 - POUCH.bow * full, y, z);
}

export function pouchGeometry(): BufferGeometry {
  return surfaceGrid(56, 24, (u, v, point) => {
    placePouch(2 * u - 1, v, point);
  });
}

/** The band along the pocket's mouth. */
export function bandGeometry(): BufferGeometry {
  const points = Array.from({ length: 41 }, (_, i) =>
    placePouch((i / 20 - 1) * 0.995, 1, new Vector3()),
  );
  return new TubeGeometry(new CatmullRomCurve3(points), 100, 0.0028, 8);
}

/** The housing's profile: how far in from its outline, and how far forward of the cloth. */
const PROFILE = [
  [-0.001, 0.003],
  [0, -0.001],
  [0.002, -0.0032],
  [0.005, -0.004],
  [0.008, -0.003],
  [0.0098, 0],
  [0.011, 0.006],
  [0.012, 0.012],
  [0.0135, 0.0155],
  [0.018, 0.0165],
  [0.03, 0.0168],
] as const;

/** A shallow plastic tub with a rolled lip, let into the cloth. */
export function housingGeometry(): BufferGeometry {
  const { half, top, bottom, radius } = HOUSING;
  const height = top - bottom;
  const columns = 320;
  const outline = roundedRect(2 * half, height, radius).getSpacedPoints(columns);
  return surfaceGrid(columns, PROFILE.length, (u, v, point) => {
    const corner = outline[Math.round(u * columns)];
    const step = PROFILE[Math.round(v * PROFILE.length)];
    let z = 0;
    let y = 0;
    let deep = 0.0168;
    if (corner && step) {
      const coreZ = clamp(corner.x, radius - half, half - radius);
      const coreY = clamp(corner.y, radius - height / 2, height / 2 - radius);
      const scale = 1 - step[0] / radius;
      z = coreZ + (corner.x - coreZ) * scale;
      y = coreY + (corner.y - coreY) * scale;
      deep = step[1];
    }
    y += (top + bottom) / 2;
    point.set(backX(y, z) + deep, y, z);
  });
}
