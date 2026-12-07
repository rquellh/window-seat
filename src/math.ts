export function clamp(v: number, low = 0, high = 1): number {
  return Math.min(high, Math.max(low, v));
}

export function mix(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

/** 0 below `a`, 1 above `b`, and an S-curve between, as in GLSL. */
export function smoothstep(a: number, b: number, v: number): number {
  const k = clamp((v - a) / (b - a));
  return k * k * (3 - 2 * k);
}

/** The remainder, never negative. */
export function mod(a: number, n: number): number {
  return ((a % n) + n) % n;
}
