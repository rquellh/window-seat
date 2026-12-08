/** Every route's World. One is made only when its route is chosen. */
import type { RouteId } from '../../types.ts';
import { createJuneau } from './juneau.ts';
import { createSavannah } from './savannah.ts';
import { createTromso } from './tromso.ts';
import type { CreateWorld } from './types.ts';

export const WORLDS: Record<RouteId, CreateWorld> = {
  savannah: createSavannah,
  tromso: createTromso,
  juneau: createJuneau,
};
