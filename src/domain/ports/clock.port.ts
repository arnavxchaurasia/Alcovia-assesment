export interface Clock {
  now(): Date;
  nowMs(): number;
  nowIso(): string;
}

export const CLOCK_PORT = Symbol('CLOCK_PORT');
