import { mix } from '../math.ts';
import { songAt } from '../music.ts';
import { must } from '../must.ts';
import type { Phase, Playlist, FlightState, ScoreSource, Track } from '../types.ts';
import type { Turn } from './dials.ts';
import { mellowness } from './mixer.ts';
import { reached } from './state.ts';
import type { Studio } from './studio.ts';

/** The playlist's recordings, decoded: null while one loads, false if it failed. */
export interface Tracks {
  get(i: number): AudioBuffer | null | false;
}

/** Seconds before a song ends that the next one starts to load. */
const LOAD_AHEAD = 45;

/** The recordings: thin on the ground, muffled in the cloud, wide open above it. */
export class Radio {
  private readonly playlist: Playlist;
  private readonly tracks: Tracks;
  private readonly studio: Studio;
  private readonly level: GainNode;
  private readonly low: BiquadFilterNode;
  private readonly high: BiquadFilterNode;
  private readonly speed: DelayNode;
  private readonly wow: GainNode;
  private current: { i: number; source: AudioBufferSourceNode; level: GainNode } | null = null;

  constructor(studio: Studio, playlist: Playlist, tracks: Tracks, to: AudioNode) {
    this.studio = studio;
    this.playlist = playlist;
    this.tracks = tracks;
    this.level = studio.gain(0.7, to);
    this.low = studio.filter('lowpass', 6500, 0.5, this.level);
    this.high = studio.filter('highpass', 60, 0.6, this.low);
    this.speed = studio.delay(0.03, this.high);
    this.wow = studio.wobble(0.6, 0, this.speed.delayTime);
  }

  /** Whether this moment's music is a recording, if only one still loading. */
  covers(state: FlightState): boolean {
    return this.tracks.get(songAt(this.playlist, state.t, state.sky).i) !== false;
  }

  playing(): Track | null {
    return this.current && must(this.playlist[this.current.i]);
  }

  source(state: FlightState): ScoreSource {
    if (this.current) {
      return 'recorded';
    }
    return this.covers(state) ? 'loading' : 'generated';
  }

  /** Starts the song for this moment, once it has loaded. */
  pump(state: FlightState, mayStart: boolean): void {
    const { i, off } = songAt(this.playlist, state.t, state.sky);
    const buffer = this.tracks.get(i);
    if (i === 0 || off > must(this.playlist[i]).dur - LOAD_AHEAD) {
      this.tracks.get((i + 1) % this.playlist.length);
    }
    if (this.current?.i === i || !buffer || !mayStart) {
      return;
    }
    this.play(i, buffer, this.studio.now + 0.04, off + 0.04, off < 1 ? 0.05 : 0.5);
  }

  /** Plays the breakthrough song so that its beat lands at `t`. Returns false if it could not be loaded. */
  hit(t: number): boolean {
    const song = this.tracks.get(1);
    if (song) {
      const beat = must(must(this.playlist[1]).beat);
      this.play(1, song, t - 0.02, beat - 0.02, 0.001);
    }
    return song !== false;
  }

  /** Plays a song from `offset`; `fade` is a time constant, in seconds. */
  private play(i: number, buffer: AudioBuffer, t: number, offset: number, fade: number): void {
    this.stop(t, Math.max(fade, 0.02));
    const level = this.studio.gain(0, this.speed);
    // only the gate's song could end before the next one starts
    const source = new AudioBufferSourceNode(this.studio.ctx, { buffer, loop: i === 0 });
    source.connect(level);
    level.gain.setValueAtTime(0, t);
    level.gain.setTargetAtTime(must(this.playlist[i]).gain, t, fade);
    source.start(t, offset);
    this.current = { i, source, level };
  }

  stop(t: number, fade: number): void {
    if (!this.current) {
      return;
    }
    const { source, level } = this.current;
    this.current = null;
    level.gain.cancelScheduledValues(t);
    level.gain.setTargetAtTime(0, t, fade);
    source.addEventListener('ended', () => {
      source.disconnect();
      level.disconnect();
    });
    source.stop(t + fade * 6);
  }

  mixFor(state: FlightState, turn: Turn): void {
    const { phase, k } = state;
    const aboveClouds = reached(state, 'climb');
    const quick = phase === 'climb';
    const levels: Record<Phase, number> = {
      boarding: 0.8,
      taxi: 0.8,
      roll: mix(0.8, 0.65, k),
      cloud: 1.1,
      climb: 1,
      cruise: 1,
      turbulence: 1,
      cruise2: 1,
      descent: 1,
      final: 1,
      rollout: 0.9,
    };
    let brightness = 6500;
    if (aboveClouds) {
      brightness = mix(18_000, 11_000, mellowness(state));
    } else if (phase === 'cloud') {
      brightness = mix(1200, 2600, k);
    }
    turn(this.level.gain, levels[phase], quick ? 0.02 : 0.5);
    turn(this.high.frequency, aboveClouds ? 20 : 60, quick ? 0.02 : 0.5);
    turn(this.low.frequency, brightness, quick ? 0.02 : 0.6);
    turn(this.wow.gain, aboveClouds ? 0.002 * state.turb : 0, 0.5);
  }
}
