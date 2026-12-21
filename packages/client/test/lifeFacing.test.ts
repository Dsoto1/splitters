import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PhysicsWorld, initPhysics, loadMap, type PlayerSnapshot, type PrivateState } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { LocalPlayer } from '../src/game/prediction.ts';
import { isNewLife, takeLifeFacing, type Facing } from '../src/game/lifeFacing.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const arenaPath = fileURLToPath(new URL('../../../maps/phase0_arena.json', import.meta.url));

/**
 * N03 (docs/perf/2026-12-15-gpt-arch-review.md): GPT's fixture. A burst of 96 snapshots, a snapshot every other tick
 * from 0: alive in the first life, dead from 6 to 184, the new life from 186 facing yaw 0.93. Built from a real
 * match's snapshot of the player, with the burst's fields set on copies of it.
 */
function setup(humans = 1) {
  const loaded = loadMap(readFileSync(arenaPath, 'utf8'));
  if (!loaded.ok) throw new Error('arena invalid');
  const match = new Match(loaded.map, undefined, 5);
  const players = Array.from({ length: humans }, (_, i) => match.addHuman(`p${i}`)!);
  match.step();
  return players.map((me) => {
    const local = new LocalPlayer(new PhysicsWorld(match.geometry));
    const snap = match.playerSnapshots().find((p) => p.s === me.slot)!;
    const priv = match.privateState(me.slot)!;
    return { local, snap, priv };
  });
}

interface Seat {
  local: LocalPlayer;
  view: Facing;
  livedBefore: boolean;
}

/** One snapshot as the session (or a further seat) handles it: the facing first, then prediction's reconcile. */
function deliver(seat: Seat, snap: PlayerSnapshot, priv: PrivateState): boolean {
  const fresh = takeLifeFacing(seat.view, snap, priv.lf, seat.local.lifeSeen, seat.local.alive, seat.livedBefore);
  if (fresh) seat.livedBefore = true;
  seat.local.reconcile(snap, 0, priv);
  return fresh;
}

/** The burst: tick → the snapshot and private state the host sends then. */
function burst(base: { snap: PlayerSnapshot; priv: PrivateState }, firstLife: number, oldYaw: number) {
  const out: { tick: number; snap: PlayerSnapshot; priv: PrivateState }[] = [];
  for (let k = 0; k < 96; k++) {
    const tick = k * 2;
    const dead = tick >= 6 && tick <= 184;
    const life = tick >= 186 ? 186 : firstLife;
    out.push({ tick, snap: { ...base.snap, alive: dead ? 0 : 1, yaw: tick >= 186 ? 0.93 : oldYaw }, priv: { ...base.priv, lf: life } });
  }
  return out;
}

/** The input the seat sends next (its view's facing; prediction adds the life it has taken). */
const nextInput = (seat: Seat) => seat.local.tick({ forward: 0, right: 0, buttons: 0 }, seat.view.yaw, seat.view.pitch, 0, 0).input;

describe('a new life takes its facing by its ID, not by a death the page saw (N03)', () => {
  it('merged: the burst arrives as its last snapshot (alive, alive again in a new life); the next input carries life 186 and yaw 0.93', () => {
    const [p] = setup();
    const seat: Seat = { local: p!.local, view: { yaw: 0, pitch: 0 }, livedBefore: false };
    // The first life, taken as the match starts.
    expect(deliver(seat, { ...p!.snap, alive: 1, yaw: 0.2 }, { ...p!.priv, lf: 0 })).toBe(true);
    seat.view.yaw = -1.4; // where the player looked last in that life
    const last = burst(p!, 0, -1.4).at(-1)!;
    expect(last.tick).toBe(190);
    expect(deliver(seat, last.snap, last.priv)).toBe(true);
    const input = nextInput(seat);
    expect(input.lf).toBe(186);
    expect(input.yaw).toBe(0.93);
    expect(seat.view.pitch).toBe(0); // a later life looks level
  });

  it('the alive edge alone (an older host, no ID) misses the merged death: the case the ID is for', () => {
    expect(isNewLife({ alive: 1, yaw: 0.93, pitch: 0 }, undefined, 0, true)).toBe(false);
    expect(isNewLife({ alive: 1, yaw: 0.93, pitch: 0 }, undefined, 0, false)).toBe(true);
    expect(isNewLife({ alive: 1, yaw: 0.93, pitch: 0 }, 186, 0, true)).toBe(true);
    expect(isNewLife({ alive: 0, yaw: 0.93, pitch: 0 }, 186, 0, false)).toBe(false);
  });

  it('every snapshot delivered: the facing is taken once, at 186, and the player turns freely after', () => {
    const [p] = setup();
    const seat: Seat = { local: p!.local, view: { yaw: 0, pitch: 0 }, livedBefore: false };
    const taken: number[] = [];
    for (const s of burst(p!, 0, -1.4)) {
      if (deliver(seat, s.snap, s.priv)) taken.push(s.tick);
      if (s.tick === 186) {
        const input = nextInput(seat);
        expect([input.lf, input.yaw]).toEqual([186, 0.93]);
        seat.view.yaw = 2.5; // the player turns
      }
    }
    expect(taken).toEqual([0, 186]);
    expect(seat.view.yaw).toBe(2.5);
  });

  it('two seats: the merged respawn turns only its own seat; the other, alive throughout, keeps its look', () => {
    const [a, b] = setup(2);
    const one: Seat = { local: a!.local, view: { yaw: 0, pitch: 0 }, livedBefore: false };
    const two: Seat = { local: b!.local, view: { yaw: 0, pitch: 0 }, livedBefore: false };
    deliver(one, { ...a!.snap, alive: 1, yaw: 0.2 }, { ...a!.priv, lf: 0 });
    deliver(two, { ...b!.snap, alive: 1, yaw: 0.4 }, { ...b!.priv, lf: 4 });
    one.view.yaw = -1.4;
    two.view.yaw = 2;
    const last = burst(a!, 0, -1.4).at(-1)!;
    expect(deliver(one, last.snap, last.priv)).toBe(true);
    expect(deliver(two, { ...b!.snap, alive: 1, yaw: 0.4 }, { ...b!.priv, lf: 4 })).toBe(false);
    expect([nextInput(one).lf, nextInput(one).yaw]).toEqual([186, 0.93]);
    const i2 = nextInput(two);
    expect([i2.lf, i2.yaw]).toEqual([4, 2]);
  });
});
