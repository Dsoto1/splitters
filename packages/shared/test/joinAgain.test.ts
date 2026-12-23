import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameMode, type MapDocument, type MatchCheckpoint, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type BreakthroughMode, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

/**
 * Joining in the middle of play (MODE-03 F5; docs/GAME_MODES.md): Spectate and Join game are no way back from a death.
 * In a round nobody who comes in, person or bot, gives a side a life; in modes with respawns a player who left play
 * and joins again waits the respawn delay.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row (x 0..16): team A spawns in the west room, B in the east; a bomb site, or a hostage and a rescue zone. */
function sidedMap(mode: GameMode): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = [mode];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  if (mode === 'core.bomb') map.entities.push({ id: 'site_a', kind: 'bombsite', position: [8, 0, 0], label: 'A', radius: 3 } as MapDocument['entities'][number]);
  if (mode === 'core.hostage') {
    map.entities.push({ id: 'hostage_1', kind: 'hostage', position: [12, 0, 0], yaw: 0 } as MapDocument['entities'][number]);
    map.entities.push({ id: 'rescue_1', kind: 'rescue', position: [0, 0, 0], radius: 2 } as MapDocument['entities'][number]);
  }
  return map;
}

const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');
const FILL = 6;
/** Three a side: "me" and bots that stand still. */
function game(mode: GameMode, rules: Partial<MatchRules> = {}) {
  const m = new Match(sidedMap(mode), { ...DEFAULT_RULES[mode], timeLimitSeconds: 600, teamSizes: [3, 3], ...rules }, 4);
  const filler = new BotFiller(m);
  const me = filler.join('me', undefined, FILL)!;
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      for (const c of m.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
      m.step();
    }
  };
  step(TICK_RATE);
  const side = me.faction!;
  const team = (f = side) => m.combatants().filter((c) => c.faction === f);
  const up = (f = side) => team(f).filter((c) => c.alive).length;
  const other = [A.id, B.id].find((t) => t !== side)!;
  return { m, filler, me, slot: me.slot, side, other, team, up, step, wins: () => [...m.teamScores().values()] };
}

describe.each(['core.elim', 'core.bomb', 'core.hostage'] as const)('coming into a round of %s', (mode) => {
  it('whoever fell stays out, however often they watch and join; so does the bot in their place', () => {
    const g = game(mode);
    kill(g.m, g.me);
    g.step(5);
    expect(g.up()).toBe(2);
    for (let i = 0; i < 2; i++) {
      g.filler.spectate(g.slot, FILL);
      g.step(5);
      expect([g.team().length, g.up()]).toEqual([3, 2]);
      const c = g.filler.rejoin(g.slot, FILL)!;
      g.step(5);
      expect([c.alive, g.team().length, g.up()]).toEqual([false, 3, 2]);
    }
    // Nothing is held against them, and the next round has them in it.
    expect(g.m.slots[g.slot]!.deaths).toBe(1);
    for (const c of g.team(g.other)) kill(g.m, c);
    g.step(6 * TICK_RATE);
    expect([g.m.slots[g.slot]!.alive, g.up(), g.up(g.other)]).toEqual([true, 3, 3]);
  });

  it('the last one standing who watches leaves nobody more behind', () => {
    const g = game(mode);
    for (const c of g.team()) if (c !== g.me) kill(g.m, c);
    g.step(5);
    g.filler.spectate(g.slot, FILL);
    g.step(5);
    expect(g.up()).toBe(1);
    g.filler.rejoin(g.slot, FILL);
    g.step(5);
    expect(g.up()).toBeLessThanOrEqual(1);
  });

  it('a newcomer takes the place of a bot as it is', () => {
    const g = game(mode);
    // The other side's bots are the ones that make room (nobody there is a person).
    kill(g.m, g.team(g.other)[0]!);
    g.step(5);
    const c = g.filler.join('new', undefined, FILL)!;
    g.step(5);
    expect([c.faction, g.team(g.other).length, g.up(g.other)]).toEqual([g.other, 3, 2]);
    // With nobody of theirs standing in the end, no newcomer keeps the round going.
    for (const x of g.team(g.other)) if (x.alive) kill(g.m, x);
    const d = g.filler.join('late', undefined, FILL)!;
    expect([d.faction, d.alive]).toEqual([g.other, false]);
  });

  it('more players in the middle of a round: the new bots wait for the next', () => {
    const g = game(mode, { teamSizes: [5, 5] });
    g.filler.rebalance(10);
    g.step(5);
    expect([g.team().length, g.up()]).toEqual([5, 3]);
  });

  it('whoever waits from their first moment: no death, a view from their side, in the next round with the rest', () => {
    const g = game(mode, { teamSizes: [4, 4] });
    const c = g.m.addHuman('new', undefined, g.side)!;
    g.step(TICK_RATE);
    expect([c.alive, c.deaths, c.weapons.size > 0]).toEqual([false, 0, true]);
    // (Down with their health whole: how the others' pages know there is no body to draw. Whoever fell has none left.)
    kill(g.m, g.team(g.other)[0]!);
    const seen = (slot: number) => g.m.playerSnapshots().find((p) => p.s === slot)!;
    expect([seen(c.slot).alive, seen(c.slot).hp > 0, seen(g.team(g.other)[0]!.slot).hp]).toEqual([0, true, 0]);
    // (Team A starts in the west room, B in the east.)
    expect([Math.abs(c.move.pos.x - (g.side === A.id ? -2 : 18)), c.move.pos.y, Math.abs(c.move.pos.z)]).toEqual([0, 0, 2]);
    for (const x of g.team(g.other)) kill(g.m, x);
    g.step(6 * TICK_RATE);
    expect([c.alive, c.deaths, g.up()]).toEqual([true, 0, 4]);
  });

  it('a change of host is no joining: the fallen and the standing of the record both play the round again', () => {
    const g = game(mode);
    kill(g.m, g.me);
    kill(g.m, g.team(g.other)[0]!);
    g.step(TICK_RATE);
    const players = g.m.checkpointPlayers(() => null, g.slot);
    expect(players.filter((p) => p.alive)).toHaveLength(4);
    const m = new Match(sidedMap(mode), g.m.rules, 5);
    const cp = { v: 1, map: m.map, rules: m.rules, phase: 'playing', timeLeft: 300, fill: FILL, skill: 'normal', players, teams: [...g.m.mode!.teamScores()] } as unknown as MatchCheckpoint;
    const mine = new BotFiller(m).restore(cp, FILL, { name: 'me' })!;
    m.resume('playing', 300, [...g.m.mode!.teamScores()]);
    for (let i = 0; i < 5; i++) m.step();
    expect([mine.name, mine.alive, m.combatants().length, m.combatants().filter((c) => c.alive).length]).toEqual(['me', true, FILL, FILL]);
  });

  it('a side with nobody in it, and the break: they come in alive', () => {
    const g = game(mode);
    for (const c of g.team(g.other)) g.m.remove(c.slot);
    g.step(5);
    const c = g.m.addHuman('first', undefined, g.other)!;
    expect(c.alive).toBe(true);
    g.step(5);
    kill(g.m, c);
    g.step(5);
    const d = g.m.addHuman('in the break', undefined, g.other)!;
    expect(d.alive).toBe(true);
  });
});

describe('coming back in modes with respawns', () => {
  it.each([true, false])('Team Deathmatch: the respawn delay first (fallen before: %s), with no death counted', (fell) => {
    const g = game('core.tdm');
    if (fell) kill(g.m, g.me);
    g.step(5);
    g.filler.spectate(g.slot, FILL);
    g.step(5);
    const c = g.filler.rejoin(g.slot, FILL)!;
    g.step(5);
    expect([c.alive, c.deaths]).toEqual([false, fell ? 1 : 0]);
    g.step(g.m.rules.respawnDelayTicks);
    expect(c.alive).toBe(true);
    // Someone who never played in this match comes straight in.
    expect(g.filler.join('new', undefined, FILL)!.alive).toBe(true);
  });

  it('Zombies: whoever fell in this wave waits for the next one, and so does the bot in their place; a newcomer plays', () => {
    const g = game('core.zombies');
    for (let t = 0; t < 30 && !(g.m.zombies!.wave === 1 && g.m.actors().some((c) => c.npc?.role === 'zombie')); t++) g.step(TICK_RATE);
    kill(g.m, g.me);
    g.step(1);
    const up = g.up();
    g.filler.spectate(g.slot, FILL);
    g.step(1);
    expect(g.up()).toBe(up);
    const c = g.filler.rejoin(g.slot, FILL)!;
    g.step(1);
    expect([c.alive, g.up() <= up]).toEqual([false, true]);
    expect(g.m.addHuman('new')!.alive).toBe(true);
  });
});

/** Breakthrough on three yards in a row: one sector, its zone in the middle; "me" on `role`'s side of three, the rest bots that stand still (`bots` false: none takes their place while they watch). */
function push(role: 'attack' | 'defend', pool: number, bots = true) {
  const tiles = Array.from({ length: 5 }, (_, y) => ({ id: `y${y}`, tile: 'core.yard', x: 0, y, z: 0, rotation: 0 as const }));
  const map = makeMap(tiles, []);
  map.metadata.supportedModes = ['core.breakthrough'];
  const add = (e: object) => map.entities.push(e as MapDocument['entities'][number]);
  add({ id: 'sec', kind: 'sector', position: [0, 0, 0], yaw: 0, order: 1, name: 'One' });
  add({ id: 'obj', kind: 'objective', objective: 'zone', sector: 1, label: 'A', position: [0, 0, 16], yaw: 0, radius: 2, seconds: 60 });
  for (const x of [-2, 2]) {
    add({ id: `a${x + 2}`, kind: 'spawn', position: [x, 0, 0], yaw: 0, faction: null, sector: 1, side: 'attack' });
    add({ id: `d${x + 2}`, kind: 'spawn', position: [x, 0, 32], yaw: Math.PI, faction: null, sector: 1, side: 'defend' });
  }
  const m = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [3, 3] }, 4);
  const mode = m.mode as unknown as BreakthroughMode;
  const me = m.addHuman('me', undefined, role === 'attack' ? mode.attackers : mode.defenders)!;
  const filler = new BotFiller(m);
  filler.rebalance(FILL);
  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      for (const c of m.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
      m.step();
    }
  };
  step(TICK_RATE);
  mode.pool = pool;
  const again = () => {
    if (bots) filler.spectate(me.slot, FILL);
    else m.spectate(me.slot);
    step(5);
    const c = (bots ? filler.rejoin(me.slot, FILL) : m.joinFromSpectating(me.slot))!;
    step(5);
    return c;
  };
  const attackers = () => m.combatants().filter((c) => c.faction === mode.attackers);
  return { m, mode, me, filler, step, again, attackers, up: () => attackers().filter((c) => c.alive).length, delay: m.rules.respawnDelayTicks };
}

describe('Breakthrough: joining again', () => {
  it('an attacker who left standing pays a reinforcement and waits the respawn delay', () => {
    const g = push('attack', 10);
    const c = g.again();
    expect([c.alive, g.mode.pool, g.attackers().length]).toEqual([false, 9, 3]);
    g.step(g.delay);
    expect([c.alive, g.mode.pool]).toEqual([true, 9]);
  });

  it('on an empty pool they wait behind whoever fell before them', () => {
    const g = push('attack', 0);
    const bot = g.attackers().find((c) => c !== g.me)!;
    kill(g.m, bot);
    g.step(5);
    expect(g.mode.fallen).toEqual([bot.slot]);
    const c = g.again();
    g.step(2 * g.delay);
    expect([c.alive, g.mode.fallen.at(-1), g.attackers().length]).toEqual([false, c.slot, 3]);
    expect(g.up()).toBeLessThanOrEqual(2);
  });

  it('whoever was on that list goes to its end; the bot meanwhile gets no life either', () => {
    const g = push('attack', 0);
    const [x] = g.attackers().filter((c) => c !== g.me);
    kill(g.m, g.me);
    g.step(2);
    kill(g.m, x!);
    g.step(2);
    expect(g.mode.fallen).toEqual([g.me.slot, x!.slot]);
    g.filler.spectate(g.me.slot, FILL);
    g.step(2);
    expect([g.attackers().length, g.up()]).toEqual([3, 1]);
    const c = g.filler.rejoin(g.me.slot, FILL)!;
    g.step(2 * g.delay);
    expect([c.alive, g.mode.fallen.at(-1), g.up(), g.mode.fallen.length]).toEqual([false, c.slot, 1, 2]);
  });

  it('a respawn already paid for is theirs, unless a bot has used it', () => {
    for (const bots of [false, true]) {
      const g = push('attack', 10, bots);
      kill(g.m, g.me);
      g.step(2);
      expect(g.mode.pool).toBe(9);
      const c = g.again();
      expect([c.alive, g.mode.pool]).toEqual([false, bots ? 8 : 9]);
      g.step(g.delay);
      expect(c.alive).toBe(true);
    }
    // The last of the pool paid for it: still theirs on the empty one.
    const g = push('attack', 1, false);
    kill(g.m, g.me);
    g.step(2);
    const c = g.again();
    g.step(g.delay);
    expect([g.mode.pool, c.alive]).toEqual([0, true]);
  });

  it('a newcomer on an empty pool waits too, unless somebody standing makes room', () => {
    const g = push('attack', 0);
    const c = g.m.addHuman('new', undefined, g.mode.attackers)!;
    expect([c.alive, g.mode.fallen]).toEqual([false, [c.slot]]);
    const d = push('attack', 0);
    const e = d.m.takeOverBot('new', undefined, undefined, d.mode.attackers)!;
    expect([e.faction, e.alive, d.up(), d.mode.fallen]).toEqual([d.mode.attackers, true, 3, []]);
  });

  it('a defender waits as long as after a death, and costs the attack nothing', () => {
    const g = push('defend', 0);
    const c = g.again();
    g.step(g.delay);
    expect(c.alive).toBe(false);
    g.step(g.delay);
    expect([c.alive, g.mode.pool]).toEqual([true, 0]);
  });
});
