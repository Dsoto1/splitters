/** Holdout where the fallen turn (sim/modes/turned.ts; docs/design/2026-12-31-holdout.md, "Turned"). */
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_RULES, TICK_RATE, TURNED_BODY, TURNED_CLAWS, TURNED_CROWD, TURNED_JOIN_SECONDS, TURNED_SECONDS, ZOMBIE_LOOKS, RANK_POINTS, hasSides, initPhysics, matchRankPoints, parseCheckpoint, turnedOn, waveEnemies, type GameEvent, type MapDocument, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';
import { EAST, loaded, twoRooms } from './kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const yard = () => {
  const t = [];
  for (let x = 0; x < 8; x++) for (let z = 0; z < 8; z++) t.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  return loaded(makeMap(t as Any, [[0, 0, 0], [56, 0, 0], [0, 0, 56], [56, 0, 56]]));
};
const RULES: MatchRules = { ...DEFAULT_RULES['core.zombies'], fall: 'turn', timeLimitSeconds: TURNED_SECONDS };

/** People who stand still and bots; `calm`: bots think of nothing either, and zombies hurt nobody. */
const start = (people: number, { bots = 0, crowd = TURNED_CROWD, map = yard(), rules = {} as Partial<MatchRules>, calm = true } = {}) => {
  const m: Any = new Match(map, { ...RULES, ...rules }, 1);
  m.turned.crowd = crowd;
  const who = Array.from({ length: people }, (_, i) => m.addHuman(`p${i}`) as Combatant);
  for (let i = 0; i < bots; i++) who.push(m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!));
  const log: GameEvent[] = [];
  const run = (seconds: number, each?: () => void) => {
    for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) {
      if (calm) for (const c of m.actors()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
      each?.();
      log.push(...m.step());
    }
  };
  run(0.1);
  const kill = (v: Combatant, k: Combatant | null = null) => m.kill(v, k, 'core.pistol');
  const zombies = () => m.actors().filter((c: Combatant) => c.npc && c.alive).length;
  const sides = () => m.combatants().map((c: Combatant) => c.faction);
  const ends = () => log.filter((e) => e.e === 'round_end') as Any[];
  return { m, who, run, kill, log, zombies, sides, ends };
};
const claws = (c: Combatant) => [...c.weapons.values()].map((w) => w.def.id);
const checkpointOf = (m: Any, successor: Combatant) =>
  parseCheckpoint(JSON.stringify({ v: 1, map: 'x', rules: m.rules, phase: 'playing', timeLeft: m.timeLeftSeconds(), fill: m.combatants().length, skill: 'normal', players: m.checkpointPlayers((s: number) => `h:${String(s).padStart(64, '0')}`, successor.slot) }))!;

describe('Turned', () => {
  it('is a setting of the wave mode: sides and no waves; without it, nothing changes', () => {
    expect([turnedOn(RULES), hasSides(RULES), waveEnemies(RULES)]).toEqual([true, true, null]);
    expect([turnedOn(DEFAULT_RULES['core.zombies']), hasSides(DEFAULT_RULES['core.zombies'])]).toEqual([false, false]);
    expect(turnedOn({ ...DEFAULT_RULES['core.tdm'], fall: 'turn' })).toBe(false);
    const { m, sides } = start(3, { bots: 1 });
    expect(m.zombies).toBeNull();
    expect(m.teams.map((t: Any) => t.name)).toEqual(['Living', 'Turned']);
    expect(sides()).toEqual(['living', 'living', 'living', 'living']);
    const waves: Any = new Match(yard(), DEFAULT_RULES['core.zombies'], 1);
    expect([waves.turned, waves.mode, waves.teams, !!waves.zombies]).toEqual([null, null, null, true]);
  });

  it('the turned side is kept at two a player: zombies, less those who have turned', () => {
    const { run, zombies, kill, who } = start(4);
    run(7);
    expect(zombies()).toBe(0);
    run(13);
    expect(zombies()).toBe(8);
    kill(who[0]!);
    kill(who[1]!);
    run(10);
    // (Those up stay up; the next to fall are not all made up for.)
    expect(zombies()).toBe(8);
  });

  it('shot zombies are made up for, down to what the turned leave wanting', () => {
    const { m, run, zombies, kill, who } = start(4);
    run(20);
    kill(who[0]!);
    for (const c of m.actors()) if (c.npc && c.alive) m.kill(c, who[1], 'core.pistol');
    expect(zombies()).toBe(0);
    run(15);
    expect(zombies()).toBe(7);
  });

  it('only the fallen (0): zombies come until somebody has turned, and none after', () => {
    const { m, run, zombies, kill, who } = start(4, { crowd: 0 });
    run(20);
    expect(zombies()).toBe(4);
    kill(who[0]!);
    for (const c of m.actors()) if (c.npc && c.alive) m.kill(c, who[1], 'core.pistol');
    run(30);
    expect(zombies()).toBe(0);
  });

  it('whoever falls rises on the other side 3 s later: a zombie’s body, claws and nothing else, told once', () => {
    const { m, run, kill, who, sides, log } = start(3);
    const [ann] = who;
    const look = ann!.look;
    ann!.kills = 4;
    kill(ann!);
    expect(sides()).toEqual(['turned', 'living', 'living']);
    expect(ann!.look).toBe(look);
    run(2.9);
    expect(ann!.alive).toBe(false);
    run(0.5);
    expect(ann!.alive).toBe(true);
    expect(ZOMBIE_LOOKS.map((z: Any) => z.id ?? z)).toContain(ann!.look);
    expect(claws(ann!)).toEqual([TURNED_CLAWS]);
    expect([ann!.throwable, ann!.armor, ann!.health, ann!.maxHealth, ann!.speedMul, ann!.stats.melee, ann!.kills]).toEqual([null, 0, TURNED_BODY.health, TURNED_BODY.health, TURNED_BODY.speed, TURNED_BODY.melee, 4]);
    expect(log.filter((e: Any) => e.e === 'msg' && e.s === ann!.slot).map((e: Any) => e.text)).toEqual(['You turned: get the living']);
    expect([m.hostile(ann, who[1]), m.hostile(who[1], who[2])]).toEqual([true, false]);
    // Out of reach of everybody living.
    for (const c of who.slice(1)) expect(Math.hypot(c.move.pos.x - ann!.move.pos.x, c.move.pos.z - ann!.move.pos.z)).toBeGreaterThanOrEqual(15);
    // And again as the same.
    kill(ann!);
    run(3.5);
    expect([ann!.alive, ann!.faction, claws(ann!)[0]]).toEqual([true, 'turned', TURNED_CLAWS]);
  });

  it('the turned get in nothing and take nothing', () => {
    const { m, run, kill, who } = start(2);
    kill(who[0]!);
    run(3.5);
    expect(m.enterMount(who[0])).toBe(false);
    const had = claws(who[0]!);
    m.pickups?.forEach?.((p: Any) => (who[0]!.move.pos = { ...p.pos }));
    run(1);
    expect(claws(who[0]!)).toEqual(had);
  });

  it('the turned win once nobody stands, the living if somebody does when the clock runs out; how long each stood is kept', () => {
    const a = start(2);
    a.run(10);
    a.kill(a.who[0]!);
    a.run(5);
    expect(a.ends()).toEqual([]);
    a.kill(a.who[1]!);
    a.run(0.1);
    expect(a.ends()).toMatchObject([{ team: 'turned' }]);
    expect(a.who[1]!.objective - a.who[0]!.objective).toBe(5);
    expect(a.who[0]!.objective).toBeGreaterThanOrEqual(10);
    const b = start(2, { rules: { timeLimitSeconds: 30 } });
    b.kill(b.who[0]!);
    b.run(29);
    expect(b.ends()).toEqual([]);
    b.run(1.5);
    expect(b.ends()).toMatchObject([{ team: 'living' }]);
  });

  it('alone it can be played: zombies come, the clock is the way to win, falling is the end', () => {
    for (const crowd of [TURNED_CROWD, 0]) {
      const a = start(1, { crowd, rules: { timeLimitSeconds: 30 } });
      a.run(20);
      expect(a.zombies()).toBeGreaterThan(0);
      expect(a.ends()).toEqual([]);
      a.run(11);
      expect(a.ends()).toMatchObject([{ team: 'living' }]);
      const b = start(1, { crowd });
      b.kill(b.who[0]!);
      b.run(0.1);
      expect(b.ends()).toMatchObject([{ team: 'turned' }]);
    }
  });

  it('the next match begins with everybody living, as themselves', () => {
    const { m, run, kill, who, sides } = start(2);
    const look = who[0]!.look;
    kill(who[0]!);
    run(4);
    expect(who[0]!.look).not.toBe(look);
    m.startRound();
    run(0.2);
    expect(sides()).toEqual(['living', 'living']);
    expect([who[0]!.look, who[0]!.objective, claws(who[0]!).length > 1, who[0]!.speedMul]).toEqual([look, 0, true, who[1]!.speedMul]);
    expect(who[0]!.stats.melee).toBe(who[1]!.stats.melee);
  });

  it('whoever comes in the first half minute is living, later turned; nobody changes by hand', () => {
    const { m, run, who } = start(2);
    run(TURNED_JOIN_SECONDS - 2);
    expect(m.addHuman('early').faction).toBe('living');
    run(3);
    const late = m.addHuman('late') as Combatant;
    expect(late.faction).toBe('turned');
    run(4);
    expect([late.alive, claws(late)]).toEqual([true, [TURNED_CLAWS]]);
    expect(m.teamsLocked()).toBe(true);
    m.switchTeam(who[0]!.slot);
    run(4);
    expect(who[0]!.faction).toBe('living');
  });

  it('leaving saves nobody: whoever comes back has turned, and a bot stands in for them on the side they were on', () => {
    const { m, run, who, sides } = start(3);
    run(40);
    m.remove(who[0]!.slot);
    const bot = m.addBot('stand-in', CORE_BOT_PROFILES[0]!) as Combatant;
    expect(bot.faction).toBe('living');
    // One place, one stand-in.
    expect((m.addBot('more', CORE_BOT_PROFILES[1]!) as Combatant).faction).toBe('turned');
    expect((m.addHuman('p0') as Combatant).faction).toBe('turned');
    expect(sides().filter((s: string) => s === 'living')).toHaveLength(3);
  });

  it('leaving in the first seconds saves nobody either, and keeps the character they came with', () => {
    const { m, run, kill, who } = start(3);
    const look = who[0]!.look;
    run(5);
    m.keepLeaver('pk:a', who[0]!.slot);
    m.remove(who[0]!.slot);
    expect(m.leaver(['pk:a'])).toMatchObject({ look, team: 'turned' });
    // (The one they picked, not the stand-in worn while somebody else played it.)
    const theirs = who[1]!.ownLook ?? who[1]!.look;
    kill(who[1]!);
    run(4);
    m.keepLeaver('pk:b', who[1]!.slot);
    expect(m.leaver(['pk:b'])).toMatchObject({ look: theirs, team: 'turned' });
  });

  it('the last of the living is no place to come in on, and the bots’ number never takes it away', () => {
    const { m, run, kill, who } = start(0, { bots: 3 });
    run(35);
    kill(who[0]!);
    kill(who[1]!);
    run(4);
    expect(m.lastLiving(who[2])).toBe(true);
    const ann = m.takeOverBot('Ann') as Combatant | null;
    expect(ann?.faction).toBe('turned');
    expect(m.combatants().filter((c: Combatant) => c.faction === 'living')).toEqual([who[2]]);
    expect(m.phase).toBe('playing');
  });

  it('a change of host: sides, bodies, health and the time stood go on, and the clock', () => {
    const a = start(4);
    const look = a.who[1]!.look;
    a.run(40);
    a.kill(a.who[1]!);
    a.run(4);
    a.who[1]!.health = 55;
    const cp = checkpointOf(a.m, a.who[0]!);
    const b: Any = new Match(yard(), a.m.rules, 1);
    const placed = new Map<number, Combatant>();
    new BotFiller(b).restore(cp, 4, { name: 'p0' }, placed);
    b.resume(cp.phase, cp.timeLeft);
    for (let i = 0; i < 2; i++) b.step();
    expect([0, 1, 2, 3].map((i) => placed.get(i)!.faction)).toEqual(['living', 'turned', 'living', 'living']);
    const t = placed.get(1)!;
    expect([t.alive, claws(t), t.health, t.maxHealth, t.speedMul]).toEqual([true, [TURNED_CLAWS], 55, TURNED_BODY.health, TURNED_BODY.speed]);
    expect(t.look).not.toBe(look);
    expect(t.risen).toBe(look);
    expect(placed.get(0)!.objective).toBeGreaterThanOrEqual(44);
    expect(b.turned.late()).toBe(true);
    expect(b.timeLeftSeconds()).toBeLessThanOrEqual(TURNED_SECONDS - 43);
  });

  it('nobody rises in a room the living hold shut, and anywhere once its door is open', () => {
    const map: MapDocument = twoRooms([{ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: false, auto: false } as Any]);
    for (let x = 2; x < 6; x++) map.classicStructure.tiles.push({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 });
    const { m, run, who } = start(1, { map: loaded(map) });
    who[0]!.move.pos = { x: -2, y: 0, z: 0 };
    run(0.1);
    const inside = { x: 1, y: 0, z: 1 };
    const outside = { x: 24, y: 0, z: 0 };
    expect([m.shutInWith(inside), m.shutInWith(outside)]).toEqual([true, false]);
    for (const d of m.scenario.doors.values()) d.open = 1;
    m.shutIn.clear();
    expect([m.shutInWith(inside), m.shutInWith(outside)]).toEqual([false, false]);
  });

  it('without a door nobody is shut in: not in the air on the way down, nor where no way leads on', () => {
    const map = yard();
    map.classicStructure.tiles.push({ id: 'apart', tile: 'core.yard', x: 30, y: 0, z: 0, rotation: 0 } as Any);
    const { m, run, who, zombies } = start(2, { map: loaded(map) });
    const near = { x: 24, y: 0, z: 24 };
    who[0]!.move.pos = { x: 28, y: 40, z: 28 };
    who[1]!.move.pos = { x: 240, y: 0, z: 0 };
    for (const c of who) {
      expect(m.behindDoors(c)).toBe(false);
      m.tick++;
    }
    expect(m.shutInWith(near)).toBe(false);
    // Down within the second: what was found out in the air holds, and would have kept every place from the zombies.
    who[0]!.move.pos = { x: 28, y: 0, z: 28 };
    expect(m.shutInWith(near)).toBe(false);
    run(14);
    expect(zombies()).toBeGreaterThan(2);
  });

  it('a shut door elsewhere on the map shuts nobody in who stands apart from it', () => {
    const map: MapDocument = twoRooms([{ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: false, auto: false } as Any]);
    const { m, who } = start(1, { map: loaded(map) });
    who[0]!.move.pos = { x: 12, y: 40, z: 0 };
    expect([m.scenario.anyShut('turned'), m.behindDoors(who[0]!)]).toEqual([true, false]);
  });

  /** One of the living in a small room behind a shut door, most of the map outside. */
  const shutRoom = (people: number) => {
    const map: MapDocument = twoRooms([{ id: 'door_1', kind: 'door', position: [4, 0, 0], yaw: EAST, startOpen: false, locked: false, auto: false } as Any]);
    for (let x = 2; x < 6; x++) map.classicStructure.tiles.push({ id: `room_${x}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 });
    const t = start(people, { map: loaded(map) });
    t.who.forEach((c, i) => (c.move.pos = { x: -2, y: 0, z: i * 0.5 - 2 }));
    t.run(0.1);
    return t;
  };

  it('looks at a few places a tick and at the rest in the next, and comes to the same answers', () => {
    const { m } = shutRoom(3);
    const { rising } = m.turned;
    const spots = rising.spawnSpots() as Any[];
    let searches = 0;
    const find = m.nav.findPath.bind(m.nav);
    m.nav.findPath = (...a: Any[]) => (searches++, find(...a));
    let others = 0;
    const inPlay = m.inPlay.bind(m);
    m.inPlay = (...a: Any[]) => (others++, inPlay(...a));
    let ticks = 0;
    for (let spent = true; spent && ticks < 60; ticks++, m.tick++) {
      searches = others = 0;
      const said = spots.filter((p) => rising.inPlay(p));
      expect(searches).toBeLessThanOrEqual(17);
      expect(others).toBeLessThanOrEqual(17);
      // Never a place in the room, looked at or not.
      expect(said.filter((p) => p.x < 4)).toEqual([]);
      spent = rising.spent();
    }
    expect(ticks).toBeGreaterThan(1);
    expect(ticks).toBeLessThan(60);
    expect(spots.filter((p) => rising.inPlay(p)).length).toBeGreaterThan(0);
  });

  it('the fallen wait while their place is looked for', () => {
    const { m, who, run, kill } = start(3);
    const { inPlay, spent } = m.turned.rising;
    Object.assign(m.turned.rising, { inPlay: () => false, spent: () => true });
    kill(who[0]!);
    run(12);
    expect([who[0]!.alive, who[0]!.faction]).toEqual([false, 'turned']);
    Object.assign(m.turned.rising, { inPlay, spent });
    run(0.1);
    expect(who[0]!.alive).toBe(true);
  });

  it('a minute stood is worth a wave survived, not a play a second', () => {
    expect([59, 60, 185].map((o) => matchRankPoints({ k: 0, o }, true))).toEqual([0, RANK_POINTS.wave, 3 * RANK_POINTS.wave]);
    expect(matchRankPoints({ k: 2, o: 2 })).toBe(2 * RANK_POINTS.kill + 2 * RANK_POINTS.objective);
  });

  it('bots play both sides out: the living hold out or fall, and somebody wins', () => {
    const { ends, run, m } = start(0, { bots: 6, calm: false, rules: { timeLimitSeconds: 90 } });
    run(91);
    expect(ends().length).toBeGreaterThan(0);
    expect(m.rules.fall).toBe('turn');
  }, 60_000);
});
