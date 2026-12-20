// N01/N02 (docs/perf/2026-12-20-n01-split-reconcile.md): split screen's per-tick `seats` message rides beside its
// snapshot through the coalescer, so a backlog merges as in solo play and the session's own player reconciles once per
// delivery, not once per snapshot. What must not change: each delivered `seats` pairs with the snapshot of its tick,
// ACKs only move forward, the newest vehicle, life (N03) and phase (N04) reach the page, and the solo path is untouched.
import { describe, expect, it } from 'vitest';
import type { GameEvent, PlayerSnapshot, PrivateState, SeatState, ServerMessage } from '@tiletrigger/shared';
import { SnapshotCoalescer } from '../src/game/snapshotMerge.ts';
import { takeLifeFacing } from '../src/game/lifeFacing.ts';

type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;
type Seats = Extract<ServerMessage, { t: 'seats' }>;

const body = (s: number, tick: number, alive = 1): PlayerSnapshot =>
  ({ s, p: [tick, 0, 0], yaw: tick / 100, pitch: 0, hp: 100, ar: 0, alive, w: 1, vy: 0, g: 1 }) as unknown as PlayerSnapshot;

const me = (_tick: number, extra: Partial<PrivateState> = {}): PrivateState => ({ inv: [[1, 30, 90, 0]], rl: 0, rs: 0, lf: 1, ...extra }) as PrivateState;

const snap = (tick: number, extra: Partial<Snapshot> = {}): Snapshot => ({
  t: 'snapshot',
  ack: tick,
  tick,
  phase: 'playing',
  timeLeft: 0,
  players: [body(0, tick), body(6, tick)],
  score: [],
  ev: [{ e: 'spawn', s: tick } as unknown as GameEvent],
  pr: [],
  pk: [],
  np: [],
  me: me(tick),
  ...extra,
});

const seats = (tick: number, s: Partial<SeatState> = {}): Seats => ({ t: 'seats', tick, s: [{ i: 1, slot: 6, ack: tick, me: me(tick), ...s }] });

/** A coalescer whose "next free moment" runs only when the test says. */
function rig() {
  const out: ServerMessage[] = [];
  const later: (() => void)[] = [];
  const c = new SnapshotCoalescer((m) => out.push(m), (fn) => later.push(fn), () => 0);
  const idle = () => {
    while (later.length) later.shift()!();
  };
  return { c, out, idle };
}

const label = (m: ServerMessage) => `${m.t}:${'tick' in m ? m.tick : ''}`;

/** The session reconciles its own player before any message but a snapshot when one is waiting (session.ts onMessage), and at its frame. */
function primaryReconciles(out: ServerMessage[]): number {
  let waiting = false;
  let n = 0;
  for (const m of out) {
    if (m.t === 'snapshot') waiting = true;
    else if (waiting) {
      n++;
      waiting = false;
    }
  }
  return n + (waiting ? 1 : 0);
}

describe('split screen: the seats message rides with its snapshot', () => {
  it('a 30-snapshot backlog merges as in solo play: the first pair at once, then one merged snapshot and its seats', () => {
    const { c, out, idle } = rig();
    for (let t = 1; t <= 30; t++) {
      c.push(snap(t), 0);
      c.push(seats(t));
    }
    idle();
    expect(out.map(label)).toEqual(['snapshot:1', 'seats:1', 'snapshot:30', 'seats:30']);
    expect(primaryReconciles(out)).toBe(2);
    expect(c.backlog.merged).toBe(29);
  });

  it('solo play is unchanged: the same backlog without seats delivers the first and one merged snapshot', () => {
    const { c, out, idle } = rig();
    for (let t = 1; t <= 30; t++) c.push(snap(t), 0);
    idle();
    expect(out.map(label)).toEqual(['snapshot:1', 'snapshot:30']);
    expect(primaryReconciles(out)).toBe(1);
  });

  it('another message still delivers what waits first, in order: snapshot, its seats, then the message', () => {
    const { c, out, idle } = rig();
    c.push(snap(1), 0);
    c.push(seats(1));
    c.push(snap(2), 0);
    c.push(seats(2));
    c.push(snap(3), 0);
    c.push(seats(3));
    c.push({ t: 'roster', players: [] });
    idle();
    expect(out.map(label)).toEqual(['snapshot:1', 'seats:1', 'snapshot:3', 'seats:3', 'roster:']);
  });

  it("a merged-away snapshot's seats is dropped; a flush between a snapshot and its seats delivers the seats on its own after", () => {
    const { c, out, idle } = rig();
    c.push(snap(1), 0);
    c.push(seats(1));
    c.push(snap(2), 0);
    c.push(seats(2));
    c.push(snap(3), 0);
    // The page's free moment comes before tick 3's seats: snapshot 3 (with 2 merged in) goes alone; seats 2 is dropped.
    idle();
    c.push(seats(3));
    idle();
    expect(out.map(label)).toEqual(['snapshot:1', 'seats:1', 'snapshot:3', 'seats:3']);
  });

  it('a seats message for a tick with no snapshot waiting (or out of step) is delivered at once, as before', () => {
    const { c, out, idle } = rig();
    c.push(seats(5));
    c.push(snap(6), 0);
    c.push(snap(7), 0);
    c.push(seats(6)); // not the held snapshot's tick: flushes and goes through, as any other message
    idle();
    expect(out.map(label)).toEqual(['seats:5', 'snapshot:6', 'snapshot:7', 'seats:6']);
  });

  it('clear() drops a held seats with its snapshot', () => {
    const { c, out, idle } = rig();
    c.push(snap(1), 0);
    c.push(snap(2), 0);
    c.push(seats(2));
    c.clear();
    idle();
    expect(out.map(label)).toEqual(['snapshot:1']);
  });

  it('every delivered seats pairs with the snapshot delivered just before it, and ACKs only move forward (random backlogs)', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
    for (let run = 0; run < 200; run++) {
      const { c, out, idle } = rig();
      let last = 0;
      for (let t = 1; t <= 60; t++) {
        c.push(snap(t), 0);
        if (rnd() < 0.15) idle(); // the page gets a moment between a snapshot and its seats
        c.push(seats(t, { ack: t * 2 }));
        if (rnd() < 0.05) c.push({ t: 'roster', players: [] });
        if (rnd() < 0.2) idle();
        last = t;
      }
      idle();
      let snapTick = -1;
      let primaryAck = -1;
      let seatAck = -1;
      for (const m of out) {
        if (m.t === 'snapshot') {
          expect(m.tick).toBeGreaterThan(snapTick);
          expect(m.ack).toBeGreaterThanOrEqual(primaryAck);
          snapTick = m.tick;
          primaryAck = m.ack;
        } else if (m.t === 'seats') {
          // Its own snapshot was delivered already (the seat pairs them by tick: seatPlayer.ts pair).
          expect(m.tick).toBe(snapTick);
          expect(m.s[0]!.ack).toBeGreaterThanOrEqual(seatAck);
          seatAck = m.s[0]!.ack;
        }
      }
      // The newest of both halves always arrives.
      expect(snapTick).toBe(last);
      expect(seatAck).toBe(last * 2);
      expect(primaryAck).toBe(last);
    }
  });

  it('the newest vehicle state, life (N03) and phase (N04) reach the page through a merge', () => {
    const { c, out, idle } = rig();
    c.push(snap(1), 0);
    c.push(seats(1, { me: me(1, { mo: [4, 0, 0], vp: [4, 1, 1, 1] }) }));
    // Seat 2 dies and respawns inside the backlog (life 1 → 9); the round ends; the vehicle moves on.
    c.push(snap(2, { players: [body(0, 2), body(6, 2, 0)] }), 0);
    c.push(seats(2, { me: me(2, { mo: [4, 0, 0], vp: [4, 2, 2, 2] }) }));
    c.push(snap(3, { phase: 'intermission', players: [body(0, 3), { ...body(6, 3), yaw: 1.5 } as PlayerSnapshot] }), 0);
    c.push(seats(3, { me: me(3, { lf: 9, mo: [4, 0, 0], vp: [4, 3, 3, 3] }) }));
    idle();
    expect(out.map(label)).toEqual(['snapshot:1', 'seats:1', 'snapshot:3', 'seats:3']);
    const merged = out[2] as Snapshot;
    const seat = (out[3] as Seats).s[0]!;
    expect(merged.phase).toBe('intermission');
    expect(seat.me?.vp).toEqual([4, 3, 3, 3]);
    expect(seat.me?.mo).toEqual([4, 0, 0]);
    // The seat that saw life 1 alive and never the death between takes the new life's facing from the merged pair.
    const shown = merged.players.find((p) => p.s === seat.slot)!;
    const view = { yaw: 0, pitch: 0.3 };
    expect(takeLifeFacing(view, shown, seat.me?.lf, 1, true, true)).toBe(true);
    expect(view).toEqual({ yaw: 1.5, pitch: 0 });
  });
});
