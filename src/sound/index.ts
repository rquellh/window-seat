import type {
  EventName,
  FlightState,
  Levels,
  Playlist,
  RouteId,
  ScoreSource,
  Sound,
  Track,
} from '../types.ts';
import { VOICES } from '../voice.ts';
import { RECORDINGS } from './cabin.ts';
import type { RecordingName } from './cabin.ts';
import { createEngine } from './engine.ts';
import type { Engine } from './engine.ts';
import { Library, fetchAudio } from './library.ts';

/** Seconds to plan ahead; browsers run hidden tabs' timers only about once a second. */
const AHEAD = 0.15;
const AHEAD_HIDDEN = 1.6;

/** Turns sound on. If the browser does not answer, goes on without: it may still come on later. */
async function wake(ctx: AudioContext): Promise<void> {
  const patience = new Promise<void>((resolve) => {
    setTimeout(resolve, 400);
  });
  await Promise.race([ctx.resume().catch(() => {}), patience]);
}

/** What there is once sound has started. */
interface Player {
  ctx: AudioContext;
  engine: Engine;
}

class LiveSound implements Sound {
  private readonly playlist: Playlist;
  private readonly library: Library;
  private levels: Levels = { music: 0.8, plane: 0.8, people: 0.8, captain: 0.8 };
  private player: Player | null = null;
  private starting: Promise<void> | null = null;
  /** The latest. */
  private state: FlightState | null = null;
  private paused = false;
  /** Faded out, about to jump. */
  private seeking = false;
  private seekTimer = 0;
  private suspendTimer = 0;
  private pumpTimer = 0;

  constructor(playlist: Playlist) {
    this.playlist = playlist;
    this.library = new Library(playlist);
  }

  start(state: FlightState): Promise<void> {
    this.state = state;
    if (this.player) {
      return this.wakeUp(this.player);
    }
    this.paused = false;
    this.starting ??= this.open(state).finally(() => {
      this.starting = null;
    });
    return this.starting;
  }

  pause(): void {
    if (this.paused) {
      return;
    }
    this.paused = true;
    if (this.player) {
      this.quiet(this.player);
    }
  }

  resume(): void {
    if (this.player) {
      void this.wakeUp(this.player);
    }
  }

  update(state: FlightState): void {
    this.state = state;
    if (!this.paused && !this.seeking) {
      this.player?.engine.update(state);
    }
  }

  event(name: EventName): void {
    if (!this.paused && !this.seeking) {
      this.player?.engine.event(name);
    }
  }

  seek(state: FlightState): void {
    this.state = state;
    if (!this.player) {
      return;
    }
    const { ctx, engine } = this.player;
    if (ctx.state === 'running') {
      engine.fadeTo(0, 0.018);
    }
    this.seeking = true;
    clearTimeout(this.seekTimer);
    this.seekTimer = window.setTimeout(() => this.jump(ctx, engine), 110);
  }

  finish(): void {
    if (!this.seeking) {
      this.player?.engine.finale();
    }
  }

  close(): void {
    this.paused = true;
    clearInterval(this.pumpTimer);
    clearTimeout(this.seekTimer);
    this.library.clear();
    if (this.player) {
      const { ctx, engine } = this.player;
      this.player = null;
      engine.fadeTo(0, 0.045);
      clearTimeout(this.suspendTimer);
      setTimeout(() => void ctx.close(), 260);
    }
  }

  setLevels(levels: Partial<Levels>): void {
    this.levels = { ...this.levels, ...levels };
    this.player?.engine.setLevels(this.levels);
  }

  playing(): Track | null {
    return this.player?.engine.playing() ?? null;
  }

  score(): ScoreSource | null {
    return this.player?.engine.score() ?? null;
  }

  /** The audio context must be made before any await, while the click still counts. */
  private async open(state: FlightState): Promise<void> {
    const ctx = new AudioContext();
    try {
      await wake(ctx);
      const engine = createEngine(ctx, {
        state: this.state ?? state,
        playlist: this.playlist,
        tracks: { get: (i) => this.library.get(i, ctx) },
      });
      engine.setLevels(this.levels);
      this.player = { ctx, engine };
      void this.loadVoice(this.player, state.route);
      void this.loadRecording(this.player, 'plane');
      void this.loadRecording(this.player, 'people');
      if (this.paused) {
        this.quiet(this.player);
      }
    } catch (error) {
      void ctx.close();
      throw error;
    }
    this.pump();
    this.pumpTimer = window.setInterval(() => this.pump(), 25);
    document.addEventListener('visibilitychange', () => this.pump());
  }

  private pump(): void {
    if (!this.player || this.paused || this.seeking) {
      return;
    }
    const { ctx, engine } = this.player;
    if (ctx.state === 'running') {
      engine.pump(document.hidden ? AHEAD_HIDDEN : AHEAD);
    }
  }

  private async loadVoice({ ctx, engine }: Player, route: RouteId): Promise<void> {
    const { file, clips } = VOICES[route];
    if (Object.keys(clips).length === 0) {
      return; // he has nothing to say
    }
    try {
      engine.setVoice(await ctx.decodeAudioData(await fetchAudio(file)));
    } catch {
      // the captain stays silent
    }
  }

  private async loadRecording({ ctx, engine }: Player, name: RecordingName): Promise<void> {
    try {
      engine.addRecording(name, await ctx.decodeAudioData(await fetchAudio(RECORDINGS[name])));
    } catch {
      // the cabin goes without
    }
  }

  private async wakeUp({ ctx, engine }: Player): Promise<void> {
    this.paused = false;
    clearTimeout(this.suspendTimer);
    await wake(ctx);
    if (this.paused) {
      return;
    }
    if (!this.seeking) {
      engine.fadeTo(1, 0.09);
    }
    this.pump();
  }

  /** Fades out, then stops the clock. */
  private quiet({ ctx, engine }: Player): void {
    engine.fadeTo(0, 0.045);
    clearTimeout(this.suspendTimer);
    this.suspendTimer = window.setTimeout(() => {
      if (this.paused) {
        void ctx.suspend();
      }
    }, 260);
  }

  private jump(ctx: AudioContext, engine: Engine): void {
    this.seeking = false;
    if (!this.state) {
      return;
    }
    engine.reset(this.state, ctx.currentTime + 0.08);
    if (this.paused) {
      return;
    }
    this.pump();
    engine.fadeTo(1, 0.07);
  }
}

export function createSound(playlist: Playlist): Sound {
  return new LiveSound(playlist);
}
