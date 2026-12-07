/** The addresses specs open (relative: the config's baseURL ends in "/"). Times are seconds into the flight. */
export const URLS = {
  GATE: './',
  PREVIEW_AT: (seconds: number) => `?at=${seconds}`,
  FULL_FLIGHT: '?flight=full',
};

export const SONGS = { GATE: 'Foggy Window', BREAKTHROUGH: 'Blue Skies' };

/** When the preview breaks through the clouds. */
export const BREAKTHROUGH = 56;
