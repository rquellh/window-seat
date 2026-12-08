/** Where you can fly. */
import type { Route, RouteId } from './types.ts';

/** In the order the departures board lists them. */
export const ROUTES: Record<RouteId, Route> = {
  savannah: {
    from: { code: 'ATL', city: 'Atlanta' },
    to: { code: 'SAV', city: 'Savannah' },
    minutes: 45,
    plan: [0, 60, 110, 132, 175, 300, 1200, 1250, 2100, 2500, 2662, 2700],
    weather: 'rain',
    view: 'Sunset',
  },
  tromso: {
    from: { code: 'OSL', city: 'Oslo' },
    to: { code: 'TOS', city: 'Tromsø' },
    minutes: 90,
    plan: [0, 60, 110, 132, 175, 300, 2400, 2460, 4800, 5200, 5362, 5400],
    weather: 'snow',
    view: 'Northern lights',
    climbBank: 2,
  },
  juneau: {
    from: { code: 'SEA', city: 'Seattle' },
    to: { code: 'JNU', city: 'Juneau' },
    minutes: 25,
    plan: [0, 45, 85, 105, 145, 230, 680, 725, 1130, 1330, 1465, 1500],
    weather: 'rain',
    view: 'Mount Rainier',
    // the sun is rising, not setting: this is as far as it goes before the towns would light up
    keys: { sun: [0, 0.02, 0.04, 0.06, 0.1, 0.13, 0.2, 0.23, 0.28, 0.34, 0.38, 0.4] },
  },
};

export function isRouteId(name: string): name is RouteId {
  return Object.hasOwn(ROUTES, name);
}

export const ROUTE_IDS = Object.keys(ROUTES).filter(isRouteId);
