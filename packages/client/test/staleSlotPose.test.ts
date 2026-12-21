import { describe, expect, it } from 'vitest';
import { SnapshotDecoder, SnapshotStream, encodeSnapshots, type PlayerSnapshot, type ServerMessage, type SnapshotBody } from '@tiletrigger/shared';
import { Interpolator } from '../src/game/interpolation.ts';

/**
 * GPT audit N09 (docs/audits/gpt/ARCH-RECOVERY.md on wip/gpt-engine-audit; lane B's review:
 * docs/perf/2026-12-15-gpt-arch-review.md). In a big match (interest management, over 32 players) a far player is
 * often "held": left out of a snapshot but still there. The interpolator draws a held slot from the frames that have
 * it. It used to skip every frame that didn't, including frames where the slot was neither sent nor held: the player
 * had left. A new occupant of that slot who arrived held was then drawn at the previous occupant's last place until
 * their own first full entry came (up to three samples, 100 ms).
 *
 * The fix (interpolation.ts, the held slot's search): a frame where the slot is neither sent nor held is a boundary no
 * pose is carried across. What stays as it was: a held player is drawn through an ordinary hold, a player who left is
 * still drawn along the delayed timeline up to their last snapshot, and a new arrival is drawn from their first pose.
 */
const at = (s: number, x: number, more: Partial<PlayerSnapshot> = {}): PlayerSnapshot => ({ s, p: [x, 0, 0], vy: 0, yaw: 0, pitch: 0, hp: 100, ar: 0, alive: 1, g: 1, w: 1, pu: 0, ...more });
/** Snapshot n: tick 2n, arriving at n/30 s. Sampled on arrival, the draw time is three snapshots back (tick 2n - 6). */
const ms = (n: number): number => (n * 1000) / 30;

type Seen = { n: number; x: number | null };

/** The interpolator alone. Slot 0 (the viewer) and slot 2 always; slot 1 as `slot1(n)` says. */
function run(slot1: (n: number) => 'old' | 'gone' | 'held' | 'new', last: number): Seen[] {
  const interp = new Interpolator();
  const seen: Seen[] = [];
  for (let n = 1; n <= last; n++) {
    const state = slot1(n);
    const players = [at(0, 0), at(2, 170)];
    if (state === 'old') players.push(at(1, 180));
    if (state === 'new') players.push(at(1, 190));
    interp.push(2 * n, players, [], state === 'held' ? [1] : undefined, ms(n));
    const pose = interp.sample(ms(n)).find((p) => p.slot === 1);
    seen.push({ n, x: pose ? pose.x : null });
  }
  return seen;
}

/**
 * The whole path a snapshot takes: the host's encoder (interest management and delta stream) for the viewer in slot
 * 0, the wire text, the client's decoder, the interpolator. `total` slots when slot 1 is taken: the viewer at the
 * origin, the others standing 170 m away; slot 1 where `slot1(n)` puts it (null: nobody in it).
 */
function wire(total: number, slot1: (n: number) => PlayerSnapshot | null, last: number): { seen: Seen[]; held: number[]; sizes: number[] } {
  const stream = new SnapshotStream();
  const decoder = new SnapshotDecoder();
  const interp = new Interpolator();
  const seen: Seen[] = [];
  const held: number[] = [];
  const sizes: number[] = [];
  for (let n = 1; n <= last; n++) {
    const players = [at(0, 0)];
    const one = slot1(n);
    if (one) players.push(one);
    for (let s = 2; s < total; s++) players.push(at(s, 170));
    const body: SnapshotBody = { tick: 2 * n, phase: 'playing', timeLeft: 0, players, score: [], ev: [], pr: [], pk: [], np: [] };
    const [text] = encodeSnapshots(body, [{ slot: 0, ack: n, stream }]);
    const msg = decoder.snapshot(JSON.parse(text!) as Extract<ServerMessage, { t: 'snapshot' }>);
    if (msg.hold?.includes(1)) held.push(n);
    interp.push(msg.tick, msg.players, [], msg.hold, ms(n));
    const poses = interp.sample(ms(n));
    sizes.push(poses.length);
    const pose = poses.find((p) => p.slot === 1);
    seen.push({ n, x: pose ? pose.x : null });
  }
  return { seen, held, sizes };
}

describe('a reused slot after a departure (GPT audit N09)', () => {
  it('draws a held slot through an ordinary hold (the behaviour a fix keeps)', () => {
    // Present 4-7, held 8-11 (still there, left out to save bandwidth), back in full at 12.
    const seen = run((n) => (n < 4 ? 'gone' : n <= 7 ? 'old' : n <= 11 ? 'held' : 'old'), 12);
    // Once drawn, the held player stays drawn where they were (carried from the frames that have them).
    for (const s of seen.filter((s) => s.n >= 8 && s.n <= 11)) expect(s.x).toBe(180);
  });

  it("never draws a slot's new occupant at the previous occupant's place", () => {
    // The old occupant 4-7, nobody 8-11 (neither sent nor held: gone), the new occupant held 12-14, in full at 15.
    const seen = run((n) => (n < 4 ? 'gone' : n <= 7 ? 'old' : n <= 11 ? 'gone' : n <= 14 ? 'held' : 'new'), 16);
    // Before: snapshots 12-14 drew slot 1 at 180 m (the old occupant), then 190 m from 15.
    for (const s of seen.filter((s) => s.n >= 12)) expect(s.x).not.toBe(180);
    expect(seen.filter((s) => s.n >= 11).map((s) => s.x)).toEqual([null, null, null, null, 190, 190]);
  });

  it('still draws someone who left along the delayed timeline, up to their last snapshot', () => {
    const seen = run((n) => (n >= 4 && n <= 7 ? 'old' : 'gone'), 12);
    // Drawn three snapshots behind: their snapshots 5-7 are what is on screen at 8-10; from 11 the slot is empty.
    expect(seen.filter((s) => s.n >= 7).map((s) => s.x)).toEqual([180, 180, 180, 180, null, null]);
  });

  it('draws a new arrival who comes held from their own first pose, as early as before', () => {
    // Nobody before; held at 5-6 (joined far away, their first entry not due yet), in full at 7.
    const seen = run((n) => (n <= 4 ? 'gone' : n <= 6 ? 'held' : 'new'), 9);
    // As before the fix: on screen from 8 (ahead of 10, when their own snapshot 7 is the one three behind).
    expect(seen.map((s) => s.x)).toEqual([null, null, null, null, null, null, null, 190, 190]);
  });

  it('keeps a held player who is still there moving between their snapshots after someone else used the slot earlier', () => {
    // The old occupant 2-5, nobody 6-9; the new one from 10: in full every fourth snapshot, held between, walking.
    const interp = new Interpolator();
    const xs: number[] = [];
    for (let n = 1; n <= 40; n++) {
      const players = [at(0, 0), at(2, 170)];
      const full = n >= 10 && (n - 10) % 4 === 0;
      if (n >= 2 && n <= 5) players.push(at(1, 180));
      if (full) players.push(at(1, 100 + n * 0.2));
      interp.push(2 * n, players, [], n >= 10 && !full ? [1] : undefined, ms(n));
      const pose = interp.sample(ms(n)).find((p) => p.slot === 1);
      if (n >= 10) xs.push(pose ? pose.x : NaN);
    }
    // Never the 180 m of the one before; and once two of their own snapshots are in (14), a steady 0.2 m a snapshot.
    for (const x of xs) expect(x).not.toBe(180);
    const walking = xs.slice(8);
    for (let i = 1; i < walking.length; i++) expect(walking[i]! - walking[i - 1]!).toBeCloseTo(0.2, 6);
  });
});

describe('a reused slot through the encoder and decoder (GPT audit N09, its sweep)', () => {
  // GPT's fixture: the old occupant of slot 1 at 180 m in snapshots 4-7, nobody 8-11, the new one from `back`.
  const reuse = (back: number, x: number) => (n: number) => (n >= 4 && n <= 7 ? at(1, 180) : n >= back ? at(1, x) : null);
  const BACKS = [12, 13, 14, 15];
  const DISTANCES = [59, 60, 149, 150, 190];

  for (const total of [2, 32, 33, 64, 96]) {
    it(`${total} players: the new occupant is never drawn where the old one stood, near or far, whenever they come`, () => {
      let heldCases = 0;
      for (const back of BACKS) {
        for (const x of DISTANCES) {
          const { seen, held } = wire(total, reuse(back, x), back + 8);
          if (held.includes(back)) heldCases++;
          const where = `${total} players, back at ${back}, ${x} m`;
          // The old occupant's last snapshots, drawn three behind (held back or not), then the empty slot: once gone
          // from the screen, they never come back.
          expect(seen.filter((s) => s.n >= 8 && s.n <= 11).map((s) => s.x), where).toEqual([180, 180, 180, null]);
          // From the gap on: nothing, or the new occupant's own place.
          for (const s of seen.filter((s) => s.n >= 11)) expect([null, x], `${where}, snapshot ${s.n}`).toContain(s.x);
          // Drawn by the time their own snapshot is the one on screen (three behind), and from then on.
          const first = seen.find((s) => s.n >= back && s.x !== null)!.n;
          expect(first, where).toBeLessThanOrEqual(back + 3);
          for (const s of seen.filter((s) => s.n >= first)) expect(s.x, `${where}, snapshot ${s.n}`).toBe(x);
        }
      }
      // The cases that used to show the old pose: the newcomer's first snapshots hold them back (big matches only).
      if (total > 32) expect(heldCases).toBe(10);
      else expect(heldCases).toBe(0);
    });
  }

  it('64 players: everyone else is drawn all the way through a reuse (holds are still carried)', () => {
    const { sizes } = wire(64, reuse(12, 190), 24);
    // 62 others while slot 1 is empty or its newcomer isn't on screen yet, 63 with them; the viewer's own pose is in it too.
    for (const [i, size] of sizes.entries()) if (i + 1 >= 8) expect(size).toBeGreaterThanOrEqual(63);
    expect(sizes.at(-1)).toBe(64);
  });

  for (const total of [2, 33, 64]) {
    it(`${total} players: a slot taken again within one snapshot interval jumps to its new occupant, never sliding between the two`, () => {
      // No snapshot without the slot: the old occupant in 4-7, the new one (far from there) from 8.
      const stream = new SnapshotStream();
      const decoder = new SnapshotDecoder();
      const interp = new Interpolator();
      const xs: number[] = [];
      for (let n = 1; n <= 20; n++) {
        const players = [at(0, 0)];
        if (n >= 4) players.push(at(1, n <= 7 ? 20 : 50));
        for (let s = 2; s < total; s++) players.push(at(s, 170));
        const body: SnapshotBody = { tick: 2 * n, phase: 'playing', timeLeft: 0, players, score: [], ev: [], pr: [], pk: [], np: [] };
        const msg = decoder.snapshot(JSON.parse(encodeSnapshots(body, [{ slot: 0, ack: n, stream }])[0]!) as Extract<ServerMessage, { t: 'snapshot' }>);
        interp.push(msg.tick, msg.players, [], msg.hold, ms(n));
        // On arrival and halfway to the next snapshot.
        for (const now of [ms(n), ms(n + 0.5)]) {
          const pose = interp.sample(now).find((p) => p.slot === 1);
          if (pose) xs.push(pose.x);
        }
      }
      expect(new Set(xs)).toEqual(new Set([20, 50]));
      expect(xs.lastIndexOf(20)).toBeLessThan(xs.indexOf(50));
    });
  }

  for (const total of [2, 33, 64]) {
    it(`${total} players: the same player back in their own slot is drawn from their return, then moves smoothly`, () => {
      // Walking at 0.2 m a snapshot, 100 m out (held every other snapshot in a big match); away for snapshots 12-15.
      const walk = (n: number) => (n >= 12 && n <= 15 ? null : at(1, 100 + n * 0.2));
      const stream = new SnapshotStream();
      const decoder = new SnapshotDecoder();
      const interp = new Interpolator();
      const seen: Seen[] = [];
      for (let n = 1; n <= 40; n++) {
        const players = [at(0, 0)];
        const one = walk(n);
        if (one) players.push(one);
        for (let s = 2; s < total; s++) players.push(at(s, 170));
        const body: SnapshotBody = { tick: 2 * n, phase: 'playing', timeLeft: 0, players, score: [], ev: [], pr: [], pk: [], np: [] };
        const msg = decoder.snapshot(JSON.parse(encodeSnapshots(body, [{ slot: 0, ack: n, stream }])[0]!) as Extract<ServerMessage, { t: 'snapshot' }>);
        interp.push(msg.tick, msg.players, [], msg.hold, ms(n));
        const pose = interp.sample(ms(n)).find((p) => p.slot === 1);
        seen.push({ n, x: pose ? pose.x : null });
      }
      // After the gap: nothing, or somewhere they have been since coming back (never where they were before leaving).
      for (const s of seen.filter((s) => s.n >= 15)) if (s.x !== null) expect(s.x).toBeGreaterThanOrEqual(100 + 16 * 0.2 - 1e-9);
      // Drawn again within four snapshots of the return, and steadily from two of their own snapshots on.
      expect(seen.find((s) => s.n >= 16 && s.x !== null)!.n).toBeLessThanOrEqual(19);
      const after = seen.filter((s) => s.n >= 22).map((s) => s.x!);
      for (let i = 1; i < after.length; i++) expect(after[i]! - after[i - 1]!).toBeCloseTo(0.2, 6);
    });
  }

  it("a split-screen second seat's slot, given up and taken by a newcomer, never shows the seat's last place", () => {
    // One screen, one snapshot stream (the first seat's, slot 0) and one interpolator for both seats. The second seat
    // (slot 1) stood far from the first, so its entries came every fourth snapshot; it leaves at 8, a newcomer has the
    // slot from 12.
    const { seen, held } = wire(40, (n) => (n <= 7 ? at(1, 180) : n >= 12 ? at(1, 160) : null), 20);
    expect(held.length).toBeGreaterThan(0);
    for (const s of seen.filter((s) => s.n >= 11)) expect([null, 160]).toContain(s.x);
    expect(seen.at(-1)!.x).toBe(160);
  });

  for (const total of [2, 33, 64]) {
    it(`${total} players: a bot that takes a human's slot is never drawn where the human stood`, () => {
      // The human leaves after 7; the bot (its state on the wire: `st`) fills the slot at 10, at its own spawn.
      const { seen } = wire(total, (n) => (n >= 4 && n <= 7 ? at(1, 180) : n >= 10 ? at(1, 155, { st: 'roam' }) : null), 20);
      // The human up to their last snapshot (7, on screen at 10), then the bot; never the human again after a gap.
      const xs = seen.filter((s) => s.n >= 8).map((s) => s.x);
      expect(xs.slice(0, 3)).toEqual([180, 180, 180]);
      for (const x of xs.slice(3)) expect([null, 155]).toContain(x);
      expect(xs.at(-1)).toBe(155);
      expect(xs.indexOf(155)).toBeLessThanOrEqual(6);
    });
  }
});
