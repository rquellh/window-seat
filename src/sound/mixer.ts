/** The mixing desk: everything between the instruments and your ears. */
import { clamp, mix, smoothstep } from '../math.ts';
import type { SceneState } from '../types.ts';
import type { Turn } from './dials.ts';
import { BPM, STEP_LENGTH } from './score.ts';
import { reached } from './state.ts';
import type { Studio } from './studio.ts';

/** Leaves quiet samples alone, and eases loud ones to at most .94. */
function softCeiling(x: number): number {
  const knee = 0.72;
  const room = 0.94 - knee;
  const size = Math.abs(x);
  const eased = size < knee ? size : knee + room * Math.tanh((size - knee) / room);
  return x < 0 ? -eased : eased;
}

/** The last stop before the speakers. */
export function createMaster(studio: Studio) {
  const { ctx } = studio;
  const fade = studio.gain(0, ctx.destination);
  fade.gain.setValueAtTime(0, ctx.currentTime);
  fade.gain.linearRampToValueAtTime(1, ctx.currentTime + 0.4);
  const ending = studio.gain(1, fade);
  const ceiling = studio.shaper(softCeiling, ending);
  const limiter = studio.compressor(
    { threshold: -5, ratio: 20, attack: 0.002, release: 0.12, knee: 2 },
    ceiling,
  );
  const trim = studio.gain(0.55, limiter);
  const rumbleCut = studio.filter('highpass', 28, 0.6, trim);
  const glue = studio.compressor(
    { threshold: -18, ratio: 1.8, attack: 0.03, release: 0.3, knee: 10 },
    rumbleCut,
  );
  return {
    /** For seeking and pausing. */
    fade,
    /** For the end of the flight. */
    ending,
    music: studio.gain(1, glue),
    cabin: studio.gain(1, glue),
  };
}

/** Makes stereo wider: each side gives up a little of the other. The bass is mono, so it is untouched. */
function createWidener(studio: Studio, to: AudioNode): GainNode {
  const input = studio.gain(0);
  input.channelCount = 2;
  input.channelCountMode = 'explicit';
  const splitter = new ChannelSplitterNode(studio.ctx, { numberOfOutputs: 2 });
  const merger = new ChannelMergerNode(studio.ctx, { numberOfInputs: 2 });
  input.connect(splitter);
  merger.connect(to);
  for (const side of [0, 1]) {
    const same = studio.gain(1.45);
    const other = studio.gain(-0.45);
    splitter.connect(same, side);
    splitter.connect(other, side);
    same.connect(merger, 0, side);
    other.connect(merger, 0, 1 - side);
  }
  return input;
}

/** The music is heard from the little cabin speaker, or from the whole sky. */
function createOutputs(studio: Studio, to: AudioNode) {
  const gate = studio.gain(1, to);
  const duck = studio.gain(1, gate);
  const shade = studio.filter('lowpass', 15_000, 0.5, duck);
  const full = createWidener(studio, shade);

  const speaker = studio.gain(0, duck);
  const bite = studio.shaper((x) => Math.tanh(2.2 * x) / 1.6, speaker, '2x');
  const peak = studio.filter('peaking', 1150, 1, bite, 5);
  const low = studio.filter('lowpass', 2300, 0.8, studio.filter('lowpass', 2700, 0.7, peak));
  const speakerIn = studio.filter('highpass', 360, 0.8, studio.filter('highpass', 300, 0.7, low));
  speakerIn.channelCount = 1;
  speakerIn.channelCountMode = 'explicit';

  const input = studio.gain(1, full);
  input.connect(speakerIn);
  return {
    gate,
    /** Quiets the music while the captain talks. */
    duck,
    /** Muffles the music behind the window shade. */
    shade,
    full,
    speaker,
    input,
    /** For music that is heard but not played in the cabin. */
    score: studio.gain(1, shade),
  };
}

/** Warmth, with a wavering speed that gets worse in turbulence. */
function createTape(studio: Studio, to: AudioNode) {
  const tone = studio.filter('lowpass', 7000, 0.5, to);
  const shelf = studio.filter('highshelf', 3500, 0.7, tone, 4);
  const warmth = studio.filter('peaking', 290, 0.7, shelf, 0);
  const speed = studio.delay(0.026, warmth);
  studio.wobble(0.19, 0.0009, speed.delayTime);
  const tape = studio.shaper((x) => Math.tanh(1.35 * x + 0.06) / 1.25 - 0.0479, speed, '2x');
  return {
    tone,
    warmth,
    wow: studio.wobble(0.47, 0.00075, speed.delayTime),
    fastWow: studio.wobble(0.83, 0.0002, speed.delayTime),
    flutter: studio.wobble(6.1, 0.000035, speed.delayTime),
    tape,
    /** Opens the mids for the captain; bass and drums skip it. */
    mids: studio.filter('peaking', 1250, 0.55, tape, 0),
  };
}

function createReverbs(studio: Studio, mids: AudioNode, score: AudioNode) {
  const roomReverb = studio.reverb(studio.samples.room);
  roomReverb.connect(studio.gain(0.85, mids));
  const room = studio.filter('highpass', 220, 0.6, roomReverb);
  const hallReverb = studio.reverb(studio.samples.hall);
  hallReverb.connect(studio.gain(0.9, score));
  const hall = studio.filter('highpass', 300, 0.6, hallReverb);

  const echo = studio.gain(1);
  const time = studio.delay(STEP_LENGTH * 3);
  const low = studio.filter('lowpass', 1900, 0.5);
  const high = studio.filter('highpass', 350, 0.5);
  echo.connect(time).connect(low).connect(high);
  high.connect(studio.gain(0.34, time));
  high.connect(studio.panner(-0.5, mids));
  high.connect(studio.delay(0.021, studio.panner(0.55, mids)));
  high.connect(studio.gain(0.3, room));
  return {
    room,
    hall,
    /** Shut while the music is only a cabin speaker. */
    openHall: studio.gain(0, hall),
    echo,
  };
}

/** The electric piano's sound: grit, tremolo and chorus. */
function createRhodes(studio: Studio, to: AudioNode) {
  const pan = studio.panner(0, to);
  studio.wobble((BPM / 60) * 2, 0.22, pan.pan);
  const tremolo = studio.gain(0.92, pan);
  studio.wobble((BPM / 60) * 2, 0.05, tremolo.gain);
  const tone = studio.filter('lowpass', 2600, 0.4, tremolo);
  const lessLow = studio.filter('peaking', 260, 0.8, tone, -4);
  const bark = studio.shaper((x) => Math.tanh(1.6 * x + 0.12 * x * x) / 1.45, lessLow, '2x');
  const chorus = studio.gain(0.75, to);
  const left = studio.delay(0.013, studio.panner(-0.85, chorus));
  const right = studio.delay(0.017, studio.panner(0.85, chorus));
  studio.wobble(0.63, 0.0016, left.delayTime);
  studio.wobble(0.51, 0.0019, right.delayTime);
  tone.connect(left);
  tone.connect(right);
  return { rhodes: studio.gain(1, bark), rhodesTone: tone };
}

/** Record crackle and hiss. It skips the gate, so it is the one thing left in the lull before the drop. */
function createDust(studio: Studio, to: AudioNode): GainNode {
  const dust = studio.gain(0, studio.filter('lowpass', 5200, 0.5, to));
  studio.loop(studio.samples.crackle, dust);
  const low = studio.filter('lowpass', 8000, 0.5, dust);
  studio.loop(studio.samples.white, studio.gain(0.0035, studio.filter('highpass', 900, 0.5, low)));
  return dust;
}

export type Mixer = ReturnType<typeof createMixer>;

export function createMixer(studio: Studio, to: AudioNode) {
  const outputs = createOutputs(studio, to);
  const tape = createTape(studio, outputs.input);
  const reverbs = createReverbs(studio, tape.mids, outputs.score);

  /** Dips with each kick. */
  const pulse = studio.gain(1, tape.mids);
  const { rhodes, rhodesTone } = createRhodes(studio, pulse);
  rhodesTone.connect(studio.gain(0.2, reverbs.room));
  rhodesTone.connect(studio.gain(0.05, reverbs.openHall));
  const pads = studio.filter('lowpass', 1300, 0.4, pulse);
  pads.connect(studio.gain(0.3, reverbs.room));
  pads.connect(studio.gain(0.3, reverbs.openHall));

  const bassOut = studio.gain(1, tape.tape);
  const drumOut = studio.gain(1, tape.tape);
  const drumTone = studio.filter('lowpass', 12_000, 0.6, drumOut);
  drumTone.connect(studio.gain(0.09, reverbs.room));
  const drumGrit = studio.shaper((x) => Math.tanh(1.8 * x) / 1.6, drumTone, '2x');

  return {
    ...outputs,
    ...tape,
    ...reverbs,
    pulse,
    rhodes,
    rhodesTone,
    pads,
    melody: studio.gain(1.65, tape.mids),
    bass: studio.filter('lowpass', 1100, 0.5, bassOut),
    bassOut,
    drums: studio.gain(1, drumGrit),
    drumOut,
    dust: createDust(studio, to),
  };
}

/** How far the music is past its golden-hour brightness. */
export function mellowness(state: SceneState): number {
  return reached(state, 'climb') ? clamp((state.sun - 0.1) / 0.9) : 0.2;
}

/** Sets the mix for this moment of the flight. */
export function mixFor(mixer: Mixer, state: SceneState, recorded: boolean, turn: Turn): void {
  const { phase } = state;
  const aboveClouds = reached(state, 'climb');
  // .3 is a small speaker, 1 is everything
  const music = phase === 'climb' ? 1 : state.music;
  const open = aboveClouds ? smoothstep(0, 1, (music - 0.3) / 0.4) : 0;
  turn(mixer.full.gain, open * mix(0.7, 1.12, music), phase === 'climb' ? 0.12 : 0.5);
  turn(mixer.speaker.gain, (1 - open) * clamp(music / 0.3) ** 1.2 * 0.36);
  turn(mixer.openHall.gain, open, 0.15);
  const dust = (recorded ? 0.3 : 1) * mix(0.03, 0.2, open);
  turn(mixer.dust.gain, dust * (phase === 'cloud' ? 0.3 : 1), 0.3);
  turn(mixer.shade.frequency, mix(15_000, 2100, smoothstep(0, 1, state.shade) ** 0.6), 0.18);

  const mellow = mellowness(state);
  turn(mixer.rhodesTone.frequency, mix(4600, 3000, mellow), 1.5);
  turn(mixer.tone.frequency, mix(13_000, 7200, mellow), 1.5);
  turn(mixer.warmth.gain, mix(-3, -0.5, mellow), 2);
  turn(mixer.drumOut.gain, aboveClouds ? mix(1.15, 0.8, mellow) : 0.85, 1);
  turn(mixer.bassOut.gain, aboveClouds ? mix(1.3, 1, mellow) : 0.9, 0.5);

  const shake = phase === 'cloud' ? state.turb * 0.5 : state.turb;
  turn(mixer.wow.gain, 0.00075 + 0.0075 * shake, 0.5);
  turn(mixer.fastWow.gain, 0.0002 + 0.0036 * shake, 0.5);
  turn(mixer.flutter.gain, 0.000035 + 0.0002 * shake, 0.4);
}
