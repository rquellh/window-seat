/** The in-flight radio: recorded lofi by several artists, free to use with the credit and link on the page. */
import { createFlight } from './flight.ts';
import { must } from './must.ts';
import type { Playlist, Spot, Track } from './types.ts';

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
    beat: 11.74,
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
    beat: 74.31,
  },
  {
    file: 'music/imaginary-friend.mp3',
    title: 'Imaginary Friend',
    dur: 185.7,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/imaginary-friend-0',
    gain: 0.823,
    beat: 19.22,
  },
  {
    file: 'music/glory-hotel.mp3',
    title: 'Glory Hotel',
    dur: 153.7,
    artist: 'migfus20',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/glory-hotel-lofi',
    gain: 0.996,
    beat: 13.75,
  },
  {
    file: 'music/dream-pop.mp3',
    title: 'Dream Pop',
    dur: 234.3,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://opengameart.org/content/chill-beats-collection',
    gain: 0.854,
    beat: 27.26,
  },
  {
    file: 'music/vintage-hawaii.mp3',
    title: 'Vintage Hawaii',
    dur: 113.3,
    artist: 'Tarush Singhal',
    license: 'CC0',
    url: 'https://opengameart.org/content/vintage-hawaii',
    gain: 1.055,
    beat: 6.7,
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
    beat: 22.54,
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
    beat: 13.35,
  },
  {
    file: 'music/sad-night.mp3',
    title: 'Sad Night',
    dur: 201.3,
    artist: 'Robbero',
    license: 'CC BY 3.0',
    url: 'https://ccmixter.org/files/Robbero/63869',
    gain: 0.975,
    beat: 32.01,
  },
  {
    file: 'music/indigo-dreams.mp3',
    title: 'Indigo Dreams',
    dur: 176.8,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/indigo-dreams',
    gain: 0.987,
    beat: 18.65,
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
    beat: 43.32,
  },
];

/** Seconds of silence the sound leaves after the breakthrough. */
export const LULL = 0.83;
/** Seconds that one song runs over the next. */
const OVERLAP = 3;
/** The most seconds of the breakthrough song to play before its beat, so that it starts inside the cloud. */
const LEAD_IN = 12;

/** Seconds that the longer flight spends below the clouds. */
const LONGEST_CLIMB = must(createFlight('full').events.find((e) => e.name === 'breakthrough')).t;

/** A song's name in a link. */
export function slug(track: Track): string {
  return track.file.slice('music/'.length, -'.mp3'.length);
}

function leadIn(breakthrough: Track): number {
  return Math.min(must(breakthrough.beat), LEAD_IN);
}

export interface DrawOptions {
  tracks?: ReadonlyArray<Track>;
  /** Titles the visitor has heard, the latest last. */
  heard?: ReadonlyArray<string>;
  /** Songs to start with, by slug. Only one with a beat can be the breakthrough song. */
  wanted?: ReadonlyArray<string>;
  /** From 0 up to 1. */
  random?: () => number;
}

/** The songs for one flight: the gate's, then the breakthrough's, then the rest, all of them once. */
export function drawPlaylist(options: DrawOptions = {}): Playlist {
  const { tracks = TRACKS, heard = [], wanted = [], random = Math.random } = options;
  const pick = (from: ReadonlyArray<Track>): Track =>
    must(from[Math.floor(random() * from.length)]);
  /** One of the third heard longest ago, or never. */
  const pickFresh = (from: ReadonlyArray<Track>): Track => {
    const order = from.map((track) => ({
      track,
      at: heard.lastIndexOf(track.title),
      tie: random(),
    }));
    order.sort((a, b) => a.at - b.at || a.tie - b.tie);
    return pick(order.slice(0, Math.ceil(order.length / 3)).map(({ track }) => track));
  };

  const asked = wanted.flatMap((name) => tracks.filter((track) => slug(track) === name));
  const isFree = (track: Track): boolean => track.beat !== undefined && track !== asked[0];
  const breakthrough = asked.find(isFree) ?? pickFresh(tracks.filter(isFree));
  // the gate's song must last until the breakthrough song starts
  const stay = LONGEST_CLIMB + LULL - leadIn(breakthrough);
  const others = tracks.filter((track) => track !== breakthrough);
  const suited = others.filter((t) => t.dur > stay && t.artist !== breakthrough.artist);
  const gate = asked[0] ?? pickFresh(suited.length > 0 ? suited : others);

  const list = [...new Set([gate, breakthrough, ...asked])];
  const left = new Set(tracks.filter((track) => !list.includes(track)));
  while (left.size > 0) {
    const next = pick(mayFollow(must(list.at(-1)), [...left]));
    left.delete(next);
    list.push(next);
  }
  return list;
}

/** The songs that can come next without, now or later, the same artist twice in a row; all of them if none can. */
function mayFollow(last: Track, left: ReadonlyArray<Track>): ReadonlyArray<Track> {
  const others = left.filter((track) => track.artist !== last.artist);
  // an artist with more than half the songs left has to be every other one from here
  const pressing = others.filter(
    ({ artist }) => left.filter((track) => track.artist === artist).length > left.length / 2,
  );
  return [pressing, others, left].find((songs) => songs.length > 0) ?? [];
}

/**
 * What plays `t` seconds into the flight, `sky` seconds after the breakthrough (negative before it). Song 0 plays from
 * the gate. Song 1 starts inside the cloud, timed so that its beat lands as the lull ends. The rest follow on.
 */
export function songAt(playlist: Playlist, t: number, sky: number): Spot {
  const breakthrough = must(playlist[1]);
  const beat = must(breakthrough.beat);
  let off = sky - LULL + beat;
  if (off < beat - leadIn(breakthrough)) {
    return { i: 0, off: t % must(playlist[0]).dur };
  }
  let i = 1;
  for (;;) {
    const lasts = must(playlist[i]).dur - OVERLAP;
    if (off < lasts) {
      return { i, off };
    }
    off -= lasts;
    i = (i + 1) % playlist.length;
  }
}
