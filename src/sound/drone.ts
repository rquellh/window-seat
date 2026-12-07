import { smoothstep } from '../math.ts';
import type { Turn } from './dials.ts';
import type { Mixer } from './mixer.ts';
import { HELD_CHORD } from './score.ts';
import { hz } from './studio.ts';
import type { Studio } from './studio.ts';

interface DroneNote {
  oscillators: Array<OscillatorNode>;
  nodes: Array<AudioNode>;
}

/** The generated score's chord inside the cloud, which grows until the breakthrough. */
export class Drone {
  private readonly studio: Studio;
  private readonly level: GainNode;
  private readonly tone: BiquadFilterNode;
  /** The top notes. */
  private readonly high: GainNode;
  private notes: Array<DroneNote> = [];

  constructor(studio: Studio, mixer: Mixer) {
    this.studio = studio;
    this.level = studio.gain(0, mixer.score);
    this.level.connect(studio.gain(0.5, mixer.hall));
    this.tone = studio.filter('lowpass', 250, 1.1, this.level);
    this.high = studio.gain(0, this.tone);
  }

  /** `k` is how much of the cloud is behind us. */
  grow(k: number, turn: Turn): void {
    if (!this.notes.length) {
      this.notes = HELD_CHORD.map((note, i) => this.startNote(note, i));
    }
    turn(this.level.gain, 0.008 + 0.014 * smoothstep(0, 0.4, k) + 0.012 * k, 0.5);
    turn(this.tone.frequency, 220 * 2 ** (3.1 * k ** 1.4), 0.4);
    turn(this.high.gain, smoothstep(0.35, 1, k), 0.5);
  }

  fadeOut(t: number, turn: Turn): void {
    if (!this.notes.length) {
      return;
    }
    turn(this.level.gain, 0, 0.12);
    this.stop(t + 1);
  }

  stop(t: number): void {
    for (const { oscillators, nodes } of this.notes) {
      for (const oscillator of oscillators) {
        oscillator.stop(t);
        oscillator.addEventListener('ended', () => {
          for (const node of [...oscillators, ...nodes]) {
            node.disconnect();
          }
        });
      }
    }
    this.notes = [];
  }

  private startNote(note: number, i: number): DroneNote {
    const { studio } = this;
    const top = i > 6;
    let peak = top ? 0.5 : 0.42;
    if (i === 0) {
      peak = 0.8;
    }
    const level = studio.gain(peak, top ? this.high : this.tone);
    const oscillators: Array<OscillatorNode> = [];
    const nodes: Array<AudioNode> = [level];
    for (const detune of [-7, 7]) {
      const panner = studio.panner((detune / 9) * (i % 2 ? 1 : -1), level);
      const oscillator = new OscillatorNode(studio.ctx, {
        type: i < 2 ? 'triangle' : 'sawtooth',
        frequency: hz(note),
        detune,
      });
      oscillator.connect(panner);
      oscillator.start();
      oscillators.push(oscillator);
      nodes.push(panner);
    }
    return { oscillators, nodes };
  }
}
