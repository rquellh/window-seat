import type { Mixer } from './mixer.ts';
import { strike } from './studio.ts';
import type { Studio } from './studio.ts';

export class Drums {
  private readonly studio: Studio;
  private readonly mixer: Mixer;

  constructor(studio: Studio, mixer: Mixer) {
    this.studio = studio;
    this.mixer = mixer;
  }

  kick(t: number, velocity: number): void {
    const { studio, mixer } = this;
    if (!studio.hasRoom('essential')) {
      return;
    }
    const tone = studio.tone('sine', 125, t);
    tone.frequency.exponentialRampToValueAtTime(52, t + 0.075);
    tone.frequency.exponentialRampToValueAtTime(44, t + 0.3);
    const level = studio.gain(0, mixer.drums);
    tone.connect(level);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.42 * velocity, t + 0.004);
    level.gain.setTargetAtTime(0, t + 0.05, 0.075);
    studio.addVoice([tone], [level], t + 0.65);
    studio.burst(t, mixer.drums, {
      length: 0.018,
      peak: 0.16 * velocity,
      type: 'lowpass',
      frequency: 1300,
      q: 0.5,
      attack: 0.001,
    });
    mixer.pulse.gain.setTargetAtTime(1 - 0.2 * velocity, t, 0.008);
    mixer.pulse.gain.setTargetAtTime(1, t + 0.07, 0.11);
  }

  snare(time: number, velocity: number): void {
    const { studio, mixer } = this;
    const t = time + (0.016 + studio.random.between(0, 0.005));
    studio.burst(t, mixer.drums, {
      length: 0.16,
      peak: 0.34 * velocity,
      type: 'bandpass',
      frequency: 1900,
      q: 0.5,
      attack: 0.002,
    });
    studio.burst(t, mixer.drums, {
      length: 0.07,
      peak: 0.18 * velocity,
      type: 'highpass',
      frequency: 3200,
      q: 0.5,
      attack: 0.001,
    });
    if (!studio.hasRoom('melody')) {
      return;
    }
    const skin = studio.tone('triangle', 215, t);
    skin.frequency.exponentialRampToValueAtTime(168, t + 0.07);
    const level = studio.gain(0, mixer.drums);
    skin.connect(level);
    strike(level.gain, t, 0.001, 0.24 * velocity, 0.04);
    studio.addVoice([skin], [level], t + 0.4);
  }

  rim(time: number, velocity: number): void {
    const { studio, mixer } = this;
    if (!studio.hasRoom('melody')) {
      return;
    }
    const t = time + 0.014;
    const click = studio.tone('triangle', 1650, t);
    const wood = studio.tone('sine', 520, t);
    const level = studio.gain(0, mixer.drums);
    click.connect(level);
    wood.connect(level);
    strike(level.gain, t, 0.0008, 0.2 * velocity, 0.014);
    studio.addVoice([click, wood], [level], t + 0.2);
    studio.burst(t, mixer.drums, {
      length: 0.04,
      peak: 0.12 * velocity,
      type: 'bandpass',
      frequency: 2400,
      q: 1.2,
      attack: 0.001,
    });
  }

  brush(t: number, velocity: number, length = 0.22): void {
    this.studio.burst(t + 0.01, this.mixer.drums, {
      length,
      peak: 0.14 * velocity,
      type: 'bandpass',
      frequency: 2700,
      q: 0.45,
      attack: 0.05,
      pan: this.studio.random.between(-0.2, 0.2),
    });
  }

  hat(t: number, velocity: number, length: number): void {
    this.studio.burst(t, this.mixer.drums, {
      length,
      peak: 0.27 * velocity,
      type: 'highpass',
      frequency: 5800,
      q: 0.6,
      attack: 0.001,
      pan: 0.18,
    });
  }

  /** Half a heartbeat. */
  thud(t: number, velocity: number): void {
    const { studio } = this;
    if (!studio.hasRoom('essential')) {
      return;
    }
    const tone = studio.tone('sine', 66, t);
    tone.frequency.exponentialRampToValueAtTime(46, t + 0.16);
    const level = studio.gain(0, this.mixer.score);
    tone.connect(level);
    level.gain.setValueAtTime(0, t);
    level.gain.linearRampToValueAtTime(0.34 * velocity, t + 0.02);
    level.gain.setTargetAtTime(0, t + 0.06, 0.08);
    studio.addVoice([tone], [level], t + 0.7);
  }
}
