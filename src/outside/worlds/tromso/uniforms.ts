import type { IUniform, Texture } from 'three';
import type { Uniforms } from '../../uniforms.ts';

/** An X is meters ahead of you. */
export function createOwnUniforms() {
  const terrain: IUniform<Texture | null> = { value: null };
  return {
    /** 1 at Oslo, 0 on the way into Tromsø. */
    uOslo: { value: 1 },
    /** Meters flown from the gate. */
    uApronX: { value: 0 },
    uCityX: { value: 1e5 },
    uRunwayX: { value: 1e5 },
    uTerminalX: { value: 1e5 },
    /** How strong the northern lights are, and how far they have unfurled, 0 to 1. */
    uAurora: { value: 0 },
    uUnfurl: { value: 1 },
    /** How far above the mountains they hang; 1 is the usual height. */
    uAuroraHeight: { value: 1 },
    /** Degrees they are turned toward the back. */
    uAuroraTurn: { value: 0 },
    /** How much of the far mountains rises through the cloud. */
    uRidge: { value: 0 },
    /** The wing's white strobe. */
    uStrobe: { value: 0 },
    /** How far the snow has blown past, in meters, and how much each flake streaks. */
    uSnowShift: { value: 0 },
    uSnowStreak: { value: 0 },
    /** How much snow is in the air. */
    uSnow: { value: 0 },
    /** Mountains and fjords: see shaders/terrain.ts. */
    uTerrain: terrain,
  };
}

export type TromsoUniforms = Uniforms & ReturnType<typeof createOwnUniforms>;
