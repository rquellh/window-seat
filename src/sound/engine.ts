/** Mixes the whole sound of the flight. Works on any audio context: call pump() often, and it plans what comes next. */
import { LULL } from '../music.ts';
import type { EventName, FlightState, Levels, Playlist, ScoreSource, Track } from '../types.ts';
import { VOICES } from '../voice.ts';
import { Band } from './band.ts';
import type { BandMode } from './band.ts';
import { Cabin } from './cabin.ts';
import type { RecordingName } from './cabin.ts';
import { Captain } from './captain.ts';
import { Dials } from './dials.ts';
import { Drone } from './drone.ts';
import { Drums } from './drums.ts';
import { Foley } from './foley.ts';
import { Instruments } from './instruments.ts';
import { createMaster, createMixer, mixFor } from './mixer.ts';
import type { Mixer } from './mixer.ts';
import { Radio } from './radio.ts';
import type { Tracks } from './radio.ts';
import { BEAT_LENGTH } from './score.ts';
import { reached } from './state.ts';
import { Studio } from './studio.ts';

export interface EngineOptions {
  state: FlightState;
  /** Makes the sound the same every time. */
  seed?: number;
  playlist: Playlist;
  tracks: Tracks;
}

export type { Engine };

/** Long enough ago not to matter. */
const NEVER = -9;

/** Seconds to wait for the breakthrough event once the flight is out of the cloud. */
const DROP_PATIENCE = 0.3;

function bandModeFor(state: FlightState): BandMode {
  if (state.phase === 'rollout') {
    return 'coda';
  }
  if (reached(state, 'climb')) {
    return 'full';
  }
  return state.phase === 'cloud' ? 'cloud' : 'cabin';
}

/** Which section the band starts on; 0 is the drop. */
function firstSection(state: FlightState): number {
  return state.phase === 'climb' ? 0 : 1;
}

/** A volume slider's gain; .8 is normal. */
function volume(level: number): number {
  return (level / 0.8) ** 1.6;
}

class Engine {
  private readonly studio: Studio;
  private readonly master: ReturnType<typeof createMaster>;
  private readonly mixer: Mixer;
  private readonly cabin: Cabin;
  private readonly radio: Radio;
  private readonly instruments: Instruments;
  private readonly drone: Drone;
  private readonly band: Band;
  private readonly foley: Foley;
  private readonly captain: Captain;
  private readonly dials = new Dials();
  private state: FlightState;
  private done = false;
  private wasAirborne = true;
  private dropAt = NEVER;
  private touchdownAt = NEVER;
  /** Since when the drop has been due. */
  private dropDue: number | null = null;

  constructor(ctx: BaseAudioContext, { state, seed, playlist, tracks }: EngineOptions) {
    this.state = { ...state };
    const studio = new Studio(ctx, seed ?? Math.random() * 4e9);
    this.studio = studio;
    this.master = createMaster(studio);
    this.mixer = createMixer(studio, this.master.music);
    this.cabin = new Cabin(studio, this.master.cabin);
    this.radio = new Radio(studio, playlist, tracks, this.mixer.duck);
    this.drone = new Drone(studio, this.mixer);
    this.instruments = new Instruments(studio, this.mixer);
    const drums = new Drums(studio, this.mixer);
    this.band = new Band(studio, this.instruments, drums);
    this.band.restart(studio.now + 0.15, bandModeFor(this.state), firstSection(this.state));
    this.foley = new Foley(studio, this.cabin, studio.now + 0.15);
    this.captain = new Captain(studio, this.mixer, this.cabin, this.master.cabin);
    this.follow(true);
  }

  setLevels(levels: Levels): void {
    const { now } = this.studio;
    this.master.music.gain.setTargetAtTime(volume(levels.music), now, 0.06);
    this.cabin.setVolumes(volume(levels.plane), volume(levels.people));
    this.captain.setVolume(volume(levels.captain));
  }

  /** The captain's recording. */
  setVoice(voice: AudioBuffer): void {
    this.captain.setVoice(voice);
  }

  /** The sound of a real cabin. */
  addRecording(name: RecordingName, recording: AudioBuffer): void {
    this.cabin.addRecording(name, recording);
  }

  /** For pausing and seeking; `seconds` is a time constant. */
  fadeTo(level: number, seconds: number): void {
    const { now } = this.studio;
    this.master.fade.gain.cancelScheduledValues(now);
    this.master.fade.gain.setTargetAtTime(level, now, seconds);
  }

  playing(): Track | null {
    return this.radio.playing();
  }

  score(): ScoreSource {
    return this.radio.source(this.state);
  }

  /** Plans everything from now until this many seconds ahead. */
  pump(secondsAhead: number): void {
    const { now } = this.studio;
    const limit = now + secondsAhead;
    this.instruments.tidy(now);
    if (this.done) {
      return;
    }
    this.radio.pump(this.state, now > this.dropAt + 1);
    const silent = this.radio.covers(this.state);
    this.band.pump(limit, this.state, this.captain.talkEnd, silent);
    this.foley.pump(this.state, limit);
  }

  update(given: FlightState): void {
    if (this.done) {
      return;
    }
    const { now } = this.studio;
    const state: FlightState = { ...given };
    // the event comes first, so an update may be a little behind it
    if (state.phase === 'final' && now < this.touchdownAt + 2) {
      state.phase = 'rollout';
    }
    if (state.phase === 'cloud' && now < this.dropAt + 2) {
      state.phase = 'climb';
    }
    this.state = state;

    const mode = bandModeFor(state);
    const dropIsDue = this.band.mode === 'cloud' && mode === 'full';
    if (dropIsDue) {
      // the event should be right behind; if it never comes, drop anyway
      this.dropDue ??= now;
      if (now > this.dropDue + DROP_PATIENCE) {
        this.drop();
      } else {
        state.phase = 'cloud';
        state.k = 1;
      }
    } else if (mode !== this.band.mode) {
      this.band.setMode(mode);
    } else {
      this.dropDue = null;
    }
    this.follow(false);
  }

  event(name: EventName): void {
    if (this.done) {
      return;
    }
    const t = this.studio.now + 0.02;
    switch (name) {
      case 'welcome':
      case 'level':
        this.say(name, t);
        break;
      case 'chime':
      case 'smooth':
        this.foley.chime(t);
        break;
      case 'turbulence':
        this.foley.chime(t + 0.2);
        this.foley.bump(t, 1.3);
        break;
      case 'liftoff':
        this.foley.gear(t + 1.2, 0.5);
        break;
      case 'breakthrough':
        this.drop();
        break;
      case 'descent':
        this.foley.chime(t);
        this.say(name, t + 1.5);
        break;
      case 'gear':
        this.foley.gear(t, 1);
        break;
      case 'touchdown':
        this.touchdown(t);
        break;
      case 'arrive':
        this.finale();
        break;
      case 'takeoff':
        break;
    }
  }

  /** The last chord, then silence. */
  finale(): void {
    if (this.done) {
      return;
    }
    this.done = true;
    const { instruments, mixer } = this;
    let t = this.studio.now + 0.12;
    if (this.radio.playing()) {
      this.radio.stop(t, 0.6);
      t += 1.6;
    }
    instruments.damp(t);
    for (const [i, note] of [38, 45, 50, 57, 61, 64, 66, 69, 74].entries()) {
      const at = t + i * 0.075 + i * i * 0.005;
      instruments.piano(note, at, 8.6, 0.74 - i * 0.03, { decay: 4.2, release: 0.5 });
    }
    instruments.bass(38, t, 4.5, 0.8);
    instruments.sub(t, 0.1, 2.2);
    instruments.pad([57, 61, 64, 69], t, 5.5, 0.024);
    const high = { length: 4, shimmer: true };
    instruments.lead('bell', { note: 74, t: t + 0.85, velocity: 0.75, ...high });
    instruments.lead('bell', { note: 86, t: t + 1.5, velocity: 0.22, ...high });
    this.foley.chime(t + 2.3);
    this.say('arrive', t + 3.7);
    this.cabin.fadeOut(t);
    mixer.dust.gain.setTargetAtTime(0, t + 3, 2);
    const ending = this.master.ending.gain;
    ending.setValueAtTime(1, t + 7.2);
    ending.linearRampToValueAtTime(0.32, t + 9.4);
    ending.linearRampToValueAtTime(0, t + 11.5);
  }

  /** The flight jumped: starts everything over at time `t`. Fade out first. */
  reset(given: FlightState, t: number): void {
    const { now } = this.studio;
    const { mixer, cabin } = this;
    this.studio.cut(now, 'all');
    this.radio.stop(now, 0.01);
    this.drone.stop(now);
    this.instruments.forget();
    this.captain.talkEnd = -1;
    this.dropAt = NEVER;
    this.touchdownAt = NEVER;
    this.dropDue = null;
    this.done = false;
    this.wasAirborne = true;

    const open = [mixer.gate, mixer.duck, mixer.pulse, cabin.gate, cabin.hush, this.master.ending];
    for (const { gain } of open) {
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(1, now);
    }
    mixer.mids.gain.cancelScheduledValues(now);
    mixer.mids.gain.setValueAtTime(0, now);
    mixer.dust.gain.cancelScheduledValues(now);
    cabin.cancel(now);

    this.state = { ...given };
    this.band.restart(t, bandModeFor(this.state), firstSection(this.state));
    this.follow(true);
    this.foley.restart(t);
  }

  /** Matches the sound to the state: at once, or gliding. */
  private follow(jump: boolean): void {
    const { state } = this;
    const { now } = this.studio;
    const turn = this.dials.turner(now, jump);
    const recorded = this.radio.covers(state);
    mixFor(this.mixer, state, recorded, turn);
    this.radio.mixFor(state, turn);
    this.cabin.mixFor(state, turn);

    const airborne = state.alt > 0;
    if (airborne && !this.wasAirborne && state.phase === 'roll') {
      this.foley.bump(now + 0.01, 1.2);
    }
    this.wasAirborne = airborne;

    if (state.phase === 'cloud' && now > this.dropAt + 3 && !recorded) {
      this.drone.grow(state.k, turn);
    } else {
      this.drone.fadeOut(now, turn);
    }
  }

  private say(name: EventName, when: number): void {
    this.captain.say(VOICES[this.state.route].clips[name], when);
  }

  /** The breakthrough: everything stops, then the music hits. */
  private drop(): void {
    const { studio, mixer, cabin, instruments } = this;
    const t = studio.now + 0.01;
    const hit = t + (LULL - 0.01);
    this.dropAt = studio.now;
    this.dropDue = null;

    mixer.gate.gain.cancelScheduledValues(t);
    mixer.gate.gain.setTargetAtTime(0, t, 0.1);
    mixer.gate.gain.setValueAtTime(0, hit - 0.03);
    mixer.gate.gain.linearRampToValueAtTime(1, hit - 0.012);
    cabin.gate.gain.cancelScheduledValues(t);
    cabin.gate.gain.setTargetAtTime(0.012, t, 0.1);
    cabin.gate.gain.setTargetAtTime(1, hit + 0.1, 1.6);
    mixer.pulse.gain.cancelScheduledValues(t);
    mixer.pulse.gain.setTargetAtTime(1, t, 0.05);
    this.drone.stop(hit - 0.05);
    studio.cut(hit - 0.05, 'all but the captain');
    this.band.restart(hit, 'full', 0);
    instruments.damp(hit - 0.05);

    if (!this.radio.hit(hit)) {
      this.sunlight(hit);
    }
    this.bloom(hit);
  }

  /** The generated score's drop: a root far below, and wide warm pads. */
  private sunlight(t: number): void {
    const { instruments } = this;
    instruments.sub(t, 0.15, 1.3);
    instruments.bass(38, t, BEAT_LENGTH * 3, 0.75);
    for (const [i, note] of [50, 57, 64].entries()) {
      instruments.piano(note, t + 0.012 + i * 0.03, BEAT_LENGTH * 3.6, 0.62, { decay: 2.4 });
    }
    instruments.pad([57, 61, 66, 69, 76], t, BEAT_LENGTH * 7, 0.02);
  }

  /** A rush of air. */
  private bloom(t: number): void {
    const { studio, mixer } = this;
    if (!studio.hasRoom('ornament')) {
      return;
    }
    for (const pan of [-0.8, 0.8]) {
      const air = { type: 'highpass', q: 0.4, pan } as const;
      const hall = { ...air, length: 2.6, peak: 0.05, frequency: 5000, attack: 0.01 };
      studio.burst(t, mixer.openHall, hall);
      const near = { ...air, length: 2, peak: 0.035, frequency: 6500, attack: 0.006 };
      studio.burst(t, mixer.melody, near);
    }
  }

  private touchdown(t: number): void {
    this.foley.chirps(t);
    this.foley.reverse(t + 0.7);
    this.instruments.damp(t + 0.3);
    this.touchdownAt = t;
    this.band.restart(t + 3, 'coda', 1);
  }
}

export function createEngine(ctx: BaseAudioContext, options: EngineOptions): Engine {
  return new Engine(ctx, options);
}
