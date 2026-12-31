import { beforeAll, describe, expect, it } from 'vitest';
import { BT_ROUND_PLAYING, DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameEvent, type GameMode, type MapDocument, type MatchCheckpoint, type MatchRules } from '../src/index.ts';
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

  it('whoever fell has the place of a bot that stands, if no bot of theirs is out to make room: their side loses nobody', () => {
    const g = game(mode);
    kill(g.m, g.me);
    g.step(5);
    g.filler.spectate(g.slot, FILL);
    g.step(5);
    // A friend comes in where the bot that sat out for them was.
    g.team().find((c) => !c.alive)!.deaths = 5;
    const pal = g.m.takeOverBot('pal', undefined, undefined, g.side)!;
    g.step(5);
    expect([pal.alive, g.team().length, g.up()]).toEqual([false, 3, 2]);
    g.filler.rejoin(g.slot, FILL);
    g.step(5);
    expect([pal.alive, g.team().length, g.up()]).toEqual([false, 3, 2]);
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

  /** Zombies in its first wave, with nobody hurt by it: "me" and `bots` bots. */
  const wave = (bots = FILL - 1) => {
    const g = game('core.zombies');
    const fill = bots + 1;
    g.filler.rebalance(fill);
    for (const c of g.m.combatants()) c.invulnerable = true;
    for (let t = 0; t < 60 * TICK_RATE && g.m.zombies!.fought === null; t++) g.step(1);
    const all = () => g.m.combatants();
    const standing = () => all().filter((c) => c.alive).length;
    const down = (c: Combatant) => {
      kill(g.m, c);
      g.step(1);
    };
    const watch = () => {
      g.filler.spectate(g.slot, fill);
      g.step(1);
      for (const c of all()) c.invulnerable = true;
    };
    const back = () => {
      const c = g.filler.rejoin(g.slot, fill)!;
      g.step(1);
      return c;
    };
    return { ...g, fill, all, standing, down, watch, back };
  };

  it('Zombies: whoever stands, watches and joins again brings no fallen bot back', () => {
    const g = wave();
    for (const c of g.all().filter((x) => x.kind === 'bot').slice(0, 4)) g.down(c);
    expect(g.standing()).toBe(2);
    for (let i = 0; i < 3; i++) {
      g.watch();
      expect(g.standing()).toBe(2);
      expect([g.back().alive, g.standing(), g.all().length]).toEqual([true, 2, FILL]);
    }
  });

  it('Zombies: a bot that has fallen with the life they left had it: they wait for the next wave, and are in it', () => {
    const g = wave(1);
    g.down(g.all().find((c) => c.kind === 'bot')!);
    g.watch();
    expect(g.standing()).toBe(1);
    // (Somebody else keeps the wave going.)
    const pal = g.m.addHuman('pal')!;
    pal.invulnerable = true;
    g.down(g.all().find((c) => c.kind === 'bot' && c.alive)!);
    const c = g.back();
    expect([c.alive, g.standing()]).toEqual([false, 1]);
    for (let t = 0; t < 90 * TICK_RATE && g.m.zombies!.fought !== 2; t++) {
      for (const z of g.m.actors()) if (z.npc) kill(g.m, z);
      g.step(1);
    }
    expect([g.m.zombies!.fought, c.alive, g.standing()]).toEqual([2, true, 2]);
  });

  it.each(['joins again', 'is back on a new link'])('Zombies with no bots: whoever left standing and %s has their own life', (how) => {
    const g = wave(0);
    const pal = g.m.addHuman('pal')!;
    pal.invulnerable = true;
    if (how === 'joins again') {
      g.m.spectate(g.slot);
      g.step(1);
      expect(g.m.joinFromSpectating(g.slot)!.alive).toBe(true);
    } else {
      g.filler.hold(g.slot, 'dropped', 'mine', 2, 0.05);
      g.step(4);
      g.filler.watch(1, new Set());
      expect(g.all().map((c) => c.name)).toEqual(['pal']);
      g.step(1);
      expect(g.filler.join('me', undefined, 2, undefined, ['mine'])!.alive).toBe(true);
    }
    expect(g.standing()).toBe(2);
  });

  it.each(['watches', 'watches, and is gone at once', 'was gone, and their held place runs out'].flatMap((how) => ['before', 'after'].flatMap((order) => [[how, order, 'nobody else there'], [how, order, 'a third standing']])))(
    'Zombies with no bots: whoever stands %s; a fallen friend who joins again in that tick, %s it, has their life: they wait for the next wave (%s)',
    (how, order, others) => {
      const g = wave(0);
      const pal = g.m.addHuman('pal')!;
      // (With nobody else there the match has a bot for as long as nobody is in it.)
      const third = others === 'a third standing' ? [['third', true]] : [];
      if (third.length) g.m.addHuman('third')!.invulnerable = true;
      g.down(pal);
      g.filler.spectate(pal.slot, 1);
      const held = how.startsWith('was gone');
      if (held) g.filler.hold(g.slot, 'dropped', 'mine', 1, 0.05);
      g.step(4);
      const leaves = () => {
        if (held) return g.filler.watch(1, new Set());
        g.filler.spectate(g.slot, 1);
        if (how !== 'watches') g.filler.hold(g.slot, 'dropped', 'mine', 1);
      };
      if (order === 'after') leaves();
      g.filler.rejoin(pal.slot, 1);
      if (order === 'before') leaves();
      g.step(1);
      expect(g.all().map((c) => [c.name, c.alive])).toEqual([['pal', true], ...third]);
      const c = how === 'watches' ? g.filler.rejoin(g.slot, 1)! : g.filler.join('me', undefined, 1, undefined, ['mine'])!;
      g.step(1);
      expect([c.alive, g.standing()]).toEqual([false, 1 + third.length]);
    },
  );

  it.each(['who has fallen watches and joins again', 'who stands watches'])('Zombies with no bots: whoever is back on a new link has their own life, also in the tick a friend %s', (what) => {
    const g = wave(0);
    const pal = g.m.addHuman('pal')!;
    const mate = g.m.addHuman('mate')!;
    for (const c of [pal, mate]) c.invulnerable = true;
    g.filler.hold(g.slot, 'dropped', 'mine', 1, 0.05);
    g.step(4);
    g.filler.watch(1, new Set());
    if (what !== 'who stands watches') g.down(pal);
    g.step(1);
    g.filler.spectate(pal.slot, 1);
    if (what !== 'who stands watches') g.filler.rejoin(pal.slot, 1);
    const me = g.filler.join('me', undefined, 1, undefined, ['mine'])!;
    const back = what === 'who stands watches' ? g.filler.rejoin(pal.slot, 1)! : g.m.slots[pal.slot]!;
    g.step(1);
    expect([me.alive, back.alive, mate.alive]).toEqual([true, what === 'who stands watches', true]);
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
    const events: GameEvent[] = [];
    for (let i = 0; i < n; i++) {
      for (const c of m.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
      events.push(...m.step());
    }
    return events;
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

  /** Both ways back into the match: Spectate and Join game, or a new link once the held place ran out. */
  const backBy = { 'they watched': (g: ReturnType<typeof push>) => g.again(), 'their link was gone': (g: ReturnType<typeof push>) => {
    g.filler.hold(g.me.slot, 'dropped', 'my key', FILL, 1);
    g.step(TICK_RATE + 1);
    g.filler.watch(FILL, new Set());
    g.step(5);
    const c = g.filler.join('me', undefined, FILL, undefined, ['my key'])!;
    g.step(5);
    return c;
  } };

  it.each(Object.keys(backBy) as (keyof typeof backBy)[])('on an empty pool with no bot down, who comes back (%s) has the place a standing bot gives up, after the respawn delay', (how) => {
    const g = push('attack', 0);
    const c = backBy[how](g);
    expect([c.faction, c.alive, g.attackers().length, g.up(), g.mode.fallen]).toEqual([g.mode.attackers, false, 3, 2, []]);
    g.step(g.delay);
    expect([c.alive, g.up(), g.mode.pool]).toEqual([true, 3, 0]);
  });

  it('that bot was the last one standing: the attack goes on', () => {
    const g = push('attack', 0);
    for (const name of ['pal', 'mate']) kill(g.m, g.m.takeOverBot(name, undefined, undefined, g.mode.attackers)!);
    g.step(2);
    expect([g.up(), g.mode.fallen.length]).toEqual([1, 2]);
    const c = backBy['their link was gone'](g);
    expect([g.mode.outcome, c.alive]).toEqual([BT_ROUND_PLAYING, false]);
    g.step(g.delay);
    expect([g.mode.outcome, c.alive, g.up(), g.mode.fallen.length]).toEqual([BT_ROUND_PLAYING, true, 1, 2]);
  });

  it('who got a place after all is on the list of the fallen no more, and falls once', () => {
    const g = push('attack', 0);
    g.filler.spectate(g.me.slot, FILL);
    // They have watched since an earlier match: new to this one.
    (g.m as unknown as { spectators: Map<number, { match: number }> }).spectators.get(g.me.slot)!.match--;
    g.step(5);
    const c = g.filler.rejoin(g.me.slot, FILL)!;
    expect([c.alive, g.attackers().length, g.up(), g.mode.fallen]).toEqual([true, 3, 3, []]);
    kill(g.m, g.attackers().find((x) => x !== c)!);
    kill(g.m, c);
    g.step(2);
    expect([g.mode.fallen.length, g.mode.fallen.at(-1)]).toEqual([2, c.slot]);
  });

  /** Who has a life on the attack, and whoever watches with a respawn paid for: nobody's coming or going makes them more. */
  const lives = (g: ReturnType<typeof push>) => g.attackers().filter((c) => g.m.hasLife(c)).length;

  it('someone who is out and someone whose respawn is running watch in the same tick: the bot that waited has that respawn, nobody else', () => {
    const g = push('attack', 5);
    const pal = g.m.takeOverBot('pal', undefined, undefined, g.mode.attackers)!;
    kill(g.m, pal);
    g.mode.pool = 0;
    kill(g.m, g.me);
    g.step(2);
    expect([lives(g), g.mode.fallen]).toEqual([2, [g.me.slot]]);
    g.filler.spectate(g.me.slot, FILL);
    g.filler.spectate(pal.slot, FILL);
    g.step(2);
    expect(lives(g)).toBe(2);
    g.filler.rejoin(pal.slot, FILL);
    g.step(g.delay + 2);
    expect([lives(g), g.attackers().length, g.mode.fallen.length]).toEqual([2, 3, 1]);
  });

  it.each(['someone else joins', 'they are back at once, then someone else joins'])('no bots, a respawn is running as its player leaves, and in the same tick %s: one life', (how) => {
    const g = push('attack', 5, false);
    const pal = g.m.takeOverBot('pal', undefined, undefined, g.mode.attackers)!;
    kill(g.m, pal);
    g.mode.pool = 0;
    g.m.spectate(g.me.slot);
    g.step(2);
    expect(lives(g)).toBe(2);
    g.m.spectate(pal.slot);
    if (how.startsWith('they')) g.m.joinFromSpectating(pal.slot);
    g.m.joinFromSpectating(g.me.slot);
    if (!how.startsWith('they')) g.m.joinFromSpectating(pal.slot);
    g.step(g.delay + 2);
    expect([lives(g), g.up(), g.mode.fallen.length]).toEqual([2, 2, 1]);
  });

  it('a respawn paid for in one round is none in the next, the sides changed', () => {
    const g = push('defend', 10, false);
    kill(g.m, g.me);
    g.step(2);
    g.m.spectate(g.me.slot);
    (g.mode as unknown as { nextRound(): void }).nextRound();
    g.step(2);
    g.mode.pool = 0;
    const c = g.m.joinFromSpectating(g.me.slot)!;
    g.step(2 * g.delay);
    expect([c.faction, c.alive, g.mode.fallen]).toEqual([g.mode.attackers, false, [c.slot]]);
  });

  it('a team switch moves a bot that fights, not one that is out', () => {
    const g = push('defend', 0);
    const [out] = g.attackers();
    kill(g.m, out!);
    g.step(2);
    expect(g.m.switchTeam(g.me.slot)).toBe(true);
    kill(g.m, g.me);
    g.step(2 * g.delay + 5);
    expect([g.me.faction, g.me.alive, out!.faction, g.mode.fallen]).toEqual([g.mode.attackers, true, g.mode.attackers, [out!.slot]]);
    expect([g.attackers().length, g.up()]).toEqual([3, 2]);
  });

  it('a team switch to an empty pool: the bot set aside for it has fallen since, so another one goes', () => {
    const g = push('defend', 0);
    expect(g.m.switchTeam(g.me.slot)).toBe(true);
    kill(g.m, g.me);
    const aside = g.m.slots[(g.m as unknown as { teamMoves: Map<number, { bot: number }> }).teamMoves.get(g.me.slot)!.bot]!;
    kill(g.m, aside);
    g.step(5);
    expect(g.up()).toBe(2);
    g.step(2 * g.delay + 5);
    expect([g.me.faction, g.me.alive, aside.faction, g.mode.fallen]).toEqual([g.mode.attackers, true, g.mode.attackers, [aside.slot]]);
    expect([g.attackers().length, g.up()]).toEqual([3, 2]);
  });

  it.each(['no bot of theirs has a life', 'they have a player fewer, and no bot'])('a team switch to an empty pool is called off: %s', (why) => {
    const g = push('defend', 0);
    const bots = g.attackers();
    const pal = g.m.takeOverBot('pal', undefined, undefined, g.mode.attackers)!;
    const left = bots.filter((c) => g.m.slots[c.slot] === c);
    if (why.startsWith('no bot')) for (const c of left) kill(g.m, c);
    else {
      g.m.remove(left[0]!.slot);
      expect(g.m.takeOverBot('mate', undefined, undefined, g.mode.attackers)!.alive).toBe(true);
    }
    g.step(5);
    const up = g.up();
    expect(g.m.switchTeam(g.me.slot)).toBe(true);
    kill(g.m, g.me);
    const said = g.step(2 * g.delay + 5).flatMap((e) => (e.e === 'msg' && e.s === g.me.slot ? [e.text] : []));
    expect([g.me.faction === g.mode.attackers, g.me.alive, pal.alive, g.up()]).toEqual([false, true, true, up]);
    expect(said.at(-1)).toMatch(/^Switch called off: .+ has no reinforcements left$/);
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

describe('watching from before play began (Match setup, Spectate; the countdown)', () => {
  const early = (mode: 'core.tdm' | 'core.breakthrough') => {
    const m = new Match(mode === 'core.tdm' ? sidedMap(mode) : push('attack', 10).m.map, { ...DEFAULT_RULES[mode], teamSizes: [3, 3] }, 4, { startGate: true });
    const filler = new BotFiller(m);
    const me = filler.join('me', undefined, FILL)!;
    filler.spectate(me.slot, FILL);
    m.ready(me.slot);
    for (let i = 0; i < 30 * TICK_RATE && m.phase !== 'playing'; i++) m.step();
    expect(m.phase).toBe('playing');
    for (let i = 0; i < 5; i++) m.step();
    return { m, filler, slot: me.slot, pool: () => (m.mode as unknown as BreakthroughMode | null)?.pool };
  };

  it.each(['core.tdm', 'core.breakthrough'] as const)('%s: the first Join is a first join, at once and for nothing', (mode) => {
    const { m, filler, slot, pool } = early(mode);
    const was = pool();
    const c = filler.rejoin(slot, FILL)!;
    m.step();
    expect([c.alive, pool()]).toEqual([true, was]);
    // From then on they have played: watching and joining again is coming back.
    filler.spectate(slot, FILL);
    m.step();
    expect(filler.rejoin(slot, FILL)!.alive).toBe(false);
  });

  it('their link closes and they come back by their key: new to the match as well', () => {
    const { m, filler, slot } = early('core.tdm');
    filler.hold(slot, 'dropped', 'my key', FILL);
    m.step();
    expect(m.leaver(['my key'])).toBeUndefined();
    expect(filler.join('me', undefined, FILL, undefined, ['my key'])!.alive).toBe(true);
  });

  it('watching from the results on is no such thing: back before the next match, they have their score', () => {
    const { m, filler, slot } = early('core.tdm');
    Object.assign(filler.rejoin(slot, FILL)!, { kills: 6, deaths: 2 });
    m.endMatch();
    m.step();
    expect(m.phase).toBe('intermission');
    filler.spectate(slot, FILL);
    m.step();
    const c = filler.rejoin(slot, FILL)!;
    expect([c.kills, c.deaths]).toEqual([6, 2]);
  });
});

/**
 * Leaving play and coming back on another connection under the same key: the link of someone who watches closes, or the
 * place held for someone whose link closed runs out. Either way they come back as a spectator who joins again does.
 */
describe('coming back by key', () => {
  const KEY = 'pk:me';
  type Game = ReturnType<typeof game>;
  const join = (g: Pick<Game, 'filler'>, keys = [KEY], name = 'me') => g.filler.join(name, undefined, FILL, undefined, keys)!;
  /** Two ways to be gone from the match, down or standing as they were. */
  const ways = {
    'the link closes while they watch': (g: Pick<Game, 'filler' | 'step'>, slot: number, key: string | null = KEY) => {
      g.filler.spectate(slot, FILL);
      g.step(2);
      expect(g.filler.hold(slot, 'dropped', key, FILL)).toBe(false);
      g.step(2);
    },
    'the held place runs out': (g: Pick<Game, 'filler' | 'step'>, slot: number, key: string | null = KEY) => {
      g.filler.hold(slot, 'dropped', key, FILL, 0.05);
      g.step(4);
      g.filler.watch(FILL, new Set());
    },
  };
  type Way = keyof typeof ways;
  const both = Object.keys(ways) as Way[];
  const watched = (way: Way) => way === both[0];

  /** Zombies with its first wave on, "me" with 7 kills, whom nothing hurts, nor the others who are in it. */
  const wave = (): Game => {
    const g = game('core.zombies');
    for (const c of g.m.combatants()) c.invulnerable = true;
    while (g.m.zombies!.fought !== 1) g.step(1);
    g.me.kills = 7;
    return g;
  };
  /** The wave is beaten and the next begins. */
  const nextWave = (g: Game) => {
    const n = g.m.zombies!.wave + 1;
    while (g.m.zombies!.fought !== n) {
      for (const c of g.m.actors()) if (c.npc && c.alive) kill(g.m, c);
      g.step(1);
    }
  };
  const score = (c: Combatant) => [c.kills, c.deaths];

  it.each(both)('Zombies: fallen, and %s: they wait for the next wave, nobody else does', (way) => {
    const g = wave();
    kill(g.m, g.me);
    g.step(1);
    ways[way](g, g.slot);
    expect(g.up()).toBe(5);
    const c = join(g);
    g.step(2);
    expect([c.alive, g.team().length, g.up()]).toEqual([false, 6, 5]);
    // Again, as often as they like.
    ways[way](g, c.slot);
    const d = join(g);
    g.step(2);
    expect([d.alive, g.team().length, g.up()]).toEqual([false, 6, 5]);
    nextWave(g);
    expect([d.alive, g.up()]).toEqual([true, 6]);
  });

  it('their score: theirs again after watching, once; with the bot that has the place where that ran out', () => {
    const g = wave();
    kill(g.m, g.me);
    g.step(1);
    ways['the link closes while they watch'](g, g.slot);
    expect(score(join(g))).toEqual([7, 1]);
    expect(score(join(g))).toEqual([0, 0]);

    const h = wave();
    // (Someone else is down with a worse score: that bot makes room.)
    kill(h.m, h.me);
    kill(h.m, h.team().find((c) => c.kind === 'bot')!);
    h.step(1);
    ways['the held place runs out'](h, h.slot);
    // (As another character than that bot plays, who would make room first: sim/oneOfEach.ts.)
    const c = h.filler.join('me', 'core.knight', FILL, undefined, [KEY])!;
    expect([score(c), score(h.m.slots[h.slot]!), h.m.slots[h.slot]!.kind, h.up()]).toEqual([[0, 0], [7, 1], 'bot', 4]);
  });

  it.each(both)('Zombies: standing, or fallen in an earlier wave, and %s: they play at once', (way) => {
    const g = wave();
    ways[way](g, g.slot);
    expect([join(g).alive, g.up()]).toEqual([true, 6]);

    const h = wave();
    kill(h.m, h.me);
    h.step(1);
    ways[way](h, h.slot);
    nextWave(h);
    // (Somebody down in this wave, with the best score, isn't who makes room for them.)
    const bot = h.team().find((c) => c.kind === 'bot' && c.slot !== h.slot)!;
    bot.kills = 9;
    kill(h.m, bot);
    h.step(1);
    expect([join(h).alive, h.up(), h.m.slots[bot.slot]]).toEqual([true, 5, bot]);
  });

  it.each(both)('Zombies: a first join, and someone with no key, plays at once (%s)', (way) => {
    const g = wave();
    kill(g.m, g.me);
    g.step(1);
    ways[way](g, g.slot, null);
    const c = join(g, []);
    expect([c.alive, c.kills]).toEqual([true, 0]);
    expect(join(g, ['pk:new'], 'new').alive).toBe(true);
  });

  it('a place still held is taken back as it is, and leaves nothing behind', () => {
    const g = wave();
    kill(g.m, g.me);
    g.step(1);
    g.filler.hold(g.slot, 'dropped', KEY, FILL);
    g.step(5);
    expect(g.filler.reclaim(KEY, 'me')).toBe(g.me);
    g.step(5);
    expect([g.me.alive, score(g.me), g.up()]).toEqual([false, [7, 1], 5]);
    nextWave(g);
    expect([g.me.alive, g.me.kills]).toEqual([true, 7]);
    // (The same key on another connection: somebody new.)
    expect(score(join(g))).toEqual([0, 0]);
  });

  it.each(both)('a new match forgets them (%s)', (way) => {
    const g = game('core.tdm');
    g.me.kills = 7;
    kill(g.m, g.me);
    g.step(1);
    ways[way](g, g.slot);
    g.m.endMatch();
    g.step(1);
    g.m.restartMatch();
    // Someone is on their old side already: the rules send them to the other.
    const [x, c] = [join(g, [], 'x'), join(g)];
    expect([x.faction === c.faction, c.alive, score(c)]).toEqual([false, true, [0, 0]]);

    const h = wave();
    kill(h.m, h.me);
    h.step(1);
    ways[way](h, h.slot);
    h.m.endMatch();
    h.step(1);
    h.m.restartMatch();
    while (h.m.zombies!.fought !== 1) h.step(1);
    expect([join(h).alive, join(h).kills]).toEqual([true, 0]);
  });

  it('someone who only watched since the last match is new to this one', () => {
    const g = game('core.tdm');
    g.me.kills = 7;
    g.filler.spectate(g.slot, FILL);
    g.m.endMatch();
    g.step(1);
    g.m.restartMatch();
    g.step(1);
    g.filler.hold(g.slot, 'dropped', KEY, FILL);
    const [x, c] = [join(g, [], 'x'), join(g)];
    expect([x.faction === c.faction, c.alive, score(c)]).toEqual([false, true, [0, 0]]);
  });

  it.each(both)('Team Deathmatch: %s: back on their side, the respawn delay first', (way) => {
    const g = game('core.tdm');
    g.me.kills = 7;
    ways[way](g, g.slot);
    // Someone else has joined their side meanwhile: the rules would send the next to the other.
    g.m.takeOverBot('x', undefined, undefined, g.side);
    const c = join(g);
    g.step(5);
    expect([c.faction, c.alive, score(c), g.team().length]).toEqual([g.side, false, [watched(way) ? 7 : 0, 0], 3]);
    g.step(g.m.rules.respawnDelayTicks);
    expect([c.alive, c.deaths]).toEqual([true, 0]);
  });

  it.each((['core.elim', 'core.bomb', 'core.hostage'] as const).flatMap((mode) => both.map((way) => [mode, way] as const)))('%s: fallen in the round, and %s: out until the next, and their side loses nobody', (mode, way) => {
    const g = game(mode);
    // (The fallen have the best score of their side: no bot of it goes for having the worst.)
    g.me.kills = 7;
    kill(g.m, g.me);
    g.step(5);
    ways[way](g, g.slot);
    const c = join(g);
    g.step(5);
    expect([c.faction, c.alive, c.kills, g.team().length, g.up(), g.up(g.other)]).toEqual([g.side, false, watched(way) ? 7 : 0, 3, 2, 3]);
    for (const x of g.team(g.other)) kill(g.m, x);
    g.step(6 * TICK_RATE);
    expect([c.alive, g.up(), g.up(g.other)]).toEqual([true, 3, 3]);
  });

  it.each(both)('Breakthrough: %s: an attacker pays a reinforcement, and on an empty pool waits behind the fallen', (way) => {
    const g = push('attack', 10);
    ways[way](g, g.me.slot);
    const c = join(g);
    g.step(5);
    expect([c.faction, c.alive, g.mode.pool, g.attackers().length]).toEqual([g.mode.attackers, false, 9, 3]);
    g.step(g.delay);
    expect([c.alive, g.mode.pool]).toEqual([true, 9]);

    const h = push('attack', 0);
    const [x, y] = h.attackers().filter((o) => o !== h.me);
    kill(h.m, x!);
    kill(h.m, y!);
    h.step(5);
    ways[way](h, h.me.slot);
    const d = join(h);
    h.step(2 * h.delay);
    expect([d.alive, h.mode.fallen.at(-1), h.mode.fallen.length, h.attackers().length, h.up()]).toEqual([false, d.slot, 2, 3, 1]);
  });

  it.each([
    // [the fill as they begin to watch (null: they don't, their link just closes), the fill once they are gone, the reinforcements when they are back]
    ['nobody', FILL - 1, FILL - 1, 9],
    ['a bot that comes once they are gone', FILL - 1, FILL, 9],
    ['a bot that comes as they begin to watch', FILL, FILL, 8],
    ['the bot in the place held for them, which runs out', null, FILL, 8],
  ] as const)('Breakthrough: fallen, their respawn paid for (9 left), and the place goes to %s', (_who, fill, after, left) => {
    const g = push('attack', 10, false);
    kill(g.m, g.me);
    g.step(2);
    if (fill === null) ways['the held place runs out'](g, g.me.slot);
    else {
      g.filler.spectate(g.me.slot, fill);
      g.step(2);
      g.filler.hold(g.me.slot, 'dropped', KEY, fill);
      g.step(2);
      g.filler.rebalance(after);
    }
    g.step(2);
    expect([g.mode.pool, g.m.combatants().length]).toEqual([9, after]);
    const c = g.filler.join('me', undefined, after, undefined, [KEY])!;
    expect([c.alive, g.mode.pool]).toEqual([false, left]);
    g.step(g.delay);
    expect([c.alive, g.mode.pool]).toEqual([true, left]);
  });

  const POOLS = { 'Breakthrough, 10 reinforcements left': 10, 'Breakthrough, one left': 1, 'Breakthrough, none left': 0 };
  it.each((['core.zombies', 'core.horde', 'core.tdm', 'core.deathmatch', 'core.elim', ...(Object.keys(POOLS) as (keyof typeof POOLS)[])] as const).flatMap((mode) => [true, false].map((fell) => [mode, fell] as const)))('watching, by key as by Join game: %s (fallen before: %s)', (mode, fell) => {
    /** How they and both sides stand over the 4 s after they came back. */
    const back = (byKey: boolean) => {
      const bt = mode in POOLS ? push('attack', POOLS[mode as keyof typeof POOLS]) : null;
      const g = bt ?? (mode === 'core.zombies' ? wave() : game(mode as GameMode));
      if (mode === 'core.horde') while (g.m.zombies!.fought !== 1) g.step(1);
      // A bot beside them is down as they come back, the best of their side's bots.
      const bot = g.m.combatants().find((c) => c.kind === 'bot' && c.faction === g.me.faction)!;
      bot.kills = 5;
      g.me.kills = 7;
      if (fell) kill(g.m, g.me);
      g.step(5);
      // (With one left it paid for their return, and stays theirs: no bot comes for the place.)
      const fill = mode === 'Breakthrough, one left' ? FILL - 2 : FILL;
      g.filler.spectate(g.me.slot, fill);
      g.step(5);
      kill(g.m, bot);
      g.step(5);
      if (byKey) g.filler.hold(g.me.slot, 'dropped', KEY, fill);
      const c = byKey ? g.filler.join('me', undefined, fill, undefined, [KEY])! : g.filler.rejoin(g.me.slot, fill)!;
      return Array.from({ length: 8 }, () => {
        g.step(TICK_RATE / 2);
        const all = g.m.combatants();
        return [c.alive, c.faction, ...score(c), g.m.slots[bot.slot] === bot, bt?.mode.pool, bt?.mode.fallen.length, all.filter((o) => o.alive && o.faction === c.faction).length, all.filter((o) => o.alive).length, all.length];
      });
    };
    expect(back(true)).toEqual(back(false));
  });

  it('the latest 64 are remembered', () => {
    const g = game('core.tdm');
    const gone = (i: number) => g.m.keepLeaver(`pk:${i}`, g.slot);
    for (let i = 0; i < 64; i++) gone(i);
    gone(0);
    gone(64);
    expect([0, 1, 2, 64].map((i) => !!g.m.leaver([`pk:${i}`]))).toEqual([true, false, true, true]);
  });
});
