/** The in-flight radio: recorded lofi by several artists, free to use with the credit and link on the page. */
import { createFlight } from './flight.ts';
import { must } from './must.ts';
import { ROUTE_IDS } from './routes.ts';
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
    file: 'music/broken-glimmers.mp3',
    title: 'Broken Glimmers',
    dur: 202.8,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/broken-glimmers',
    gain: 1.257,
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
  {
    file: 'music/cold-rainy.mp3',
    title: 'Cold & Rainy',
    dur: 148.6,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/cold-rainy',
    gain: 0.74,
    beat: 21.37,
  },
  {
    file: 'music/walking-to-the-park-at-3-a-m.mp3',
    title: 'Walking to the Park at 3 A.M.',
    dur: 193.4,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/walking-to-the-park-at-3-am',
    gain: 1.413,
    beat: 20.81,
  },
  {
    file: 'music/laundry-on-the-wire.mp3',
    title: 'Laundry On The Wire',
    dur: 179.5,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://opengameart.org/content/lo-fi-and-chill-collection',
    gain: 1.142,
    beat: 12.03,
  },
  {
    file: 'music/greenery.mp3',
    title: 'Greenery',
    dur: 199.3,
    artist: '1000 Handz',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/1000-handz/cc-by-free-to-use-chillstudylounge-instrumentals/greenery/',
    gain: 0.862,
    beat: 6.91,
  },
  {
    file: 'music/first-snow.mp3',
    title: 'First Snow',
    dur: 169.3,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://opengameart.org/content/lo-fi-and-chill-collection',
    gain: 0.976,
    beat: 11.74,
  },
  {
    file: 'music/this-feeling.mp3',
    title: 'This Feeling',
    dur: 159.6,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/this-feeling',
    gain: 0.94,
    beat: 18.02,
  },
  {
    file: 'music/im-lost-but-thats-ok.mp3',
    title: "I'm Lost, But That's OK",
    dur: 151.6,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/im-lost-but-thats-ok',
    gain: 1.012,
  },
  {
    file: 'music/it-was-just-a-dream.mp3',
    title: 'It Was Just a Dream',
    dur: 144.2,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/it-was-just-a-dream',
    gain: 0.843,
    beat: 16.02,
  },
  {
    file: 'music/a-cup-of-tea.mp3',
    title: 'A Cup of Tea',
    dur: 168.1,
    artist: 'TAD',
    license: 'CC0',
    url: 'https://opengameart.org/content/lofi-compilation',
    gain: 1.068,
  },
  {
    file: 'music/its-going-to-be-a-good-day.mp3',
    title: "It's Going to Be a Good Day",
    dur: 128.1,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/its-going-to-be-a-good-day',
    gain: 0.795,
  },
  {
    file: 'music/sleepy-head.mp3',
    title: 'Sleepy Head',
    dur: 223.9,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/sleepy-head',
    gain: 0.813,
  },
  {
    file: 'music/pale-season.mp3',
    title: 'Pale Season',
    dur: 199.7,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/pale-season',
    gain: 2.079,
  },
  {
    file: 'music/lazy-afternoon.mp3',
    title: 'Lazy Afternoon',
    dur: 118.1,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/purrple-cat/signs-of-life/lazy-afternoon-2/',
    gain: 0.777,
  },
  {
    file: 'music/sea-of-stars.mp3',
    title: 'Sea of Stars',
    dur: 135.2,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/purrple-cat/sea-of-stars/sea-of-stars/',
    gain: 0.983,
    beat: 29.18,
  },
  {
    file: 'music/passing-time.mp3',
    title: 'Passing Time',
    dur: 160.2,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/purrple-cat/night-train/passing-time/',
    gain: 0.812,
    beat: 5.45,
  },
  {
    file: 'music/brain-fog.mp3',
    title: 'Brain Fog',
    dur: 134.5,
    artist: 'Purrple Cat',
    license: 'CC BY 4.0',
    url: 'https://opengameart.org/content/brain-fog',
    gain: 0.936,
  },
  {
    file: 'music/sleepy-little-mouse.mp3',
    title: 'Sleepy Little Mouse',
    dur: 164.6,
    artist: 'Tsorthan Grove',
    license: 'CC0',
    url: 'https://opengameart.org/content/sleepy-little-mouse',
    gain: 2.011,
    beat: 13.79,
  },
  {
    file: 'music/lo-fi-relax.mp3',
    title: 'Lo-Fi Relax',
    dur: 109.1,
    artist: 'Melatronic',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/melatronic-1/stylish-hip-hop/lo-fi-relax-1/',
    gain: 0.698,
    beat: 18.82,
  },
  {
    file: 'music/waiting-around.mp3',
    title: 'Waiting Around',
    dur: 145.7,
    artist: 'HoliznaCC0',
    license: 'CC0',
    url: 'https://freemusicarchive.org/music/holiznacc0/public-domain-lofi/waiting-around-lofi-calm/',
    gain: 0.616,
    beat: 10.09,
  },
  {
    file: 'music/chill-lofi-beat.mp3',
    title: 'Chill Lofi Beat',
    dur: 150.6,
    artist: 'AurosonMusic',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/aurosonmusic/single/lo-fi-chill-lofi-beat/',
    gain: 0.764,
    beat: 23.76,
  },
  {
    file: 'music/lowlights.mp3',
    title: 'Lowlights',
    dur: 132.4,
    artist: 'KaizanBlu',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/kaizanblu/single/lowlights/',
    gain: 0.482,
    beat: 25.91,
  },
  {
    file: 'music/dorila-y-mello.mp3',
    title: 'Dorila y Mello',
    dur: 128.9,
    artist: 'Popoi',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/popoi/single/dorila-y-mello/',
    gain: 0.872,
    beat: 23.39,
  },
  {
    file: 'music/morning-routine-tape.mp3',
    title: 'Morning Routine Tape',
    dur: 170.5,
    artist: 'Veslair music',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/veslair-music/everyday-frames/morning-routine-tape/',
    gain: 0.801,
    beat: 11.16,
  },
  {
    file: 'music/artificial-rain.mp3',
    title: 'Artificial Rain',
    dur: 128.1,
    artist: 'Lo-Fi Astronaut',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/lo-fi-astronaut/lo-fi-and-beyond/artificial-rain-lof-i-chill/',
    gain: 0.602,
    beat: 11.69,
  },
  {
    file: 'music/day-off.mp3',
    title: 'Day Off',
    dur: 99.6,
    artist: 'Serat',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/serat/flow-sessions/day-off/',
    gain: 0.7,
  },
  {
    file: 'music/cafezinho-com-leite.mp3',
    title: 'Cafezinho com Leite',
    dur: 121.5,
    artist: 'Popoi',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/popoi/single/cafezinho-com-leite/',
    gain: 1.899,
    beat: 24.06,
  },
  {
    file: 'music/footsteps.mp3',
    title: 'Footsteps',
    dur: 216.2,
    artist: 'JMHBM',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/beat-mekanik/single/footsteps/',
    gain: 0.865,
    beat: 12.05,
  },
  {
    file: 'music/analog.mp3',
    title: 'Analog',
    dur: 128.6,
    artist: 'Lo-Fi Astronaut',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/lo-fi-astronaut/lo-fi-and-beyond/analog-lofi-hopeful/',
    gain: 0.681,
    beat: 14.67,
  },
  {
    file: 'music/late-night-pages.mp3',
    title: 'Late Night Pages',
    dur: 175.6,
    artist: 'Veslair music',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/veslair-music/everyday-frames/late-night-pages/',
    gain: 0.813,
    beat: 10.97,
  },
  {
    file: 'music/golden-hour-scroll.mp3',
    title: 'Golden Hour Scroll',
    dur: 144.2,
    artist: 'Veslair music',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/veslair-music/background-stories/golden-hour-scroll/',
    gain: 0.776,
  },
  {
    file: 'music/phasing.mp3',
    title: 'Phasing',
    dur: 133.8,
    artist: 'Lo-Fi Astronaut',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/lo-fi-astronaut/lo-fi-and-beyond/phasing-lofi-peaceful/',
    gain: 0.702,
    beat: 5.6,
  },
  {
    file: 'music/blue-hour.mp3',
    title: 'Blue Hour',
    dur: 126.6,
    artist: 'KaizanBlu',
    license: 'CC BY 4.0',
    url: 'https://freemusicarchive.org/music/kaizanblu/single/blue-hour/',
    gain: 0.891,
    beat: 21.82,
  },
];

/** Seconds of silence the sound leaves after the breakthrough. */
export const LULL = 0.83;
/** Seconds that one song runs over the next. */
const OVERLAP = 3;
/** The most seconds of the breakthrough song to play before its beat, so that it starts inside the cloud. */
const LEAD_IN = 12;

/** The most seconds that any flight spends below the clouds. */
const LONGEST_CLIMB = Math.max(
  ...ROUTE_IDS.map(
    (route) => must(createFlight('full', route).events.find((e) => e.name === 'breakthrough')).t,
  ),
);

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
