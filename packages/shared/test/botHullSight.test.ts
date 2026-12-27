/**
 * Bots' eyes and the hull someone rides in (docs/BOTS.md, "Eyes and hulls"). An open vehicle's riders are exposed: rounds
 * pass its box to them (Match.openHull), so eyes do too. The box over a Gunship's or an Armored Rover's crew is taller
 * than their eyes: its gunners saw nobody, and no bot saw them. And someone in plain view is not someone lost.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_TDM_RULES, DEFAULT_TEAMS, TICK_RATE, getWeapon, initPhysics, weaponCode, type GameEvent, type MapEntity } from '../src/index.ts';
import { Match, initNavigation, type Combatant } from '../src/match.ts';
import type { Vec3 } from '../src/math.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
const [E, T] = DEFAULT_TEAMS;
/** The middle of the yard, where the vehicle stands. */
const C = 44;

const mount = (model: string, x: number, z: number, yaw = 0): MapEntity => ({ id: `m_${model}_${x}_${z}`, kind: 'mount', model, position: [x, 0, z], yaw, faction: null, respawnSeconds: null }) as unknown as MapEntity;

/** A flat yard of 96 × 96 m, a careful bot and one enemy; everyone keeps their health. */
function scene(entities: MapEntity[]) {
  const tiles = [];
  for (let x = 0; x < 12; x++) for (let y = 0; y < 12; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 0]]);
  const m = new Match({ ...map, entities: [...map.entities, ...entities] }, { ...DEFAULT_TDM_RULES, respawnDelayTicks: 100_000, scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  const i = m as Any;
  const foe = m.addHuman('foe', undefined, T!.id)!;
  const bot = m.addBot('bot', { ...CORE_BOT_PROFILES[3]!, accuracy: 80, tacticalAwareness: 95, reactionSpeed: 70, tags: [] }, BOT_DIFFICULTIES.hard, false, { team: E!.id })!;
  let seq = 0;
  const run = (seconds: number, each?: (ev: GameEvent[]) => boolean | void): GameEvent[] => {
    const out: GameEvent[] = [];
    for (let t = 0; t < seconds * TICK_RATE; t++) {
      m.queueInputs(foe.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: foe.yaw, pitch: 0, buttons: 0 }]);
      foe.health = bot.health = 100;
      for (const x of i.mounts) x.health = x.def.health;
      const ev = m.step();
      out.push(...ev);
      if (each?.(ev)) break;
    }
    return out;
  };
  const put = (c: Combatant, p: Vec3, look: Vec3) => {
    c.move = { pos: { ...p }, velY: 0, grounded: true };
    c.yaw = Math.atan2(look.x - p.x, look.z - p.z);
    c.bot?.onSpawn(c.yaw);
  };
  /** `c` into seat `seat` of vehicle `k`. */
  const board = (c: Combatant, seat = 0, k = 0) => {
    const v = i.mounts[k];
    put(c, { x: v.pos.x + v.def.half[0] + 0.6, y: 0, z: v.pos.z }, v.pos);
    // (The seats before it taken for a moment: one takes the first free one.)
    const kept = v.seats.slice();
    for (let s = 0; s < seat; s++) v.seats[s] ??= 999;
    expect(i.enterMount(c)).toBe(true);
    for (let s = 0; s < seat; s++) v.seats[s] = kept[s];
    expect(c.mount?.seat).toBe(seat);
  };
  const sees = () => (bot.bot as Any).visibleSince.has(foe.slot) as boolean;
  run(0.05);
  return { m, i, foe, bot, run, put, board, sees };
}

const round = (k: number, d: number): Vec3 => ({ x: C + Math.sin((k * Math.PI) / 4) * d, y: 0, z: C + Math.cos((k * Math.PI) / 4) * d });
const middle = { x: C, y: 0, z: C };

describe("a rider's own open hull hides nobody", () => {
  for (const model of ['armored_rover', 'troop_truck', 'gunship', 'hauler', 'gun_jeep', 'troop_buggy']) {
    it(`${model}: a bot on foot sees who drives it, from every side, standing or crouched`, () => {
      const s = scene([mount(model, C, C)]);
      s.board(s.foe);
      const blind: number[] = [];
      for (let k = 0; k < 8; k++) {
        s.put(s.bot, round(k, 20), middle);
        let seen = false;
        s.run(1, () => (seen ||= s.sees()));
        if (!seen) blind.push(k * 45);
      }
      expect(blind).toEqual([]);
    });
    it(`${model}: and a bot at its wheel sees who stands about it`, () => {
      const s = scene([mount(model, C, C)]);
      s.board(s.bot);
      const blind: number[] = [];
      for (let k = 0; k < 8; k++) {
        const at = round(k, 20);
        let seen = false;
        s.run(1, () => {
          s.put(s.foe, at, middle);
          s.bot.yaw = (s.bot.bot as Any).yaw = (k * Math.PI) / 4;
          return (seen ||= s.sees());
        });
        if (!seen) blind.push(k * 45);
      }
      expect(blind).toEqual([]);
    });
  }

  it("a Gunship's door gunner fires at someone on the ground, and hits them", () => {
    const s = scene([mount('gunship', C, C)]);
    const side = s.i.mounts[0].def.seats[1].facing as number;
    // (With a pilot: a crew nobody drives gets out, and fired on foot.)
    s.board(s.m.addHuman('pilot', undefined, E!.id)!);
    s.board(s.bot, 1);
    const at = { x: C + Math.sin(side) * 18, y: 0, z: C + Math.cos(side) * 18 };
    s.put(s.foe, at, { x: C, y: 0, z: C + 60 });
    const shots: Extract<GameEvent, { e: 'shot' }>[] = [];
    s.run(5, (ev) => {
      expect(s.bot.mount?.seat).toBe(1);
      for (const e of ev) if (e.e === 'shot' && e.s === s.bot.slot) shots.push(e);
    });
    expect(shots.length).toBeGreaterThan(5);
    expect(shots.some((e) => e.hit.includes(s.foe.slot))).toBe(true);
  });

  it('two crews see each other, each through both hulls', () => {
    const s = scene([mount('gunship', C, C), mount('armored_rover', C, C + 24, Math.PI / 2)]);
    s.board(s.bot);
    s.board(s.foe, 0, 1);
    let seen = false;
    s.run(1, () => {
      s.bot.yaw = (s.bot.bot as Any).yaw = 0;
      return (seen ||= s.sees());
    });
    expect(seen).toBe(true);
  });

  it("someone else's vehicle between them still hides", () => {
    const s = scene([mount('armored_rover', C, C), mount('troop_truck', C, C + 7, Math.PI / 2)]);
    s.board(s.foe);
    const at = { x: C, y: 0, z: C + 13 };
    s.put(s.bot, at, middle);
    let seen = false;
    s.run(1, () => {
      // (Held there: a step to the side would look past the truck.)
      s.bot.move.pos = { ...at };
      return (seen ||= s.sees());
    });
    expect(seen).toBe(false);
  });
});

describe('someone in plain view is not someone lost', () => {
  /** The bot with a rifle, 26 m off. */
  function meet(foe: (s: ReturnType<typeof scene>) => void, entities: MapEntity[] = []) {
    const s = scene(entities);
    const rifle = getWeapon('core.rifle');
    s.bot.weapons.clear();
    s.bot.weapons.set(weaponCode(rifle), { def: rifle, mag: rifle.magazine, reserve: rifle.reserveMax, alt: 0 } as Any);
    s.bot.current = weaponCode(rifle);
    foe(s);
    s.put(s.bot, { x: C - 26, y: 0, z: C }, middle);
    return s;
  }
  it('it lies in wait for nobody it is looking at: it goes on as it was, then fights', () => {
    // (In a buggy one sees into from anywhere, looking the other way: so it takes a moment to take them in.)
    const s = meet((x) => {
      x.board(x.foe);
      x.foe.yaw = Math.PI / 2;
    }, [mount('troop_buggy', C, C, Math.PI / 2)]);
    let crouched = 0;
    let shot = false;
    s.run(6, (ev) => {
      shot ||= ev.some((e) => e.e === 'shot' && e.s === s.bot.slot);
      if (!shot && s.bot.move.stance === 1) crouched++;
      return shot;
    });
    expect(shot).toBe(true);
    expect((s.bot.bot as Any).ambushes).toBe(0);
    expect(crouched).toBe(0);
  });
  it('a driver behind the bonnet of a jeep: kept in sight, and shot at', () => {
    const s = meet((x) => x.board(x.foe), [mount('gun_jeep', C, C, Math.PI / 2)]);
    let seen = 0;
    let n = 0;
    const ev = s.run(8, () => {
      n++;
      if (s.sees()) seen++;
    });
    expect(seen / n).toBeGreaterThan(0.9);
    expect(ev.filter((e) => e.e === 'shot' && e.s === s.bot.slot).length).toBeGreaterThan(10);
  });
});
