import type { Clock } from '../../domain/ports/clock.port.js';

export class FixedClock implements Clock {
  private readonly epochMs: number;
  private readonly iso: string;

  constructor(nowIso: string) {
    const ms = Date.parse(nowIso);
    if (Number.isNaN(ms)) {
      throw new Error(`Invalid FixedClock timestamp: ${nowIso}`);
    }
    this.epochMs = ms;
    this.iso = nowIso;
  }

  now(): Date {
    return new Date(this.epochMs);
  }

  nowMs(): number {
    return this.epochMs;
  }

  nowIso(): string {
    return this.iso;
  }
}
