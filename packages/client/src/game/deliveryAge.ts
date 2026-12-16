/**
 * How old the match worker's messages are when the page handles them (GPT audit N11: in the owner's Mac trace, 2,219
 * of 2,314 worker messages were posted during a render callback and handled after it). The worker stamps each
 * snapshot-carrying message with its absolute time (`at`: timeOrigin + now, matchHost.ts sinkTo); the page notes the
 * age as it handles it (localTransport.ts receive), with what it was (the snapshot, the other seats' `seats`, or
 * anything else), its tick and its seat. The recorder takes the second's figures (perfRecorder.ts).
 */

/** Kinds as the recorder's rows hold them. */
export const DELIVERY_KINDS = ['snapshot', 'seats', 'other'] as const;

export interface DeliveryAge {
  /** Messages handled with a stamp. */
  n: number;
  /** Their ages summed (ms). */
  sumMs: number;
  /** The oldest's age (ms), what it was (DELIVERY_KINDS index), its tick (-1: none) and seat (0: the first player's own; -1: none). */
  maxMs: number;
  maxKind: number;
  maxTick: number;
  maxSeat: number;
}

/** Since the last `takeDeliveryAge`. */
const age: DeliveryAge = { n: 0, sumMs: 0, maxMs: 0, maxKind: -1, maxTick: -1, maxSeat: -1 };

/** Absolute time on this thread's clock (comparable between the page and its worker). */
export const absNow = (): number => performance.timeOrigin + performance.now();

/** A message handled now that the worker stamped `at`. */
export function noteDelivery(at: number | undefined, msg: { t: string; tick?: number; s?: unknown }, now = absNow()): void {
  if (at === undefined) return;
  const ms = Math.max(0, now - at);
  age.n++;
  age.sumMs += ms;
  if (ms < age.maxMs) return;
  age.maxMs = ms;
  age.maxKind = msg.t === 'snapshot' ? 0 : msg.t === 'seats' ? 1 : 2;
  age.maxTick = typeof msg.tick === 'number' ? msg.tick : -1;
  // (The other seats' message: the first seat in it, 1 to 3.)
  const first = Array.isArray(msg.s) ? (msg.s[0] as { i?: number } | undefined) : undefined;
  age.maxSeat = msg.t === 'snapshot' ? 0 : typeof first?.i === 'number' ? first.i : -1;
}

/** The figures since the last call, and a fresh start. */
export function takeDeliveryAge(): DeliveryAge {
  const out = { ...age };
  Object.assign(age, { n: 0, sumMs: 0, maxMs: 0, maxKind: -1, maxTick: -1, maxSeat: -1 });
  return out;
}
