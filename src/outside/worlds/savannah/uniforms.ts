import type { Uniforms } from '../../uniforms.ts';

/** An X is meters ahead of you. */
export function createOwnUniforms() {
  return {
    uMarsh: { value: 0 },
    /** 1 at Atlanta, 0 on the way into Savannah. */
    uAtlanta: { value: 1 },
    /** Meters flown from the gate. */
    uApronX: { value: 0 },
    uBridgeX: { value: 1e5 },
    uRunwayX: { value: 1e5 },
    uTerminalX: { value: 1e5 },
  };
}

export type SavannahUniforms = Uniforms & ReturnType<typeof createOwnUniforms>;
