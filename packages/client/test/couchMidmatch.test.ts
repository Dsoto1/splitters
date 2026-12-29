import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, DEFAULT_TEAMS, type Faction, type GameMode, type MapDocument, type ServerMessage } from '@tiletrigger/shared';
import type { Combatant, Match } from '../../shared/src/match.ts';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost } from '../src/game/matchHost.ts';

/**
 * Split screen in a running match (docs/SPLIT_SCREEN.md, "Any time"; COUCH-MIDMATCH step 1): a second player sits down in
 * a bot's place while the match plays, and leaves it to a fresh bot, on the host's side of it. In a mode with a flag, one
 * with a bomb and one with a life a round.
 */
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

function sidedMap(mode: GameMode): MapDocument {
  const rooms = ['a', 'm', 'b'].map((id, x) => ({ id: `room_${id}`, tile: 'core.room', x, y: 0, z: 0, rotation: 0 as const }));
  const map = makeMap(rooms, [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]]);
  map.metadata.supportedModes = [mode];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  type Entity = MapDocument['entities'][number];
  if (mode === 'core.bomb') map.entities.push({ id: 'site_a', kind: 'bombsite', position: [8, 0, 0], label: 'A', radius: 3 } as Entity);
  if (mode === 'core.ctf') map.entities.push({ id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: A.id } as Entity, { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: B.id } as Entity);
  return map;
}

const hosts: MatchHost[] = [];
afterEach(() => void hosts.splice(0).forEach((h) => h.stop()));

/** Three a side in play: player 1 and five bots. What follows runs between two of the host's ticks. */
async function playing(mode: GameMode) {
  const got: ServerMessage[] = [];
  const host = new MatchHost(sidedMap(mode), { name: 'One', botFill: 6, difficulty: 'normal', rules: { ...DEFAULT_RULES[mode], teamSizes: [3, 3] } }, { local: (m) => void got.push(m), send: () => undefined, close: () => undefined, guest: () => undefined, facts: () => undefined });
  hosts.push(host);
  let match!: Match;
  host.onMatch = (m) => (match = m as unknown as Match);
  await host.start();
  host.ready();
  // (And a few ticks in: a round's lives are fixed once it has run one.)
  let from = Infinity;
  for (const end = Date.now() + 20000; match.tick < from + 3; ) {
    if (match.phase === 'playing') from = Math.min(from, match.tick);
    if (Date.now() > end) throw new Error(`still ${match.phase}`);
    await new Promise((r) => setTimeout(r, 20));
  }
  const all = () => match.combatants();
  const one = all().find((c) => c.name === 'One')!;
  const sides = () => [A.id, B.id].map((id) => all().filter((c) => c.faction === id).length);
  const lives = () => [A.id, B.id].map((id) => all().filter((c) => c.faction === id && match.hasLife(c)).length);
  const seat = () => got.filter((m): m is Extract<ServerMessage, { t: 'seat' }> => m.t === 'seat').pop()!;
  const second = () => all().find((c) => c.name === 'Two');
  /** The bot that the next one to sit down takes the place of: every other bot of their side has done better. */
  const next = (pick: Combatant) => all().filter((c) => c.kind === 'bot' && c.faction === one.faction && c !== pick).forEach((c) => (c.kills += 5));
  const bots = () => all().filter((c) => c.kind === 'bot' && c.faction === one.faction);
  return { host, match, one, all, sides, lives, seat, second, next, bots };
}

const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');

describe('a second player sits down in a running match, and leaves it', () => {
  it('Capture the Flag: the flag that bot carried lies where it stood; the leaver drops theirs too', async () => {
    const { host, match, one, sides, seat, second, next, bots, all } = await playing('core.ctf');
    const flags = () => (match as unknown as { mode: { flags: { carrier: number | null; team: string }[]; take?(f: unknown, c: Combatant): void } }).mode.flags;
    const theirs = flags().find((f) => f.team !== one.faction)!;
    const bot = bots()[0]!;
    next(bot);
    theirs.carrier = bot.slot;
    Object.assign(theirs, { state: 1 });
    one.kills = 4;
    one.streak = 3;
    host.seatJoin(1, 'Two');
    expect(seat().slot).toBe(second()!.slot);
    expect(second()!.faction).toBe(one.faction);
    expect(all()).not.toContain(bot);
    expect(theirs.carrier).toBeNull();
    expect(sides()).toEqual([3, 3]);
    const two = second()!;
    expect([two.kills, two.deaths, two.streak ?? 0]).toEqual([0, 0, 0]);
    theirs.carrier = two.slot;
    Object.assign(theirs, { state: 1 });
    two.kills = 2;
    two.streak = 2;
    host.seatLeave(1);
    expect(theirs.carrier).toBeNull();
    expect(second()).toBeUndefined();
    expect(sides()).toEqual([3, 3]);
    // The place is a fresh bot's: nothing of the one who left is on it. Player 1 keeps what is theirs.
    const fresh = all().find((c) => c.slot === two.slot)!;
    expect([fresh.kind, fresh.kills, fresh.streak ?? 0]).toEqual(['bot', 0, 0]);
    expect([one.kills, one.streak, match.slots[one.slot] === one]).toEqual([4, 3, true]);
    expect(seat()).toMatchObject({ i: 1, slot: null });
  });

  it("an EMP on the bot whose place it was, or on the one who leaves, jams nobody who sits down or stays (the EMP's display: empOut.ts)", async () => {
    const { host, match, one, seat, second, next, bots, all } = await playing('core.tdm');
    const bot = bots()[0]!;
    next(bot);
    const eu = (c: Combatant) => match.privateState(c.slot)!.eu;
    const jam = (c: Combatant) => ((c as unknown as { emp?: number }).emp = match.tick + 180);
    jam(bot);
    host.seatJoin(1, 'Two');
    const two = second()!;
    expect(two.slot).toBe(seat().slot);
    expect([eu(two), eu(one)]).toEqual([undefined, undefined]);
    // Player 1's own goes on through a neighbour coming and going, and is theirs alone.
    const until = jam(one);
    expect([eu(two), eu(one)]).toEqual([undefined, until]);
    jam(two);
    host.seatLeave(1);
    expect(eu(one)).toBe(until);
    expect((all().find((c) => c.slot === two.slot) as unknown as { emp?: number }).emp).toBeUndefined();
    host.seatJoin(1, 'Two');
    expect(eu(second()!)).toBeUndefined();
  });

  it('Bomb: the bomb that bot had lies on the ground for the others, and so does the leaver\'s', async () => {
    const { host, match, one, sides, lives, second, next, bots } = await playing('core.bomb');
    const mode = (match as unknown as { mode: { carrier: number | null } }).mode;
    const bot = bots()[0]!;
    next(bot);
    mode.carrier = bot.slot;
    const before = lives();
    host.seatJoin(1, 'Two');
    expect(mode.carrier).toBeNull();
    expect([sides(), second()!.faction]).toEqual([[3, 3], one.faction]);
    expect(lives()).toEqual(before);
    mode.carrier = second()!.slot;
    host.seatLeave(1);
    expect(mode.carrier).toBeNull();
    expect(sides()).toEqual([3, 3]);
    expect(lives()).toEqual(before);
  });

  it('Elimination in the middle of a round: joining and leaving give a side no life; the place of a bot that is out waits for the next round', async () => {
    const { host, match, one, sides, lives, second, bots, next } = await playing('core.elim');
    const [out, up] = bots();
    // A bot that stands gives its life to the one who sits down.
    next(up!);
    const before = lives();
    host.seatJoin(1, 'Two');
    expect(match.hasLife(second()!)).toBe(true);
    expect([lives(), sides()]).toEqual([before, [3, 3]]);
    // They leave: the bot in their place has the life they had.
    host.seatLeave(1);
    expect([lives(), sides()]).toEqual([before, [3, 3]]);
    // One that is out: they sit the round out as it did.
    kill(match, out!);
    const less = lives();
    bots().forEach((c) => (c.kills = c === out ? 0 : 9));
    host.seatJoin(1, 'Two');
    expect(match.hasLife(second()!)).toBe(false);
    expect([lives(), sides()]).toEqual([less, [3, 3]]);
    host.seatLeave(1);
    expect([lives(), sides()]).toEqual([less, [3, 3]]);
    expect(match.slots[one.slot]).toBe(one);
  });
});
