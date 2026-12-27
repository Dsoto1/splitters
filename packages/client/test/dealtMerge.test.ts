// DAMAGE-NUMBER-LOST: the match keeps a hit in the player's own state (`dd`) for 8 ticks. A page that stutters longer gets
// its snapshots merged; the number of a hit in an older one has to reach the page all the same, once.
import { describe, expect, it } from 'vitest';
import type { PrivateState, ServerMessage } from '@tiletrigger/shared';
import { SnapshotCoalescer } from '../src/game/snapshotMerge.ts';

type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;
type Seats = Extract<ServerMessage, { t: 'seats' }>;
type Dealt = NonNullable<PrivateState['dd']>;

const KEEP = 8;
/** What a match says of `hits` at `tick` (match.ts privateState). */
const said = (hits: Dealt, tick: number): Partial<PrivateState> => {
  const dd = hits.filter((h) => h[0] <= tick && h[0] > tick - KEEP);
  return dd.length ? { dd } : {};
};
const me = (hits: Dealt, tick: number): PrivateState => ({ inv: [[1, 30, 90, 0]], rl: tick, rs: 0, ...said(hits, tick) }) as PrivateState;
const snap = (tick: number, hits: Dealt = []): Snapshot =>
  ({ t: 'snapshot', ack: tick, tick, phase: 'playing', timeLeft: 0, players: [], score: [], ev: [], pr: [], pk: [], np: [], me: me(hits, tick) }) as Snapshot;
const seats = (tick: number, hits: Dealt): Seats => ({ t: 'seats', tick, s: [{ i: 1, slot: 6, ack: tick, me: me(hits, tick) }] });

/** A page that stands still while `messages` arrive after a first one. */
const stutter = (messages: ServerMessage[]): ServerMessage[] => {
  const out: ServerMessage[] = [];
  const later: (() => void)[] = [];
  const c = new SnapshotCoalescer((m) => out.push(m), (fn) => later.push(fn), () => 0);
  c.push(snap(2));
  for (const m of messages) c.push(m);
  while (later.length) later.shift()!();
  return out.slice(1);
};
const ticks = (from: number, to: number): number[] => Array.from({ length: (to - from) / 2 + 1 }, (_, i) => from + i * 2);

describe('the damage number of a hit while the page stutters', () => {
  const hit: Dealt[number] = [10, 24, 0, 1, 2, 3];

  it('reaches the first player, once, with the newest state of everything else', () => {
    const out = stutter(ticks(4, 40).map((t) => snap(t, [hit])));
    expect(out).toHaveLength(1);
    expect((out[0] as Snapshot).me).toMatchObject({ dd: [hit], rl: 40 });
  });

  it('reaches a further player of a shared screen the same way, and nobody else', () => {
    const out = stutter(ticks(4, 40).flatMap((t) => [snap(t), seats(t, [hit])]));
    expect(out.map((m) => m.t)).toEqual(['snapshot', 'seats']);
    expect((out[0] as Snapshot).me).not.toHaveProperty('dd');
    expect((out[1] as Seats).s[0]!.me).toMatchObject({ dd: [hit], rl: 40 });
  });

  it('several hits come in their order, two in one tick on two bodies as two, none twice', () => {
    const hits: Dealt = [hit, [10, 30, 1, 5, 2, 3], [20, 12, 2, 1, 2, 3], [38, 7, 4, 1, 2, 3]];
    expect((stutter(ticks(4, 40).map((t) => snap(t, hits)))[0] as Snapshot).me!.dd).toEqual(hits);
  });

  it('a hit from over two seconds ago is no news any more', () => {
    const out = stutter(ticks(4, 200).map((t) => snap(t, [hit, [190, 9, 0, 1, 2, 3]])));
    expect((out[0] as Snapshot).me!.dd).toEqual([[190, 9, 0, 1, 2, 3]]);
  });

  it("reaches them too when the page takes the snapshot just before that tick's seats arrive", () => {
    const out: ServerMessage[] = [];
    const later: (() => void)[] = [];
    const c = new SnapshotCoalescer((m) => out.push(m), (fn) => later.push(fn), () => 0);
    for (const t of ticks(2, 38)) for (const m of [snap(t), seats(t, [hit])]) c.push(m);
    c.push(snap(40));
    while (later.length) later.shift()!();
    c.push(seats(40, [hit]));
    const told = out.filter((m): m is Seats => m.t === 'seats').flatMap((m) => m.s[0]!.me!.dd ?? []);
    expect(told).toEqual([hit]);
  });

  it('is not said again by the stutter after it', () => {
    const out: ServerMessage[] = [];
    const later: (() => void)[] = [];
    const c = new SnapshotCoalescer((m) => out.push(m), (fn) => later.push(fn), () => 0);
    const free = () => {
      while (later.length) later.shift()!();
    };
    for (const t of ticks(2, 30)) for (const m of [snap(t, [hit]), seats(t, [hit])]) c.push(m);
    free();
    out.length = 0;
    for (const t of ticks(32, 60)) for (const m of [snap(t, [hit]), seats(t, [hit])]) c.push(m);
    free();
    expect(JSON.stringify(out)).not.toContain('"dd"');
  });
});
