/** Repeatable random numbers: the same seed always gives the same sound. */
import { must } from '../must.ts';
export class Random {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** From 0 up to 1 (mulberry32). */
  next(): number {
    this.state = (this.state + 0x6d_2b_79_f5) | 0;
    let t = Math.imul(this.state ^ (this.state >>> 15), 1 | this.state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  }

  between(low: number, high: number): number {
    return low + (high - low) * this.next();
  }

  /** One sample of white noise, from -1 to 1. */
  noise(): number {
    return this.next() * 2 - 1;
  }

  chance(odds: number): boolean {
    return this.next() < odds;
  }

  pick<T>(list: ReadonlyArray<T>): T {
    return must(list[Math.floor(this.next() * list.length)]);
  }
}
