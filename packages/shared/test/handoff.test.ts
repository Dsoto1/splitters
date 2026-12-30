import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, FORT_MAX_PIECES, HANDOFF_FOLLOW_SECONDS, HANDOFF_HOLD_SECONDS, HANDOFF_JOIN_SECONDS, JET, MAX_CHECKPOINT_CHARS, TICK_RATE, agedCheckpoint, getWeapon, handoffKey, initPhysics, keepJoining, parseCheckpoint, parseClientMessage, weaponCode, type JoinTry, type MatchCheckpoint } from '../src/index.ts';
import { AWAY, BotFiller, HostControl, Match, initNavigation, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const yard = () => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  return makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
};

/** A team match the old host ran: the host, two friends (Ann, Bo) and bots, with scores and a clock running. */
function hostMatch(party?: string) {
  const match = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3], timeLimitSeconds: 600 }, 5);
  const bots = new BotFiller(match);
  const host = bots.join('Hosty', undefined, 6, party)!;
  const ann = bots.join('Ann', undefined, 6, party)!;
  const bo = bots.join('Bo', undefined, 6)!;
  const control = new HostControl(match, bots, 6);
  for (let i = 0; i < 40; i++) match.step();
  ann.kills = 7;
  ann.deaths = 2;
  bo.kills = 3;
  host.kills = 5;
  const keys = new Map([
    [host.slot, 'pk:p_hostkey123'],
    [ann.slot, 'pk:p_annkey1234'],
    [bo.slot, 'sub:bo-account'],
  ]);
  const players = match.checkpointPlayers((c) => (keys.has(c.slot) ? handoffKey(keys.get(c.slot)!) : null), ann.slot);
  const cp: MatchCheckpoint = { v: 1, map: match.map.metadata.id, rules: match.rules, phase: match.phase, timeLeft: match.timeLeftSeconds(), fill: control.fill, skill: bots.skill.id, players, banned: [handoffKey('pk:p_banned1234')], listing: { name: 'Friday' } };
  return { match, host, ann, bo, cp };
}

describe('host handoff checkpoints', () => {
  it('keys are hashed (never the key itself), stable, and hashed once only', () => {
    const k = handoffKey('pk:p_annkey1234');
    expect(k).toMatch(/^h:[0-9a-f]{32}$/);
    expect(k).not.toContain('annkey');
    expect(handoffKey('pk:p_annkey1234')).toBe(k);
    expect(handoffKey(k)).toBe(k);
    expect(handoffKey('pk:p_other12345')).not.toBe(k);
  });

  it('encode → decode keeps the match as it stood', () => {
    const { cp, ann } = hostMatch();
    const back = parseCheckpoint(JSON.stringify(cp));
    expect(back).toEqual(JSON.parse(JSON.stringify(cp)));
    expect(back!.players).toHaveLength(6);
    const a = back!.players.find((p) => p.name === 'Ann')!;
    expect(a).toMatchObject({ kind: 'human', succ: 1, k: 7, d: 2, team: ann.faction, alive: true });
    expect(a.p).toHaveLength(3);
    expect(a.w!.length).toBeGreaterThan(0);
    expect(back!.players.filter((p) => p.kind === 'bot').every((p) => !p.key)).toBe(true);
    // The checkpoint's JSON carries no player's key, only their hashes.
    expect(JSON.stringify(cp)).not.toMatch(/p_annkey|bo-account|p_hostkey/);
  });

  it('refuses or bounds what is off', () => {
    const { cp } = hostMatch();
    expect(parseCheckpoint('{')).toBeNull();
    expect(parseCheckpoint({ ...cp, v: 2 })).toBeNull();
    expect(parseCheckpoint({ ...cp, rules: { ...cp.rules, mode: 'core.nonsense' } })).toBeNull();
    expect(parseCheckpoint({ ...cp, players: new Array(200).fill(cp.players[0]) })).toBeNull();
    expect(parseCheckpoint('x'.repeat(MAX_CHECKPOINT_CHARS + 1))).toBeNull();
    const odd = parseCheckpoint({ ...cp, players: [{ ...cp.players[0], name: 'A\u0000b', k: 1e12, hp: -5, key: 'pk:raw', w: [['core.pistol', 1e9, 5], 'junk'] }], banned: ['pk:raw', handoffKey('x')], listing: { name: 'L', id: 'abc123', secret: 'deadbeef' } })!;
    expect(odd.players[0]).toMatchObject({ name: 'Ab', k: 100_000, hp: 0 });
    expect(odd.players[0]!.key).toBeUndefined();
    expect(odd.players[0]!.w).toEqual([['core.pistol', 10_000, 5]]);
    expect(odd.banned).toEqual([handoffKey('x')]);
    // Only the listing's name: never its ID or secret (the successor can't touch the host's listing).
    expect(odd.listing).toEqual({ name: 'L' });
    // How long a place is still kept: a person's with a key, two minutes at most.
    const ann = cp.players.find((p) => p.name === 'Ann')!;
    const hold = (o: object) => parseCheckpoint({ ...cp, players: [{ ...ann, ...o }] })!.players[0]!.hold;
    expect([{}, { hold: 32 }, { hold: 0 }, { hold: -5 }, { hold: 1e9 }, { hold: 'long' }, { hold: 32, kind: 'bot' }, { hold: 32, key: 'pk:raw' }].map(hold)).toEqual([undefined, 32, 0, 0, 120, undefined, undefined, undefined]);
  });

  it('`age` seconds later the clocks have moved on: the match\'s, an open vote\'s, and the time of whoever was gone already', () => {
    const { cp } = hostMatch();
    const key = handoffKey('pk:p_annkey1234');
    const players = cp.players.map((p, i) => (i < 2 ? { ...p, hold: [32, 5][i]! } : p));
    const lf = [{ key, due: 1 as const, g: 20 }, { key: handoffKey('pk:p_other12345'), k: 2 }];
    const sent: MatchCheckpoint = { ...cp, timeLeft: 100, players, lf, vote: { o: [], votes: [], left: 12 } };
    const later = agedCheckpoint(sent, 8.4);
    expect([later.timeLeft, later.vote!.left, later.players.map((p) => p.hold), later.lf!.map((l) => l.g)]).toEqual([92, 4, [24, 0, undefined, undefined, undefined, undefined], [28, undefined]]);
    // An untimed match stays untimed, one just before its end plays its last second, and a closed vote keeps its winner.
    expect([agedCheckpoint({ ...sent, timeLeft: 0 }, 8).timeLeft, agedCheckpoint({ ...sent, timeLeft: 5 }, 8).timeLeft, agedCheckpoint({ ...sent, vote: { ...sent.vote!, w: 1 } }, 8).vote!.left]).toEqual([0, 1, 12]);
    // (The record itself is left as it was.)
    expect(sent.players[0]!.hold).toBe(32);
  });

  it("who is out in Breakthrough (`bt.fp`): places among the players, in order; anything else is left out, the rest of `bt` kept", () => {
    const { cp } = hostMatch();
    const bt = { r: 1, s: 1, p: 0, o: 0, c: 40, res: [['core_embers', 1, 60]], ob: [[2, 1000, 0], [1, 250, 0]] };
    // (As the page reads it: out of the message, already parsed.)
    const read = (more: object) => parseCheckpoint(JSON.parse(JSON.stringify({ ...cp, bt: { ...bt, ...more } })))!.bt;
    expect(cp.players).toHaveLength(6);
    for (const fp of [[0], [4, 0, 5], [5, 4, 3, 2, 1, 0]]) expect(read({ fp })).toEqual({ ...bt, fp });
    const six = [0, 1, 2, 3, 4, 5];
    for (const fp of [[], [6], [-1], [0.5], ['0'], [null], [[0]], [2, 1, 2], [0, 6], [1e300], [...six, 0], [...six, 6], new Array(50_000).fill(0), 'out', 3, true, null, { 0: 1, length: 1 }]) expect(read({ fp })).toEqual(bt);
    // The old host's own slots (`f`) say nothing here.
    expect(read({ f: [0, 1] })).toEqual(bt);
  });

  it('the wave of Zombies and Horde (`zo`), and the clock as it was sent (`c`): whole numbers in range; anything else is left out alone', () => {
    const { cp } = hostMatch();
    const read = (more: object) => parseCheckpoint(JSON.parse(JSON.stringify({ ...cp, ...more })))!;
    for (const zo of [[0, 0, 0, 8], [0, 12, 0, 8], [9, 12, 7, 0], [9, 9, 0, 4], [9, 9, 0, 0]]) expect(read({ zo, c: 40 })).toEqual({ ...read({}), zo, c: 40 });
    for (const zo of [[9, 12, 7], [9, 12, 7, 0, 1], [-1, 0, 0, 8], [1.5, 2, 3, 0], ['9', 12, 7, 0], [null, 12, 7, 0], [1e9, 1e9, 7, 0], [9, 12, 1e12, 0], [9, 12, 0, 1e9], [0, 0, 7, 0], [], 'nine', 9, null, { 0: 9 }]) expect(read({ zo })).toEqual(read({}));
    for (const c of [-1, 1.5, '40', 1e12, null, [40]]) expect(read({ c })).toEqual(read({}));
  });

  it("King of the Hill's hill (`kh`): one of the map's, with its seconds; anything else is left out alone", () => {
    const { cp } = hostMatch();
    const read = (more: object) => parseCheckpoint(JSON.parse(JSON.stringify({ ...cp, ...more })))!;
    for (const kh of [[0, 60, 1], [2, 0, 3], [1, 300, 2]]) expect(read({ kh })).toEqual({ ...read({}), kh });
    for (const kh of [[1, 20], [1, 20, 3, 0], [3, 20, 3], [-1, 20, 3], [0.5, 20, 3], ['1', 20, 3], [1, null, 3], [1, 1e9, 3], [1e6, 20, 1e7], [0, 20, 0], [], 'one', 1, null, { 0: 1 }]) expect(read({ kh })).toEqual(read({}));
  });

  it("a round mode's round (`rn`): a whole number from 1; anything else is left out alone", () => {
    const { cp } = hostMatch();
    const read = (more: object) => parseCheckpoint(JSON.parse(JSON.stringify({ ...cp, ...more })))!;
    for (const rn of [1, 3, 250]) expect(read({ rn })).toEqual({ ...read({}), rn });
    for (const rn of [0, -1, 1.5, '3', 1e9, null, [3], { round: 3 }]) expect(read({ rn })).toEqual(read({}));
  });

  it("Fort Wars' phase, cycle and forts (`fw`): each piece in a place of its own, with the health it can have; anything else is left out alone", () => {
    const { cp } = hostMatch();
    const read = (more: object) => parseCheckpoint(JSON.parse(JSON.stringify({ ...cp, ...more })))!;
    const wall = [2, 0, 14.25, 0, -2, 1];
    const fw = { p: 1, n: 2, s: 40, b: [wall, [0, 1, -3.5, 2.03, 6.5, 0, 12.34]] };
    const most = Array.from({ length: 2 * FORT_MAX_PIECES }, (_, i) => [1, i % 2, i, 0, 0, 0]);
    for (const good of [fw, { ...fw, ot: 1 }, { p: 0, n: 1, s: 150, b: [] }, { ...fw, b: most }]) expect(read({ fw: good })).toEqual({ ...read({}), fw: good });
    // (There is no overtime while they build.)
    expect(read({ fw: { ...fw, p: 0, ot: 1 } }).fw).toEqual({ ...fw, p: 0 });
    const beside = (piece: unknown) => ({ ...fw, b: [wall, piece] });
    const off = [
      ...['build', 1, null, [], {}, { ...fw, p: 2 }, { ...fw, p: '1' }, { ...fw, n: 0 }, { ...fw, n: 1.5 }, { ...fw, n: 1e9 }, { ...fw, s: -1 }, { ...fw, s: 1e9 }, { ...fw, s: null }, { ...fw, b: null }, { ...fw, b: { 0: wall } }],
      ...[null, 3, [], [0, 1, 1, 1, 1], [0, 1, 1, 1, 1, 0, 9, 9], [8, 1, 1, 1, 1, 0], [-1, 1, 1, 1, 1, 0], ['0', 1, 1, 1, 1, 0], [0, 2, 1, 1, 1, 0], [0, 1, null, 1, 1, 0], [0, 1, 1e9, 1, 1, 0], [0, 1, 1, '1', 1, 0], [0, 1, 1, 1, 1, 4]].map(beside),
      ...[0, -5, 161, '12', null].map((health) => beside([0, 1, 1, 1, 1, 0, health])),
      // One place for two pieces; more than both sides can have.
      beside([0, 0, ...wall.slice(2)]),
      { ...fw, b: [...most, wall] },
    ];
    for (const bad of off) expect(read({ fw: bad }), JSON.stringify(bad)?.slice(0, 80)).toEqual(read({}));
  });

  it('who left play and may be back (`lf`): nobody twice, 64 at most, one successor, whole numbers; anything else is left out alone', () => {
    const { cp } = hostMatch();
    const read = (more: object) => parseCheckpoint(JSON.parse(JSON.stringify({ ...cp, ...more })))!;
    const key = (i: number) => handoffKey(`pk:${i}`);
    const all = { key: key(0), succ: 1, team: 'embers', out: 1, due: 1, g: 30, k: 7, d: 2, x: 1, o: 3, a: 4 };
    const many = Array.from({ length: 64 }, (_, i) => ({ key: key(i), k: 1 }));
    for (const lf of [[all], [{ key: key(1), out: 1 }, all, { key: key(2), due: 1 }], many]) expect(read({ lf })).toEqual({ ...read({}), lf });
    // (What a newer host may add is passed over.)
    expect(read({ lf: [{ ...all, name: 'Ann', w: 3 }] }).lf).toEqual([all]);
    const beside = (o: unknown) => [{ key: key(1), k: 7 }, o];
    const off = [
      ...['all', 1, null, [], {}, { 0: all }],
      ...[null, 3, 'Ann', [], {}, [key(2), 1, 7]].map(beside),
      ...['pk:p_annkey1234', key(2).slice(0, 20), 'h:no such key', 7, null].map((k) => beside({ key: k, k: 1 })),
      ...[{ team: null }, { team: '' }, { team: 1 }, { team: 'a team' }, { out: 0 }, { out: true }, { out: 9 }, { due: 'yes' }, { succ: 2 }].map((o) => beside({ key: key(2), ...o })),
      ...['g', 'k', 'd', 'x', 'o', 'a'].flatMap((f) => [-1, 1.5, '7', 1e9, null, [7]].map((n) => beside({ key: key(2), [f]: n }))),
      beside({ key: key(1), d: 1 }),
      [{ key: key(1), succ: 1 }, all],
      [...many, { key: key(64), k: 1 }],
    ];
    for (const bad of off) expect(read({ lf: bad }), JSON.stringify(bad)?.slice(0, 120)).toEqual(read({}));
  });

  it('parties and an open vote round-trip; bad tags, ballots and votes are dropped', () => {
    const { cp, match, ann, host } = hostMatch();
    ann.party = 'PARTY01';
    host.party = 'PARTY01';
    const players = match.checkpointPlayers(() => null, ann.slot);
    expect(players.filter((p) => p.py === 'PARTY01').map((p) => p.name).sort()).toEqual(['Ann', 'Hosty']);
    const vote = { o: [{ map: 'a', name: 'A', mode: 'core.tdm' as const }, { map: 'b', name: 'B', mode: 'core.ctf' as const }], votes: [[0, 1], [1, 0]] as [number, number][], left: 9 };
    const back = parseCheckpoint(JSON.stringify({ ...cp, players, vote }))!;
    expect(back.vote).toEqual(vote);
    expect(back.players.filter((p) => p.py).length).toBe(2);
    // A tag that isn't one, on a bot, or votes out of range / twice from one player: dropped; a ballot that isn't one: no vote.
    const odd = parseCheckpoint({ ...cp, players: players.map((p, i) => (i === 0 ? { ...p, py: 'no spaces!' } : p.kind === 'bot' ? { ...p, py: 'PARTY01' } : p)), vote: { ...vote, votes: [[0, 1], [0, 0], [99, 0], [1, 7], [2, 'x']], left: 9999 } })!;
    expect(odd.players[0]!.py).toBeUndefined();
    expect(odd.players.filter((p) => p.kind === 'bot').every((p) => !p.py)).toBe(true);
    expect(odd.vote).toEqual({ ...vote, votes: [[0, 1]], left: 120 });
    expect(parseCheckpoint({ ...cp, vote: { ...vote, o: [vote.o[0]] } })!.vote).toBeUndefined();
    expect(parseCheckpoint({ ...cp, vote: { ...vote, o: [vote.o[0], { map: 'b', name: 'B', mode: 'core.nope' }] } })!.vote).toBeUndefined();
    // Closed: the winner (and how it was won) carries over, with no time left.
    expect(parseCheckpoint({ ...cp, vote: { ...vote, w: 1, by: 'host' } })!.vote).toEqual({ ...vote, left: 0, w: 1, by: 'host' });
  });

  it('the successor restores each party (team modes: still on one side)', () => {
    const { cp, ann, host } = hostMatch('PARTY01');
    // (A party that joined together is on one side: Match.takeOverBot.)
    expect(host.faction).toBe(ann.faction);
    const next = new Match(yard(), cp.rules, 9);
    const placed = new Map<number, ReturnType<typeof next.combatants>[number]>();
    const me = new BotFiller(next).restore(cp, cp.fill, { name: 'Ann' }, placed)!;
    expect(placed.size).toBe(cp.players.length);
    expect(me).toMatchObject({ party: 'PARTY01', faction: ann.faction });
    // The old host's place stands in the match and waits for them, their party with it.
    const oldHost = placed.get(cp.players.findIndex((p) => p.name === 'Hosty'))!;
    expect(next.slots[oldHost.slot]).toBe(oldHost);
    expect(oldHost).toMatchObject({ party: 'PARTY01', faction: ann.faction, away: { name: 'Hosty', why: 'dropped' } });
    // So a member who joins the successor later goes where the party is.
    expect(next.partyTeam('PARTY01')).toBe(ann.faction);
  });

  it('a place with no key (a second player at the old host\'s screen) is a bot\'s for good: its side and score, no party', () => {
    const { cp, match, ann, bo } = hostMatch('PARTY01');
    bo.party = 'PARTY01';
    const record = { ...cp, players: match.checkpointPlayers((c) => cp.players.find((p) => p.name === c.name && c !== bo)?.key ?? null, ann.slot) };
    const next = new Match(yard(), cp.rules, 9);
    const placed = new Map<number, ReturnType<typeof next.combatants>[number]>();
    new BotFiller(next).restore(record, cp.fill, { name: 'Ann' }, placed);
    const gone = placed.get(record.players.findIndex((p) => p.name === 'Bo'))!;
    expect(next.slots[gone.slot]).toBe(gone);
    expect(gone).toMatchObject({ kind: 'bot', kills: 3, faction: bo.faction });
    expect([gone.party, gone.away]).toEqual([undefined, undefined]);
    expect(next.combatants()).toHaveLength(6);
  });

  it('a friend can only answer a standby request with a join code', () => {
    expect(parseClientMessage(JSON.stringify({ t: 'standby', code: 'ABC234' }))).toEqual({ t: 'standby', code: 'ABC234' });
    expect(parseClientMessage(JSON.stringify({ t: 'standby', code: 'abc' }))).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'standby', code: 'ABCDE1' }))).toBeNull();
  });

  it('the successor restores it: teams, scores, weapons, positions, the clock; the others wait as away players', () => {
    const { cp, ann, bo } = hostMatch();
    const match = new Match(yard(), cp.rules, 9, { startGate: true });
    const bots = new BotFiller(match);
    const me = bots.restore(cp, cp.fill, { name: 'Ann' })!;
    match.resume(cp.phase, cp.timeLeft - 2, cp.teams);
    expect(match.phase).toBe('playing');
    expect(match.timeLeftSeconds()).toBe(cp.timeLeft - 2);
    expect(match.combatants()).toHaveLength(6);
    // The successor plays its own place.
    expect(me).toMatchObject({ kind: 'human', name: 'Ann', kills: 7, deaths: 2, faction: ann.faction });
    expect(me.move.pos.x).toBeCloseTo(ann.move.pos.x, 1);
    expect(me.move.pos.z).toBeCloseTo(ann.move.pos.z, 1);
    expect([...me.weapons.values()].map((w) => w.def.id).sort()).toEqual([...ann.weapons.values()].map((w) => w.def.id).sort());
    // Bo and the old host: bots keep their places, held for their keys (hashed).
    const boHeld = match.combatants().find((c) => c.away?.name === 'Bo')!;
    expect(boHeld).toMatchObject({ kind: 'bot', kills: 3, faction: bo.faction });
    expect(boHeld.away).toMatchObject({ why: 'dropped', key: handoffKey('sub:bo-account') });
    expect(match.combatants().find((c) => c.away?.name === 'Hosty')?.kills).toBe(5);
    // Bo reconnects: the hashed key of their account takes the place back, score and team as they were.
    expect(bots.reclaim('sub:bo-account', 'Bo')).toBeNull();
    const boBack = bots.reclaim(handoffKey('sub:bo-account'), 'Bo')!;
    expect(boBack).toMatchObject({ kind: 'human', name: 'Bo', kills: 3, faction: bo.faction });
    // The teams are still the sizes they were.
    const teams = match.teams!.map((t) => match.combatants().filter((c) => c.faction === t.id).length);
    expect(teams).toEqual([3, 3]);
    // And it plays on.
    for (let i = 0; i < 20; i++) match.step();
    expect(match.phase).toBe('playing');
  });

  describe('what each player carries comes over as it was (`kit`)', () => {
    /** Ann (who hosts next) and Bo (whose place is kept) as the old host had them after `set`, and the same two with the next host. */
    function over(set: (c: Combatant, name: 'Ann' | 'Bo') => void, o: { rules?: Partial<MatchCheckpoint['rules']>; record?: (cp: MatchCheckpoint) => void } = {}) {
      const { match, ann, bo, host, cp } = hostMatch();
      if (o.rules) match.setRules(o.rules);
      set(ann, 'Ann');
      set(bo, 'Bo');
      const keys = new Map([[host.slot, 'pk:p_hostkey123'], [ann.slot, 'pk:p_annkey1234'], [bo.slot, 'sub:bo-account']]);
      const record = (m: Match, k: Map<number, string>, successor: number) => {
        const sent = { ...cp, rules: m.rules, players: m.checkpointPlayers((c) => (k.has(c.slot) ? handoffKey(k.get(c.slot)!) : (c.away?.key ?? null)), successor) };
        o.record?.(sent);
        return parseCheckpoint(JSON.stringify(sent))!;
      };
      const next = (sent: MatchCheckpoint) => {
        const m = new Match(yard(), sent.rules, 9, { startGate: true });
        const bots = new BotFiller(m);
        const me = bots.restore(sent, sent.fill, { name: 'Ann' })!;
        m.resume(sent.phase, sent.timeLeft, sent.teams);
        return { m, me, bo: bots.reclaim(handoffKey('sub:bo-account'), 'Bo')! };
      };
      const first = next(record(match, keys, ann.slot));
      // Ann's page goes on hosting, then hands over to a page that plays her place again: the same once more.
      const second = next(record(first.m, new Map([[first.me.slot, 'pk:p_annkey1234'], [first.bo.slot, 'sub:bo-account']]), first.me.slot));
      return { before: { ann, bo }, after: first, twice: second };
    }
    const holds = (c: Combatant, id: string) => c.weapons.get(weaponCode(getWeapon(id)));
    const hold = (c: Combatant, id: string, extra: object = {}) => {
      const def = getWeapon(id);
      c.weapons.set(weaponCode(def), { def, mag: def.magazine, reserve: 0, alt: 0, ...extra });
      c.current = weaponCode(def);
    };

    it('underbarrel grenades: none, some, all', () => {
      const [id, max] = ['core.rifle', 4];
      expect(getWeapon(id).alt).toMatchObject({ ammo: 'own', max });
      for (const n of [0, 1, max]) {
        const { after, twice } = over((c) => hold(c, id, { alt: n }));
        for (const c of [after.me, after.bo, twice.me, twice.bo]) expect(holds(c, id)!.alt, `${n} of ${max}`).toBe(n);
      }
    });

    it("an axe that comes with the shells and loads it had before it was melee only (owner, 2026-12-30) keeps none", () => {
      const { after, twice } = over((c) => hold(c, 'core.battle_axe', { reserve: 9, alt: 2 }));
      for (const c of [after.me, after.bo, twice.me, twice.bo]) expect(holds(c, 'core.battle_axe')).toMatchObject({ mag: 0, reserve: 0, alt: 0 });
    });

    it('grenades in hand: none stays none, more than a new life has stays more, of their kind', () => {
      expect(DEFAULT_RULES['core.tdm'].startingGrenades).toBe(1);
      for (const t of [null, { kind: 'frag', count: 1 }, { kind: 'frag', count: 4 }, { kind: 'mine', count: 2 }] as const) {
        const { after, twice } = over((c) => (c.throwable = t && { ...t }));
        for (const c of [after.me, after.bo, twice.me, twice.bo]) expect(c.throwable, JSON.stringify(t)).toEqual(t);
      }
    });

    it('a pair keeps its second gun and that magazine, an empty one too; one gun stays one', () => {
      for (const mag of [5, 0]) {
        const { after, twice } = over((c) => hold(c, 'core.pistol', { off: { mag } }));
        for (const c of [after.me, after.bo, twice.me, twice.bo]) expect(holds(c, 'core.pistol')!.off, String(mag)).toEqual({ mag });
      }
      const { after } = over((c) => hold(c, 'core.pistol'));
      expect(holds(after.me, 'core.pistol')!.off).toBeUndefined();
      // Where the match allows no pairs there is none to bring.
      const one = over((c) => hold(c, 'core.pistol', { off: { mag: 5 } }), { rules: { akimbo: false } });
      expect(holds(one.after.me, 'core.pistol')!.off).toBeUndefined();
    });

    it('a worn shield stays worn, a whole one whole', () => {
      const { after, twice } = over((c, name) => hold(c, 'core.riot_shield', name === 'Ann' ? { wear: 0.4 } : {}));
      for (const c of [after.me, twice.me]) expect(holds(c, 'core.riot_shield')!.wear).toBe(0.4);
      for (const c of [after.bo, twice.bo]) expect(holds(c, 'core.riot_shield')!.wear).toBeUndefined();
    });

    it('a jetpack with the fuel it had, and a glider; who has none gets none', () => {
      const { after, twice } = over((c, name) => {
        if (name === 'Ann') c.jetFuel = 100;
        else c.glider = true;
      });
      for (const c of [after.me, twice.me]) expect([c.jetFuel, c.glider]).toEqual([100, undefined]);
      for (const c of [after.bo, twice.bo]) expect([c.jetFuel, c.glider]).toEqual([null, true]);
    });

    it('an older host says nothing of it: full second magazines and a new life\'s grenades, as before', () => {
      const old = (cp: MatchCheckpoint) => cp.players.forEach((p) => delete p.kit);
      const { after } = over((c) => {
        hold(c, 'core.rifle', { alt: 1 });
        hold(c, 'core.pistol', { off: { mag: 5 } });
        c.throwable = null;
        c.glider = true;
      }, { record: old });
      for (const c of [after.me, after.bo]) {
        expect(holds(c, 'core.rifle')!.alt).toBe(4);
        expect(holds(c, 'core.pistol')!.off).toBeUndefined();
        expect(c.throwable).toEqual({ kind: 'frag', count: 1 });
        expect(c.glider).toBeUndefined();
      }
    });

    it('each thing is checked by itself: one that is off is left out alone, too much is cut to what the weapon holds', () => {
      const { cp } = hostMatch();
      const read = (kit: unknown) => parseCheckpoint({ ...cp, players: [{ ...cp.players[0], kit }] })!.players[0]!.kit;
      expect(read('junk')).toBeUndefined();
      expect(read([])).toBeUndefined();
      expect(read({})).toEqual({});
      expect(read({ a: [['core.rifle', 2], ['core.rifle'], 'x', [5, 5], ['core.smg', 'y']], p: {}, s: [['core.riot_shield', 7]], g: ['frag', 0], j: 'full', gl: 2 })).toEqual({ a: [['core.rifle', 2]], s: [['core.riot_shield', 1]] });
      expect(read({ g: ['frag', 2], j: 50, gl: 1, p: [['core.pistol', 0]] })).toEqual({ g: ['frag', 2], j: 50, gl: 1, p: [['core.pistol', 0]] });
      const { after } = over((c) => hold(c, 'core.rifle'), {
        record: (sent) => sent.players.forEach((p) => {
          p.w = [['core.rifle', 30, 0], ['core.pistol', 5, 0]];
          p.kit = { a: [['core.rifle', 99], ['core.pistol', 3]], p: [['core.pistol', 99], ['core.rifle', 3]], s: [['core.pistol', 0.5]], g: ['frag', 99], j: 9999 };
        }),
      });
      expect(holds(after.me, 'core.rifle')).toMatchObject({ alt: 4 });
      expect(holds(after.me, 'core.rifle')!.off).toBeUndefined();
      expect(holds(after.me, 'core.pistol')).toMatchObject({ alt: 0, off: { mag: getWeapon('core.pistol').magazine } });
      expect(holds(after.me, 'core.pistol')!.wear).toBeUndefined();
      expect(after.me.throwable).toEqual({ kind: 'frag', count: 4 });
      expect(after.me.jetFuel).toBe(JET.max);
      // A kind of grenade this build doesn't have: none.
      const odd = over(() => undefined, { record: (sent) => sent.players.forEach((p) => (p.kit = { g: ['kazoo', 2] })) });
      expect(odd.after.me.throwable).toBeNull();
    });
  });

  describe('a place kept for a link that was gone already keeps what is left of its minute (owner, 2026-12-23: 60 seconds)', () => {
    const KEYS: Record<string, string> = { Hosty: 'pk:p_hostkey123', Ann: 'pk:p_annkey1234', Bo: 'sub:bo-account', Cy: 'pk:p_cykey12345', Dee: 'pk:p_deekey1234' };
    const key = (name: string) => handoffKey(KEYS[name]!);
    const FILL = 6;

    /** A host's page and its match: bots stand still, and once a second the places that ran out are given up. */
    function page(m: Match, bots: BotFiller) {
      const nameOf = (c: Combatant) => c.away?.name ?? c.name;
      const slot = (name: string) => m.combatants().find((c) => nameOf(c) === name)!.slot;
      return {
        m,
        slot,
        /** Whose place a bot keeps, and who plays. */
        kept: () => m.combatants().filter((c) => c.away).map(nameOf).sort(),
        playing: () => m.combatants().filter((c) => c.kind === 'human').map(nameOf).sort(),
        /** So many seconds pass: whose place ran out meanwhile, and in which of them. */
        pass(seconds: number) {
          const out: Record<string, number> = {};
          for (let t = 1; t <= seconds * TICK_RATE; t++) {
            for (const c of m.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
            m.step();
            if (t % TICK_RATE === 0) for (const name of bots.watch(FILL, new Set()).released) out[name] = t / TICK_RATE;
          }
          return out;
        },
        linkGone: (name: string) => bots.hold(slot(name), 'dropped', key(name), FILL),
        idle: (name: string) => bots.hold(slot(name), 'afk', null, FILL),
        watches: (name: string) => bots.spectate(slot(name), FILL),
        /** They connect again: their place, if it is still kept. */
        back: (name: string) => bots.reclaim(key(name), name),
        /** They connect again, as anyone does: their place, or another. */
        join: (name: string) => bots.reclaim(key(name), name) ?? bots.join(name, undefined, FILL, undefined, [key(name)]),
        /** The host goes: `next` carries on from the record it had sent (`change`: what another build makes of it), `age` seconds later. */
        over(next: string, { age = 0, change = () => undefined }: { age?: number; change?: (cp: MatchCheckpoint) => void } = {}) {
          const sent: MatchCheckpoint = {
            v: 1, map: m.map.metadata.id, rules: m.rules, phase: m.phase, timeLeft: m.timeLeftSeconds(), fill: FILL, skill: 'normal', teams: [...m.teamScores()],
            players: m.checkpointPlayers((c) => (nameOf(c) in KEYS ? key(nameOf(c)) : null), slot(next)),
          };
          change(sent);
          const cp = agedCheckpoint(parseCheckpoint(JSON.stringify(sent))!, age);
          const then = new Match(yard(), cp.rules, 9, { startGate: true });
          const filler = new BotFiller(then);
          filler.restore(cp, FILL, { name: next });
          then.resume(cp.phase, cp.timeLeft, cp.teams);
          return page(then, filler);
        },
      };
    }
    /** Hosty hosts, four friends are in; one bot. */
    const start = () => {
      const m = new Match(yard(), { ...DEFAULT_RULES['core.tdm'], teamSizes: [3, 3], timeLimitSeconds: 900 }, 5);
      const bots = new BotFiller(m);
      for (const name of Object.keys(KEYS)) bots.join(name, undefined, FILL);
      const p = page(m, bots);
      p.pass(1);
      return p;
    };

    it.each([4, 15, 28, 59])('their link went %i s before the change: 60 s in all; whoever was connected has two minutes, whoever chose Spectate no place', (gone) => {
      const old = start();
      old.linkGone('Ann');
      old.watches('Dee');
      expect(old.pass(gone)).toEqual({});
      const next = old.over('Cy');
      expect([next.kept(), next.playing()]).toEqual([['Ann', 'Bo', 'Hosty'], ['Cy']]);
      expect(next.pass(121)).toEqual({ Ann: 60 - gone, Bo: 120, Hosty: 120 });
    });

    it('the age of the record is part of it, and a place with nothing left goes as it would have: to the bot that has it', () => {
      const old = start();
      old.m.slots[old.slot('Ann')]!.kills = 7;
      const side = old.m.slots[old.slot('Ann')]!.faction;
      old.linkGone('Ann');
      old.pass(28);
      expect(old.over('Cy', { age: 9 }).pass(61)).toEqual({ Ann: 23 });
      old.pass(27);
      const next = old.over('Cy', { age: 9 });
      expect([next.kept(), next.m.combatants().length]).toEqual([['Ann', 'Bo', 'Dee', 'Hosty'], FILL]);
      expect(next.pass(2)).toEqual({ Ann: 1 });
      expect(next.m.combatants().filter((c) => c.kills === 7).map((c) => [c.kind, c.away, c.faction])).toEqual([['bot', undefined, side]]);
      expect(next.m.combatants()).toHaveLength(FILL);
      // Ann comes after all: on their side, in another's place.
      expect(next.back('Ann')).toBeNull();
      expect(next.join('Ann')).toMatchObject({ kind: 'human', faction: side });
    });

    it('back in time: their own place, as it was; and connected again, so the next change gives them two minutes', () => {
      const old = start();
      old.m.slots[old.slot('Ann')]!.kills = 7;
      old.linkGone('Ann');
      old.pass(28);
      const second = old.over('Cy');
      expect(second.pass(31)).toEqual({});
      expect(second.back('Ann')).toMatchObject({ kind: 'human', kills: 7 });
      expect(second.over('Ann').pass(1)).toEqual({});
      const third = second.over('Cy');
      expect(third.pass(119)).toMatchObject({});
      expect(third.kept()).toContain('Ann');
    });

    it('a second change of host starts it no more than the first: nor the two minutes of whoever has not come yet', () => {
      const first = start();
      first.linkGone('Ann');
      first.pass(15);
      const second = first.over('Cy');
      second.back('Bo');
      second.pass(20);
      const third = second.over('Bo');
      expect(third.pass(121)).toEqual({ Ann: 25, Hosty: 100, Dee: 100, Cy: 120 });
    });

    it('whoever is idle is connected; a link that goes while a bot plays for them starts the minute', () => {
      const old = start();
      old.idle('Ann');
      old.idle('Dee');
      old.pass(30);
      old.linkGone('Dee');
      old.pass(20);
      expect(old.over('Cy').pass(121)).toEqual({ Ann: 120, Bo: 120, Hosty: 120, Dee: 40 });
    });

    it('a host of an older build says nothing of it: two minutes for everybody, as before', () => {
      const old = start();
      old.linkGone('Ann');
      old.pass(28);
      const next = old.over('Cy', { change: (cp) => cp.players.forEach((p) => delete (p as { hold?: number }).hold) });
      expect(next.pass(121)).toEqual({ Ann: 120, Bo: 120, Dee: 120, Hosty: 120 });
    });
  });

  it('objective modes get their team scores back', () => {
    const match = new Match(yard(), { ...DEFAULT_RULES['core.elim'], teamSizes: [2, 2] }, 2, {});
    const teams = match.teams!.map((t) => t.id);
    match.resume('playing', 100, [[teams[0]!, 2], [teams[1]!, 1]]);
    expect([...match.teamScores().values()]).toEqual([2, 1]);
  });

  describe('following the successor (keepJoining)', () => {
    // A pretend clock: each try takes `ms` of it, and so does each pause.
    const run = (results: (JoinTry & { ms?: number })[], until: number) => {
      let t = 0;
      const lefts: number[] = [];
      const done = keepJoining(
        async (left) => {
          lefts.push(left);
          const r = results[Math.min(lefts.length - 1, results.length - 1)]!;
          t += r.ms ?? HANDOFF_JOIN_SECONDS * 1000;
          return r;
        },
        { until, now: () => t, sleep: async (ms) => void (t += ms) },
      );
      return done.then((r) => ({ ...r, lefts }));
    };
    const noAnswer = { ok: false, reason: 'no answer within 10 s' };

    it('keeps trying while the successor is busy starting the match, and gets in', async () => {
      // The bug: one 10 s try, then the host-left screen, while the successor held our place for two minutes.
      const r = await run([noAnswer, noAnswer, { ok: false, reason: "found the game but couldn't connect to it" }, { ok: true }], HANDOFF_FOLLOW_SECONDS * 1000);
      expect(r).toMatchObject({ ok: true, tries: 4 });
    });

    it('stops when refused or when the game is gone, and when the time is up', async () => {
      expect(await run([noAnswer, { ok: false, reason: 'You were banned from this game', rejected: true }, { ok: true }], 90_000)).toMatchObject({ ok: false, tries: 2, rejected: true });
      expect(await run([{ ok: false, reason: 'no game open with code ABC234 — check the code' }, { ok: true }], 90_000)).toMatchObject({ ok: false, tries: 1 });
      const late = await run([noAnswer], 35_000);
      expect(late).toMatchObject({ ok: false, tries: 4 });
      expect(late.lefts).toEqual([35_000, 24_000, 13_000, 2_000]);
      // The places a successor keeps for whoever was connected outlast the following, and are twice what a host keeps one for.
      expect(HANDOFF_FOLLOW_SECONDS).toBeLessThan(HANDOFF_HOLD_SECONDS);
      expect(HANDOFF_HOLD_SECONDS).toBe(AWAY.holdSeconds * 2);
    });
  });
});
