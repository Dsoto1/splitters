import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  CHECKPOINT_READS,
  BT_IN_NOBODY,
  MAP_FORMAT_VERSION,
  loadMap,
  migrateMapDocument,
  serializeMap,
  BT_OBJ_ACTIVE,
  BT_OBJ_DONE,
  BT_OBJ_PLANTED,
  BT_OBJ_SKIPPED,
  BT_OBJ_WAITING,
  BT_ROUND_ATTACKERS,
  BT_ROUND_DEFENDERS,
  BUTTON_CROUCH,
  BUTTON_FIRE,
  BUTTON_SPRINT,
  BUTTON_USE,
  CORE_BOT_PROFILES,
  BOT_DIFFICULTIES,
  DEFAULT_RULES,
  agedCheckpoint,
  breakthroughIssues,
  breakthroughMinutesFor,
  breakthroughPoolFor,
  handoffKey,
  initPhysics,
  mapCanRun,
  modeOptions,
  parseCheckpoint,
  playableModes,
  rulesFromSetup,
  suggestedLimits,
  type GameEvent,
  type MapDocument,
  type MatchRules,
  type MatchCheckpoint,
  type MatchSetup,
} from '../src/index.ts';
import { playbookFor } from '../src/bots/playbooks.ts';
import type { SideBrief } from '../src/bots/teamBrain.ts';
import type { BotTripSpec } from '../src/sim/modes/types.ts';
import { BT_FALLBACK_SECONDS, BT_FUSE_SECONDS, BotFiller, Match, TEAM_LOCK_SECONDS, initNavigation, type BreakthroughMode, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const TICKS = 60;
type Entity = MapDocument['entities'][number];

/**
 * A 24 × 80 m range (3 × 10 yard cells, z from -4 to 76) pushed along +z in three sectors:
 * 1 "The beach" (line z 0): capture zones A1 and A2 (5 s each);
 * 2 "The guns" (line z 28): targets B1, B2, B3, two of three to destroy;
 * 3 "The fort" (line z 56): a final hold C (6 s).
 * Each sector has an attackers' spawn group just before its line and a defenders' one beyond it.
 */
function range(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 10; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, []);
  map.metadata.supportedModes = ['core.breakthrough', 'core.tdm'];
  const e = (x: Entity) => map.entities.push(x);
  const sector = (id: string, order: number, z: number, name: string, extra: object = {}) => e({ id, kind: 'sector', position: [8, 0, z], yaw: 0, order, name, ...extra } as Entity);
  const obj = (id: string, objective: 'zone' | 'target' | 'final', sector: number, label: string, x: number, z: number, radius: number, seconds?: number) =>
    e({ id, kind: 'objective', objective, sector, label, position: [x, 0, z], yaw: 0, radius, ...(seconds ? { seconds } : {}) } as Entity);
  const spawn = (id: string, sector: number, side: 'attack' | 'defend', x: number, z: number) => e({ id, kind: 'spawn', position: [x, 0, z], yaw: side === 'attack' ? 0 : Math.PI, faction: null, sector, side } as Entity);
  sector('sec_one', 1, 0, 'The beach');
  sector('sec_two', 2, 28, 'The guns', { need: 2 });
  sector('sec_three', 3, 56, 'The fort');
  obj('obj_a1', 'zone', 1, 'A1', 2, 16, 3, 5);
  obj('obj_a2', 'zone', 1, 'A2', 14, 16, 3, 5);
  obj('obj_b1', 'target', 2, 'B1', 0, 42, 2);
  obj('obj_b2', 'target', 2, 'B2', 8, 42, 2);
  obj('obj_b3', 'target', 2, 'B3', 16, 42, 2);
  obj('obj_c', 'final', 3, 'C', 8, 68, 4, 6);
  for (const [s, az, dz] of [[1, 0, 24], [2, 24, 50], [3, 52, 74]] as const) {
    spawn(`spawn_a${s}a`, s, 'attack', 4, az);
    spawn(`spawn_a${s}b`, s, 'attack', 12, az);
    spawn(`spawn_d${s}a`, s, 'defend', 4, dz);
    spawn(`spawn_d${s}b`, s, 'defend', 12, dz);
  }
  return map;
}

function setup(rules: Partial<MatchRules> = {}) {
  const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [1, 1], ...rules });
  const a = match.addHuman('att')!;
  const d = match.addHuman('def')!;
  const mode = match.mode as unknown as BreakthroughMode;
  const att = [a, d].find((c) => c.faction === mode.attackers)!;
  const def = att === a ? d : a;
  let seq = 0;
  const events: GameEvent[] = [];
  const step = (n: number, each?: () => void) => {
    for (let i = 0; i < n; i++) {
      for (const c of [att, def]) match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
      each?.();
      events.push(...match.step());
    }
  };
  const press = (c: Combatant) => match.queueInputs(c.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: BUTTON_USE }]);
  const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
  /** Kill a player as the match does (the private damage path, so the mode hears about it). */
  const kill = (c: Combatant) => (match as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
  const state = (id: string) => {
    const i = match.map.entities.findIndex((x) => x.id === id);
    return match.snapshot([]).md!.bo!.find((r) => r[0] === i)!;
  };
  step(5);
  return { match, mode, att, def, step, press, put, kill, events, state };
}

type Setup = ReturnType<typeof setup>;

/** The attacker stands in both beach zones in turn (the defender far away) until sector 1 falls. */
function takeBeach(s: Setup): void {
  s.put(s.def, 8, 74);
  s.step(5 * TICKS + 10, () => s.put(s.att, 2, 16));
  s.step(5 * TICKS + 10, () => s.put(s.att, 14, 16));
}

/** Plant at a target and keep everyone away until it goes off. */
function blow(s: Setup, x: number, z: number): void {
  s.put(s.att, x, z);
  s.step(1);
  s.press(s.att);
  s.step(3 * TICKS + 5, () => s.put(s.def, 8, 74));
  s.put(s.att, 4, 24);
  s.step(BT_FUSE_SECONDS * TICKS + 5, () => {
    s.put(s.def, 8, 74);
    s.put(s.att, 4, 24);
  });
}

describe('Breakthrough', () => {
  it('runs only on maps that define sectors, and those offer it', () => {
    expect(mapCanRun(makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]), 'core.breakthrough')).toBe(false);
    expect(mapCanRun(range(), 'core.breakthrough')).toBe(true);
    expect(playableModes(range())).toContain('core.breakthrough');
    expect(playableModes(makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]))).not.toContain('core.breakthrough');
  });

  it('takes sectors in order: later objectives wait, sectors are read by their order', () => {
    const s = setup();
    expect(s.mode.sectors.map((x) => x.name)).toEqual(['The beach', 'The guns', 'The fort']);
    expect(s.mode.active).toBe(0);
    expect(s.state('obj_a1')[1]).toBe(BT_OBJ_ACTIVE);
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_WAITING);
    expect(s.state('obj_c')[1]).toBe(BT_OBJ_WAITING);
    // Standing on a later sector's target does nothing yet.
    s.put(s.att, 0, 42);
    s.step(1);
    s.press(s.att);
    s.step(4 * TICKS, () => s.put(s.def, 8, 74));
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_WAITING);
    takeBeach(s);
    expect(s.events.filter((e) => e.e === 'bt' && e.a === 'capture').length).toBe(2);
    const fell = s.events.find((e) => e.e === 'bt' && e.a === 'sector');
    expect(fell && fell.e === 'bt' && fell.n).toBe(0);
    expect(s.mode.active).toBe(1);
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_ACTIVE);
    expect(s.state('obj_c')[1]).toBe(BT_OBJ_WAITING);
  });

  it('a capture zone is contested while a defender stands in it, slips back with only defenders, and is taken by attackers alone', () => {
    const s = setup();
    s.step(2 * TICKS, () => s.put(s.att, 2, 16));
    const half = s.state('obj_a1')[2];
    expect(half).toBeGreaterThanOrEqual(35);
    // A defender steps in: contested, nothing moves.
    s.step(2 * TICKS, () => {
      s.put(s.att, 2, 16);
      s.put(s.def, 3, 16);
    });
    expect(Math.abs(s.state('obj_a1')[2] - half)).toBeLessThanOrEqual(1);
    expect(s.state('obj_a1')[3]).toBe(3);
    // Only the defender: it slips back.
    s.step(TICKS, () => {
      s.put(s.att, 4, 2);
      s.put(s.def, 3, 16);
    });
    expect(s.state('obj_a1')[2]).toBeLessThan(half);
    // The attacker alone again: captured, and it stays captured.
    s.step(5 * TICKS, () => {
      s.put(s.att, 2, 16);
      s.put(s.def, 8, 74);
    });
    expect(s.state('obj_a1')[1]).toBe(BT_OBJ_DONE);
    s.step(TICKS, () => s.put(s.def, 2, 16));
    expect(s.state('obj_a1')[1]).toBe(BT_OBJ_DONE);
    expect(s.att.objective).toBeGreaterThanOrEqual(1);
  });

  it('targets: an attacker plants (Use, hold still), a defender defuses, a charge goes off after the fuse; two of three take the sector', () => {
    const s = setup();
    takeBeach(s);
    // Plant at B1, then the defender defuses it.
    s.put(s.att, 0, 42);
    s.step(1);
    s.press(s.att);
    s.step(3 * TICKS + 5, () => s.put(s.def, 8, 74));
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_PLANTED);
    expect(s.state('obj_b1')[3]).toBeGreaterThan(BT_FUSE_SECONDS - 2);
    s.put(s.att, 4, 24);
    // Walking off part way through cancels a defuse.
    s.put(s.def, 0.5, 42);
    s.step(1);
    s.press(s.def);
    s.step(TICKS);
    s.put(s.def, 6, 46);
    s.step(10);
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_PLANTED);
    s.put(s.def, 0.5, 42);
    s.step(1);
    s.press(s.def);
    s.step(5 * TICKS + 5, () => s.put(s.att, 4, 24));
    expect(s.events.some((e) => e.e === 'bt' && e.a === 'defuse')).toBe(true);
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_ACTIVE);
    // Now two go off: the sector falls with the third standing, which is no longer needed.
    blow(s, 0, 42);
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_DONE);
    expect(s.mode.active).toBe(1);
    blow(s, 8, 42);
    expect(s.events.filter((e) => e.e === 'bt' && e.a === 'destroy').length).toBe(2);
    expect(s.mode.active).toBe(2);
    expect(s.state('obj_b3')[1]).toBe(BT_OBJ_SKIPPED);
    expect(s.state('obj_c')[1]).toBe(BT_OBJ_ACTIVE);
  });

  it("targets: a person's press takes a plant or a defuse from a bot, with the time already done", () => {
    const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [2, 2] }, 3);
    for (let i = 0; i < 2; i++) match.addHuman(`p${i}`);
    for (let i = 0; i < 2; i++) match.addBot(`b${i}`, CORE_BOT_PROFILES[i]!)!.bot!.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
    match.step();
    const mode = match.mode as unknown as BreakthroughMode;
    mode.active = 1;
    const o = mode.objectives.find((x) => x.label === 'B1')!;
    let seq = 0;
    for (const [side, state, need] of [[mode.attackers, BT_OBJ_ACTIVE, 3], [mode.defenders, BT_OBJ_PLANTED, 5]] as const) {
      const me = match.combatants().find((c) => c.kind === 'human' && c.faction === side)!;
      const bot = match.combatants().find((c) => c.kind === 'bot' && c.faction === side)!;
      for (const c of match.combatants()) c.move = { pos: { x: c === me ? 0.8 : c === bot ? -0.8 : 16, y: 0, z: c.faction === side ? 42 : c.faction === mode.attackers ? 24 : 74 }, velY: 0, grounded: true };
      Object.assign(o, { state, action: null, blowAt: match.tick + 20 * TICKS });
      const step = (n: number, use = false) => {
        const ev: GameEvent[] = [];
        for (let i = 0; i < n; i++) {
          match.queueInputs(me.slot, [{ seq: ++seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: use && i === 0 ? BUTTON_USE : 0 }]);
          ev.push(...match.step());
        }
        return ev.filter((e) => e.e === 'bt' && (e.a === 'plant' || e.a === 'defuse'));
      };
      expect(step((need - 1) * TICKS)).toEqual([]);
      expect(o.action?.slot).toBe(bot.slot);
      step(1, true);
      expect(o.action?.slot).toBe(me.slot);
      expect(step(TICKS + 5)).toMatchObject([{ a: state === BT_OBJ_PLANTED ? 'defuse' : 'plant', s: me.slot }]);
    }
  });

  it('spawns move up as a sector falls, and defenders behind the new line are warned, then hurt', () => {
    const s = setup();
    // Round start: each side at its sector 1 group.
    s.kill(s.att);
    s.kill(s.def);
    s.step(10 * TICKS);
    expect(s.att.alive && s.att.move.pos.z < 6).toBe(true);
    expect(s.def.alive && s.def.move.pos.z > 20 && s.def.move.pos.z < 28).toBe(true);
    takeBeach(s);
    // Respawns now come at sector 2's groups.
    s.kill(s.att);
    s.kill(s.def);
    s.step(10 * TICKS, () => undefined);
    expect(s.att.alive && Math.abs(s.att.move.pos.z - 24) < 4).toBe(true);
    expect(s.def.alive && Math.abs(s.def.move.pos.z - 50) < 4).toBe(true);
    // A defender back on the beach: warned for BT_FALLBACK_SECONDS, unhurt; then it hurts.
    s.put(s.att, 4, 24);
    s.step(TICKS, () => s.put(s.def, 8, 10));
    const warned = s.match.snapshot([]).md!.bf ?? [];
    expect(warned.some(([slot, secs]) => slot === s.def.slot && secs > 0 && secs <= BT_FALLBACK_SECONDS)).toBe(true);
    expect(s.def.health).toBe(s.def.maxHealth);
    s.step((BT_FALLBACK_SECONDS - 1) * TICKS + 30, () => s.put(s.def, 8, 10));
    expect(s.def.health).toBeLessThan(s.def.maxHealth);
    // Back over the line: the warning goes.
    s.step(5, () => s.put(s.def, 8, 34));
    expect((s.match.snapshot([]).md!.bf ?? []).some(([slot]) => slot === s.def.slot)).toBe(false);
  });

  it('the pool: each attacker death costs one, a sector taken tops it up; spent, the fallen stay down and the defenders win', () => {
    const s = setup({ breakthroughPool: 2 });
    expect(s.mode.pool).toBe(2);
    expect(s.match.snapshot([]).md!.bt![4]).toBe(2);
    s.kill(s.att);
    expect(s.mode.pool).toBe(1);
    s.step(5 * TICKS);
    expect(s.att.alive).toBe(true);
    // Defenders: no cost, a slower respawn than the attackers'.
    s.kill(s.def);
    expect(s.mode.pool).toBe(1);
    expect(s.def.respawnTick - s.match.tick).toBeGreaterThan(s.match.rules.respawnDelayTicks);
    s.step(8 * TICKS);
    takeBeach(s);
    expect(s.mode.pool).toBe(2);
    s.kill(s.att);
    s.step(5 * TICKS);
    s.kill(s.att);
    s.step(2);
    expect(s.mode.pool).toBe(0);
    expect(s.events.some((e) => e.e === 'bt' && e.a === 'pool' && e.n === 0)).toBe(true);
    // That death spent the last one: back once more, and the next is for good.
    s.step(5 * TICKS);
    expect(s.att.alive).toBe(true);
    expect(s.match.phase).toBe('playing');
    s.kill(s.att);
    s.step(2);
    expect(s.att.respawnTick).toBe(Infinity);
    const won = s.events.find((e) => e.e === 'bt' && e.a === 'round');
    expect(won && won.e === 'bt' && won.team).toBe(s.def.faction);
    expect(s.match.phase).toBe('intermission');
    const end = s.events.find((e) => e.e === 'round_end');
    expect(end && end.e === 'round_end' && end.team).toBe(s.def.faction);
  });

  /** Four attackers on a pool of `pool`, one defender; the last attacker is left to take the beach. `shrink`: the refill of a smaller team. */
  const four = (pool: number, shrink?: number) => {
    const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [4, 1], breakthroughPool: 1 }, 3);
    for (let i = 0; i < 5; i++) match.addHuman(`p${i}`);
    match.step();
    const mode = match.mode as unknown as BreakthroughMode;
    const side = match.combatants().filter((c) => c.faction === mode.attackers);
    const def = match.combatants().find((c) => c.faction !== mode.attackers)!;
    expect(side.length).toBe(4);
    mode.pool = pool;
    if (shrink !== undefined) Object.assign(mode, { attackerCount: () => shrink });
    const kill = (c: Combatant) => (match as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
    const hold = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
    const pools: number[] = [];
    const run = (n: number, x?: number) => {
      for (let i = 0; i < n; i++) {
        hold(def, 8, 74);
        if (x !== undefined) hold(side[3]!, x, 16);
        for (const e of match.step()) if (e.e === 'bt' && e.a === 'pool') pools.push(e.n!);
      }
    };
    /** The last attacker takes the beach, and the refill comes. */
    const beach = () => {
      run(5 * TICKS + 10, 2);
      run(5 * TICKS + 10, 14);
      expect(mode.active).toBe(1);
    };
    return { match, mode, side, kill, run, beach, pools };
  };

  it('a sector taken brings back who fell on the empty pool, one new reinforcement each (MODE-03)', () => {
    const g = four(0);
    const [a, b, c, d] = g.side as [Combatant, Combatant, Combatant, Combatant];
    for (const x of [c, a]) {
      g.kill(x);
      g.run(20);
    }
    g.run(20 * TICKS);
    expect([a, b, c, d].map((x) => x.alive)).toEqual([false, true, false, true]);
    expect(g.mode.fallen).toEqual([c.slot, a.slot]);
    g.beach();
    // Four come in, two are spent on them.
    expect(g.mode.pool).toBe(2);
    expect(g.mode.fallen).toEqual([]);
    g.run(6 * TICKS);
    expect(g.side.every((x) => x.alive)).toBe(true);
    expect(g.mode.pool).toBe(2);
  });

  it('a refill too small for all brings back the first to fall, and the rest with the next', () => {
    const g = four(0, 2);
    const [a, b, c, d] = g.side as [Combatant, Combatant, Combatant, Combatant];
    for (const x of [c, a, b]) {
      g.kill(x);
      g.run(20);
    }
    g.beach();
    expect(g.mode.pool).toBe(0);
    expect(g.pools.at(-1)).toBe(0);
    expect(g.mode.fallen).toEqual([b.slot]);
    g.run(6 * TICKS);
    expect([a, b, c, d].map((x) => x.alive)).toEqual([true, false, true, true]);
  });

  it('a death the pool already paid for is not charged again at the refill', () => {
    const g = four(1);
    const [a, b] = g.side as [Combatant, Combatant];
    // The last reinforcement is spent on `a`, still down as the sector falls; `b` fell on the empty pool.
    g.run(5 * TICKS + 10, 2);
    g.run(4 * TICKS + 30, 14);
    g.kill(a);
    g.kill(b);
    expect(g.mode.pool).toBe(0);
    expect(g.mode.fallen).toEqual([b.slot]);
    g.run(40, 14);
    expect(g.mode.active).toBe(1);
    expect(a.alive).toBe(false);
    expect(g.mode.pool).toBe(3);
    g.run(6 * TICKS);
    expect(g.side.every((x) => x.alive)).toBe(true);
    expect(g.mode.pool).toBe(3);
  });

  it('a change of host keeps who is out waiting, in the order they fell, and gives nobody a life', () => {
    const old = four(1);
    const [, b, c] = old.side as [Combatant, Combatant, Combatant];
    old.run(5 * TICKS + 10, 2);
    // The first death is paid for; the next two fell on the empty pool.
    for (const x of [old.side[0]!, c, b]) old.kill(x);
    const bt = old.mode.btState!();
    expect(bt.f).toEqual([c.slot, b.slot]);
    // The new host: the same people (here in the same slots), the dead about to come back as it puts them back.
    const g = four(1);
    const [a2, b2, c2, d2] = g.side as [Combatant, Combatant, Combatant, Combatant];
    for (const x of [a2, b2, c2]) {
      x.alive = false;
      x.respawnTick = g.match.tick + 60;
    }
    // (Someone alive, a defender, a slot nobody has and one named twice are passed over.)
    const def = g.match.combatants().find((x) => x.faction !== g.mode.attackers)!;
    g.mode.restoreBtState!({ ...bt, f: [c.slot, d2.slot, def.slot, 99, b.slot, c.slot] }, bt.c);
    expect(g.mode.fallen).toEqual([c.slot, b.slot]);
    expect(g.mode.btState!().f).toEqual(bt.f);
    g.run(6 * TICKS);
    expect([a2, b2, c2, d2].map((x) => x.alive)).toEqual([true, false, false, true]);
    expect(g.mode.pool).toBe(0);
    g.run(5 * TICKS + 10, 14);
    expect(g.mode.active).toBe(1);
    expect(g.mode.pool).toBe(2);
    // Nobody out: no field.
    expect(g.mode.btState!().f).toBeUndefined();
  });

  it('who fell and left the game is not paid for', () => {
    const g = four(0);
    const [a, b] = g.side as [Combatant, Combatant];
    g.kill(a);
    g.kill(b);
    g.match.remove(a.slot);
    expect(g.mode.fallen).toEqual([b.slot]);
    g.beach();
    expect(g.mode.pool).toBe(3);
    g.run(6 * TICKS);
    expect(b.alive).toBe(true);
  });

  it('the clock: each sector puts its time on, out of time the defenders win, a burning charge plays on', () => {
    const s = setup({ breakthroughSectorSeconds: 60 });
    expect(s.match.snapshot([]).md!.bt![5]).toBeGreaterThan(55);
    expect(s.match.timeLeftSeconds()).toBe(s.match.snapshot([]).md!.bt![5]);
    takeBeach(s);
    const left = s.mode.timeLeft;
    // About 60 - 10.5 s used + 60 for sector 2.
    expect(left).toBeGreaterThan(100);
    expect(left).toBeLessThanOrEqual(110);
    // Plant with a few seconds to go: the round plays on past the clock until it goes off.
    s.step((left - 5) * TICKS, () => {
      s.put(s.att, 4, 24);
      s.put(s.def, 8, 74);
    });
    s.put(s.att, 8, 42);
    s.step(1);
    s.press(s.att);
    s.step(3 * TICKS + 5, () => s.put(s.def, 8, 74));
    expect(s.state('obj_b2')[1]).toBe(BT_OBJ_PLANTED);
    s.put(s.att, 4, 24);
    s.step(3 * TICKS, () => s.put(s.def, 8, 74));
    expect(s.mode.timeLeft).toBe(0);
    expect(s.mode.outcome).toBe(0);
    expect(s.match.phase).toBe('playing');
    s.step(BT_FUSE_SECONDS * TICKS, () => s.put(s.def, 8, 74));
    expect(s.events.some((e) => e.e === 'bt' && e.a === 'destroy')).toBe(true);
    // Gone off, nothing burning, no time: the defenders hold.
    s.step(2);
    expect(s.mode.outcome).toBe(BT_ROUND_DEFENDERS);
    expect(s.match.phase).toBe('intermission');
  });

  it('the final hold ends the round: the attackers win when the last sector falls', () => {
    const s = setup();
    takeBeach(s);
    blow(s, 0, 42);
    blow(s, 8, 42);
    s.step(6 * TICKS + 10, () => {
      s.put(s.att, 8, 68);
      s.put(s.def, 8, 30);
    });
    expect(s.mode.outcome).toBe(BT_ROUND_ATTACKERS);
    const end = s.events.find((e) => e.e === 'round_end');
    expect(end && end.e === 'round_end' && end.team).toBe(s.att.faction);
    expect(s.match.teamScores().get(s.att.faction!)).toBe(3);
  });

  it('a second round starts everyone at their spawns, not beside a teammate where the first left them (ROUND-START-SPAWNS)', () => {
    const off: string[] = [];
    for (const seed of [1, 2, 3, 4]) {
      const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [4, 4], breakthroughSwap: true, breakthroughPool: 1 }, seed);
      for (let i = 0; i < 8; i++) match.addHuman(`p${i}`);
      const mode = match.mode as unknown as BreakthroughMode;
      const first = mode.attackers;
      const kill = (c: Combatant) => (match as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
      let started = false;
      // The attackers fall as they come until none are left; half the defenders wait at the far end, the others are shot late in the break.
      for (let t = 0; t < 60 * TICKS && !started; t++) {
        const defenders = match.combatants().filter((c) => c.faction !== first);
        for (const c of match.combatants()) if (c.faction === first && c.alive) kill(c);
        defenders.slice(2).forEach((c, i) => (c.move = { pos: { x: 4 + i * 4, y: 0, z: 74 }, velY: 0, grounded: true }));
        for (const c of defenders.slice(0, 2)) if (c.alive) kill(c);
        started = match.step().some((e) => e.e === 'bt' && e.a === 'start' && e.n === 2);
      }
      expect(started).toBe(true);
      expect(mode.attackers).not.toBe(first);
      for (const c of match.combatants()) {
        const spots = mode.spawnSpots(c)!;
        if (!spots.some((sp) => Math.hypot(sp.pos.x - c.move.pos.x, sp.pos.z - c.move.pos.z) < 5)) off.push(`${c.name} at z ${c.move.pos.z.toFixed(0)}, spawns at z ${spots[0]!.pos.z}`);
      }
    }
    expect(off).toEqual([]);
  });

  it('a second round swaps the sides; the better attack wins (sectors, then the time left)', () => {
    const s = setup({ breakthroughSwap: true, breakthroughPool: 1 });
    const first = s.att;
    const second = s.def;
    // Round 1: the first team takes the beach, then runs out of reinforcements.
    takeBeach(s);
    s.kill(first);
    s.step(5 * TICKS);
    s.kill(first);
    s.step(5 * TICKS);
    s.kill(first);
    s.step(2);
    s.kill(first);
    s.step(2);
    expect(s.events.some((e) => e.e === 'bt' && e.a === 'round' && e.n === 1)).toBe(true);
    expect(s.match.phase).toBe('playing');
    // The break, then round 2 with the sides swapped.
    s.step(9 * TICKS);
    expect(s.events.some((e) => e.e === 'bt' && e.a === 'start' && e.n === 2 && e.team === second.faction)).toBe(true);
    expect(s.mode.attackers).toBe(second.faction);
    expect(s.mode.active).toBe(0);
    expect(s.state('obj_a1')[1]).toBe(BT_OBJ_ACTIVE);
    // The second team takes the beach too, but slower (it waits 5 s first), and then fails.
    s.put(first, 8, 74);
    s.step(5 * TICKS, () => s.put(second, 4, 2));
    s.step(5 * TICKS + 10, () => s.put(second, 2, 16));
    s.step(5 * TICKS + 10, () => s.put(second, 14, 16));
    expect(s.mode.active).toBe(1);
    for (let i = 0; i < 4 && s.match.phase === 'playing'; i++) {
      s.kill(second);
      s.step(5 * TICKS);
    }
    expect(s.match.phase).toBe('intermission');
    expect(s.match.teamScores().get(first.faction!)).toBe(1);
    expect(s.match.teamScores().get(second.faction!)).toBe(1);
    // One sector each: the first team took its sector with more time left, so it wins the match.
    const end = s.events.find((e) => e.e === 'round_end');
    expect(end && end.e === 'round_end' && end.team).toBe(first.faction);
  });

  it("format v29: a v28 map (the weapon set's) migrates unchanged, and a map with sectors saves and loads", () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(29);
    const v28 = { ...JSON.parse(readFileSync(new URL('./fixtures/iron_compound_v26.json', import.meta.url), 'utf8')), formatVersion: 28, weaponSet: 'military' };
    const { doc, fromVersion } = migrateMapDocument(structuredClone(v28), undefined, 29);
    expect(fromVersion).toBe(28);
    expect(doc).toEqual({ ...v28, formatVersion: 29 });
    const back = loadMap(serializeMap(range()));
    expect(back.ok && back.map.entities.filter((e) => e.kind === 'sector' || e.kind === 'objective').length).toBe(9);
    expect(back.ok && back.map.entities.filter((e) => e.kind === 'spawn' && e.side === 'defend' && e.sector === 2).length).toBe(2);
  });

  it('checks the sectors in MapMaker: complete order, objectives and both spawn groups per sector', () => {
    expect(breakthroughIssues(range())).toEqual([]);
    const map = range();
    map.entities = map.entities.filter((e) => e.id !== 'spawn_d2a' && e.id !== 'spawn_d2b' && e.id !== 'obj_c');
    const sec = map.entities.find((e) => e.id === 'sec_three');
    if (sec?.kind === 'sector') sec.order = 4;
    const codes = breakthroughIssues(map).map((i) => `${i.severity} ${i.code}`);
    expect(codes).toContain('error breakthrough.no_spawns');
    expect(codes).toContain('error breakthrough.order_gap');
    expect(codes).toContain('error breakthrough.no_objectives');
    expect(breakthroughIssues(makeMap([]))).toEqual([]);
  });

  it('Match Setup offers it only on maps with sectors; reinforcements, sector time and the second round come from the setup, the suggestions follow the size', () => {
    const room = makeMap([{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }]);
    expect(modeOptions(range(), playableModes(range())).find((o) => o.mode === 'core.breakthrough')).toEqual({ mode: 'core.breakthrough', ok: true });
    expect(modeOptions(room, playableModes(room)).find((o) => o.mode === 'core.breakthrough')).toMatchObject({ ok: false, reason: expect.stringMatching(/sectors/) });
    // Small teams get shorter sectors (6 reinforcements an attacker up to 16 a side: 8 for small ones was too many, the
    // owner, 2026-11-07); big ones fewer reinforcements and longer sectors.
    expect(suggestedLimits('core.breakthrough', 8, [4, 4])).toEqual({ scoreLimit: 6, minutes: 3 });
    expect(suggestedLimits('core.breakthrough', 32, [16, 16])).toEqual({ scoreLimit: 6, minutes: 4 });
    expect(suggestedLimits('core.breakthrough', 64, [32, 32])).toEqual({ scoreLimit: 5, minutes: 5 });
    expect(breakthroughPoolFor(4)).toBeGreaterThan(breakthroughPoolFor(24));
    expect(breakthroughMinutesFor(4)).toBeLessThan(breakthroughMinutesFor(24));
    const setup: MatchSetup = { map: 'range', mode: 'core.breakthrough', bots: 0, skill: 'normal', scoreLimit: 7, minutes: 3, teams: [6, 6, 6], btSwap: true };
    const { rules, fill } = rulesFromSetup(setup, range());
    expect(rules).toMatchObject({ mode: 'core.breakthrough', breakthroughPool: 7, breakthroughSectorSeconds: 180, breakthroughSwap: true, scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [6, 6] });
    expect(fill).toBe(12);
    // Following the suggestion: 16 a side.
    const auto = rulesFromSetup({ ...setup, teams: [16, 16], scoreAuto: true, timeAuto: true, btSwap: false }, range()).rules;
    expect(auto).toMatchObject({ breakthroughPool: breakthroughPoolFor(16), breakthroughSectorSeconds: breakthroughMinutesFor(16) * 60 });
    expect(auto.breakthroughSwap).toBeUndefined();
  });

  it("bots play its playbook: the team brain's brief and trips, the defenders' posts and shares, early fall-back, defusing", () => {
    const map = range();
    // By the beach (zones at z 16): a machine gun, a sandbag wall and a raised platform (high ground).
    map.entities.push({ id: 'gun', kind: 'mount', model: 'turret_mg', position: [8, 0, 20], yaw: Math.PI, faction: null, respawnSeconds: null } as Entity);
    map.entities.push({ id: 'bags', kind: 'prop', model: 'prop.sandbag_wall', position: [16, 0, 10], yaw: 0, scale: 1 } as Entity);
    map.classicStructure.tiles.push({ id: 'deck', tile: 'core.platform', x: 0, y: 2, z: 1, rotation: 0 });
    const match = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [4, 4] }, 3);
    for (let i = 0; i < 8; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
    const people = match.combatants();
    for (const c of people) c.invulnerable = true;
    const mode = match.mode as unknown as BreakthroughMode & { botBrief(t: string): SideBrief | null; botTrips(): readonly BotTripSpec[] };
    for (let i = 0; i < 5; i++) match.step();
    const [teamA, teamB] = match.teams!.map((t) => t.id);
    // Trips: each sector's attackers' group to each of its objectives (the round's attackers), its defenders' to each.
    const trips = mode.botTrips();
    expect(trips.filter((t) => t.kind === 'attack').every((t) => t.team === teamA)).toBe(true);
    expect(trips.filter((t) => t.kind === 'defend').every((t) => t.team === teamB)).toBe(true);
    expect(trips.filter((t) => t.kind === 'attack').map((t) => [t.from.z, t.to.z])).toEqual([[0, 16], [0, 16], [24, 42], [24, 42], [24, 42], [52, 68]]);
    // The brief: the attackers go for the first objective still to take; a push (staging) while the defenders hold it.
    const brief = mode.botBrief(mode.attackers)!;
    expect(brief.playbook).toBe(playbookFor('core.breakthrough').team);
    expect(brief.attack).toEqual({ pos: { x: 2, y: 0, z: 16 }, stage: false });
    expect(mode.botBrief(mode.defenders)!.attack).toBeNull();
    const att = people.filter((c) => c.faction === mode.attackers);
    // (The teams alternate slots: the defenders' are all odd. Their shares go by their place among them.)
    const def = people.filter((c) => c.faction === mode.defenders).sort((a, b) => a.slot - b.slot);
    expect(def.every((c) => c.slot % 2 === 1)).toBe(true);
    // The playbook's smoke: attacking bots that move up cover to cover carry smoke grenades instead of their frags; the
    // rushers (Arena style, berserkers) and the defenders keep theirs.
    const bounds = (c: Combatant) => !c.bot!.profile.tags.includes('ARENA') && !c.bot!.profile.tags.includes('BERSERKER');
    expect(att.map((c) => c.throwable?.kind)).toEqual(att.map((c) => (bounds(c) ? 'smoke' : 'frag')));
    expect(new Set(att.map((c) => c.throwable?.kind))).toEqual(new Set(['smoke', 'frag']));
    expect(def.every((c) => c.throwable?.kind === 'frag')).toBe(true);
    const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
    for (const c of people) put(c, 8, 74);
    put(def[0]!, 2, 16);
    match.step();
    expect(mode.botBrief(mode.attackers)!.attack!.stage).toBe(true);
    // Attackers' goals: the brief's objective (one in three guards a burning charge when there is one).
    expect(att.map((c) => mode.botGoal(c)!.pos)).toEqual(att.map(() => ({ x: 2, y: 0, z: 16 })));
    // The beach's posts: the gun, a step behind the sandbags, the platform's deck.
    const beach = mode.sectors[0]!;
    expect(beach.posts.guns).toEqual([{ x: 8, y: 0, z: 20 }]);
    expect(beach.posts.trenches).toEqual([{ x: 16, y: 0, z: 11.2 }]);
    expect(beach.posts.crest).toEqual([{ x: 0, y: 4, z: 16 }]);
    // Defenders by the playbook's shares (of four: 1/8, 3/8, 5/8, 7/8): a quarter on the gun, the next 40 % at the
    // sandbags, the last (past the crest's 15 %) holds the objectives. Each watches where the attackers come from.
    put(def[0]!, 8, 74);
    match.step();
    const goals = def.map((c) => mode.botGoal(c)!);
    expect(goals[0]!.pos).toEqual({ x: 8, y: 0, z: 20 });
    expect(goals[1]!.pos).toEqual({ x: 16, y: 0, z: 11.2 });
    expect(goals[2]!.pos).toEqual({ x: 16, y: 0, z: 11.2 });
    expect(goals[3]!.pos.z).toBe(16);
    expect(goals.every((g) => g.watch && g.watch.z === 0)).toBe(true);
    // Early fall-back: once the beach is past half taken, the front of the trenches' share (here the second of four)
    // goes to the next line; the gunner stays on its gun.
    mode.objectives.find((o) => o.label === 'A1')!.state = BT_OBJ_DONE;
    match.step();
    expect(mode.botGoal(def[1]!)!.pos.z).toBe(11.2);
    mode.objectives.find((o) => o.label === 'A2')!.progress = 0.3;
    match.step();
    expect(mode.botGoal(def[1]!)!.pos.z).toBe(42);
    expect(def.filter((c) => c !== def[1]).map((c) => mode.botGoal(c)!.pos.z)).toEqual([20, 11.2, 16]);
    // The guns: a burning charge draws all but one in three of the defenders off their posts to defuse it.
    mode.objectives.find((o) => o.label === 'A2')!.state = BT_OBJ_DONE;
    for (const c of people) put(c, 8, 74);
    match.step();
    expect(mode.active).toBe(1);
    const b1 = mode.objectives.find((o) => o.label === 'B1')!;
    b1.state = BT_OBJ_PLANTED;
    b1.blowAt = match.tick + 20 * TICKS;
    match.step();
    const rush = def.map((c) => mode.botGoal(c)!);
    expect(rush.map((g) => g.pos.z === 42 && g.pos.x === 0 && !!g.push)).toEqual([true, true, false, true]);
    // ...and one in three attackers guards it, the rest go for the next target.
    expect(att.map((c) => mode.botGoal(c)!.pos.x)).toEqual([0, 8, 8, 0]);
    // A defender left behind the guns' line (z 28, the fall-back warning) runs for the nearest objective over it.
    put(def[3]!, 8, 10);
    match.step();
    expect(mode.behind.has(def[3]!.slot)).toBe(true);
    expect(mode.botGoal(def[3]!)).toMatchObject({ pos: { x: 8, z: 42 }, run: true });
    // Within reach of a target to plant (or a charge to defuse) a bot holds still, crouched, still shooting; elsewhere
    // it moves as it thought.
    const input = () => ({ seq: 1, forward: 1, right: 0.5, yaw: 0, pitch: 0, buttons: BUTTON_FIRE | BUTTON_SPRINT });
    put(att[1]!, 8.5, 42);
    put(def[0]!, 0.5, 42);
    put(def[1]!, 16.5, 42);
    const held = [att[1]!, def[0]!, def[1]!, att[2]!].map((c) => {
      const i = input();
      mode.botInput(c, i);
      return [i.forward, i.right, !!(i.buttons & BUTTON_CROUCH), !!(i.buttons & BUTTON_FIRE), !!(i.buttons & BUTTON_SPRINT)];
    });
    expect(held).toEqual([
      [0, 0, true, true, false],
      [0, 0, true, true, false],
      [1, 0.5, false, true, true],
      [1, 0.5, false, true, true],
    ]);
    match.destroy();
  });

  it('a sector that falls mid-tick plans its defenders again: the beach gunner gets no gun post in a sector without guns', () => {
    // (bot-report on Iron Coast: the beach's plan was kept for the rest of the tick the guns' sector opened in, and its
    // gun duty read past the guns' sector's empty list of guns: a goal with no position.)
    const map = range();
    map.entities.push({ id: 'gun', kind: 'mount', model: 'turret_mg', position: [8, 0, 20], yaw: Math.PI, faction: null, respawnSeconds: null } as Entity);
    const match = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [4, 4] }, 3);
    for (let i = 0; i < 8; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
    const people = match.combatants();
    for (const c of people) c.invulnerable = true;
    const mode = match.mode as unknown as BreakthroughMode & { active: number };
    for (let i = 0; i < 5; i++) match.step();
    const gunner = people.filter((c) => c.faction === mode.defenders).sort((a, b) => a.slot - b.slot)[0]!;
    expect(mode.botGoal(gunner)!.pos).toEqual({ x: 8, y: 0, z: 20 });
    // The beach falls within this tick (no step between): the plan is made again for the guns' sector.
    mode.active = 1;
    for (const o of mode.objectives) o.state = o.sector === 1 ? BT_OBJ_ACTIVE : BT_OBJ_DONE;
    const goal = mode.botGoal(gunner)!;
    expect(goal.pos).toBeDefined();
    expect(goal.pos.z).toBe(42);
    match.destroy();
  });

  it('is deterministic by seed: the same bots on the same seed play the same match', () => {
    const play = () => {
      const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3] }, 7);
      for (let i = 0; i < 6; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
      const log: string[] = [];
      for (let t = 0; t < 30 * TICKS; t++) {
        for (const e of match.step()) if (e.e === 'bt' || e.e === 'kill') log.push(`${match.tick} ${JSON.stringify(e)}`);
        if (t % TICKS === 0) log.push(JSON.stringify(match.snapshot([]).md));
      }
      match.destroy();
      return log;
    };
    const a = play();
    expect(a.length).toBeGreaterThan(30);
    expect(play()).toEqual(a);
  });
});

/**
 * Host handoff (QUEUE: "Breakthrough's round and sector state isn't in the host checkpoint"): the checkpoint the old host
 * sends (MatchHost.checkpoint's fields, the mode's own `bt` among them), through JSON and the successor's parser, and a
 * fresh Match restored from it as MatchHost.start restores one, `age` seconds later (the page moves the clock on).
 */
/**
 * Nobody on one side (owner, 2026-12-23; docs/GAME_MODES.md, "Nobody on one side"). Until both sides have had somebody a
 * round warms up. From then on an empty side stops its clock and changes nothing else; an attack nobody is on and that
 * has nothing left to come back with is lost after ten seconds with a defender there.
 */
describe('Breakthrough: nobody on one side', () => {
  const DELAY = DEFAULT_RULES['core.breakthrough'].respawnDelayTicks;
  /** One attacker and one defender, no bots, teams of three (a whole attack has 18 reinforcements); 20 s in, `pool` left. */
  const duel = (pool: number, rules: Partial<MatchRules> = {}) => {
    const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3], ...rules }, 4);
    const filler = new BotFiller(match);
    const mode = match.mode as unknown as BreakthroughMode;
    const two = ['one', 'two'].map((name) => filler.join(name, undefined, 0, undefined, [name])!);
    const att = two.find((c) => c.faction === mode.attackers)!;
    const def = two.find((c) => c !== att)!;
    const events: GameEvent[] = [];
    const ticks = (n: number, each?: () => void) => {
      for (let i = 0; i < n; i++) {
        each?.();
        events.push(...match.step());
        if (match.tick % TICKS === 0) filler.watch(0, new Set());
      }
    };
    const run = (seconds: number, each?: () => void) => ticks(Math.round(seconds * TICKS), each);
    const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
    const kill = (c: Combatant) => (match as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
    const watch = (c: Combatant) => expect(filler.spectate(c.slot, 0)).toBe(true);
    const back = (c: Combatant) => filler.rejoin(c.slot, 0)!;
    /** Their link closes; back on a new one by their key. */
    const drop = (c: Combatant) => filler.hold(c.slot, 'dropped', c.name, 0);
    const dropWatching = (slot: number, key: string) => filler.hold(slot, 'dropped', key, 0);
    const reconnect = (key: string) => filler.reclaim(key, key) ?? filler.join(key, undefined, 0, undefined, [key])!;
    /** Ticks left on the clock. */
    const left = () => mode.clockEnd - match.tick;
    const over = () => mode.outcome === BT_ROUND_DEFENDERS;
    const zone = (id: string) => mode.objectives.find((o) => match.map.entities[o.index]!.id === id)!;
    run(20);
    mode.pool = pool;
    return { match, filler, mode, att, def, events, ticks, run, put, kill, watch, back, drop, dropWatching, reconnect, left, over, zone };
  };
  const TEN = 10 * TICKS;

  it('until both sides have had somebody the round warms up: its clock waits, the pool fills to the team, the fallen come back', () => {
    const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3] }, 4);
    const mode = match.mode as unknown as BreakthroughMode;
    const c = match.addHuman('early', undefined, mode.attackers)!;
    const run = (n: number) => {
      for (let i = 0; i < n; i++) match.step();
    };
    run(TICKS);
    const left = mode.timeLeft;
    (match as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
    run(30 * TICKS);
    expect([mode.timeLeft, mode.pool, c.alive]).toEqual([left, 18, true]);
    match.addHuman('late', undefined, mode.defenders);
    run(10 * TICKS);
    expect(mode.timeLeft).toBe(left - 10);
  });

  it('whoever is back in the warm-up takes no reinforcement: the round begins with all of them', () => {
    // The lone attacker went to watch and is back once a defender is there; or, beside another attacker, in the very tick the first defender comes.
    for (const beside of [false, true]) {
      const match = new Match(range(), { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3] }, 4);
      const filler = new BotFiller(match);
      const mode = match.mode as unknown as BreakthroughMode;
      const run = (n: number) => {
        for (let i = 0; i < n; i++) match.step();
      };
      const early = match.addHuman('early', undefined, mode.attackers)!;
      if (beside) match.addHuman('other', undefined, mode.attackers);
      run(5 * TICKS);
      expect(filler.spectate(early.slot, 0)).toBe(true);
      run(5 * TICKS);
      const left = mode.timeLeft;
      match.addHuman('late', undefined, mode.defenders);
      if (!beside) run(5 * TICKS);
      expect([mode.pool, mode.timeLeft]).toEqual([18, left]);
      const back = filler.rejoin(early.slot, 0)!;
      expect(back.faction).toBe(mode.attackers);
      run(10 * TICKS);
      expect([beside, back.alive, mode.pool, mode.timeLeft]).toEqual([beside, true, 18, left - 10]);
      // The round has begun: from here on it is a death's worth.
      filler.spectate(back.slot, 0);
      run(TICKS);
      filler.rejoin(back.slot, 0);
      expect(mode.pool).toBe(17);
    }
  });

  it('an attack nobody is on keeps its reinforcements and its captures, and the clock waits', () => {
    const g = duel(5);
    g.run(2.5, () => g.put(g.att, 2, 16));
    const taken = g.zone('obj_a1').progress;
    expect(taken).toBeGreaterThan(0.4);
    const left = g.left();
    g.watch(g.att);
    g.run(90, () => g.put(g.def, 2, 16));
    expect([g.left(), g.mode.pool, g.over()]).toEqual([left, 5, false]);
    expect(g.zone('obj_a1').progress).toBe(taken);
    // Nobody takes the zone, and nobody holds it, while the round waits.
    expect(g.match.snapshot([]).md!.bo![0]![3]).toBe(BT_IN_NOBODY);
    g.put(g.def, 8, 74);
    // Back in it is a death's worth: a reinforcement and the respawn's wait, and the clock runs again.
    const c = g.back(g.att);
    expect([g.mode.pool, c.alive, c.respawnTick - g.match.tick]).toEqual([4, false, DELAY]);
    g.run(5);
    expect([g.left(), g.mode.pool, c.alive]).toEqual([left - 5 * TICKS, 4, true]);
  });

  it('somebody new comes to an attack nobody is on: at once and for nothing, as long as it has reinforcements', () => {
    const g = duel(5);
    g.watch(g.att);
    g.run(3);
    const c = g.match.addHuman('new', undefined, g.mode.attackers)!;
    g.run(1);
    expect([c.alive, g.mode.pool]).toEqual([true, 5]);
  });

  it('with no reinforcements left the defenders hold after ten seconds, not before', () => {
    const g = duel(0);
    g.watch(g.att);
    g.ticks(TEN - 1);
    expect([g.over(), g.mode.pool, g.match.phase]).toEqual([false, 0, 'playing']);
    g.ticks(1);
    expect([g.over(), g.match.phase]).toEqual([true, 'intermission']);
    const end = g.events.find((e) => e.e === 'round_end');
    expect(end && end.e === 'round_end' && end.team).toBe(g.def.faction);
  });

  it('the ten seconds start again when the defenders go too, and with nobody there nobody wins', () => {
    const g = duel(0);
    const left = g.left();
    g.watch(g.att);
    g.ticks(TEN - 1);
    g.watch(g.def);
    g.run(90);
    expect([g.over(), g.mode.pool, g.left()]).toEqual([false, 0, left]);
    g.back(g.def);
    g.ticks(TEN - 1);
    expect(g.over()).toBe(false);
    g.ticks(1);
    expect(g.over()).toBe(true);
  });

  it('a respawn paid for is waited for as long as its owner watches', () => {
    const g = duel(1);
    g.kill(g.att);
    g.ticks(5);
    expect([g.mode.pool, g.att.respawnTick < Infinity]).toEqual([0, true]);
    const left = g.left();
    g.watch(g.att);
    g.run(90);
    expect([g.over(), g.left(), g.mode.pool]).toEqual([false, left, 0]);
    const c = g.back(g.att);
    g.ticks(DELAY + 2);
    expect([c.alive, g.mode.pool, g.over()]).toEqual([true, 0, false]);
    // Used once: gone again, and nothing waits for them.
    g.watch(c);
    g.ticks(TEN);
    expect(g.over()).toBe(true);
  });

  it.each([['59 s', 59, false], ['a minute and nine seconds', 69, false], ['a minute and eleven seconds', 71, true]] as const)('and for a minute after their link has closed: gone for %s', (_, seconds, over) => {
    const g = duel(1);
    g.kill(g.att);
    g.ticks(5);
    const { slot, name } = g.att;
    g.watch(g.att);
    g.run(20);
    g.dropWatching(slot, name);
    g.run(seconds);
    expect(g.over()).toBe(over);
    if (over) return;
    const c = g.reconnect(name);
    g.ticks(DELAY + 2);
    expect([c.faction, c.alive, g.mode.pool, g.over()]).toEqual([g.mode.attackers, true, 0, false]);
    // Used once, here too.
    g.watch(c);
    g.ticks(TEN);
    expect(g.over()).toBe(true);
  });

  it('a broken link keeps its place for a minute, and the clock runs: only then do the ten seconds start', () => {
    const g = duel(0);
    const left = g.left();
    g.drop(g.att);
    // (A bot plays their place meanwhile: out of the zones and out of harm's way, from the first second. Left to itself it
    // takes both zones alone in half a minute or a little more, and with them the sector, which puts time on the clock;
    // how long depends on no more than the body the defender who only stands there has.)
    g.run(60, () => {
      const c = g.match.slots[g.att.slot];
      if (c) g.put(c, 4, 2);
    });
    expect(g.over()).toBe(false);
    expect(left - g.left()).toBeGreaterThanOrEqual(59 * TICKS);
    const stood = g.left();
    g.run(8);
    expect(g.over()).toBe(false);
    expect(stood - g.left()).toBeLessThanOrEqual(TICKS);
    g.run(4);
    expect(g.over()).toBe(true);
  });

  it.each(['the one who left', 'the one who left, on a new link', 'somebody new'])('a spent attack nobody is on: %s joins, gets no life, and the defenders hold', (who) => {
    const g = duel(0);
    const { slot, name } = g.att;
    g.watch(g.att);
    g.run(5);
    if (who.endsWith('link')) g.dropWatching(slot, name);
    const c = who === 'somebody new' ? g.match.addHuman('new', undefined, g.mode.attackers)! : who.endsWith('link') ? g.reconnect(name) : g.back(g.att);
    expect([c.faction, g.match.hasLife(c), g.mode.pool, g.over()]).toEqual([g.mode.attackers, false, 0, false]);
    g.ticks(1);
    expect([g.over(), g.mode.pool]).toEqual([true, 0]);
  });

  it('back in the very tick they left: the place they gave up, after the respawn\'s wait, and for no more than that', () => {
    const g = duel(0);
    g.watch(g.att);
    const c = g.back(g.att);
    expect([g.mode.pool, c.alive, c.respawnTick - g.match.tick]).toEqual([0, false, DELAY]);
    g.ticks(DELAY + 2);
    expect([g.mode.pool, c.alive, g.over()]).toEqual([0, true, false]);
  });

  it('somebody new doesn\'t end a round that waits for a respawn paid for', () => {
    const g = duel(1);
    g.kill(g.att);
    g.ticks(5);
    g.watch(g.att);
    g.run(3);
    const n = g.match.addHuman('new', undefined, g.mode.attackers)!;
    const left = g.left();
    g.run(20);
    // The attack has somebody again: the clock runs. They wait for a refill, as whoever falls on the empty pool.
    expect([g.over(), g.match.hasLife(n), left - g.left()]).toEqual([false, false, 20 * TICKS]);
    const c = g.back(g.att);
    g.ticks(DELAY + 2);
    expect([c.alive, n.alive, g.mode.pool, g.over()]).toEqual([true, false, 0, false]);
    // Their life spent too, nothing is left.
    g.kill(c);
    g.ticks(1);
    expect(g.over()).toBe(true);
  });

  it('with no defender there the attack gains nothing: no reinforcements, no ground, no time', () => {
    const g = duel(2);
    const left = g.left();
    g.watch(g.def);
    g.run(20, () => g.put(g.att, 2, 16));
    expect([g.mode.pool, g.left(), g.zone('obj_a1').progress]).toEqual([2, left, 0]);
    // A death costs what it always does.
    g.kill(g.att);
    g.ticks(DELAY + 2);
    expect([g.mode.pool, g.att.alive]).toEqual([1, true]);
    g.back(g.def);
    g.run(5);
    expect([g.mode.pool, g.left()]).toEqual([1, left - 5 * TICKS]);
  });

  it('its last one falls on the empty pool with no defender there: the round is over, nobody is left waiting in it', () => {
    const g = duel(0);
    g.watch(g.def);
    g.run(20);
    expect(g.over()).toBe(false);
    g.kill(g.att);
    g.ticks(1);
    expect([g.over(), g.match.phase]).toEqual([true, 'intermission']);
  });

  it('a charge waits with the round: its fuse, and a defuse half done as long as they hold still', () => {
    const g = duel(6);
    g.run(5.2, () => g.put(g.att, 2, 16));
    g.run(5.2, () => g.put(g.att, 14, 16));
    expect(g.mode.active).toBe(1);
    const use = (c: Combatant) => (c.useTick = g.match.tick + 1);
    g.put(g.def, 8, 74);
    g.put(g.att, 0, 42);
    g.ticks(1, () => use(g.att));
    g.run(3.1);
    const b1 = g.zone('obj_b1');
    expect(b1.state).toBe(BT_OBJ_PLANTED);
    g.put(g.att, 4, 24);
    g.put(g.def, 0, 42);
    g.ticks(1, () => use(g.def));
    g.run(2);
    expect(b1.action?.slot).toBe(g.def.slot);
    const fuse = () => b1.blowAt - g.match.tick;
    const [burning, done, left] = [fuse(), g.match.tick - b1.action!.start, g.left()];
    g.watch(g.att);
    g.run(60);
    expect([b1.state, fuse(), g.match.tick - b1.action!.start, g.left(), g.over()]).toEqual([BT_OBJ_PLANTED, burning, done, left, false]);
    // The attack has somebody again: three seconds more and it is defused.
    const c = g.back(g.att);
    g.run(2.9);
    expect(b1.state).toBe(BT_OBJ_PLANTED);
    g.run(0.2);
    expect(b1.state).toBe(BT_OBJ_ACTIVE);
    // Whoever walks off while the round waits has stopped.
    g.run(3);
    g.put(c, 0, 42);
    g.ticks(1, () => use(c));
    g.run(1);
    expect(b1.action?.slot).toBe(c.slot);
    g.watch(g.def);
    g.ticks(2);
    expect(b1.action?.slot).toBe(c.slot);
    g.put(c, 4, 24);
    g.ticks(1);
    expect(b1.action).toBeNull();
  });

  it('a defender behind the line isn\'t hurt while nobody attacks', () => {
    const g = duel(6);
    g.put(g.def, 8, 8);
    g.run(5.2, () => g.put(g.att, 2, 16));
    g.run(5.2, () => g.put(g.att, 14, 16));
    expect([g.mode.active, g.mode.behind.has(g.def.slot)]).toEqual([1, true]);
    g.watch(g.att);
    const hp = g.def.health;
    g.run(30);
    expect([g.def.health, g.match.snapshot([]).md!.bf]).toEqual([hp, undefined]);
    // The warning starts anew with the attack.
    g.back(g.att);
    g.run(9);
    expect(g.def.health).toBe(hp);
    g.run(2);
    expect(g.def.health).toBeLessThan(hp);
  });

  it('the second round warms up as the first did, until both sides have somebody in it', () => {
    const g = duel(0, { breakthroughSwap: true });
    g.watch(g.att);
    g.run(10);
    expect(g.over()).toBe(true);
    g.run(9);
    expect([g.mode.round, g.mode.attackers, g.mode.pool]).toEqual([2, g.def.faction, 18]);
    const left = g.left();
    g.kill(g.def);
    g.run(30);
    expect([g.left(), g.mode.pool, g.def.alive]).toEqual([left, 18, true]);
    // The team that left the first round is back: from here on what is spent stays spent.
    g.back(g.att);
    g.run(5);
    g.mode.pool = 3;
    g.watch(g.match.slots[g.att.slot]!);
    g.run(30);
    expect([g.mode.pool, g.over()]).toEqual([3, false]);
  });
});

describe('Breakthrough: host handoff', () => {
  const checkpointOf = (s: Setup, bt = true): MatchCheckpoint => {
    const m = s.match;
    const state = bt ? m.mode?.btState?.() : undefined;
    const kt = m.mode?.sideKills?.();
    const cp = {
      v: 1,
      map: m.map.metadata.id,
      rules: m.rules,
      phase: m.phase,
      timeLeft: m.timeLeftSeconds(),
      fill: 2,
      skill: 'normal',
      teams: [...m.mode!.teamScores()],
      ...(m.teams && m.teamsLocked() ? { tl: 1 as const } : {}),
      ...(m.inOvertime() ? { ot: 1 as const } : {}),
      ...(kt ? { kt } : {}),
      players: m.checkpointPlayers(() => null, s.def.slot),
      ...(state ? { bt: state } : {}),
    };
    const parsed = parseCheckpoint(JSON.stringify(cp));
    expect(parsed).not.toBeNull();
    return parsed!;
  };
  const successorOf = (cp: MatchCheckpoint, age = 0) => {
    const restore = agedCheckpoint(cp, age);
    const match = new Match(range(), restore.rules, 5);
    const bots = new BotFiller(match, BOT_DIFFICULTIES[restore.skill]);
    const me = restore.players.find((p) => p.succ === 1)!;
    bots.restore(restore, restore.fill, { name: me.name });
    // As MatchHost's restoreCheckpoint resumes: the clock, team scores, lock, overtime and side kills.
    match.resume(restore.phase, restore.timeLeft, restore.teams, restore.carry, restore.tl === 1, restore.ot === 1, restore.kt);
    const mode = match.mode as unknown as BreakthroughMode;
    // (The one person not the successor has no key here: a bot takes their place for good, on their team.)
    const onTeam = (team: string | null) => match.combatants().find((c) => c.faction === team)!;
    const state = (id: string) => {
      const i = match.map.entities.findIndex((x) => x.id === id);
      return match.snapshot([]).md!.bo!.find((r) => r[0] === i)!;
    };
    return { match, mode, onTeam, state, bots };
  };

  it('the successor carries on in the same sector, with the pool, the clock and a burning charge as they were', () => {
    const s = setup();
    takeBeach(s);
    expect(s.mode.active).toBe(1);
    s.kill(s.att);
    s.step(5 * TICKS);
    // A charge on B1, burning (the attacker steps away, the defender far off).
    s.put(s.att, 0, 42);
    s.step(1);
    s.press(s.att);
    s.step(3 * TICKS + 5, () => s.put(s.def, 8, 74));
    expect(s.state('obj_b1')[1]).toBe(BT_OBJ_PLANTED);
    s.step(5 * TICKS, () => {
      s.put(s.def, 8, 74);
      s.put(s.att, 4, 24);
    });
    const pool = s.mode.pool;
    const clock = s.mode.timeLeft;
    const fuse = s.state('obj_b1')[3];
    // 6 for the one attacker, 3 more for the beach, 1 spent.
    expect(pool).toBe(8);
    expect(clock).toBeGreaterThan(100);
    const cp = checkpointOf(s);
    const next = successorOf(cp, 2);
    expect(next.mode.round).toBe(1);
    expect(next.mode.attackers).toBe(s.mode.attackers);
    expect(next.mode.active).toBe(1);
    expect(next.mode.pool).toBe(pool);
    expect(Math.abs(next.mode.timeLeft - (clock - 2))).toBeLessThanOrEqual(1);
    expect(next.state('obj_a1')[1]).toBe(BT_OBJ_DONE);
    expect(next.state('obj_a2')[1]).toBe(BT_OBJ_DONE);
    expect(next.state('obj_b1')[1]).toBe(BT_OBJ_PLANTED);
    expect(Math.abs(next.state('obj_b1')[3] - (fuse - 2))).toBeLessThanOrEqual(1);
    expect(next.state('obj_b2')[1]).toBe(BT_OBJ_ACTIVE);
    expect(next.state('obj_c')[1]).toBe(BT_OBJ_WAITING);
    expect(next.match.teamScores().get(s.mode.attackers)).toBe(1);
    // The charge goes off on the successor's clock.
    for (let i = 0; i < fuse * TICKS && next.state('obj_b1')[1] === BT_OBJ_PLANTED; i++) next.match.step();
    expect(next.state('obj_b1')[1]).toBe(BT_OBJ_DONE);
  });

  it('in the second round: the sides stay swapped and the first attack keeps its time left, so the better attack still wins', () => {
    const s = setup({ breakthroughSwap: true, breakthroughPool: 1 });
    const first = s.att;
    const second = s.def;
    takeBeach(s);
    for (let i = 0; i < 4 && s.mode.round === 1 && s.mode.restartAt === null; i++) {
      s.kill(first);
      s.step(5 * TICKS);
    }
    expect(s.mode.restartAt).not.toBeNull();
    // Handed on during the break: the successor starts round 2 when the break ends.
    const brk = successorOf(checkpointOf(s), 1);
    expect(brk.mode.round).toBe(1);
    expect(brk.mode.restartAt).not.toBeNull();
    for (let i = 0; i < 9 * TICKS && brk.mode.round === 1; i++) brk.match.step();
    expect(brk.mode.round).toBe(2);
    expect(brk.mode.attackers).toBe(second.faction);
    s.step(9 * TICKS);
    expect(s.mode.round).toBe(2);
    // Handed on in round 2.
    const next = successorOf(checkpointOf(s), 1);
    expect(next.mode.round).toBe(2);
    expect(next.mode.attackers).toBe(second.faction);
    expect(next.mode.active).toBe(0);
    const f = next.onTeam(first.faction);
    const g = next.onTeam(second.faction);
    const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });
    const kill = (c: Combatant) => (next.match as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
    const step = (n: number, each?: () => void) => {
      for (let i = 0; i < n && next.match.phase === 'playing'; i++) {
        each?.();
        next.match.step();
      }
    };
    // The second team takes the beach too, but slower, and then fails: one sector each, the first team's with more time left.
    step(5 * TICKS, () => (put(f, 8, 74), put(g, 4, 2)));
    step(5 * TICKS + 10, () => (put(f, 8, 74), put(g, 2, 16)));
    step(5 * TICKS + 10, () => (put(f, 8, 74), put(g, 14, 16)));
    expect(next.mode.active).toBe(1);
    const events: GameEvent[] = [];
    for (let i = 0; i < 4 && next.match.phase === 'playing'; i++) {
      kill(g);
      for (let t = 0; t < 5 * TICKS && next.match.phase === 'playing'; t++) events.push(...next.match.step());
    }
    expect(next.match.phase).toBe('intermission');
    expect(next.match.teamScores().get(first.faction!)).toBe(1);
    expect(next.match.teamScores().get(second.faction!)).toBe(1);
    const end = events.find((e) => e.e === 'round_end');
    expect(end && end.e === 'round_end' && end.team).toBe(first.faction);
  });

  it('a checkpoint without the mode\'s state (an older host) starts the round as before, the sectors taken kept as scores; a malformed one is dropped', () => {
    const s = setup();
    takeBeach(s);
    const cp = checkpointOf(s, false);
    expect(cp.bt).toBeUndefined();
    const next = successorOf(cp);
    expect(next.mode.round).toBe(1);
    expect(next.mode.active).toBe(0);
    expect(next.match.teamScores().get(s.mode.attackers)).toBe(1);
    const bad = parseCheckpoint(JSON.stringify({ ...checkpointOf(s), bt: { r: 'x', s: -1 } }));
    expect(bad).not.toBeNull();
    expect(bad!.bt).toBeUndefined();
  });

  it('a successor of this build says it reads `bt` (hello hv), so a host prefers it to one that would start the round again', () => {
    // 1 the ledger and `tl`, 2 `ot`, 3 `kt`, 4 Breakthrough's `bt`, 5 what the modes have besides (who is out, `bt.fp`), 6 what each player carries (`kit`), 7 how long a place is still kept (`hold`), 8 Last Man Standing and its round (`ls`), 9 a stream of their own, 10 who comes in the waves (`rules.enemies`), 11 the fallen turning (`rules.fall`).
    expect(CHECKPOINT_READS).toBe(11);
  });

  it('the team lock (`tl`) carries over with the round and sector, and without `bt` (an older host) too', () => {
    const s = setup({ breakthroughSectorSeconds: 600 });
    // Live past the lock's time with no sector taken: locked by time alone (an untimed mode: the successor's clock for it starts afresh).
    s.step(TEAM_LOCK_SECONDS * TICKS + 5);
    expect(s.mode.active).toBe(0);
    expect(s.match.teamsLocked()).toBe(true);
    const cp = checkpointOf(s);
    expect(cp.tl).toBe(1);
    expect(cp.bt).toBeDefined();
    expect(cp.ot).toBeUndefined();
    expect(cp.kt).toBeUndefined();
    const clock = s.mode.timeLeft;
    const next = successorOf(cp, 2);
    expect(next.match.teamsLocked()).toBe(true);
    expect(next.mode.round).toBe(1);
    expect(next.mode.active).toBe(0);
    expect(Math.abs(next.mode.timeLeft - (clock - 2))).toBeLessThanOrEqual(1);
    const { bt: _bt, ...older } = cp;
    const old = successorOf(older);
    expect(old.match.teamsLocked()).toBe(true);
    expect(old.mode.active).toBe(0);
    // The round starts again: a fresh sector clock, not the old one's.
    expect(old.mode.timeLeft).toBeGreaterThan(clock);
  });

  describe('nobody on one side', () => {
    /** The lone attacker has gone to watch, `pool` left, `seconds` ago; the record of it, as `change` sent it. */
    const alone = (pool: number, seconds: number, change: (bt: NonNullable<MatchCheckpoint['bt']>) => object = (bt) => bt) => {
      const s = setup({ teamSizes: [3, 3] });
      s.step(20 * TICKS);
      s.mode.pool = pool;
      s.match.spectate(s.att.slot);
      s.step(seconds * TICKS);
      const { bt, ...rest } = checkpointOf(s);
      const cp = { ...rest, fill: 0, bt: change(bt!) } as MatchCheckpoint;
      const next = successorOf(cp, 3);
      const run = (ticks: number) => {
        for (let i = 0; i < ticks; i++) next.match.step();
      };
      return { ...s, cp, next, run, clock: s.mode.timeLeft };
    };

    it('the round goes on waiting: no reinforcements, and no time gone', () => {
      const g = alone(3, 30);
      expect([g.cp.bt!.b, g.cp.bt!.e]).toEqual([1, 0]);
      g.run(30 * TICKS);
      expect([g.next.mode.pool, g.next.mode.timeLeft, g.next.mode.outcome]).toEqual([3, g.clock, 0]);
      // Somebody comes to the attack: the clock runs.
      expect(g.next.match.addHuman('new', undefined, g.next.mode.attackers)!.alive).toBe(true);
      g.run(5 * TICKS);
      expect([g.next.mode.pool, g.next.mode.timeLeft]).toEqual([3, g.clock - 5]);
    });

    it('the ten seconds of a spent attack are counted on, neither from the start nor by the time the change took', () => {
      const g = alone(0, 6);
      expect(g.cp.bt!.e).toBe(6 * TICKS);
      g.run(4 * TICKS - 1);
      expect(g.next.mode.outcome).toBe(0);
      g.run(1);
      expect(g.next.mode.outcome).toBe(BT_ROUND_DEFENDERS);
    });

    it('a respawn paid for is still theirs, and waited for: for a minute, as nobody has a link yet', () => {
      const s = setup({ teamSizes: [3, 3] });
      s.step(20 * TICKS);
      s.mode.pool = 1;
      s.kill(s.att);
      s.step(5);
      s.match.spectate(s.att.slot);
      s.step(30 * TICKS);
      const key = handoffKey('pk:att');
      const lf = s.match.checkpointLeavers((slot) => (slot === s.att.slot ? key : null), null);
      expect(lf.map((l) => [l.team, l.due])).toEqual([[s.att.faction, 1]]);
      const cp = parseCheckpoint(JSON.stringify({ ...checkpointOf(s), fill: 0, lf }))!;
      for (const seconds of [59, 69, 71]) {
        const next = successorOf(cp, 3);
        for (let i = 0; i < seconds * TICKS; i++) next.match.step();
        expect([seconds, next.mode.outcome, next.mode.pool]).toEqual([seconds, seconds > 70 ? BT_ROUND_DEFENDERS : 0, 0]);
        if (seconds > 70) continue;
        const c = next.match.addHuman('att', undefined, s.att.faction!, next.match.leaver(['pk:att']))!;
        for (let i = 0; i < DEFAULT_RULES['core.breakthrough'].respawnDelayTicks + 2; i++) next.match.step();
        expect([c.alive, next.mode.pool, next.mode.outcome]).toEqual([true, 0, 0]);
      }
    });

    it('who had gone before the change keeps what was left of their minute: it starts no new one, at a second change either', () => {
      const s = setup({ teamSizes: [3, 3] });
      s.step(20 * TICKS);
      s.mode.pool = 1;
      s.kill(s.att);
      s.step(5);
      s.match.spectate(s.att.slot);
      s.step(5 * TICKS);
      new BotFiller(s.match).hold(s.att.slot, 'dropped', 'pk:att', 0);
      s.step(30 * TICKS);
      const lfOf = (m: Match) => m.checkpointLeavers(() => null, null);
      expect(lfOf(s.match).map((l) => [l.key, l.due, l.g])).toEqual([[handoffKey('pk:att'), 1, 30]]);
      const handed = (m: Match, record: object) => successorOf(parseCheckpoint(JSON.stringify({ ...record, fill: 0, lf: lfOf(m) }))!, 3);
      const run = (m: Match, seconds: number) => {
        for (let i = 0; i < seconds * TICKS; i++) m.step();
      };
      // 27 s of the minute are left (the record is 3 s old), then the ten seconds.
      for (const seconds of [26, 36, 38]) {
        const next = handed(s.match, checkpointOf(s));
        run(next.match, seconds);
        expect([seconds, next.mode.outcome, next.mode.pool]).toEqual([seconds, seconds > 37 ? BT_ROUND_DEFENDERS : 0, 0]);
        if (seconds > 37) continue;
        const c = next.match.addHuman('att', undefined, s.att.faction!, next.match.leaver(['pk:att']))!;
        run(next.match, DEFAULT_RULES['core.breakthrough'].respawnDelayTicks / TICKS + 1);
        expect([c.alive, next.mode.pool, next.mode.outcome]).toEqual([true, 0, 0]);
      }
      // Ten seconds on, that host goes too: 14 s are left.
      const second = handed(s.match, checkpointOf(s));
      run(second.match, 10);
      expect(lfOf(second.match).map((l) => l.g)).toEqual([43]);
      const third = handed(second.match, { ...checkpointOf(s), bt: second.mode.btState() });
      run(third.match, 23);
      expect(third.mode.outcome).toBe(0);
      run(third.match, 2);
      expect(third.mode.outcome).toBe(BT_ROUND_DEFENDERS);
      // Long gone, from an attack that waits with reinforcements: the record says no more than that the minute is over.
      s.mode.pool = 3;
      s.step(300 * TICKS);
      expect(lfOf(s.match).map((l) => [l.due, l.g])).toEqual([[1, 60]]);
    });

    describe('a link that broke, with no Spectate: the place is held, and the round waits for it no longer over a change of host', () => {
      const KEY = 'pk:att';
      /** Time passes on a host's page: nobody moves, and once a second the places that ran out are given up. The second the attack was lost in, if it was. */
      const pass = (g: { match: Match; mode: BreakthroughMode; bots: BotFiller }, seconds: number): number | null => {
        for (let t = 1; t <= seconds * TICKS; t++) {
          for (const c of g.match.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
          g.match.step();
          if (t % TICKS === 0) g.bots.watch(0, new Set());
          if (g.mode.outcome === BT_ROUND_DEFENDERS) return t / TICKS;
        }
        return null;
      };
      /** The lone attacker has fallen, the last reinforcement paid their way back, and their link broke `gone` seconds before the host went. */
      const over = (gone: number) => {
        const s = setup({ teamSizes: [3, 3] });
        s.step(20 * TICKS);
        s.mode.pool = 1;
        s.kill(s.att);
        s.step(5);
        const old = { match: s.match, mode: s.mode, bots: new BotFiller(s.match) };
        old.bots.hold(s.att.slot, 'dropped', KEY, 0);
        expect(pass(old, gone)).toBeNull();
        const players = s.match.checkpointPlayers((c) => (c.slot === s.att.slot ? handoffKey(KEY) : null), s.def.slot);
        const next = successorOf(parseCheckpoint(JSON.stringify({ ...checkpointOf(s), fill: 0, players }))!);
        return { next, side: s.att.faction };
      };

      it.each([4, 15, 28, 59])('gone %i s before the change: 60 s in all, then the ten seconds', (gone) => {
        const { next } = over(gone);
        expect(pass(next, 80)).toBe(70 - gone);
        expect(next.mode.pool).toBe(0);
      });

      it('back in their place in time: their one life, paid for once, and the round goes on', () => {
        const { next } = over(28);
        expect(pass(next, 31)).toBeNull();
        const c = next.bots.reclaim(handoffKey(KEY), 'att')!;
        expect([c.alive, c.deaths, next.mode.pool]).toEqual([true, 1, 0]);
        expect(pass(next, 90)).toBeNull();
        expect([c.alive, c.deaths, next.mode.pool]).toEqual([true, 1, 0]);
      });

      it('back after it: on their side with no life to come back with, so the spent attack is over', () => {
        const { next, side } = over(28);
        expect(pass(next, 36)).toBeNull();
        expect(next.bots.reclaim(handoffKey(KEY), 'att')).toBeNull();
        const c = next.bots.join('att', undefined, 0, undefined, [KEY, handoffKey(KEY)])!;
        expect([c.faction, c.alive, next.mode.pool]).toEqual([side, false, 0]);
        expect(pass(next, 1)).toBeLessThan(1);
        expect(c.alive).toBe(false);
      });
    });

    it('both sides there: the round has begun for the next host too, whoever is missing at its first moment', () => {
      const s = setup({ teamSizes: [3, 3] });
      s.step(20 * TICKS);
      s.mode.pool = 3;
      const bt = checkpointOf(s).bt!;
      expect([bt.b, bt.e]).toEqual([1, undefined]);
      // (The attacker had no key: a bot has their place, and with none wanted in the match it goes.)
      const next = successorOf({ ...checkpointOf(s), fill: 0 }, 0);
      expect(next.match.combatants().map((c) => c.faction)).toEqual([s.def.faction]);
      for (let i = 0; i < 5 * TICKS; i++) next.match.step();
      expect(next.mode.pool).toBe(3);
    });

    it('an older host says nothing of it, but both sides are there: the round has begun, and who is back before its first moment pays', () => {
      const s = setup({ teamSizes: [3, 3] });
      s.match.addHuman('third', undefined, s.att.faction!);
      s.step(20 * TICKS);
      s.mode.pool = 3;
      s.att.kills = 1;
      s.match.spectate(s.att.slot);
      s.step(5 * TICKS);
      const lf = s.match.checkpointLeavers((slot) => (slot === s.att.slot ? handoffKey('pk:att') : null), null);
      expect(lf.map((l) => [l.team, l.due, l.k])).toEqual([[s.att.faction, undefined, 1]]);
      const { bt, ...rest } = checkpointOf(s);
      const { b: _b, ...older } = bt!;
      // (The other attacker had no key: a bot has their place.)
      const next = successorOf({ ...rest, fill: 2, bt: older, lf } as MatchCheckpoint, 3);
      expect([next.onTeam(s.att.faction).kind, next.mode.pool]).toEqual(['bot', 3]);
      const c = next.match.addHuman('att', undefined, s.att.faction!, next.match.leaver(['pk:att']))!;
      expect(next.mode.pool).toBe(2);
      for (let i = 0; i < 5 * TICKS; i++) next.match.step();
      expect([c.alive, next.mode.pool]).toEqual([true, 2]);
    });

    it('an older host says nothing of it: the round warms up, as it would there; what isn\'t a number is left out', () => {
      const older = alone(3, 6, ({ b: _b, e: _e, ...bt }) => bt);
      older.run(TICKS);
      expect(older.next.mode.pool).toBe(18);
      const parsed = (o: object) => {
        const cp = checkpointOf(older);
        const bt = parseCheckpoint(JSON.stringify({ ...cp, bt: { ...cp.bt, ...o } }))!.bt!;
        return [bt.b, bt.e];
      };
      expect([parsed({ b: 1, e: 0 }), parsed({ b: 2, e: -1 }), parsed({ b: 'x', e: 'y' }), parsed({ b: 1, e: 1e9 })]).toEqual([[1, 0], [undefined, 0], [undefined, undefined], [1, 3600]]);
    });
  });

  it('a checkpoint between matches (intermission) with `bt` restores no round, and leaves nothing for a later resume', () => {
    const s = setup();
    takeBeach(s);
    const cp: MatchCheckpoint = { ...checkpointOf(s), phase: 'intermission', timeLeft: 10 };
    expect(cp.bt).toBeDefined();
    const next = successorOf(cp);
    expect(next.match.phase).toBe('intermission');
    expect(next.match.handedMode).toBeNull();
  });
});
