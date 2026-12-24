import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BROWSER_HOST_MAX_GUESTS, CHECKPOINT_READS, DEFAULT_RULES, MAP_FORMAT_VERSION, PROTOCOL_VERSION, REPLACED_REASON, mapPlayerCaps, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { LocalTransport, type RemoteLink } from '../src/game/localTransport.ts';
import { MAX_CATCH_UP_TICKS, silentLimit, simWake } from '../src/game/matchHost.ts';
import { playerKey } from '../src/game/playerKey.ts';

/** The account the host's page is signed in with (null: a guest). */
let account: { sub: string; name: string } | null = null;
vi.mock('../src/account.ts', async (real) => ({ ...(await real<object>()), currentAccount: () => account }));

// The browser match runs on timers and reads the tab's visibility: enough of a window for it.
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

/** A friend's connection (Host game) that records what the host sends. */
function friend(): { link: RemoteLink; got: ServerMessage[]; say: (m: object) => void; closed: () => boolean } {
  const got: ServerMessage[] = [];
  let onMsg: ((t: string) => void) | null = null;
  const early: string[] = [];
  let closed = false;
  const link: RemoteLink = {
    send: (text) => got.push(JSON.parse(text) as ServerMessage),
    onMessage: (cb) => {
      onMsg = cb;
      for (const t of early.splice(0)) cb(t);
    },
    onClose: () => undefined,
    close: () => (closed = true),
  };
  return { link, got, say: (m) => (onMsg ? onMsg(JSON.stringify(m)) : early.push(JSON.stringify(m))), closed: () => closed };
}

const until = async (cond: () => boolean, ms = 15000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

const open: LocalTransport[] = [];
afterEach(() => open.splice(0).forEach((t) => t.close()));

const host = async (botFill: number) => {
  const t = new LocalTransport(yard(), { name: 'Host', botFill, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] } });
  open.push(t);
  const got: ServerMessage[] = [];
  t.start((m) => got.push(m), () => undefined);
  await until(() => got.some((m) => m.t === 'host'));
  return { t, got };
};

describe('host controls in a browser match (offline, Host game)', () => {
  it('the host changes bots live; a friend may not', async () => {
    const { t, got } = await host(4);
    expect(t.hostState()).toMatchObject({ teams: 2, teamSize: 2, fill: 4 });
    const f = friend();
    t.accept(f.link);
    f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend' });
    expect(f.got.find((m) => m.t === 'welcome')).toBeTruthy();
    // The friend tries: refused, nothing changes.
    f.say({ t: 'host', cmd: { c: 'bots', teamSize: 8 } });
    expect(f.got.find((m) => m.t === 'host')).toEqual({ t: 'host', state: null, error: 'Only the host can change the match' });
    expect(t.hostState()!.teamSize).toBe(2);
    // The host can: everyone gets the notice.
    expect(t.host({ c: 'bots', teamSize: 8 })).toBeNull();
    expect(got.some((m) => m.t === 'notice' && m.text === 'Host set teams to 8v8')).toBe(true);
    expect(f.got.some((m) => m.t === 'notice' && m.text === 'Host set teams to 8v8')).toBe(true);
    expect(f.got.some((m) => m.t === 'host' && m.state)).toBe(false);
    expect(t.capacity).toBe(Math.min(16, 1 + BROWSER_HOST_MAX_GUESTS));
    expect(t.liveRules()!.teamSizes).toEqual([8, 8]);
  });

  it('the host and a friend spectate (a bot fills each place) and join again', async () => {
    const { t, got } = await host(4);
    const f = friend();
    t.accept(f.link);
    f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend' });
    const welcome = f.got.find((m): m is Extract<ServerMessage, { t: 'welcome' }> => m.t === 'welcome')!;
    expect(welcome.spectate).toBe(1);
    expect(got.find((m): m is Extract<ServerMessage, { t: 'welcome' }> => m.t === 'welcome')!.spectate).toBe(1);
    const roster = (list: ServerMessage[]) => [...list].reverse().find((m): m is Extract<ServerMessage, { t: 'roster' }> => m.t === 'roster')!.players;
    f.say({ t: 'spectate', on: true });
    expect(roster(f.got).find((p) => p.slot === welcome.slot)).toMatchObject({ name: 'Friend', sp: 1 });
    expect(roster(f.got).filter((p) => !p.sp)).toHaveLength(4);
    t.sendSpectate(true);
    await until(() => roster(got).filter((p) => p.sp).length === 2);
    expect(roster(got).filter((p) => !p.sp && !p.bot)).toHaveLength(0);
    t.sendSpectate(false);
    f.say({ t: 'spectate', on: false });
    await until(() => roster(got).every((p) => !p.sp));
    expect(roster(got).filter((p) => !p.bot).map((p) => p.name).sort()).toEqual(['Friend', 'Host']);
    expect(roster(got)).toHaveLength(4);
  });

  it('Spectate from the start (Match setup): out of play from the welcome on, a bot in the place; it starts once the page has loaded', async () => {
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 4, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, spectate: true });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'roster'));
    const welcome = got.find((m): m is Extract<ServerMessage, { t: 'welcome' }> => m.t === 'welcome')!;
    const roster = got.find((m): m is Extract<ServerMessage, { t: 'roster' }> => m.t === 'roster')!.players;
    expect(roster.find((p) => p.slot === welcome.slot)).toMatchObject({ name: 'Host', sp: 1 });
    expect(roster.filter((p) => p.bot)).toHaveLength(4);
    // Bots against bots: the start gate waits for the spectator's page to load, then counts down at once.
    const match = (globalThis as { __match?: { phase: string } }).__match!;
    await new Promise((r) => setTimeout(r, 200));
    expect(match.phase).toBe('waiting');
    t.sendReady();
    await until(() => match.phase !== 'waiting', 2000);
    expect(match.phase).toBe('countdown');
  });

  it("people fill the match up to the map's player cap and no further; a friend's party puts them on the host's side; a vote opens and counts", async () => {
    const map = yard();
    const most = mapPlayerCaps(map, 'core.tdm').max;
    const fill = Math.min(most, 4);
    const t = new LocalTransport(map, { name: 'Host', botFill: fill, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [fill / 2, fill / 2] }, party: 'PARTY01' });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'host'));
    const n = Math.max(fill, most);
    // The host is one: n - 1 friends get in (all on the host's side while it has bots to give way), the next is turned away.
    const friends = Array.from({ length: Math.min(n, BROWSER_HOST_MAX_GUESTS) }, () => friend());
    friends.forEach((f, i) => {
      t.accept(f.link);
      f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: `Friend${i}`, party: 'PARTY01' });
    });
    const match = (globalThis as { __match?: { combatants(): { name: string; faction: string | null; kind: string }[]; endMatch(): boolean } }).__match!;
    if (n - 1 < BROWSER_HOST_MAX_GUESTS) {
      expect(friends.slice(0, n - 1).every((f) => f.got.some((m) => m.t === 'welcome'))).toBe(true);
      expect(friends[n - 1]!.got.find((m) => m.t === 'reject')).toMatchObject({ reason: expect.stringContaining('match full') });
    }
    const host = match.combatants().find((c) => c.name === 'Host')!;
    expect(match.combatants().find((c) => c.name === 'Friend0')?.faction).toBe(host.faction);
    // The page opens the vote at the end of the match; a friend's vote is counted and everyone hears it.
    t.sendReady();
    for (const f of friends) f.say({ t: 'ready' });
    await until(() => (match as unknown as { phase: string }).phase === 'playing');
    match.endMatch();
    await until(() => got.some((m) => m.t === 'snapshot' && m.phase === 'intermission'));
    t.openVote([{ map: 'a', name: 'A', mode: 'core.tdm' }, { map: 'b', name: 'B', mode: 'core.tdm' }]);
    await until(() => friends[0]!.got.some((m) => m.t === 'vote'));
    friends[0]!.say({ t: 'vote', i: 1 });
    await until(() => got.some((m) => m.t === 'vote' && m.v?.n[1] === 1));
    expect(friends[0]!.got.filter((m) => m.t === 'vote').pop()).toMatchObject({ v: { n: [0, 1] } });
  });

  it('a browser host keeps 48 v 48 with friends in, and takes up to BROWSER_HOST_MAX_GUESTS of them', async () => {
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 96, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [48, 48] } });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'host'));
    expect(t.hostState()).toMatchObject({ fill: 96, max: 96 });
    // Seats for people: the host and its friends (the host's upload carries their snapshots).
    expect(t.capacity).toBe(1 + BROWSER_HOST_MAX_GUESTS);
    const friends = Array.from({ length: BROWSER_HOST_MAX_GUESTS + 1 }, () => friend());
    friends.forEach((f, i) => {
      t.accept(f.link);
      f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: `Friend${i}` });
    });
    // Friends take bots' places: still 48 v 48.
    for (const f of friends.slice(0, -1)) expect(f.got.find((m) => m.t === 'welcome')).toBeTruthy();
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    expect(t.hostState()).toMatchObject({ fill: 96, teamSize: 48, max: 96 });
    const last = friends[friends.length - 1]!;
    expect(last.got.find((m) => m.t === 'welcome')).toBeUndefined();
    expect(last.got.find((m) => m.t === 'reject')).toMatchObject({ reason: expect.stringContaining('match full') });
  }, 60_000);

  it('at a full browser host, the same browser joining again takes its own place; the old tab is told and closed (GPT audit N07)', async () => {
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 96, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [48, 48] } });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'host'));
    const friends = Array.from({ length: BROWSER_HOST_MAX_GUESTS }, () => friend());
    friends.forEach((f, i) => {
      t.accept(f.link);
      f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: `Friend${i}`, pk: `p_friend${i}key` });
    });
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    const first = friends[0]!;
    const mine = first.got.find((m) => m.t === 'welcome');
    expect(mine).toBeTruthy();
    // Friend0's link dropped without the host noticing; their browser joins again.
    const again = friend();
    t.accept(again.link);
    again.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend0', pk: 'p_friend0key' });
    const back = again.got.find((m) => m.t === 'welcome');
    expect(back).toMatchObject({ slot: (mine as { slot: number }).slot });
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    expect(first.got.find((m) => m.t === 'reject')).toMatchObject({ reason: REPLACED_REASON });
    await until(() => first.closed());
  }, 60_000);

  it('at a full host (GPT audit LR02): a same-browser replacement on a newer build takes its place and is preferred as successor; a refused one leaves the old link playing; a stranger is refused', async () => {
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 96, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [48, 48] } });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'host'));
    // Everyone on an older build (no hello hv): the legacy default, 0.
    const friends = Array.from({ length: BROWSER_HOST_MAX_GUESTS }, () => friend());
    friends.forEach((f, i) => {
      t.accept(f.link);
      f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: `Friend${i}`, pk: `p_friend${i}key` });
    });
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    const first = friends[0]!;
    const mine = first.got.find((m): m is Extract<ServerMessage, { t: 'welcome' }> => m.t === 'welcome')!;
    // A refused replacement (another protocol): the old link is untouched and still plays.
    const wrong = friend();
    t.accept(wrong.link);
    wrong.say({ t: 'hello', protocol: PROTOCOL_VERSION + 1, mf: MAP_FORMAT_VERSION, hv: CHECKPOINT_READS, name: 'Friend0', pk: 'p_friend0key' });
    expect(wrong.got.find((m) => m.t === 'reject')).toBeTruthy();
    expect(first.got.some((m) => m.t === 'reject')).toBe(false);
    expect(first.closed()).toBe(false);
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    const snaps = first.got.filter((m) => m.t === 'snapshot').length;
    await until(() => first.got.filter((m) => m.t === 'snapshot').length > snaps);
    // Someone else entirely: the host is full.
    const stranger = friend();
    t.accept(stranger.link);
    stranger.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, hv: CHECKPOINT_READS, name: 'Stranger', pk: 'p_strangerkey1' });
    expect(stranger.got.find((m) => m.t === 'reject')).toMatchObject({ reason: expect.stringContaining('match full') });
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    // The same browser again, now on a newer build: its own place back, the old tab retired...
    const again = friend();
    t.accept(again.link);
    again.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, hv: CHECKPOINT_READS, name: 'Friend0', pk: 'p_friend0key' });
    expect(again.got.find((m) => m.t === 'welcome')).toMatchObject({ slot: mine.slot });
    expect(first.got.find((m) => m.t === 'reject')).toMatchObject({ reason: REPLACED_REASON });
    expect(t.guests).toBe(BROWSER_HOST_MAX_GUESTS);
    // ...and, the only friend whose build reads all of a checkpoint, the one asked to stand by.
    await until(() => [again, ...friends].some((f) => f.got.some((m) => m.t === 'standby')));
    expect(again.got.some((m) => m.t === 'standby')).toBe(true);
    expect(friends.slice(1).some((f) => f.got.some((m) => m.t === 'standby'))).toBe(false);
  }, 60_000);

  it('a slow moment does not snowball: the loop catches up a few ticks at most, then drops the backlog', async () => {
    const { got } = await host(4);
    await until(() => got.some((m) => m.t === 'snapshot'));
    simWake.reset();
    // Half a second with the thread busy (a long frame, a GC pause).
    const end = Date.now() + 500;
    while (Date.now() < end) {
      // busy
    }
    await new Promise((r) => setTimeout(r, 200));
    expect(simWake.maxBatch).toBeLessThanOrEqual(MAX_CATCH_UP_TICKS);
    expect(simWake.dropped).toBeGreaterThan(15);
  });

  it('going offline tells friends why, disconnects them and hands their places back to bots', async () => {
    const { t } = await host(4);
    const f = friend();
    t.accept(f.link);
    f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend' });
    expect(t.guests).toBe(1);
    t.dropGuests('The host took the game offline');
    expect(f.got.at(-1)).toEqual({ t: 'reject', reason: 'The host took the game offline' });
    expect(t.guests).toBe(0);
    expect(t.hostState()!.fill).toBe(4);
    await until(() => f.closed());
  });

  it('a map change sends friends travel, and the next match lets them back in as soon as it runs', async () => {
    const { t } = await host(4);
    const f = friend();
    t.accept(f.link);
    f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend' });
    t.travelGuests('Yard 2');
    expect(f.got.at(-1)).toEqual({ t: 'travel', map: 'Yard 2' });
    t.close();
    // Their link stays open a moment so the travel message gets there.
    expect(f.closed()).toBe(false);
    // They reconnect to the same code before the next match has loaded: held, then let in.
    const next = new LocalTransport(yard(), { name: 'Host', botFill: 4, difficulty: 'normal' });
    open.push(next);
    const back = friend();
    next.accept(back.link);
    back.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend' });
    expect(back.got).toHaveLength(0);
    next.start(() => undefined, () => undefined);
    await until(() => back.got.some((m) => m.t === 'welcome'));
    expect(next.guests).toBe(1);
  });

  it("the host's own place goes with the match under its account when the page is signed in, under the browser's key as a guest", async () => {
    // (As a friend's is, whose ticket was checked: another account that signs in here has no claim to it, handoverState.test.ts.)
    const keyOf = async () => {
      const { t } = await host(4);
      return (t as unknown as { inThread: { opts: { selfKey: string } } }).inThread.opts.selfKey;
    };
    expect(await keyOf()).toBe(`pk:${playerKey()}`);
    account = { sub: 'account-Host', name: 'Host' };
    try {
      expect(await keyOf()).toBe('sub:account-Host');
    } finally {
      account = null;
    }
  });

  it('a host leaving says goodbye to its friends before their links close', async () => {
    const { t } = await host(4);
    const f = friend();
    t.accept(f.link);
    f.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Friend' });
    t.close();
    expect(f.got.at(-1)).toEqual({ t: 'bye' });
    expect(f.closed()).toBe(false);
    await until(() => f.closed());
  });

  it('host handoff: a friend is named successor and checkpointed; restored from it, the others take their places back', async () => {
    const { t } = await host(4);
    const ann = friend();
    const bo = friend();
    t.accept(ann.link);
    ann.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Ann', pk: 'p_annkey1234' });
    t.accept(bo.link);
    bo.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Bo', pk: 'p_bokey12345' });
    // Within a second or so the host asks one friend to stand by.
    await until(() => [ann, bo].some((f) => f.got.some((m) => m.t === 'standby')));
    const [heir, other] = ann.got.some((m) => m.t === 'standby') ? [ann, bo] : [bo, ann];
    // Only the friend asked may answer: the other's claim is ignored.
    other.say({ t: 'standby', code: 'ZZZZZZ' });
    heir.say({ t: 'standby', code: 'ABC234' });
    for (const f of [ann, bo]) expect(f.got.filter((m) => m.t === 'successor').at(-1)).toMatchObject({ t: 'successor', code: 'ABC234' });
    const cp = heir.got.filter((m) => m.t === 'checkpoint').at(-1);
    expect(other.got.some((m) => m.t === 'checkpoint')).toBe(false);
    if (cp?.t !== 'checkpoint') throw new Error('no checkpoint');
    const otherName = heir === ann ? 'Bo' : 'Ann';
    const otherKey = heir === ann ? 'p_bokey12345' : 'p_annkey1234';
    expect(JSON.stringify(cp.cp)).not.toContain(otherKey);
    const mine = cp.cp.players.find((p) => p.succ === 1)!;
    expect(cp.cp.players.find((p) => p.name === otherName)?.key).toMatch(/^h:/);
    // The host goes; the heir carries the match on from the checkpoint, and the other friend reconnects to it.
    t.close();
    const next = new LocalTransport(yard(), { name: mine.name, botFill: cp.cp.fill, difficulty: 'normal', restore: { ...cp.cp, players: cp.cp.players.map((p) => (p.name === otherName ? { ...p, k: 4 } : p)) } });
    open.push(next);
    const got: ServerMessage[] = [];
    next.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'welcome'));
    expect(next.hostState()!.fill).toBe(cp.cp.fill);
    const again = friend();
    next.accept(again.link);
    again.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: otherName, pk: otherKey });
    await until(() => again.got.some((m) => m.t === 'welcome'));
    const roster = again.got.filter((m) => m.t === 'roster').at(-1);
    if (roster?.t !== 'roster') throw new Error('no roster');
    const welcome = again.got.find((m) => m.t === 'welcome');
    if (welcome?.t !== 'welcome') throw new Error('no welcome');
    // Their own place (not a bot's), with the score the checkpoint had.
    expect(roster.players.find((p) => p.slot === welcome.slot)).toMatchObject({ name: otherName, bot: false });
    expect(roster.players.filter((p) => !p.bot).map((p) => p.name).sort()).toEqual([mine.name, otherName].sort());
    await until(() => again.got.some((m) => m.t === 'snapshot' && m.score.some((s) => s.s === welcome.slot && s.k === 4)));
  }, 60_000);

  it('host handoff carries parties (tags, sides) and an open vote (ballot, votes, clock) over to the successor', async () => {
    type M = { combatants(): { slot: number; name: string; faction: string | null; party?: string; away?: object }[]; endMatch(): boolean; phase: string; intermissionEnds: number | null; tick: number };
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 4, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, party: 'PARTY01', selfKey: 'pk:p_hostkey123' });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'host'));
    const ann = friend();
    const bo = friend();
    t.accept(ann.link);
    ann.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Ann', pk: 'p_annkey1234', party: 'PARTY01' });
    t.accept(bo.link);
    bo.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Bo', pk: 'p_bokey12345' });
    const match = (globalThis as { __match?: M }).__match!;
    const hostSide = match.combatants().find((c) => c.name === 'Host')!.faction;
    expect(match.combatants().find((c) => c.name === 'Ann')!.faction).toBe(hostSide);
    await until(() => [ann, bo].some((f) => f.got.some((m) => m.t === 'standby')));
    const [heir, other] = ann.got.some((m) => m.t === 'standby') ? [ann, bo] : [bo, ann];
    heir.say({ t: 'standby', code: 'ABC234' });
    // The match ends; the vote opens; the host and Ann vote for B, Bo for A.
    t.sendReady();
    for (const f of [ann, bo]) f.say({ t: 'ready' });
    await until(() => match.phase === 'playing');
    match.endMatch();
    await until(() => match.phase === 'intermission');
    t.openVote([{ map: 'a', name: 'A', mode: 'core.tdm' }, { map: 'b', name: 'B', mode: 'core.tdm' }]);
    await until(() => heir.got.some((m) => m.t === 'vote'));
    t.sendVote(1);
    ann.say({ t: 'vote', i: 1 });
    bo.say({ t: 'vote', i: 0 });
    await until(() => got.some((m) => m.t === 'vote' && m.v?.n[0] === 1 && m.v.n[1] === 2));
    // The successor's checkpoint follows the votes within a second (not every 3 s).
    const latest = () => heir.got.filter((m): m is Extract<ServerMessage, { t: 'checkpoint' }> => m.t === 'checkpoint').at(-1)?.cp;
    await until(() => (latest()?.vote?.votes.length ?? 0) === 3, 5000);
    const cp = latest()!;
    expect(cp.vote!.o.map((o) => o.map)).toEqual(['a', 'b']);
    expect(cp.vote!.left).toBeGreaterThan(0);
    const byName = (n: string) => cp.players.findIndex((p) => p.name === n);
    expect(cp.vote!.votes.sort()).toEqual([[byName('Host'), 1], [byName('Ann'), 1], [byName('Bo'), 0]].sort());
    expect(cp.players.find((p) => p.name === 'Host')!.py).toBe('PARTY01');
    expect(cp.players.find((p) => p.name === 'Ann')!.py).toBe('PARTY01');
    expect(cp.players.find((p) => p.name === 'Bo')!.py).toBeUndefined();
    // The host goes; the heir carries on from the checkpoint (its own party tag is its browser's: here Ann's or none).
    t.close();
    const mine = cp.players.find((p) => p.succ === 1)!;
    const next = new LocalTransport(yard(), { name: mine.name, botFill: cp.fill, difficulty: 'normal', restore: cp, ...(mine.py ? { party: mine.py } : {}) });
    open.push(next);
    const got2: ServerMessage[] = [];
    next.start((m) => got2.push(m), () => undefined);
    await until(() => got2.some((m) => m.t === 'welcome'));
    const m2 = (globalThis as { __match?: M }).__match!;
    expect(m2).not.toBe(match);
    // Parties and sides as they were (the old host's place is kept for it, party and all).
    const c2 = (n: string) => m2.combatants().find((c) => c.name === n || (c.away as { name?: string } | undefined)?.name === n)!;
    expect(c2('Host').party).toBe('PARTY01');
    expect(c2('Ann').party).toBe('PARTY01');
    expect(c2('Bo').party).toBeUndefined();
    expect(c2('Ann').faction).toBe(c2('Host').faction);
    // The vote goes on here: same ballot, same counts, still open, and the scoreboard held for it.
    const v2 = got2.find((m): m is Extract<ServerMessage, { t: 'vote' }> => m.t === 'vote')!;
    expect(v2.v).toMatchObject({ o: [{ map: 'a' }, { map: 'b' }], n: [1, 2] });
    expect(v2.v!.w).toBeUndefined();
    expect(m2.phase).toBe('intermission');
    // The friend who reconnects gets the vote as it stands and may change their vote on their new place.
    const again = friend();
    next.accept(again.link);
    again.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: other === ann ? 'Ann' : 'Bo', pk: other === ann ? 'p_annkey1234' : 'p_bokey12345' });
    await until(() => again.got.some((m) => m.t === 'vote'));
    expect(again.got.find((m) => m.t === 'vote')).toMatchObject({ v: { n: [1, 2] } });
    again.say({ t: 'vote', i: other === ann ? 0 : 1 });
    await until(() => got2.some((m) => m.t === 'vote' && m.v?.n[0] === (other === ann ? 2 : 0)));
  }, 60_000);

  it('host handoff: a vote that had closed carries its winner over (the old host broke the tie)', async () => {
    const t = new LocalTransport(yard(), { name: 'Host', botFill: 4, difficulty: 'normal', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] } });
    open.push(t);
    const got: ServerMessage[] = [];
    t.start((m) => got.push(m), () => undefined);
    await until(() => got.some((m) => m.t === 'host'));
    const ann = friend();
    t.accept(ann.link);
    ann.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Ann', pk: 'p_annkey1234' });
    await until(() => ann.got.some((m) => m.t === 'standby'));
    ann.say({ t: 'standby', code: 'ABC234' });
    await until(() => ann.got.some((m) => m.t === 'checkpoint'));
    const cp = ann.got.filter((m): m is Extract<ServerMessage, { t: 'checkpoint' }> => m.t === 'checkpoint').at(-1)!.cp;
    // A checkpoint taken just after the vote closed: a 1-1 tie the old host's own vote (B) decided.
    const host = cp.players.findIndex((p) => p.name === 'Host');
    const mine = cp.players.findIndex((p) => p.succ === 1);
    const closed = { ...cp, phase: 'intermission' as const, timeLeft: 6, vote: { o: [{ map: 'a', name: 'A', mode: 'core.tdm' as const }, { map: 'b', name: 'B', mode: 'core.tdm' as const }], votes: [[host, 1], [mine, 0]] as [number, number][], left: 0, w: 1, by: 'host' as const } };
    t.close();
    const next = new LocalTransport(yard(), { name: 'Ann', botFill: cp.fill, difficulty: 'normal', restore: closed });
    open.push(next);
    const got2: ServerMessage[] = [];
    next.start((m) => got2.push(m), () => undefined);
    await until(() => got2.some((m) => m.t === 'vote'));
    // Not tallied again (the successor's own vote, A, would win the tie here): B, as decided.
    expect(got2.find((m) => m.t === 'vote')).toMatchObject({ v: { w: 1, by: 'host', n: [1, 1], left: 0 } });
  }, 60_000);

  it('host handoff: the listing stays the host\'s; only its goodbye gives the successor its ID and secret', async () => {
    const { t } = await host(4);
    t.setListing({ name: 'Friday', id: 'abc123', secret: 'deadbeef' });
    const ann = friend();
    const bo = friend();
    t.accept(ann.link);
    ann.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Ann', pk: 'p_annkey1234' });
    t.accept(bo.link);
    bo.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Bo', pk: 'p_bokey12345' });
    await until(() => [ann, bo].some((f) => f.got.some((m) => m.t === 'standby')));
    const [heir, other] = ann.got.some((m) => m.t === 'standby') ? [ann, bo] : [bo, ann];
    heir.say({ t: 'standby', code: 'ABC234' });
    const cp = heir.got.filter((m) => m.t === 'checkpoint').at(-1);
    if (cp?.t !== 'checkpoint') throw new Error('no checkpoint');
    expect(cp.cp.listing).toEqual({ name: 'Friday' });
    expect(JSON.stringify(heir.got)).not.toContain('deadbeef');
    t.close();
    expect(heir.got.at(-1)).toEqual({ t: 'bye', listing: { id: 'abc123', secret: 'deadbeef' } });
    expect(other.got.at(-1)).toEqual({ t: 'bye' });
  });

  it('host handoff: a better connection replaces a ready successor only now and then, and the old one stays named until it answers', async () => {
    const { t } = await host(4);
    const ann = friend();
    const bo = friend();
    t.accept(ann.link);
    ann.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Ann', pk: 'p_annkey1234' });
    t.accept(bo.link);
    bo.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Bo', pk: 'p_bokey12345' });
    const ping = (f: ReturnType<typeof friend>, rtt: number) => f.say({ t: 'ping', id: 0, ct: 0, rtt });
    ping(ann, 300);
    ping(bo, 300);
    await until(() => [ann, bo].some((f) => f.got.some((m) => m.t === 'standby')));
    const [heir, other] = ann.got.some((m) => m.t === 'standby') ? [ann, bo] : [bo, ann];
    heir.say({ t: 'standby', code: 'ABC234' });
    const named = (f: ReturnType<typeof friend>) => f.got.filter((m) => m.t === 'successor').at(-1);
    expect(named(other)).toMatchObject({ code: 'ABC234' });
    // A much better connection right away: no swap yet (a loaded machine's pings swing by seconds).
    ping(other, 20);
    ping(heir, 900);
    await new Promise((r) => setTimeout(r, 2500));
    expect(other.got.some((m) => m.t === 'standby')).toBe(false);
    // Half a minute on, it is asked to stand by; the successor stays named (and checkpointed) until it answers.
    const real = Date.now.bind(Date);
    const clock = vi.spyOn(Date, 'now').mockImplementation(() => real() + 31_000);
    try {
      ping(other, 20);
      ping(heir, 900);
      await until(() => other.got.some((m) => m.t === 'standby'));
      for (const f of [ann, bo]) expect(named(f)).toMatchObject({ code: 'ABC234' });
      const checkpoints = heir.got.filter((m) => m.t === 'checkpoint').length;
      await until(() => heir.got.filter((m) => m.t === 'checkpoint').length > checkpoints);
      other.say({ t: 'standby', code: 'DEF567' });
      for (const f of [ann, bo]) expect(named(f)).toMatchObject({ code: 'DEF567' });
      expect(other.got.some((m) => m.t === 'checkpoint')).toBe(true);
    } finally {
      clock.mockRestore();
    }
  }, 60_000);

  it('host handoff: a friend whose build reads all of the checkpoint (hello hv) is preferred to an older one, whatever the pings', async () => {
    const { t } = await host(4);
    const old = friend();
    t.accept(old.link);
    old.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name: 'Old', pk: 'p_oldkey1234' });
    old.say({ t: 'ping', id: 0, ct: 0, rtt: 20 });
    // Alone, the older build is still asked: a successor that keeps less beats none.
    await until(() => old.got.some((m) => m.t === 'standby'));
    old.say({ t: 'standby', code: 'ABC234' });
    const named = (f: ReturnType<typeof friend>) => f.got.filter((m) => m.t === 'successor').at(-1);
    expect(named(old)).toMatchObject({ code: 'ABC234' });
    // A friend on a newer build comes, on a much worse connection: asked at once; the older one stays named until it answers.
    const now = friend();
    t.accept(now.link);
    now.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, hv: CHECKPOINT_READS, name: 'New', pk: 'p_newkey1234' });
    now.say({ t: 'ping', id: 0, ct: 0, rtt: 400 });
    await until(() => now.got.some((m) => m.t === 'standby'));
    expect(named(old)).toMatchObject({ code: 'ABC234' });
    now.say({ t: 'standby', code: 'DEF567' });
    for (const f of [old, now]) expect(named(f)).toMatchObject({ code: 'DEF567' });
    // …and it stays the successor however good the older one's connection.
    old.say({ t: 'ping', id: 0, ct: 0, rtt: 5 });
    await new Promise((r) => setTimeout(r, 2500));
    expect(old.got.filter((m) => m.t === 'standby')).toHaveLength(1);
  }, 30_000);
});

describe('silent friends (MatchHost.watchAway)', () => {
  it('a loaded friend silent with its connection up has a stalled page: it gets 60 s, not 20', () => {
    const now = 100_000;
    // Still loading the match: a slow machine building the map can't answer meanwhile.
    expect(silentLimit({ loaded: false }, now)).toBe(60_000);
    // Loaded, and nothing says the connection is up: a dead link.
    expect(silentLimit({ loaded: true }, now)).toBe(20_000);
    // Loaded, and the page saw the connection up just now: a stalled page (CI's handoff flow: 25-30 s).
    expect(silentLimit({ loaded: true, upAt: now - 1000 }, now)).toBe(60_000);
    // The page's word is stale (the connection went down, or the page stopped saying so): a dead link again.
    expect(silentLimit({ loaded: true, upAt: now - 10_000 }, now)).toBe(20_000);
  });
});
