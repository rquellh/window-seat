/** The in-flight radio: recorded lofi by several artists, free to use with the credit shown on the page. */
import { must } from './must.ts';
import type { Spot, Track } from './types.ts';

export const TRACKS: Array<Track> = [
  {
    file: 'music/foggy-window.mp3',
    title: 'Foggy Window',
    dur: 179.2,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/foggy-window',
    gain: 0.621,
  },
  {
    file: 'music/blue-skies.mp3',
    title: 'Blue Skies',
    dur: 171.8,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://opengameart.org/content/happy-lo-fi-lofi-collection',
    gain: 0.684,
  },
  {
    file: 'music/cloud-watching.mp3',
    title: 'Cloud Watching',
    dur: 166.4,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/cloud-watching',
    gain: 0.973,
  },
  {
    file: 'music/perspective.mp3',
    title: 'Perspective',
    dur: 160.2,
    artist: 'Darkroom',
    license: 'CC BY 3.0',
    url: 'https://ccmixter.org/files/mactonite/65604',
    gain: 0.708,
  },
  {
    file: 'music/imaginary-friend.mp3',
    title: 'Imaginary Friend',
    dur: 185.7,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/imaginary-friend-0',
    gain: 0.823,
  },
  {
    file: 'music/glory-hotel.mp3',
    title: 'Glory Hotel',
    dur: 153.7,
    artist: 'migfus20',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/glory-hotel-lofi',
    gain: 0.996,
  },
  {
    file: 'music/dream-pop.mp3',
    title: 'Dream Pop',
    dur: 234.3,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://opengameart.org/content/chill-beats-collection',
    gain: 0.854,
  },
  {
    file: 'music/vintage-hawaii.mp3',
    title: 'Vintage Hawaii',
    dur: 113.3,
    artist: 'Tarush Singhal',
    license: 'CC0',
    url: 'https://opengameart.org/content/vintage-hawaii',
    gain: 1.055,
  },
  {
    file: 'music/losttrack.mp3',
    title: 'lostTrack',
    dur: 192.1,
    artist: 'airtone',
    license: 'CC BY 3.0',
    url: 'https://ccmixter.org/files/airtone/64772',
    gain: 1.806,
  },
  {
    file: 'music/chilled-lofi-beat.mp3',
    title: 'Chilled Lofi Beat',
    dur: 127.6,
    artist: 'Bogart VGM',
    license: 'CC BY 3.0',
    url: 'https://opengameart.org/content/chilled-lofi-beat',
    gain: 0.999,
  },
  {
    file: 'music/broken-glimmers.mp3',
    title: 'Broken Glimmers',
    dur: 202.8,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/broken-glimmers',
    gain: 1.257,
  },
  {
    file: 'music/clouds.mp3',
    title: 'Clouds',
    dur: 224.6,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://opengameart.org/content/happy-lo-fi-lofi-collection',
    gain: 0.818,
  },
  {
    file: 'music/sad-night.mp3',
    title: 'Sad Night',
    dur: 201.3,
    artist: 'Robbero',
    license: 'CC BY 3.0',
    url: 'https://ccmixter.org/files/Robbero/63869',
    gain: 0.975,
  },
  {
    file: 'music/indigo-dreams.mp3',
    title: 'Indigo Dreams',
    dur: 176.8,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/indigo-dreams',
    gain: 0.987,
  },
  {
    file: 'music/good-night.mp3',
    title: 'Good Night',
    dur: 195.1,
    artist: 'John Dope',
    license: 'CC BY 3.0',
    url: 'https://ccmixter.org/files/JohnDope/60163',
    gain: 0.938,
  },
  {
    file: 'music/goodbye-i-hope-we-meet-again.mp3',
    title: 'Goodbye, I Hope We Meet Again',
    dur: 197.9,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/goodbye-i-hope-we-meet-again',
    gain: 1.107,
  },
];

/** Seconds into track 1 that its beat comes in. */
export const BEAT = 11.7;
/** Seconds of silence the sound leaves after the breakthrough. */
export const LULL = 0.83;
/** Seconds that one song runs over the next. */
const OVERLAP = 3;

// Track 0 plays from the gate. Track 1 starts inside the cloud, timed so that its beat lands as the lull ends. The rest
// follow on. These are the starts of tracks 1 and up, in seconds after the breakthrough.
const starts: Array<number> = [];
let end = LULL - BEAT;
for (const track of TRACKS.slice(1)) {
  starts.push(end);
  end += track.dur - OVERLAP;
}

/** What plays `t` seconds into the flight, `sky` seconds after the breakthrough (negative before it). */
export function songAt(t: number, sky: number): Spot {
  const first = must(starts[0]);
  if (sky < first) {
    return { i: 0, off: t % must(TRACKS[0]).dur };
  }
  const into = first + ((sky - first) % (end - first));
  const n = starts.findLastIndex((start) => start <= into);
  return { i: n + 1, off: into - must(starts[n]) };
}
