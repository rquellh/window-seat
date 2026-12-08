/** The shapes the modules hand each other. */
import type { Color, Texture, Vector3 } from 'three';

export type FlightKind = 'preview' | 'full';

/** Where a flight goes. */
export type RouteId = 'savannah' | 'tromso' | 'juneau';

/** The weather at the gate. */
export type Weather = 'rain' | 'snow';

export interface Airport {
  code: string;
  city: string;
}

/** What changes through a flight: for each, the value at the start of each phase, then at the end. */
export interface FlightKeys {
  alt: Array<number>;
  speed: Array<number>;
  pitch: Array<number>;
  engine: Array<number>;
  rain: Array<number>;
  sun: Array<number>;
  music: Array<number>;
}

export interface Route {
  from: Airport;
  to: Airport;
  /** How long the full flight is. */
  minutes: number;
  /** When each phase of it starts, in seconds, then its end. */
  plan: Array<number>;
  weather: Weather;
  /** What there is to see, in a word or two. */
  view: string;
  /** Whatever differs from the usual flight. The takeoff roll is always the same, so keep the start and end of that. */
  keys?: Partial<FlightKeys>;
  /** How far the plane banks in the climb, in degrees: less shows more sky. */
  climbBank?: number;
}

export type Phase =
  | 'boarding'
  | 'taxi'
  | 'roll'
  | 'cloud'
  | 'climb'
  | 'cruise'
  | 'turbulence'
  | 'cruise2'
  | 'descent'
  | 'final'
  | 'rollout';

export type EventName =
  | 'welcome'
  | 'chime'
  | 'takeoff'
  | 'liftoff'
  | 'breakthrough'
  | 'level'
  | 'turbulence'
  | 'smooth'
  | 'descent'
  | 'gear'
  | 'touchdown'
  | 'arrive';

export interface FlightEvent {
  name: EventName;
  /** Seconds into the flight. */
  t: number;
}

/** Everything about one moment of a flight. Unless it says otherwise, a number runs from 0 to 1. */
export interface FlightState {
  route: RouteId;
  kind: FlightKind;
  /** Seconds into the flight. */
  t: number;
  /** How much of the flight is done. */
  p: number;
  phase: Phase;
  /** How much of the phase is done. */
  k: number;
  /** Feet. */
  alt: number;
  /** Ground speed; 1 is cruise. */
  speed: number;
  /** Degrees, nose up. */
  pitch: number;
  /** Degrees; positive is right wing down, so the window looks lower. */
  bank: number;
  engine: number;
  /** Or snow. */
  rain: number;
  /** 0 is golden hour, 1 is blue afterglow. */
  sun: number;
  /** How open the music is; .05 is drowned out. */
  music: number;
  /** How deep in cloud. */
  cloud: number;
  /** 1 is over a sea of cloud. */
  above: number;
  /** 0 is a solid deck of cloud, 1 is broken, with the coast in sight. */
  deckOpen: number;
  turb: number;
  /** Seconds since the breakthrough; negative before it. */
  sky: number;
  /** Wheels down. */
  gear: boolean;
  /** Seat belt sign on. */
  belt: boolean;
  /** Towns switching on. */
  lights: number;
}

export interface Flight {
  /** Seconds. */
  duration: number;
  events: Array<FlightEvent>;
  at(t: number): FlightState;
}

export type License = 'CC0' | 'CC BY 3.0' | 'CC BY 4.0';

/** A recorded song. */
export interface Track {
  file: string;
  title: string;
  artist: string;
  /** Seconds. */
  dur: number;
  license: License;
  url: string;
  /** Evens out loudness between songs. */
  gain: number;
  /** Seconds into the song that its beat strongly comes in, to 20 ms. Songs with one can play at the breakthrough. */
  beat?: number;
}

/** One flight's songs: the gate's, then the breakthrough's, which has a beat, then the rest. */
export type Playlist = ReadonlyArray<Track>;

/** A place in the playlist: which track, and how many seconds into it. */
export interface Spot {
  i: number;
  off: number;
}

/** The captain's announcements on one route: a recording, and a clip of it for each. */
export interface Voice {
  file: string;
  clips: Partial<Record<EventName, Clip>>;
}

/** One announcement by the captain: where it is in the recording, in seconds, and its captions. */
export interface Clip {
  from: number;
  dur: number;
  /** Each caption, and how many seconds in he says it. */
  lines: Array<[at: number, text: string]>;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A flight state with the window shade: 0 is open, 1 is closed. */
export interface SceneState extends FlightState {
  shade: number;
}

/** What a frame needs besides the flight state. */
export interface FrameInfo {
  /** Seconds the picture has been running; stops while paused. */
  time: number;
  /** Seconds since the last frame. */
  dt: number;
  /** Whether the visitor wants less motion. */
  reduced: boolean;
  song: Track | null;
}

/** The Now Playing card in the seat pocket. */
export interface SongCard {
  song: string | null;
  /** Whether it is in view. */
  shown: boolean;
  /** Where it is on the page, in CSS pixels. */
  rect: Rect;
}

/** The picture. */
export interface Scene {
  readonly picture: '3d' | '2d';
  /** `inset` is the height, in pixels, of the controls along the bottom. */
  resize(w: number, h: number, dpr: number, inset: number): void;
  draw(s: SceneState, info: FrameInfo): void;
  event(name: EventName): void;
  /** The flight jumped to this moment. */
  seek(s: SceneState): void;
  /** Where your window is on the page, in CSS pixels. */
  shadeRect(): Rect;
  /** Null when the picture has no card. */
  card(): SongCard | null;
}

/** The light outside, for the cabin. */
export interface Daylight {
  sky: Color;
  sun: Color;
  /** Toward the sun. */
  sunDir: Vector3;
  sunAmt: number;
}

/** What the world outside asks of the cabin. */
export interface CabinMood {
  /** What is on the windows; how much is up to the flight. */
  weather: Weather;
  /** How bright the reading lamp, and the light all around, are; 1 is normal. */
  lamp: number;
  ambient: number;
}

/** What the cabin needs to draw a frame. */
export interface CabinFrame extends FrameInfo {
  light: Daylight;
  mood: CabinMood;
  /** The view outside without the wing, for the raindrops to bend; null until there is one. */
  outside: Texture | null;
}

/** Volumes, 0 to 1; .8 is normal. */
export interface Levels {
  music: number;
  /** The airplane, and its chimes. */
  plane: number;
  /** The passengers. */
  people: number;
  captain: number;
}

/** Where the music comes from: the recordings, or a score made up on the spot if they will not load. */
export type ScoreSource = 'recorded' | 'loading' | 'generated';

/** The sound of the flight. */
export interface Sound {
  /** Call from a click: browsers allow sound only then. Rejects if sound cannot start. */
  start(s: SceneState): Promise<void>;
  pause(): void;
  resume(): void;
  update(s: SceneState): void;
  event(name: EventName): void;
  /** The flight jumped to this moment. */
  seek(s: SceneState): void;
  /** The flight is over: the last chord, then silence. */
  finish(): void;
  /** Stops for good, and frees the songs. */
  close(): void;
  setLevels(levels: Partial<Levels>): void;
  playing(): Track | null;
  /** Null until the sound has started. */
  score(): ScoreSource | null;
}

export type Mode = 'gate' | 'boarding' | 'fly' | 'pause' | 'landed';

/** What is going on, for tests: most of it is drawn or heard, so it is not in the page. */
export interface FlightReport {
  mode: Mode;
  route: RouteId;
  kind: FlightKind;
  t: number;
  duration: number;
  phase: Phase;
  shade: number;
  song: string | null;
  /** Titles of the flight's songs, in order. */
  playlist: Array<string>;
  score: ScoreSource | null;
  picture: Scene['picture'];
  card: SongCard | null;
  window: Rect;
}

declare global {
  interface Window {
    /** There once the app has started. */
    flightReport: () => FlightReport;
  }
}
