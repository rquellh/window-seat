import { Vector2, Vector3 } from 'three';
import type { IUniform, Texture } from 'three';
import type { Uniforms } from '../../uniforms.ts';

const vector = (): IUniform<Vector3> => ({ value: new Vector3() });
const texture = (): IUniform<Texture | null> => ({ value: null });

/** An X is meters ahead of you. */
export function createOwnUniforms() {
  return {
    uRainier: texture(),
    /** Which way it is (ahead, then out), and how much the air hides it, 0 to 1. */
    uRainierAt: vector(),
    uRange: texture(),
    /** How clear the far peaks are, 0 to 1, and how far around they have slid. */
    uRangeAt: { value: new Vector2() },
    uPassage: texture(),
    uFjord: texture(),
    uSnowLit: vector(),
    uSnowShade: vector(),
    uRockLit: vector(),
    uRockShade: vector(),
    /** 1 at Seattle, 0 on the way into Juneau. */
    uSeattle: { value: 1 },
    /** Meters flown from the gate. */
    uApronX: { value: 0 },
    /** Where you stop, the middle of the fjord's map. */
    uFjordX: { value: 0 },
    uRunwayX: { value: 1e5 },
    uTerminalX: { value: 1e5 },
    /** Each fishing boat's X, its Z, and which way it goes, 1 or -1. */
    uBoats: { value: [new Vector3(), new Vector3(), new Vector3()] },
  };
}

export type JuneauUniforms = Uniforms & ReturnType<typeof createOwnUniforms>;
