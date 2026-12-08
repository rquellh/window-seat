/** The addresses specs open (relative: the config's baseURL ends in "/"). Times are seconds into the flight. */
const SAME_SONGS = 'songs=foggy-window,blue-skies';

export const URLS = {
  /** Songs drawn at random. */
  SHUFFLED: './',
  GATE: `?${SAME_SONGS}`,
  GATE_TO: (route: string) => `?${SAME_SONGS}&to=${route}`,
  PREVIEW_AT: (seconds: number) => `?${SAME_SONGS}&at=${seconds}`,
  FULL_FLIGHT: (songs: Array<string>) => `?flight=full&songs=${songs.join(',')}`,
};

/** The songs of every address but SHUFFLED; on the first flight only. */
export const SONGS = { GATE: 'Foggy Window', BREAKTHROUGH: 'Blue Skies' };

/** When the preview breaks through the clouds. */
export const BREAKTHROUGH = 56;
