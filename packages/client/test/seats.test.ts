import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, MAP_FORMAT_VERSION, PROTOCOL_VERSION, type PlayerInput, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { couchTeams, setCouchSeats, setCouchSide } from '../src/couchSeats.ts';
import { LocalTransport } from '../src/game/localTransport.ts';
import { MatchHost, type MatchHostSink } from '../src/game/matchHost.ts';

// Split screen (docs/SPLIT_SCREEN.md, step 2): a screen's other players are players of the match, fed by one page.
beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
};

const until = async (cond: () => boolean, ms = 15000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

const open: LocalTransport[] = [];
const hosts: MatchHost[] = [];
afterEach(() => {
  open.splice(0).forEach((t) => t.close());
  hosts.splice(0).forEach((h) => h.stop());
  setCouchSeats(1);
});

const play = async (botFill: number, teamSize = 2) => {
  const t = new LocalTransport(yard(), { name: 'One', botFill, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [teamSize, teamSize] } });
  open.push(t);
  const got: ServerMessage[] = [];
  t.start((m) => got.push(m), () => undefined);
  await until(() => got.some((m) => m.t === 'welcome'));
  const welcome = got.find((m) => m.t === 'welcome') as Extract<ServerMessage, { t: 'welcome' }>;
  return { t, got, welcome };
};

type Of<T extends ServerMessage['t']> = Extract<ServerMessage, { t: T }>;
const last = <T extends ServerMessage['t']>(got: ServerMessage[], t: T): Of<T> | undefined => got.filter((m): m is Of<T> => m.t === t).pop();
const idle = (seq: number): PlayerInput => ({ seq, moveX: 0, moveY: 0, yaw: 0, pitch: 0, buttons: 0 }) as unknown as PlayerInput;

describe('seats: more players on one screen', () => {
  it('a second seat takes a bot\'s place on the first player\'s team, and gets its own acks and state', async () => {
    const { t, got, welcome } = await play(4);
    t.addSeat!(1, '  Two  ');
    await until(() => got.some((m) => m.t === 'seat'));
    const seat = last(got, 'seat')!;
    expect(seat.i).toBe(1);
    expect(seat.slot).not.toBeNull();
    expect(seat.slot).not.toBe(welcome.slot);
    expect(got.some((m) => m.t === 'notice' && m.text === 'Two joined the game')).toBe(true);
    t.sendReady();
    await until(() => !!last(got, 'seats')?.s[0]?.me);
    const s = last(got, 'seats')!.s[0]!;
    expect(s).toMatchObject({ i: 1, slot: seat.slot });
    // Its inputs are its own: seat 0's ack does not move with them.
    t.sendInputs([idle(41), idle(42)], 1);
    await until(() => last(got, 'seats')!.s[0]!.ack === 42);
    // Asking again is answered with the same place.
    const before = got.length;
    t.addSeat!(1, 'Two');
    await until(() => got.slice(before).some((m) => m.t === 'seat'));
    expect(got.slice(before).find((m) => m.t === 'seat')).toEqual({ t: 'seat', i: 1, slot: seat.slot });
  });

  it('a seat that leaves gives its place back, and its part of the snapshot stops', async () => {
    const { t, got } = await play(4);
    t.addSeat!(1, 'Two');
    await until(() => got.some((m) => m.t === 'seat'));
    t.dropSeat!(1);
    await until(() => last(got, 'seat')!.slot === null);
    expect(got.some((m) => m.t === 'notice' && m.text === 'Two left the game')).toBe(true);
    const n = got.filter((m) => m.t === 'seats').length;
    await new Promise((r) => setTimeout(r, 120));
    expect(got.filter((m) => m.t === 'seats').length).toBe(n);
  });

  it('refuses a seat that does not exist', async () => {
    const { t, got } = await play(4);
    t.addSeat!(4, 'Five');
    t.addSeat!(0, 'Zero');
    await until(() => got.filter((m) => m.t === 'seat').length === 2);
    expect(got.filter((m) => m.t === 'seat').every((m) => m.t === 'seat' && m.slot === null && m.reason === 'No such seat')).toBe(true);
  });
});

/**
 * A hosted match after a change of map: the friends' pages are back before the host's own page has built the map and asks
 * for its other players. Two friends of the host's party stood with it against its own second player, three against one
 * (23 December 2026, PARTY-ONE-SIDE's look in real pages).
 */
describe('seats: a screen sits down together before its friends come back', () => {
  type Fighter = { name: string; kind: string; faction: string | null; slot: number };
  const travelled = async (o: { friends: string[]; size: number; botFill?: number; cap?: number }) => {
    const map = yard();
    if (o.cap) map.metadata.playerCaps = { 'core.tdm': { recommended: o.cap, max: o.cap } };
    const local: ServerMessage[] = [];
    const sent = new Map<number, ServerMessage[]>();
    const sink: MatchHostSink = {
      local: (m) => void local.push(m),
      send: (id, text) => void (sent.get(id) ?? sent.set(id, []).get(id)!).push(JSON.parse(text) as ServerMessage),
      close: () => undefined,
      guest: () => undefined,
      facts: () => undefined,
    };
    const host = new MatchHost(map, { name: 'One', party: 'crew1234', botFill: o.botFill ?? 0, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [o.size, o.size] }, seats: [{ i: 1, name: 'Two' }] }, sink);
    hosts.push(host);
    let match!: { combatants(): Fighter[]; roster(): { name: string; op?: Record<string, string> }[] };
    host.onMatch = (m) => (match = m as unknown as typeof match);
    const started = host.start();
    o.friends.forEach((name, k) => {
      host.open(k + 1);
      host.message(k + 1, JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name, party: 'crew1234' }));
    });
    await started;
    const early = last(local, 'seat')?.slot;
    // The page has built the map: it asks for its other player, with their sights (session.ts sitCouch).
    host.seatJoin(1, 'Two', undefined, { 'core.rifle': 'holo' });
    const side = (name: string) => match.combatants().find((c) => c.name === name)?.faction;
    const refused = o.friends.filter((_, k) => sent.get(k + 1)?.some((m) => m.t === 'reject'));
    return { match, local, early, side, refused };
  };

  it('without bots: two at the host\'s screen against the two friends', async () => {
    const { match, side } = await travelled({ friends: ['Ann', 'Bo'], size: 4 });
    expect(match.combatants().length).toBe(4);
    expect(side('Two')).toBe(side('One'));
    expect(side('Ann')).toBe(side('Bo'));
    expect(side('Ann')).not.toBe(side('One'));
  });

  it('in a small match with bots the friend doesn\'t take the place beside the first player', async () => {
    const { match, side } = await travelled({ friends: ['Ann'], size: 2, botFill: 4 });
    expect(match.combatants().filter((c) => c.kind === 'human').map((c) => c.name).sort()).toEqual(['Ann', 'One', 'Two']);
    expect(side('Two')).toBe(side('One'));
    expect(side('Ann')).not.toBe(side('One'));
  });

  it('on a map for four, the third friend stays out, not the second player at the host\'s screen', async () => {
    const { side, refused } = await travelled({ friends: ['Ann', 'Bo', 'Cy'], size: 2, cap: 4 });
    expect(side('Two')).toBe(side('One'));
    expect(refused).toEqual(['Cy']);
  });

  it('the page asks for the same place later and brings their sights', async () => {
    const { match, local, early } = await travelled({ friends: [], size: 2, botFill: 4 });
    expect(early).toEqual(expect.any(Number));
    expect(last(local, 'seat')).toEqual({ t: 'seat', i: 1, slot: early });
    expect(match.roster().filter((p) => p.name === 'Two')).toEqual([expect.objectContaining({ op: { 'core.rifle': 'holo' } })]);
    expect(last(local, 'roster')!.players.find((p) => p.name === 'Two')).toMatchObject({ op: { 'core.rifle': 'holo' } });
  });

  it('a page with two players says so as its match starts', async () => {
    setCouchSeats(2);
    const { got, welcome } = await play(4);
    await until(() => got.some((m) => m.t === 'roster' && m.players.some((p) => p.name === 'Player 2')));
    const players = last(got, 'roster')!.players;
    const team = (slot: number) => players.find((p) => p.slot === slot)?.team;
    expect(team(players.find((p) => p.name === 'Player 2')!.slot)).toBe(team(welcome.slot));
  });
});

/**
 * The players of one screen start on one team whatever the setup says about player 1's (the owner, 10 December 2026: "On
 * one team by default"). With bots in every place, "Your team" on the second team or Random set the others against
 * player 1 (24 December 2026).
 */
describe('seats: one screen starts on one team, whichever that is', () => {
  /** Every player's side, player 1 first, then a friend's who came by player 1's link: 0 the first team, 1 the second. */
  const sides = async (o: { assign?: 'fixed' | 'random'; hostTeam?: number; size: number; bots: number; players: number; friend?: boolean; split?: readonly number[] }) => {
    const sent: ServerMessage[] = [];
    const sink: MatchHostSink = { local: () => undefined, send: (_, text) => void sent.push(JSON.parse(text) as ServerMessage), close: () => undefined, guest: () => undefined, facts: () => undefined };
    const rules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [o.size, o.size], ...(o.assign ? { teamAssign: o.assign } : {}), ...(o.hostTeam !== undefined ? { hostTeam: o.hostTeam } : {}) };
    const seats = Array.from({ length: o.players - 1 }, (_, k) => ({ i: k + 1, name: `P${k + 2}`, side: o.split?.[k] ?? 0 }));
    const host = new MatchHost(yard(), { name: 'P1', party: 'crew1234', botFill: o.bots, difficulty: 'normal', rules, seats }, sink);
    hosts.push(host);
    let match!: { combatants(): { name: string; kind: string; faction: string | null }[]; teams: { id: string }[] };
    host.onMatch = (m) => (match = m as unknown as typeof match);
    await host.start();
    if (o.friend) {
      host.open(1);
      host.message(1, JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Zed', party: 'crew1234' }));
    }
    const people = match.combatants().filter((c) => c.kind === 'human').sort((a, b) => a.name.localeCompare(b.name));
    host.stop();
    return people.map((c) => match.teams.findIndex((t) => t.id === c.faction)).join('');
  };

  it.each([
    ['Balanced', {}, '0'],
    ['Fixed, the first team', { assign: 'fixed', hostTeam: 0 }, '0'],
    ['Fixed, the second team', { assign: 'fixed', hostTeam: 1 }, '1'],
  ] as const)('%s: two, three and four players stand together, with bots and without', async (_, rule, team) => {
    for (const players of [2, 3, 4]) for (const bots of [8, 0]) expect(await sides({ ...rule, size: 4, bots, players }), `${players} players, ${bots} bots`).toBe(team.repeat(players));
  });

  it('Random: wherever player 1 lands, the others are there too', async () => {
    const parted: string[] = [];
    for (const players of [2, 4]) for (let k = 0; k < 12; k++) {
      const s = await sides({ assign: 'random', size: 4, bots: 8, players });
      if (s !== s[0]!.repeat(players)) parted.push(s);
    }
    expect(parted).toEqual([]);
  });

  it('a side without room: the rest go to the other one', async () => {
    for (const rule of [{}, { assign: 'fixed', hostTeam: 0 }, { assign: 'fixed', hostTeam: 1 }, { assign: 'random' }] as const) {
      expect(['01', '10'], JSON.stringify(rule)).toContain(await sides({ ...rule, size: 1, bots: 2, players: 2 }));
      const four = await sides({ ...rule, size: 2, bots: 4, players: 4 });
      expect(four.split('').sort().join(''), JSON.stringify(rule)).toBe('0011');
      expect(four[1], `player 2 beside player 1: ${four}`).toBe(four[0]);
    }
  });

  // COUCH-SIDES (the owner, 10 December 2026: "player 1 can split it up in setup"): the setup's choice, counted from player 1's side.
  it('split up in the setup: each on the side chosen, whatever says which is player 1\'s', async () => {
    for (const [rule, first] of [[{}, '0'], [{ assign: 'fixed', hostTeam: 1 }, '1'], [{ assign: 'random' }, null]] as const) for (const bots of [8, 0]) {
      const at = `${JSON.stringify(rule)}, ${bots} bots`;
      const two = await sides({ ...rule, size: 4, bots, players: 2, split: [1] });
      expect(two[1], at).not.toBe(two[0]);
      const four = await sides({ ...rule, size: 4, bots, players: 4, split: [0, 1, 1] });
      expect(four, at).toBe(four[0] === '0' ? '0011' : '1100');
      if (first) expect([two[0], four[0]], at).toEqual([first, first]);
    }
  });

  it('split up on small teams: the side chosen while it has room, as the setup shows it', async () => {
    expect(await sides({ size: 2, bots: 4, players: 4, split: [1, 0, 1] })).toBe('0101');
    expect(await sides({ size: 2, bots: 4, players: 4, split: [1, 1, 1] })).toBe('0110');
    setCouchSeats(4);
    [1, 1, 1].forEach((on, k) => setCouchSide(k + 1, on));
    expect(couchTeams(4, [2, 2], 0).join('')).toBe('0110');
  });

  it('split up, with a friend by link: the friend doesn\'t move them', async () => {
    const s = await sides({ size: 4, bots: 8, players: 2, split: [1], friend: true });
    expect(s.slice(0, 2)).toBe('01');
  });

  it('a page hands the choice on as its match starts, and again on the next map', async () => {
    setCouchSeats(2);
    setCouchSide(1, 1);
    for (const _ of ['the first map', 'the next']) {
      const { got, welcome } = await play(4);
      await until(() => got.some((m) => m.t === 'roster' && m.players.some((p) => p.name === 'Player 2')));
      const players = last(got, 'roster')!.players;
      expect(players.find((p) => p.name === 'Player 2')!.team).not.toBe(players.find((p) => p.slot === welcome.slot)!.team);
      expect(players.length).toBe(4);
    }
  });

  it('a friend by link stands where the setup puts them, as before', async () => {
    // Balanced: with their party. Fixed: only the first person's team is fixed; the friend goes where the team rule sends them.
    expect(await sides({ size: 4, bots: 8, players: 2, friend: true })).toBe('000');
    expect(await sides({ assign: 'fixed', hostTeam: 1, size: 4, bots: 8, players: 1, friend: true })).toBe('10');
  });
});
