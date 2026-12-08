import { clamp, mix } from '../math.ts';
import { must } from '../must.ts';
import type { FlightState } from '../types.ts';
import type { Drums } from './drums.ts';
import type { Instruments, LeadInstrument } from './instruments.ts';
import {
  BASS_LINES,
  BEAT_LENGTH,
  CABIN,
  CLOUD,
  CODA,
  CODA_BASS,
  CODA_STRUM,
  DROP_KICKS,
  DROP_STRUM,
  DUSK,
  GOLDEN,
  HOME,
  KICKS,
  LONG_BASS,
  MOTIF,
  PLAIN_KICKS,
  QUIET_BASS,
  RHYTHMS,
  SCALE,
  SOFT_BASS_LINES,
  SOFT_STRUMS,
  STEP_LENGTH,
  STRUMS,
  WALKS,
  stepTime,
} from './score.ts';
import type { BassNote, Chord, KickPattern, Progression, Strum } from './score.ts';
import { reached } from './state.ts';
import type { Studio } from './studio.ts';

/** On the ground, in the cloud, above it, and after landing. */
export type BandMode = 'cabin' | 'cloud' | 'full' | 'coda';

type Kit = 'none' | 'hats' | 'brushes' | 'rim' | 'full';

const KICK_LEVELS: Record<Kit, number> = { none: 0, hats: 0.7, brushes: 0.5, rim: 0.75, full: 1 };

interface PhraseNote {
  step: number;
  /** An index into SCALE. */
  degree: number;
}

/** Eight bars with one arrangement. */
interface Section {
  firstBar: number;
  progression: Progression;
  kicks: KickPattern;
  /** The odds of an off-beat hi-hat. */
  hats: number;
  /** The motif (at the drop, or at half speed, or neither), a made-up melody (or just a few notes of one), or nothing. */
  melody: 'none' | 'motif' | 'drop' | 'slow' | 'phrase' | 'few';
  instrument: LeadInstrument;
  /** Starts with few drums. */
  sparse: boolean;
  /** A made-up melody, two bars, and its variation. */
  phrase: Array<PhraseNote>;
  answer: Array<PhraseNote>;
}

interface Bar {
  section: Section;
  /** From 0 to 7, within the section. */
  n: number;
  chord: Chord;
  nextChord: Chord;
  voicing: Array<number>;
  kit: Kit;
  /** Ends with a drum fill, or with the drums dropping out. */
  fill: boolean;
  gap: boolean;
  strums: Array<Strum>;
  bass: Array<BassNote>;
  /** Seconds between a chord's notes. */
  roll: number;
}

/** A step of a bar, from 0 to 15, as it is played. */
interface Step {
  bar: Bar;
  k: number;
  /** When. */
  t: number;
  state: FlightState;
  /** The captain is talking. */
  talking: boolean;
}

function bassNote(kind: BassNote['kind'], root: number, next: number): number {
  switch (kind) {
    case 'root':
      return root;
    case 'fifth':
      return root + 7 > 50 ? root - 5 : root + 7;
    case 'octave':
      if (root + 12 <= 52) {
        return root + 12;
      }
      return root - 12 < 33 ? root : root - 12;
    case 'approach': {
      const up = next > root;
      const note = up ? next - 2 : next + 2;
      const inKey = [1, 2, 4, 6, 7, 9, 11].includes(note % 12);
      if (inKey) {
        return note;
      }
      return up ? note + 1 : note - 1;
    }
  }
}

/** Plays the generated score, a lofi tune that never repeats, when the recordings cannot load. */
export class Band {
  mode: BandMode = 'cabin';
  private readonly studio: Studio;
  private readonly instruments: Instruments;
  private readonly drums: Drums;
  private start = 0;
  private nextStep = 0;
  private bars = new Map<number, Bar>();
  private section: Section | null = null;
  /** How many sections there have been above the clouds. */
  private sections = 0;
  private lastVoicing = [57, 59, 62, 66];
  private lastProgression: Progression | null = null;

  constructor(studio: Studio, instruments: Instruments, drums: Drums) {
    this.studio = studio;
    this.instruments = instruments;
    this.drums = drums;
  }

  /** Starts over at `t`; section 0 is the drop. */
  restart(t: number, mode: BandMode, section: number): void {
    this.mode = mode;
    this.start = t;
    this.nextStep = 0;
    this.sections = section;
    this.bars.clear();
    this.section = null;
  }

  /** Changes mode without losing the beat. */
  setMode(mode: BandMode): void {
    if (mode === 'coda') {
      this.instruments.damp(this.studio.now + 0.1);
    }
    if (mode === 'full') {
      this.sections = 1;
    }
    this.mode = mode;
    this.bars.clear();
    this.section = null;
  }

  /** Plays the steps up to `limit`, or only counts them. */
  pump(limit: number, state: FlightState, talkEnd: number, silent: boolean): void {
    // skip what was missed while the tab was throttled, rather than bunch it up
    while (this.time(this.nextStep) < this.studio.now - 0.01) {
      this.nextStep++;
    }
    while (this.time(this.nextStep) < limit) {
      if (!silent) {
        this.play(this.nextStep, state, talkEnd);
      }
      this.nextStep++;
    }
  }

  private time(step: number): number {
    return this.start + stepTime(step);
  }

  private play(step: number, state: FlightState, talkEnd: number): void {
    const { studio, drums } = this;
    const bar = this.barAt(step >> 4, state);
    const k = step % 16;
    const t = this.time(step) + (step ? studio.random.between(-0.003, 0.004) : 0);
    if (this.mode === 'cloud') {
      // only a heart, slow
      if (k === 0 || k === 8) {
        drums.thud(t, 0.5 + 0.4 * state.k);
      }
      if (k === 1 || k === 9) {
        drums.thud(t + 0.1, 0.3 + 0.2 * state.k);
      }
      return;
    }
    const now: Step = { bar, k, t, state, talking: t < talkEnd };
    this.playChords(now, step);
    this.playBass(now);
    this.playDrums(now);
    this.playMelody(now);
  }

  private playChords({ bar, k, t, talking }: Step, step: number): void {
    const { instruments, studio } = this;
    const nextBar = step - k + 16;
    for (const strum of bar.strums) {
      if (strum.step !== k) {
        continue;
      }
      if (!strum.top && strum.velocity > 0.45) {
        instruments.damp(t);
      }
      const notes = strum.top ? bar.voicing.slice(-2) : bar.voicing;
      const end = this.time(Math.min(step + strum.length, nextBar));
      const velocity = strum.velocity * studio.random.between(0.9, 1.05) * (talking ? 0.75 : 1);
      const spread = strum.roll ?? bar.roll;
      instruments.chord(notes, t, Math.max(0.2, end - t - 0.03), velocity, spread);
    }
  }

  private playBass({ bar, k, t }: Step): void {
    for (const { step, kind, length, velocity } of bar.bass) {
      if (step !== k) {
        continue;
      }
      const note = bassNote(kind, bar.chord.bass, bar.nextChord.bass);
      const touch = velocity * this.studio.random.between(0.92, 1.04);
      this.instruments.bass(note, t + 0.006, length * STEP_LENGTH * 0.94, touch);
    }
  }

  private playDrums(now: Step): void {
    const { bar, k, t, state } = now;
    const { kit } = bar;
    const { random } = this.studio;
    const dropOut = bar.gap && k >= 10;
    const backbeat = k === 4 || k === 12;
    this.playHats(now);
    if (kit !== 'none' && !dropOut) {
      this.playKicks(now);
    }
    if (kit === 'full') {
      if (backbeat && !dropOut) {
        this.drums.snare(t, (0.95 - 0.3 * state.sun) * random.between(0.92, 1.04));
        if (random.chance(0.3)) {
          this.drums.rim(t, 0.5);
        }
      }
      if ((k === 9 || k === 15) && random.chance(0.22)) {
        this.drums.snare(t, 0.16);
      }
    }
    if (kit === 'rim' && backbeat) {
      this.drums.rim(t, 0.8);
      this.drums.brush(t, 0.6);
    }
    if (kit === 'brushes') {
      if (backbeat) {
        this.drums.brush(t, 1, 0.26);
      } else if (k % 4 === 0 || (k % 4 === 3 && random.chance(0.5))) {
        this.drums.brush(t, 0.45, 0.16);
      }
    }
    if (bar.fill && k >= 13) {
      if (kit === 'full') {
        this.drums.snare(t, must([0.2, 0.32, 0.46][k - 13]));
      } else {
        this.drums.rim(t, 0.4);
      }
    }
  }

  private playHats({ bar, k, t, talking }: Step): void {
    const { kit, section } = bar;
    const { random } = this.studio;
    let velocity = 0.28;
    if (k % 4 === 2) {
      velocity = 0.85;
    } else if (k % 4 === 0) {
      velocity = 0.5;
    }
    velocity *= random.between(0.8, 1.1) * (talking ? 0.7 : 1);
    if (kit === 'none' || kit === 'brushes') {
      return;
    }

    let hit = true;
    if (k % 2) {
      hit = kit === 'full' && random.chance(k === 7 || k === 15 ? 0.5 : section.hats);
    } else if (kit === 'rim') {
      hit = k % 4 === 2 || random.chance(0.5);
    }
    if (!hit) {
      return;
    }
    const open = k === 14 && random.chance(0.2);
    this.drums.hat(t, velocity * (kit === 'rim' ? 0.7 : 1), open ? 0.16 : 0.035);
  }

  private playKicks({ bar, k, t }: Step): void {
    const { kit, section } = bar;
    const onlyFirst = kit === 'hats' || kit === 'brushes';
    for (const { step, velocity } of section.kicks) {
      if (step !== k || (onlyFirst && k !== 0)) {
        continue;
      }
      this.drums.kick(t, velocity * this.studio.random.between(0.94, 1) * KICK_LEVELS[kit]);
    }
  }

  private playMelody(now: Step): void {
    const { bar, state, talking } = now;
    const { melody } = bar.section;
    if (melody === 'drop' || melody === 'motif') {
      this.playMotif(now);
    } else if (melody === 'slow') {
      this.playSlowMotif(now);
    } else if (melody !== 'none' && !talking && !reached(state, 'final')) {
      this.playPhrase(now);
    }
  }

  private playMotif({ bar, k, t, talking }: Step): void {
    const { melody, instrument } = bar.section;
    const step = bar.n * 16 + k;
    const drop = melody === 'drop';
    const cabin = this.mode === 'cabin';
    if (cabin && step >= 64) {
      return;
    }
    if (talking && !drop && !cabin) {
      return;
    }
    let loudness = 0.7;
    if (drop) {
      loudness = 0.95;
    } else if (cabin) {
      loudness = 0.8;
    }
    for (const motif of MOTIF) {
      if (motif.step !== step % 64) {
        continue;
      }
      const { note } = motif;
      const length = motif.length * STEP_LENGTH;
      const velocity = (motif.step % 32 === 6 ? 1 : 0.88) * loudness;
      this.instruments.lead(instrument, { note, t, velocity, length, shimmer: drop });
      if (!drop) {
        continue;
      }
      if (step >= 64) {
        const high = { note: note + 12, t: t + 0.012, velocity: 0.24, length };
        this.instruments.lead('bell', high);
      } else {
        this.instruments.lead('mallet', { note, t: t + 0.008, velocity: 0.3, length });
      }
    }
  }

  /** Half speed and unanswered: the last note waits for the gate. */
  private playSlowMotif({ bar, k, t }: Step): void {
    const step = bar.n * 16 + k;
    for (const motif of MOTIF) {
      if (motif.step >= 32 || motif.step * 2 !== step) {
        continue;
      }
      this.instruments.lead('rhodes', {
        note: motif.note,
        t: t + this.studio.random.between(0, 0.03),
        velocity: 0.8,
        length: motif.length * STEP_LENGTH * 2,
        shimmer: true,
      });
    }
  }

  private playPhrase({ bar, k, t, state }: Step): void {
    const { n, section } = bar;
    const { melody, instrument, phrase, answer } = section;
    const firstHalfOnly = melody === 'few' || state.phase === 'descent';
    if (n < 2 || ((n === 4 || n === 5) && !firstHalfOnly)) {
      for (const { step, degree } of n < 2 ? phrase : answer) {
        if (step !== (n % 2) * 16 + k) {
          continue;
        }
        const note = this.inHarmony(degree, bar.chord);
        if (note === null) {
          continue;
        }
        const velocity = (step % 4 ? 0.52 : 0.62) * this.studio.random.between(0.85, 1.05);
        this.instruments.lead(instrument, { note, t, velocity, length: 1 });
      }
    } else if (melody === 'phrase' && n === 3 && k === 8) {
      const octaveUp = must(SCALE[must(phrase[0]).degree]) + 12;
      const note = octaveUp > 90 ? 78 : octaveUp;
      this.instruments.lead(instrument, { note, t, velocity: 0.28, length: 1 });
    }
  }

  /** The note, or the one below it, whichever suits the chord. */
  private inHarmony(degree: number, chord: Chord): number | null {
    const choices = [must(SCALE[degree]), must(SCALE[Math.max(0, degree - 1)])];
    return choices.find((note) => !chord.avoid.includes(note % 12)) ?? null;
  }

  private barAt(number: number, state: FlightState): Bar {
    const known = this.bars.get(number);
    if (known) {
      return known;
    }
    if (!this.section || number - this.section.firstBar >= 8) {
      this.section = this.arrange(number, state);
    }
    const bar = this.writeBar(number, this.section, state);
    this.bars.set(number, bar);
    this.bars.delete(number - 3);
    return bar;
  }

  private writeBar(number: number, section: Section, state: FlightState): Bar {
    const { mode } = this;
    const { random } = this.studio;
    const { progression, sparse, melody } = section;
    const n = number - section.firstBar;
    const t = this.time(number * 16);
    const full = mode === 'full';
    const energy = this.energy(state);
    const start = sparse && n < 4;
    const soft = !full || energy < 0.7 || start;
    const isDrop = melody === 'drop' && n === 0;

    const chord = must(progression[n % progression.length]);
    const nextChord = must(progression[(n + 1) % progression.length]);
    const voicing = this.voice(chord);
    const kit = this.chooseKit(energy, start);
    const fill = n % 4 === 3 && (kit === 'rim' || kit === 'full') && full && random.chance(0.6);
    const gap = n === 7 && kit === 'full' && !fill;
    const strums = this.chooseStrums(soft, isDrop);
    const bass = this.chooseBass(energy, soft, isDrop);
    const roll = full && state.sun > 0.5 ? 0.025 : 0.011;

    if (full) {
      const early = 0.55 + (sparse ? 0.3 : 0) + (melody === 'drop' ? 0.45 : 0);
      const warmth = reached(state, 'descent') ? 1 : early;
      const notes = [must(voicing[0]), must(voicing[2]), must(voicing[3])];
      this.instruments.pad(notes, t, BEAT_LENGTH * 3.7, 0.028 * warmth);
    } else if (mode === 'coda') {
      this.instruments.pad(voicing, t, BEAT_LENGTH * 3.7, 0.022);
    }
    return { section, n, chord, nextChord, voicing, kit, fill, gap, strums, bass, roll };
  }

  /** How much the drums play: 1 is a full kit, 0 is nothing. They soften with the sun. */
  private energy({ phase, sun, k }: FlightState): number {
    if (this.mode === 'cabin') {
      return 0.5;
    }
    if (this.mode !== 'full') {
      return 0;
    }
    if (phase === 'cruise2') {
      return 0.86 - 0.25 * clamp((sun - 0.4) / 0.15) * k;
    }
    if (phase === 'descent') {
      return mix(0.6, 0.42, k);
    }
    return phase === 'final' || phase === 'rollout' ? 0.25 : 1;
  }

  private chooseKit(energy: number, sparse: boolean): Kit {
    if (sparse && energy > 0.4) {
      return 'hats';
    }
    if (energy > 0.7) {
      return 'full';
    }
    if (energy > 0.45) {
      return 'rim';
    }
    return energy > 0.15 ? 'brushes' : 'none';
  }

  private chooseStrums(soft: boolean, isDrop: boolean): Array<Strum> {
    if (this.mode === 'coda') {
      return CODA_STRUM;
    }
    if (this.mode === 'cloud') {
      return [];
    }
    if (isDrop) {
      return DROP_STRUM;
    }
    return this.studio.random.pick(soft ? SOFT_STRUMS : STRUMS);
  }

  private chooseBass(energy: number, soft: boolean, isDrop: boolean): Array<BassNote> {
    if (this.mode === 'cloud') {
      return [];
    }
    if (this.mode === 'coda') {
      return CODA_BASS;
    }
    if (energy < 0.45) {
      return QUIET_BASS;
    }
    if (isDrop) {
      return LONG_BASS;
    }
    return this.studio.random.pick(soft ? SOFT_BASS_LINES : BASS_LINES);
  }

  /** The chord's voicing nearest the last one, give or take. */
  private voice(chord: Chord): Array<number> {
    let best = must(chord.voicings[0]);
    let least = Infinity;
    for (const voicing of chord.voicings) {
      let distance = this.studio.random.next() * 4;
      for (const [i, note] of voicing.entries()) {
        distance += Math.abs(note - must(this.lastVoicing[i]));
      }
      if (distance >= least) {
        continue;
      }
      least = distance;
      best = voicing;
    }
    this.lastVoicing = best;
    return best;
  }

  /** A new arrangement, every eight bars. */
  private arrange(firstBar: number, state: FlightState): Section {
    const { random } = this.studio;
    const number = this.sections;
    this.sections++;
    const section: Section = {
      firstBar,
      progression: HOME,
      kicks: random.pick(KICKS),
      hats: random.between(0.08, 0.3),
      melody: 'none',
      instrument: 'rhodes',
      sparse: false,
      phrase: [],
      answer: [],
    };
    switch (this.mode) {
      case 'cabin':
        return { ...section, progression: CABIN, melody: 'motif', kicks: PLAIN_KICKS };
      case 'cloud':
        return { ...section, progression: CLOUD };
      case 'coda':
        return { ...section, progression: CODA, melody: 'slow' };
      case 'full':
        break;
    }
    if (number === 0) {
      this.lastProgression = HOME;
      return { ...section, melody: 'drop', instrument: 'bell', kicks: DROP_KICKS };
    }
    this.improvise(section, number % 6, state.sun > 0.42);
    this.lastProgression = section.progression;
    return section;
  }

  /** Makes up a section; `turn` is its place in a cycle of six. */
  private improvise(section: Section, turn: number, dusk: boolean): void {
    const { random } = this.studio;
    if (turn === 4) {
      section.melody = 'motif';
      section.instrument = random.pick<LeadInstrument>(['mallet', 'rhodes']);
      return;
    }
    const fresh = [...(dusk ? DUSK : GOLDEN), HOME].filter((p) => p !== this.lastProgression);
    section.progression = random.pick(fresh);
    section.instrument = random.pick<LeadInstrument>(
      dusk ? ['mallet', 'rhodes', 'mallet'] : ['rhodes', 'bell', 'pluck', 'mallet'],
    );
    section.sparse = turn === 5 || (turn === 2 && random.chance(0.5));
    if (turn === 2) {
      return;
    }
    section.melody = turn === 5 ? 'few' : 'phrase';

    let degree = Math.floor(random.between(4, 8));
    const rhythm = random.pick(RHYTHMS);
    const walk = random.pick(WALKS);
    section.phrase = rhythm.map((step, i) => {
      degree = clamp(degree + (i ? must(walk[i]) : 0), 1, SCALE.length - 2);
      return { step, degree };
    });
    section.answer = section.phrase.map((note, i) => {
      const change = i >= section.phrase.length - 2 ? random.pick([-2, -1, 1]) : 0;
      return { step: note.step, degree: clamp(note.degree + change, 0, SCALE.length - 1) };
    });
  }
}
