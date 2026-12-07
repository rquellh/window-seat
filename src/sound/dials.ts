/** Moves a setting to a value, over about this many seconds. */
export type Turn = (param: AudioParam, value: number, seconds?: number) => void;

/** Keeps the sound's settings in step with the flight. */
export class Dials {
  private readonly last = new Map<AudioParam, number>();

  /** At time `t`, glide to new values, skipping changes too small to hear; or jump straight to them. */
  turner(t: number, jump: boolean): Turn {
    return (param, value, seconds = 0.25) => {
      const last = this.last.get(param);
      const small = Math.abs(value) * 0.004 + 1e-6;
      if (!jump && last !== undefined && Math.abs(last - value) <= small) {
        return;
      }
      this.last.set(param, value);
      param.cancelScheduledValues(t);
      if (jump) {
        param.setValueAtTime(value, t);
      } else {
        param.setTargetAtTime(value, t, seconds);
      }
    };
  }
}
