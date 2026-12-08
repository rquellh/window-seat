import { clamp } from '../math.ts';
import { must } from '../must.ts';
import type { EventName } from '../types.ts';
import { CLIPS } from '../voice.ts';
import type { Cabin } from './cabin.ts';
import type { Mixer } from './mixer.ts';
import type { Studio } from './studio.ts';

/** Evens out the recording: quieter speech gets a higher gain. Silence does not count. */
function loudnessGain(voice: AudioBuffer): number {
  const data = voice.getChannelData(0);
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 5) {
    const power = must(data[i]) * must(data[i]);
    if (power <= 1e-5) {
      continue;
    }
    sum += power;
    count++;
  }
  return count ? clamp(0.15 / Math.sqrt(sum / count), 0.2, 6) : 1;
}

/** The captain, on the cabin's speakers. */
export class Captain {
  /** When he stops talking. */
  talkEnd = -1;
  private readonly studio: Studio;
  private readonly mixer: Mixer;
  private readonly cabin: Cabin;
  private readonly output: GainNode;
  private volume = 1;
  /** Clicks and hiss. */
  private readonly speaker: GainNode;
  private readonly microphone: AudioNode;
  private voice: AudioBuffer | null = null;
  private voiceGain = 1;

  constructor(studio: Studio, mixer: Mixer, cabin: Cabin, to: AudioNode) {
    this.studio = studio;
    this.mixer = mixer;
    this.cabin = cabin;
    this.output = studio.gain(1, to);
    this.speaker = studio.gain(1, this.output);
    const level = studio.gain(0.72, this.speaker);
    const reverb = studio.reverb(studio.samples.cabin);
    reverb.connect(studio.gain(0.8, this.output));
    level.connect(studio.gain(0.16, studio.filter('highpass', 250, 0.6, reverb)));
    const low = studio.filter('lowpass', 2900, 0.9, level);
    const high = studio.filter('highpass', 420, 0.8, low);
    const grit = studio.shaper((x) => (Math.tanh(1.9 * x) / Math.tanh(1.9)) * 0.6, high, '2x');
    const even = studio.compressor(
      { threshold: -26, ratio: 4, attack: 0.004, release: 0.16, knee: 8 },
      grit,
    );
    const mids = studio.filter('peaking', 1500, 0.8, even, 4);
    const lowIn = studio.filter('lowpass', 3000, 0.7, mids);
    this.microphone = studio.filter('highpass', 380, 0.7, lowIn);
  }

  /** At 0 he is off: he says nothing, so the music need not make way. */
  setVolume(volume: number): void {
    this.volume = volume;
    this.output.gain.setTargetAtTime(volume, this.studio.now, 0.06);
  }

  setVoice(voice: AudioBuffer): void {
    this.voice = voice;
    this.voiceGain = loudnessGain(voice);
  }

  /** Makes an announcement, if its recording has loaded; after the last one, if he is still talking. */
  say(name: EventName, when: number): void {
    const clip = CLIPS[name];
    if (!this.voice || !clip || this.volume === 0) {
      return;
    }
    const { studio, speaker } = this;
    const t = Math.max(when, this.talkEnd + 0.3);
    const start = t + 0.26;
    const end = start + clip.dur + 0.1;
    studio.burst(t, speaker, {
      length: 0.016,
      peak: 0.32,
      type: 'bandpass',
      frequency: 1500,
      q: 0.6,
      attack: 0.0015,
    });
    studio.burst(t + 0.03, speaker, {
      length: 0.1,
      peak: 0.06,
      type: 'bandpass',
      frequency: 1900,
      q: 0.5,
      attack: 0.005,
    });
    const source = new AudioBufferSourceNode(studio.ctx, { buffer: this.voice });
    const level = studio.gain(0, this.microphone);
    source.connect(level);
    level.gain.setValueAtTime(0, start);
    level.gain.linearRampToValueAtTime(this.voiceGain, start + 0.01);
    source.start(start, clip.from, clip.dur);
    studio.addVoice([source], [level], start + clip.dur + 0.05, true);
    this.hiss(t, end);
    studio.burst(end, speaker, {
      length: 0.03,
      peak: 0.13,
      type: 'bandpass',
      frequency: 1300,
      q: 0.6,
      attack: 0.002,
    });
    this.talkEnd = end;
    this.makeWay(t, end);
  }

  private hiss(t: number, end: number): void {
    const { studio } = this;
    const source = new AudioBufferSourceNode(studio.ctx, {
      buffer: studio.samples.white,
      loop: true,
    });
    const level = studio.gain(0, this.speaker);
    const tone = studio.filter('bandpass', 1700, 0.5, level);
    source.connect(tone);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.006, t + 0.05);
    level.gain.setValueAtTime(0.006, end);
    level.gain.linearRampToValueAtTime(0, end + 0.03);
    source.start(t);
    studio.addVoice([source], [level, tone], end + 0.1, true);
  }

  /** Turns everything else down while he talks. */
  private makeWay(t: number, end: number): void {
    const dips = [
      { param: this.mixer.duck.gain, low: 0.63, normal: 1, seconds: 0.2 },
      { param: this.mixer.mids.gain, low: -3.5, normal: 0, seconds: 0.2 },
      { param: this.cabin.hush.gain, low: 0.7, normal: 1, seconds: 0.25 },
    ];
    for (const { param, low, normal, seconds } of dips) {
      param.cancelScheduledValues(t);
      param.setTargetAtTime(low, t, seconds);
      param.setTargetAtTime(normal, end, 0.5);
    }
  }
}
