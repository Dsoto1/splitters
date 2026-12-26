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
function hold(model: string, lag: number, from = 40) {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const m = { id: 'm', kind: 'mount', model, position: [20, 0, 20], yaw: 0, faction: null, respawnSeconds: null } as MapEntity;
  const match = new Match({ ...map, entities: [...map.entities, m] }, { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 100_000, timeLimitSeconds: 0 }, 1);
  const me = match.addHuman('me')!;
  match.step();
  type Rt = { offUntil?: number; seats: (number | null)[]; pos: { x: number; y: number; z: number } };
  const inner = match as unknown as { mounts: Rt[]; enterMount(c: unknown): boolean };
  me.move = { pos: { x: 21.5, y: 0, z: 20 }, velY: 0, grounded: true };
  expect(inner.enterMount(me)).toBe(true);
  const rt = inner.mounts[0]!;
  // In the seat with the gun.
  const seat = MOUNT_DEFS[model as keyof typeof MOUNT_DEFS].seats.findIndex((s) => s.weapon);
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
  const take = (t: number) => {
    const w = words.shift()!;
    if (w.own?.eo && toldAt === Infinity) toldAt = t;
    local.reconcile(w.snap, w.ack, w.own, w.tick);
  };
  take(-1);
  local.seatGun = seatHands({ def: MOUNT_DEFS[model as keyof typeof MOUNT_DEFS], seats: rt.seats.map((s) => s ?? -1) }, seat, me.slot).seatGun ?? null;
  expect(local.seatGun).not.toBeNull();
  const yours: number[] = [];
  const theirs: number[] = [];
  for (let t = 0; t < 240; t++) {
    const { input, shot } = local.tick({ forward: 0, right: 0, buttons: BUTTON_FIRE }, 0, 0, 0, 0);
    if (shot) yours.push(t);
    match.queueInputs(me.slot, [input as PlayerInput]);
    if (t === from) rt.offUntil = match.tick + OFF;
    for (const e of match.step()) if (e.e === 'shot' && e.s === me.slot) theirs.push(t);
    words.push(word());
    if (words.length > lag) take(t);
  }
  match.destroy();
  return { yours, theirs, toldAt };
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

  // No gun on a mount spins up or fires bursts today; the match's rule covers both, and so does the page's.
  it.each([['spins up', { windupTicks: 20 }], ['fires bursts', { burst: { count: 3, intervalTicks: 8 }, fireIntervalTicks: 40 }]])('one that %s: dead all the same, nothing of it carried over', (_, more) => {
    const gun = CORE_WEAPONS['core.mount_mg'] as unknown as Record<string, unknown>;
    const was = { ...gun };
    try {
      Object.assign(gun, more);
      for (const from of [36, 40, 44]) {
        const { yours, theirs } = hold('turret_mg', 0, from);
        expect(theirs.filter((t) => t >= from && t < from + OFF)).toEqual([]);
        expect(theirs.some((t) => t >= from + OFF)).toBe(true);
        // (Told with the tick it is hit in: at most that one's round was already out.)
        expect(yours.filter((t) => t !== from)).toEqual(theirs);
      }
    } finally {
      for (const k of Object.keys(gun)) if (!(k in was)) delete gun[k];
      Object.assign(gun, was);
    }
  });
});
