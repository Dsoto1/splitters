/** The EMP, step 2: a stopped turret's or vehicle's gun is dead in your own prediction for as long as in the match (T2, E13). */
import { beforeAll, describe, expect, it } from 'vitest';
import { BUTTON_FIRE, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, MOUNT_DEFS, PhysicsWorld, initPhysics, type MapEntity, type PlayerInput } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalPlayer } from '../src/game/prediction.ts';
import { seatHands } from '../src/game/rideSeat.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const OFF = 60;

/** The trigger of `model`'s gun held all the while, stopped at tick `from` for OFF ticks: each round by the match and by your page, whose word comes `lag` ticks late. */
function hold(model: string, lag: number, from = 40, driven = false, pulled: (t: number) => boolean = () => true) {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const m = { id: 'm', kind: 'mount', model, position: [20, 0, 20], yaw: 0, faction: null, respawnSeconds: null } as MapEntity;
  const match = new Match({ ...map, entities: [...map.entities, m] }, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000, timeLimitSeconds: 0 }, 1);
  const me = match.addHuman('me')!;
  match.step();
  type Rt = { index: number; offUntil?: number; seats: (number | null)[]; pos: { x: number; y: number; z: number } };
  const inner = match as unknown as { mounts: Rt[]; enterMount(c: unknown): boolean };
  me.move = { pos: { x: 21.5, y: 0, z: 20 }, velY: 0, grounded: true };
  expect(inner.enterMount(me)).toBe(true);
  const rt = inner.mounts[0]!;
  // In the seat with the gun, or at the wheel.
  const seat = MOUNT_DEFS[model as keyof typeof MOUNT_DEFS].seats.findIndex((s) => (driven ? s.role === 'driver' : s.weapon));
  if (me.mount!.seat !== seat) {
    rt.seats[me.mount!.seat] = null;
    rt.seats[seat] = me.slot;
    me.mount!.seat = seat;
  }
  match.step();
  const local = new LocalPlayer(new PhysicsWorld(match.geometry));
  const word = () => ({ snap: structuredClone(match.playerSnapshots()[0]!), ack: me.lastSeq, own: structuredClone(match.privateState(me.slot)), tick: match.tick });
  const words = [word()];
  let toldAt = Infinity;
  let wordTick = 0;
  const take = (t: number) => {
    const w = words.shift()!;
    wordTick = w.tick;
    if (w.own?.eo && toldAt === Infinity) toldAt = t;
    local.reconcile(w.snap, w.ack, w.own, w.tick);
  };
  take(-1);
  const predicted = [] as [number, boolean][];
  const again: [number, boolean][] = [];
  // What the page's own vehicle is told of each tick, as it is predicted and as it is predicted again.
  const at = () => (local as unknown as { predTick: number }).predTick;
  if (driven) {
    local.mounted = true;
    local.vehicle = {
      mount: rt.index,
      step: (_: PlayerInput, off = false) => void predicted.push([at() + 1, off]),
      reconcile: (_: unknown, pending: readonly PlayerInput[], off: (i: number) => boolean) => pending.forEach((__, i) => void again.push([wordTick + 1 + i, off(i)])),
    } as unknown as NonNullable<LocalPlayer['vehicle']>;
  }
  local.seatGun = seatHands({ def: MOUNT_DEFS[model as keyof typeof MOUNT_DEFS], seats: rt.seats.map((s) => s ?? -1) }, seat, me.slot).seatGun ?? null;
  if (!driven) expect(local.seatGun).not.toBeNull();
  const yours: number[] = [];
  const theirs: number[] = [];
  for (let t = 0; t < 240; t++) {
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: pulled(t) ? BUTTON_FIRE : 0 }, 0, 0, 0, 0);
    if (shot) yours.push(t);
    match.queueInputs(me.slot, [input as PlayerInput]);
    if (t === from) rt.offUntil = match.tick + OFF;
    for (const e of match.step()) if (e.e === 'shot' && e.s === me.slot) theirs.push(t);
    words.push(word());
    if (words.length > lag) take(t);
  }
  match.destroy();
  return { yours, theirs, toldAt, until: rt.offUntil!, predicted, again };
}

const GUNS = Object.values(MOUNT_DEFS).filter((d) => d.seats.some((s) => s.weapon && CORE_WEAPONS[s.weapon]));

describe("a stopped mount's gun on your own page", () => {
  it('there is a turret and a vehicle to ask', () => {
    expect(new Set(GUNS.map((g) => g.kind))).toEqual(new Set(['turret', 'vehicle']));
  });
  for (const def of GUNS)
    for (const lag of [0, 9])
      it(`${def.id}, the word ${lag} ticks late: not one round while it is off, and the first after it when the match fires it`, () => {
        const { yours, theirs, toldAt } = hold(def.id, lag);
        expect(theirs.length).toBeGreaterThan(1);
        expect(theirs.filter((t) => t >= 40 && t < 40 + OFF)).toEqual([]);
        // (What it fired before the word came it could not know.)
        const [mine, host] = [yours, theirs].map((l) => l.filter((t) => t > toldAt && t < 40 + OFF + 40));
        expect(host!.length).toBeGreaterThan(0);
        expect(mine!.filter((t) => t < 40 + OFF)).toEqual([]);
        expect(mine![0]).toBe(host![0]);
      });

  it.each([0, 9])('the driver: their own vehicle is told each tick it is off, the first time and every time again (the word %i ticks late)', (lag) => {
    const { until, predicted, again } = hold('troop_buggy', lag, 40, true);
    for (const list of [predicted, ...(lag ? [again] : [])]) {
      const off = list.filter(([, o]) => o).map(([t]) => t);
      expect(off.length).toBeGreaterThan(OFF - lag - 5);
      expect(Math.max(...off)).toBe(until);
      // Off without a gap to the last tick, and running from the next.
      const first = Math.min(...off);
      if (list === predicted) expect(off).toEqual(Array.from({ length: until - first + 1 }, (_, i) => first + i));
      expect(list.filter(([t, o]) => t > until && o)).toEqual([]);
      expect(list.some(([t]) => t > until)).toBe(true);
    }
  });

  // No gun on a mount spins up or fires bursts today; the match's rule covers both, and so does the page's.
  it.each([['spins up', { windupTicks: 20 }], ['fires bursts', { fireMode: 'burst', burst: { count: 3, intervalTicks: 8 }, fireIntervalTicks: 40 }]])('one that %s: dead all the same, nothing of it carried over', (_, more) => {
    const guns = CORE_WEAPONS as Record<string, (typeof CORE_WEAPONS)[string]>;
    const was = guns['core.mount_mg']!;
    try {
      // (A gun of its own: its fire modes are kept by the gun.)
      guns['core.mount_mg'] = { ...was, ...more } as typeof was;
      for (const from of [40, 41, 44, 50]) {
        const { yours, theirs } = hold('turret_mg', 0, from, false, (t) => t % 40 < 38);
        expect(theirs.filter((t) => t >= from && t < from + OFF)).toEqual([]);
        expect(theirs.some((t) => t >= from + OFF)).toBe(true);
        // (Told with the tick it is hit in: at most that one's round was already out.)
        expect(yours.filter((t) => t !== from)).toEqual(theirs);
        if ('burst' in more) expect(theirs.slice(0, 3)).toEqual([0, 8, 16]);
      }
    } finally {
      guns['core.mount_mg'] = was;
    }
  });
});
