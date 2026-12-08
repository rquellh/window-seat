import { clamp } from '../math.ts';
import { Random } from './random.ts';
import { createSamples } from './samples.ts';
import type { Samples } from './samples.ts';

/** A short sound: sources that stop together. */
interface Voice {
  sources: Array<AudioScheduledSourceNode>;
  end: number;
  /** The captain, who talks on when the music is cut. */
  keep: boolean;
}

/** How many sounds may be playing when one of this importance starts; past that, it is left out. */
const MOST_VOICES = { ornament: 40, melody: 52, essential: 64 };

interface Burst {
  /** Seconds it rings. */
  length: number;
  peak: number;
  type: BiquadFilterType;
  frequency: number;
  q: number;
  attack: number;
  pan?: number;
}

/** The frequency of a MIDI note. */
export function hz(note: number): number {
  return 440 * 2 ** ((note - 69) / 12);
}

/** A quick rise to `peak`, then a fall; `decay` is a time constant, in seconds. */
export function strike(
  level: AudioParam,
  t: number,
  attack: number,
  peak: number,
  decay: number,
): void {
  level.setValueAtTime(0, t);
  level.linearRampToValueAtTime(peak, t + attack);
  level.setTargetAtTime(0, t + attack, decay);
}

/** Makes audio nodes, and keeps track of the short sounds playing. */
export class Studio {
  readonly ctx: BaseAudioContext;
  readonly random: Random;
  readonly samples: Samples;
  private voices: Array<Voice> = [];

  constructor(ctx: BaseAudioContext, seed: number) {
    this.ctx = ctx;
    this.random = new Random(seed);
    this.samples = createSamples(ctx, this.random);
  }

  get now(): number {
    return this.ctx.currentTime;
  }

  gain(value: number, to?: AudioNode | AudioParam): GainNode {
    const node = new GainNode(this.ctx, { gain: value });
    if (!to) {
      return node;
    }
    // the two kinds are connected by different overloads
    if ('numberOfInputs' in to) {
      node.connect(to);
    } else {
      node.connect(to);
    }
    return node;
  }

  /** `boost` is in dB, for peaks and shelves. */
  filter(
    type: BiquadFilterType,
    frequency: number,
    q: number,
    to?: AudioNode,
    boost = 0,
  ): BiquadFilterNode {
    const node = new BiquadFilterNode(this.ctx, { type, frequency, Q: q, gain: boost });
    if (to) {
      node.connect(to);
    }
    return node;
  }

  panner(pan: number, to: AudioNode): StereoPannerNode {
    const node = new StereoPannerNode(this.ctx, { pan: clamp(pan, -1, 1) });
    node.connect(to);
    return node;
  }

  delay(seconds: number, to?: AudioNode): DelayNode {
    const node = new DelayNode(this.ctx, { delayTime: seconds, maxDelayTime: 1.5 });
    if (to) {
      node.connect(to);
    }
    return node;
  }

  /** Distortion: `bend` maps a sample, from -1 to 1, to a new one. */
  shaper(
    bend: (x: number) => number,
    to: AudioNode,
    oversample: OverSampleType = 'none',
  ): WaveShaperNode {
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      curve[i] = bend(i / 1024 - 1);
    }
    const node = new WaveShaperNode(this.ctx, { curve, oversample });
    node.connect(to);
    return node;
  }

  compressor(options: DynamicsCompressorOptions, to: AudioNode): DynamicsCompressorNode {
    const node = new DynamicsCompressorNode(this.ctx, options);
    node.connect(to);
    return node;
  }

  reverb(buffer: AudioBuffer): ConvolverNode {
    return new ConvolverNode(this.ctx, { buffer });
  }

  /** A slow wobble; its gain is how far it swings. */
  wobble(frequency: number, depth: number, param: AudioParam): GainNode {
    const swing = this.gain(depth, param);
    const oscillator = new OscillatorNode(this.ctx, { frequency });
    oscillator.connect(swing);
    oscillator.start();
    return swing;
  }

  /** A tone that starts at `t`. */
  tone(type: OscillatorType, frequency: number, t: number): OscillatorNode {
    const oscillator = new OscillatorNode(this.ctx, { type });
    oscillator.frequency.setValueAtTime(frequency, t);
    oscillator.start(t);
    return oscillator;
  }

  /** Plays a buffer round and round, from now on. */
  loop(buffer: AudioBuffer, to: AudioNode): AudioBufferSourceNode {
    const source = new AudioBufferSourceNode(this.ctx, { buffer, loop: true });
    source.connect(to);
    source.start(0, this.random.next() * buffer.duration * 0.5);
    return source;
  }

  hasRoom(importance: keyof typeof MOST_VOICES): boolean {
    return this.voices.length < MOST_VOICES[importance];
  }

  /** Ends the sources at `end`, then lets go of them and their nodes. */
  addVoice(
    sources: Array<AudioScheduledSourceNode>,
    nodes: Array<AudioNode>,
    end: number,
    keep = false,
  ): void {
    const voice: Voice = { sources, end, keep };
    this.voices.push(voice);
    let left = sources.length;
    const ended = () => {
      left--;
      if (left > 0) {
        return;
      }
      this.voices = this.voices.filter((other) => other !== voice);
      for (const node of [...sources, ...nodes]) {
        node.disconnect();
      }
    };
    for (const source of sources) {
      source.stop(end);
      source.addEventListener('ended', ended);
    }
  }

  /** Cuts sounds off at `t`; fade them to silence first. */
  cut(t: number, which: 'all' | 'all but the captain'): void {
    for (const voice of this.voices) {
      if (voice.end <= t || (voice.keep && which !== 'all')) {
        continue;
      }
      voice.end = t;
      for (const source of voice.sources) {
        source.stop(t);
      }
    }
  }

  /** A hit of filtered noise. Returns the filter, or null if it was left out. */
  burst(t: number, to: AudioNode, options: Burst): BiquadFilterNode | null {
    const { length, peak, type, frequency, q, attack, pan = 0 } = options;
    if (!this.hasRoom('ornament')) {
      return null;
    }
    const source = new AudioBufferSourceNode(this.ctx, {
      buffer: this.samples.white,
      loop: true,
    });
    const panner = pan ? this.panner(pan, to) : null;
    const level = this.gain(0, panner ?? to);
    const filter = this.filter(type, frequency, q, level);
    source.connect(filter);
    strike(level.gain, t, attack, peak, length / 4);
    source.start(t, this.random.next() * 1.5);
    const nodes = panner ? [level, filter, panner] : [level, filter];
    this.addVoice([source], nodes, t + attack + length * 2 + 0.02);
    return filter;
  }
}
