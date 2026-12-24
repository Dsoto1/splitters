import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, BUTTON_ALT, BUTTON_FIRE, BUTTON_THROW, CORE_BOT_PROFILES, CORE_WEAPONS, DEFAULT_DEATHMATCH_RULES, MOUNT_DEFS, WEAPONS_BY_SLOT, initPhysics, weaponCode, type GameEvent, type MapEntity, type PlayerInput, type WeaponDefinition } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * A gun that launches a projectile sends the match's word on each discharge, a `shot` with no rounds of its own, as every
 * other gun does (CQ01-PROJ-SHOT, 2026-12-23): others see the shooter's gun kick and flash and hear it, bots hear it, and
 * it gives a hidden shooter away. Once a discharge however many rounds it launches, at both ways out of Match.fireNow, and
 * for nothing else that flies (a grenade, a bomblet, a mine).
 */
type Shot = Extract<GameEvent, { e: 'shot' }>;
interface Inside {
  nextProjectileId: number;
  projectiles: unknown[];
  mounts: { index: number; seats: (number | null)[]; yaw: number; def: { id: string } }[];
  seatMove(m: unknown, seat: number): Combatant['move'];
}
const inside = (m: Match) => m as unknown as Inside;
const rules = { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, respawnDelayTicks: 100_000 };

function yard(extra: MapEntity[] = []) {
  const tiles = [];
  for (let x = 0; x < 6; x++) for (let y = 0; y < 6; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[4, 0, 4]]);
  return { ...map, entities: [...map.entities, ...extra] };
}

/** A person in the yard with `id` in hand, and what the match said of their shots while `buttons(t)` were down. */
function hands(id: string) {
  const match = new Match(yard(), rules, 3);
  const me = match.addHuman('me')!;
  for (let i = 0; i < 5; i++) match.step();
  const def = CORE_WEAPONS[id]!;
  const w = { def, mag: Math.max(1, def.magazine), reserve: def.reserveMax, alt: def.alt?.max ?? 0, heat: 0 };
  me.weapons.set(weaponCode(def), w);
  me.current = weaponCode(def);
  me.raiseTicks = 0;
  let seq = 0;
  const play = (ticks: number, buttons: (t: number) => number, pitch = 0.6) => {
    const shots: Shot[] = [];
    const at: number[] = [];
    const from = inside(match).nextProjectileId;
    let first = 0;
    for (let t = 0; t < ticks; t++) {
      me.health = me.maxHealth;
      match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch, buttons: buttons(t) } as PlayerInput]);
      for (const e of match.step())
        if (e.e === 'shot' && e.s === me.slot) {
          shots.push(e);
          at.push(t);
        }
      // (What left the gun: read on the tick it did, before anything it launched breaks into more.)
      if (!first) first = inside(match).nextProjectileId - from;
    }
    return { shots, at, flew: first, launched: inside(match).nextProjectileId - from };
  };
  return { match, me, def, w, play };
}
/** The trigger once: held long enough to wind up, then let go for good. */
const once = (def: WeaponDefinition) => (t: number) => (t < Math.max(2, (def.windupTicks ?? 0) + 2) ? BUTTON_FIRE : 0);

const LAUNCHERS = WEAPONS_BY_SLOT.filter((w) => w.kind === 'projectile');

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

describe('a projectile gun fired from the hands', () => {
  it('the Arena Disc: one shot, by its own way out', () => {
    const g = hands('core.arena_disc');
    const { shots, flew } = g.play(20, once(g.def));
    expect(flew).toBe(1);
    expect(shots).toHaveLength(1);
    expect(shots[0]).toMatchObject({ w: 'core.arena_disc', to: [], hit: [] });
  });

  it('with a power that throws three discs: still one', () => {
    const g = hands('core.arena_disc');
    g.me.discPower = { kind: 'triple', shots: 3 };
    const { shots, flew } = g.play(20, once(g.def));
    expect(flew).toBe(3);
    expect(shots).toHaveLength(1);
  });

  it('there are 27 of them', () => expect(LAUNCHERS).toHaveLength(27));

  for (const def of LAUNCHERS)
    it(`${def.id}: one shot a discharge, whatever it launches`, () => {
      const g = hands(def.id);
      const { shots, at, flew } = g.play(60, once(def));
      const pulls = def.burst?.count ?? 1;
      expect(flew).toBe(Math.max(1, def.pellets));
      expect(shots).toHaveLength(pulls);
      for (const s of shots) {
        expect(s).toMatchObject({ s: g.me.slot, w: def.id, to: [], hit: [] });
        expect(s.alt).toBeUndefined();
        // (A person's names the input that fired it.)
        expect(s.q).toBeGreaterThan(0);
      }
      // A burst's bolts each at its own time.
      if (def.burst) expect(at.slice(1).map((t, i) => t - at[i]!)).toEqual(Array(pulls - 1).fill(def.burst.intervalTicks));
    });

  it('at one\'s own feet, where the round goes off as it leaves: still one', () => {
    for (const id of ['core.rockets', 'core.launcher', 'core.swarm', 'core.nailgun']) {
      const g = hands(id);
      expect(g.play(20, once(g.def), -1.5).shots, id).toHaveLength(1);
    }
  });

  it('a second trigger that launches: its own word alone, as before', () => {
    const both = WEAPONS_BY_SLOT.filter((w) => w.alt?.kind === 'projectile');
    expect(both.length).toBeGreaterThan(3);
    for (const def of both) {
      const g = hands(def.id);
      const { shots } = g.play(20, (t) => (t < 2 ? BUTTON_ALT : 0));
      expect(shots, def.id).toHaveLength(1);
      expect(shots[0]!.alt, def.id).toBe(1);
    }
  });

  it('other guns and tools as before', () => {
    for (const [id, n] of [['core.rifle', 1], ['core.shotgun', 1], ['core.repulsion', 1], ['core.medkit', 0], ['core.knife', 0]] as const) {
      const g = hands(id);
      expect(g.play(120, once(g.def)).shots, id).toHaveLength(n);
    }
  });

  it('nothing for a grenade thrown', () => {
    const g = hands('core.rifle');
    g.me.throwable = { kind: 'cluster', count: 2 } as Combatant['throwable'];
    const { shots, launched } = g.play(400, (t) => (t < 2 ? BUTTON_THROW : 0));
    // (It flew, and broke into its bomblets.)
    expect(launched).toBeGreaterThan(1);
    expect(shots).toHaveLength(0);
  });

  it('nothing with no round to fire, or while the gun is still coming up', () => {
    const empty = hands('core.rockets');
    empty.w.mag = 0;
    empty.w.reserve = 0;
    expect(empty.play(30, once(empty.def)).shots).toHaveLength(0);
    const raising = hands('core.rockets');
    raising.me.raiseTicks = 60;
    expect(raising.play(30, once(raising.def)).shots).toHaveLength(0);
  });

  it('a bot\'s says no input', () => {
    const match = new Match(yard(), rules, 3);
    const bot = match.addBot('bot', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true)!;
    match.step();
    const def = CORE_WEAPONS['core.rockets']!;
    (match as unknown as { pendingEvents: GameEvent[] }).pendingEvents = [];
    (match as unknown as { fire(c: Combatant, t: unknown, v: number): void }).fire(bot, def, 0);
    const shots = (match as unknown as { pendingEvents: GameEvent[] }).pendingEvents.filter((e) => e.e === 'shot');
    expect(shots).toEqual([expect.objectContaining({ s: bot.slot, w: def.id, to: [], hit: [] })]);
    expect(shots[0]).not.toHaveProperty('q');
  });
});

describe('a projectile gun on a mount', () => {
  const seats = Object.values(MOUNT_DEFS).flatMap((m) => m.seats.flatMap((s, seat) => (s.weapon && CORE_WEAPONS[s.weapon]?.kind === 'projectile' ? [{ mount: m.id, seat, weapon: s.weapon }] : [])));

  it('is on these six', () => {
    expect(seats.map((s) => `${s.mount} ${s.weapon}`).sort()).toEqual(['gunship core.speeder_guns', 'hauler core.mount_rockets', 'skyfighter core.speeder_guns', 'speeder core.speeder_guns', 'tank core.tank_cannon', 'turret_rocket core.mount_rockets']);
  });

  for (const s of seats)
    it(`${s.mount}, seat ${s.seat}: one shot a discharge, by the mounted gun's name`, () => {
      const match = new Match(yard([{ id: 'm', kind: 'mount', position: [20, 0, 20], model: s.mount as 'tank', yaw: 0, faction: null, respawnSeconds: null }]), rules, 3);
      const me = match.addHuman('me')!;
      for (let i = 0; i < 30; i++) match.step();
      const m = inside(match).mounts[0]!;
      m.seats[s.seat] = me.slot;
      me.mount = { index: 0, seat: s.seat };
      me.move = inside(match).seatMove(m, s.seat);
      const every = CORE_WEAPONS[s.weapon]!.fireIntervalTicks;
      const from = inside(match).nextProjectileId;
      const shots: Shot[] = [];
      for (let t = 0; t < every * 3; t++) {
        match.queueInputs(me.slot, [{ seq: t + 1, forward: 0, right: 0, yaw: m.yaw, pitch: 0.1, buttons: BUTTON_FIRE } as PlayerInput]);
        for (const e of match.step()) if (e.e === 'shot' && e.s === me.slot) shots.push(e);
      }
      const flew = inside(match).nextProjectileId - from;
      expect(flew).toBeGreaterThan(1);
      expect(shots).toHaveLength(flew / Math.max(1, CORE_WEAPONS[s.weapon]!.pellets));
      for (const e of shots) expect(e).toMatchObject({ w: s.weapon, to: [], hit: [] });
      match.destroy();
    });
});
