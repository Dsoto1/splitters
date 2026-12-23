import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, TICK_RATE, initPhysics, type Faction, type GameMode, type MapDocument, type MatchRules } from '../src/index.ts';
import { BotFiller, Match, initNavigation, type Combatant } from '../src/match.ts';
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
