// N01/N02 probe (investigation branch only): what the coalescer delivers for a backlog of snapshots, with and
// without the split-screen companion message ('seats') the host sends after each one (matchHost.ts).
import { describe, expect, it } from 'vitest';
import { SnapshotCoalescer } from '../src/game/snapshotMerge';

const snap = (tick: number) => ({ t: 'snapshot', tick, ack: tick, players: [], ev: [] }) as never;
const seats = (tick: number) => ({ t: 'seats', tick, s: [] }) as never;

function backlog(n: number, split: boolean) {
  const out: string[] = [];
  const later: (() => void)[] = [];
  const c = new SnapshotCoalescer((m: { t: string; tick?: number }) => out.push(`${m.t}:${m.tick}`), (fn) => later.push(fn), () => 0);
  // The page busy: n ticks' messages arrive before its next free moment.
  for (let t = 1; t <= n; t++) {
    c.push(snap(t), 0);
    if (split) c.push(seats(t));
  }
  for (const fn of later) fn();
  // The session's primary reconciles when a snapshot is waiting and a non-snapshot message comes (session.ts onMessage).
  let waiting = false;
  let primary = 0;
  for (const d of out) {
    if (d.startsWith('snapshot')) waiting = true;
    else if (waiting) {
      primary++;
      waiting = false;
    }
  }
  if (waiting) primary++; // the frame's own reconcileLocal
  return { snapshotsDelivered: out.filter((d) => d.startsWith('snapshot')).length, primary };
}

describe('N01/N02 probe: snapshot coalescing with and without the seats message', () => {
  it('solo: a 30-snapshot backlog is two deliveries and one reconciliation (at the frame, with the newest)', () => {
    expect(backlog(30, false)).toEqual({ snapshotsDelivered: 2, primary: 1 });
  });
  it('split: every snapshot is delivered and reconciled on its own', () => {
    expect(backlog(30, true)).toEqual({ snapshotsDelivered: 30, primary: 30 });
  });
});
