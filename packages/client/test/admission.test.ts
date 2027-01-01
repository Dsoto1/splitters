import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CHECKPOINT_READS, DEFAULT_RULES, MAP_FORMAT_VERSION, MF_INTRODUCED, MIGRATIONS, PROTOCOL_VERSION, migrateMapDocument, type MapDocument, type MatchRules, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost, type MatchHostSink } from '../src/game/matchHost.ts';

/**
 * GPT audit, 15 Dec 2026 (docs/audits/gpt/BOT-TRANSITIONS.md BT01, BT02 and MIXED-VERSIONS.md MV01, MV02 on
 * wip/gpt-engine-audit 394cf4bd): who a browser host lets in, and who it keeps. Phase 1 only: each case is an
 * `it.fails` reproduction (a plain `it` fails at its last assertion, the loss, not at setup); the fix turns them into
 * plain `it`s. Design: docs/ADMISSION_COMPATIBILITY.md.
 *
 * The real MatchHost (the same object the match worker runs), its Match and BotFiller, driven through the
 * messages a page relays to it (open, message, closed), with the friends' links in memory.
 */

beforeAll(() => {
  const g = globalThis as Record<string, unknown>;
  g.window ??= globalThis;
  g.document ??= { hidden: false };
});

/** Eight yard tiles, four spawns; the map's cap for Team Deathmatch set to 4 (MapMaker's player caps). */
const yard4 = (): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
  map.metadata.playerCaps = { 'core.tdm': { recommended: 4, max: 4 } };
  return map;
};

const until = async (cond: () => boolean, ms = 15000) => {
  const end = Date.now() + ms;
  while (!cond()) {
    if (Date.now() > end) throw new Error('timed out');
    await new Promise((r) => setTimeout(r, 20));
  }
};

type MatchLike = {
  tick: number;
  phase: string;
  spectatorCount: number;
  combatants(): { slot: number; kind: string; name: string; away?: { why: string } }[];
  roster(): { slot: number; name: string; bot: boolean; sp?: 1 }[];
};

/** A browser host with the page's player (Host) and links the test opens, speaks for and closes. */
class Host {
  readonly host: MatchHost;
  readonly local: ServerMessage[] = [];
  readonly sent = new Map<number, ServerMessage[]>();
  readonly closedLinks = new Set<number>();
  /** Links holding a player's place (the sink's `guest`): the page's count of connected friends. */
  readonly seated = new Map<number, number>();
  match!: MatchLike;
  private next = 1;

  constructor(map = yard4(), rules: MatchRules = { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }) {
    const sink: MatchHostSink = {
      local: (m) => this.local.push(m),
      send: (id, text) => (this.sent.get(id) ?? this.sent.set(id, []).get(id)!).push(JSON.parse(text) as ServerMessage),
      close: (id) => void this.closedLinks.add(id),
      guest: (id, slot) => void (slot === null ? this.seated.delete(id) : this.seated.set(id, slot)),
      facts: () => undefined,
    };
    this.host = new MatchHost(map, { name: 'Host', botFill: 4, difficulty: 'normal', rules }, sink);
    this.host.onMatch = (m) => (this.match = m as unknown as MatchLike);
  }

  async start(): Promise<this> {
    await this.host.start();
    await until(() => !!this.match);
    return this;
  }

  /** A friend's link opens and says hello. Returns its id. */
  join(name: string, pk?: string, extra: Record<string, unknown> = {}): number {
    const id = this.next++;
    this.host.open(id);
    this.say(id, { t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name, ...(pk ? { pk } : {}), ...extra });
    return id;
  }

  say(id: number, m: object): void {
    this.host.message(id, JSON.stringify(m));
  }

  /** The link closes (the page relays it: LocalTransport `closed`). */
  drop(id: number): void {
    this.closedLinks.add(id);
    this.host.closed(id);
  }

  got(id: number): ServerMessage[] {
    return this.sent.get(id) ?? [];
  }
  welcome(id: number): Extract<ServerMessage, { t: 'welcome' }> | undefined {
    return this.got(id).find((m): m is Extract<ServerMessage, { t: 'welcome' }> => m.t === 'welcome');
  }
  reject(id: number): string | undefined {
    return this.got(id).find((m): m is Extract<ServerMessage, { t: 'reject' }> => m.t === 'reject')?.reason;
  }

  /** People in play: players (kind human), not bots playing a held place. */
  humans(): number {
    return this.match.combatants().filter((c) => c.kind === 'human').length;
  }
  /** Roster entries under this name (players, held places and spectators). */
  entries(name: string): number {
    return this.match.roster().filter((p) => p.name === name).length;
  }

  /** Everyone loaded; the countdown cut short: the match is being played (idle checks run only then). */
  async playing(ids: number[]): Promise<void> {
    this.host.ready();
    for (const id of ids) this.say(id, { t: 'ready' });
    await until(() => this.match.phase === 'countdown' || this.match.phase === 'playing');
    (this.match as unknown as { phaseEndTick: number }).phaseEndTick = this.match.tick;
    await until(() => this.match.phase === 'playing');
  }

  /** `seconds` of match time pass at once, then the host's once-a-second check (idle, holds, silent links). */
  later(seconds: number): void {
    this.match.tick += Math.round(seconds * 60);
    // Links are "heard" just now, so the silent-link check doesn't close the connected ones.
    (this.host as unknown as { lastWatch: number }).lastWatch = Date.now();
    (this.host as unknown as { watchAway(m: unknown): void }).watchAway(this.match);
  }

  stop(): void {
    this.host.stop();
  }
}

const hosts: Host[] = [];
afterEach(() => hosts.splice(0).forEach((h) => h.stop()));
const host = async (map?: MapDocument, rules?: MatchRules) => {
  const h = new Host(map, rules);
  hosts.push(h);
  return h.start();
};
const input = (seq: number, forward = 0) => ({ t: 'input', inputs: [{ seq, forward, right: 0, yaw: 0, pitch: 0, buttons: 0 }] });

describe('BT01: a friend who was spectating and whose link closed (browser host)', () => {
  it('control: a connected spectator who idles for the idle limit is removed, freeing the place', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    h.say(a, { t: 'spectate', on: true });
    expect(h.match.spectatorCount).toBe(1);
    h.later(601);
    expect(h.reject(a)).toMatch(/idle/);
    expect(h.match.spectatorCount).toBe(0);
  });

  it('control: a local seat that spectates and then leaves frees its place', async () => {
    const h = await host();
    h.host.seatJoin(1, 'Couch');
    h.host.spectate(true, 1);
    expect(h.match.spectatorCount).toBe(1);
    h.host.seatLeave(1);
    expect(h.match.spectatorCount).toBe(0);
  });

  it('is gone from the roster after the idle check (still listed, no link)', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    h.say(a, { t: 'spectate', on: true });
    expect(h.entries('Ann')).toBe(1);
    h.drop(a);
    expect(h.seated.size).toBe(0);
    h.later(601);
    // The loss: a spectator nobody is connected as, still on the roster.
    expect(h.entries('Ann')).toBe(0);
  });

  it('three such spectators do not fill a 4-person map: a newcomer gets in (was "match full" with no friends connected)', async () => {
    const h = await host();
    const ids = ['Ann', 'Bo', 'Cy'].map((n, i) => h.join(n, `p_spectator${i}x`));
    for (const id of ids) expect(h.welcome(id)).toBeTruthy();
    await h.playing(ids);
    for (const id of ids) h.say(id, { t: 'spectate', on: true });
    for (const id of ids) h.drop(id);
    h.later(601);
    expect(h.seated.size).toBe(0);
    const dee = h.join('Dee', 'p_deekey12345');
    // The loss: refused "match full (Test takes 4 players in this mode)".
    expect(h.reject(dee)).toBeUndefined();
    expect(h.welcome(dee)).toBeTruthy();
  });

  it('the same friend coming back is on the roster once (was: stale spectator plus a player)', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    h.say(a, { t: 'spectate', on: true });
    h.drop(a);
    const back = h.join('Ann', 'p_annkey1234');
    expect(h.welcome(back)).toBeTruthy();
    // The loss: two entries named Ann, one a spectator with no link.
    expect(h.entries('Ann')).toBe(1);
  });
  it('disconnect, reconnect, spectate and disconnect again: one entry each time, and the place comes back', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    for (let round = 0; round < 3; round++) {
      const id = round === 0 ? a : h.join('Ann', 'p_annkey1234');
      expect(h.welcome(id)).toBeTruthy();
      expect(h.entries('Ann')).toBe(1);
      h.say(id, { t: 'spectate', on: true });
      h.drop(id);
      expect(h.entries('Ann')).toBe(0);
      expect(h.match.spectatorCount).toBe(0);
    }
    // Host + 3 newcomers: the map's four places, none taken by a leftover spectator.
    for (const n of ['Bo', 'Cy', 'Dee']) expect(h.welcome(h.join(n, `p_${n.toLowerCase()}key12345`))).toBeTruthy();
    expect(h.humans()).toBe(4);
  });

  it('a spectating tab replaced by a new tab of the same browser: the old link retired, one entry, playing', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    h.say(a, { t: 'spectate', on: true });
    const b = h.join('Ann', 'p_annkey1234');
    expect(h.welcome(b)).toBeTruthy();
    expect(h.closedLinks.has(a)).toBe(true);
    expect(h.entries('Ann')).toBe(1);
    expect(h.match.spectatorCount).toBe(0);
    expect(h.seated.size).toBe(1);
  });
});

describe('BT02: places held for dropped players count against the cap (browser host, map cap and fill 4, 2v2)', () => {
  /** Host + three keyed friends: the map's four places all taken. */
  const full = async () => {
    const h = await host();
    const ids = ['Ann', 'Bo', 'Cy'].map((n, i) => h.join(n, `p_friendkey${i}`));
    for (const id of ids) expect(h.welcome(id)).toBeTruthy();
    expect(h.humans()).toBe(4);
    return { h, ids };
  };

  it('control: a fifth person is refused', async () => {
    const { h } = await full();
    const dee = h.join('Dee', 'p_deekey12345');
    expect(h.reject(dee)).toMatch(/^match full/);
    expect(h.humans()).toBe(4);
  });

  it('a dropped player returning within the hold after a newcomer took the room: never 5 humans', async () => {
    const { h, ids } = await full();
    h.drop(ids[0]!);
    const dee = h.join('Dee', 'p_deekey12345');
    const back = h.join('Ann', 'p_friendkey0');
    expect(h.welcome(back)).toBeTruthy();
    // The loss: Dee and Ann both admitted, 3v2 on a 4-person map.
    expect(h.humans()).toBeLessThanOrEqual(4);
    expect(h.reject(dee)).toMatch(/full/);
  });

  it('two drops, two newcomers, two returns before the next tick: never 6 humans', async () => {
    const { h, ids } = await full();
    h.drop(ids[0]!);
    h.drop(ids[1]!);
    h.join('Dee', 'p_deekey12345');
    h.join('Eve', 'p_evekey12345');
    const a = h.join('Ann', 'p_friendkey0');
    const b = h.join('Bo', 'p_friendkey1');
    expect(h.welcome(a)).toBeTruthy();
    expect(h.welcome(b)).toBeTruthy();
    // The loss: six humans, 3v3.
    expect(h.humans()).toBeLessThanOrEqual(4);
  });

  it('an idle friend covered by a bot, a local seat joining, the friend playing again: never 5 humans', async () => {
    const { h, ids } = await full();
    await h.playing(ids);
    h.say(ids[0]!, input(1));
    h.later(91);
    expect(h.match.combatants().some((c) => c.away?.why === 'afk')).toBe(true);
    h.host.seatJoin(1, 'Couch');
    h.say(ids[0]!, input(2, 1));
    expect(h.match.combatants().some((c) => c.away)).toBe(false);
    // The loss: five humans (the seat took the idle friend's place in the count).
    expect(h.humans()).toBeLessThanOrEqual(4);
  });
  it('the held place is free again once the hold runs out: a newcomer gets in, and the original player is then refused', async () => {
    const { h, ids } = await full();
    await h.playing(ids);
    h.drop(ids[0]!);
    expect(h.reject(h.join('Dee', 'p_deekey12345'))).toMatch(/^match full/);
    h.later(61);
    expect(h.match.combatants().some((c) => c.away)).toBe(false);
    const eve = h.join('Eve', 'p_evekey12345');
    expect(h.welcome(eve)).toBeTruthy();
    expect(h.humans()).toBe(4);
    expect(h.reject(h.join('Ann', 'p_friendkey0'))).toMatch(/^match full/);
  });

  it('a connected spectator keeps their place: a newcomer is refused', async () => {
    const { h, ids } = await full();
    h.say(ids[0]!, { t: 'spectate', on: true });
    expect(h.match.spectatorCount).toBe(1);
    expect(h.reject(h.join('Dee', 'p_deekey12345'))).toMatch(/^match full/);
    // …and they can play again in their own place.
    h.say(ids[0]!, { t: 'spectate', on: false });
    expect(h.humans()).toBe(4);
  });

  it('a second local seat is refused while a dropped friend\'s place is held, and the friend gets it back', async () => {
    const h = await host();
    const ids = ['Ann', 'Bo'].map((n, i) => h.join(n, `p_friendkey${i}`));
    h.host.seatJoin(1, 'Couch');
    expect(h.humans()).toBe(4);
    h.drop(ids[0]!);
    h.host.seatJoin(2, 'Couch 2');
    const seat = h.local.filter((m): m is Extract<ServerMessage, { t: 'seat' }> => m.t === 'seat').at(-1);
    expect(seat).toMatchObject({ i: 2, slot: null, reason: expect.stringMatching(/full/) });
    expect(h.welcome(h.join('Ann', 'p_friendkey0'))).toBeTruthy();
    expect(h.humans()).toBe(4);
  });
});

/** The map format the host sends (`welcome.map`), read the way a guest whose reader stops at `max` reads it (session.ts → loadMap → migrateMapDocument). */
const readsAt = (map: MapDocument, max: number): string | null => {
  try {
    migrateMapDocument(map, MIGRATIONS, max);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

describe('a guest whose build does not know the mode is refused before a seat (browser host)', () => {
  it('Last Man Standing: an older build is told to reload, one that knows it plays', async () => {
    const h = await host(undefined, DEFAULT_RULES['core.lastman']);
    // (Builds know the mode since 8: net/handoff.ts MODE_READS.)
    for (const hv of [undefined, 7]) {
      const old = h.join('Old', 'p_oldkey12345', { hv });
      expect(h.welcome(old)).toBeUndefined();
      expect(h.reject(old)).toBe('This game plays Last Man Standing, which your page doesn\'t know yet. Reload the page to update, or pick another game.');
      expect(h.closedLinks.has(old)).toBe(true);
    }
    expect(h.seated.size).toBe(0);
    expect(h.welcome(h.join('Knows', 'p_knowskey123', { hv: 8 }))).toBeDefined();
    expect(h.welcome(h.join('New', 'p_newkey12345', { hv: CHECKPOINT_READS }))).toBeDefined();
  });

  it('Turned (Holdout where the fallen turn): an older build is told to reload, and plays Zombies as ever', async () => {
    const h = await host(undefined, { ...DEFAULT_RULES['core.zombies'], fall: 'turn', timeLimitSeconds: 240 });
    const old = h.join('Old', 'p_oldkey12345', { hv: 10 });
    expect(h.welcome(old)).toBeUndefined();
    expect(h.reject(old)).toBe('This game plays Turned, which your page doesn\'t know yet. Reload the page to update, or pick another game.');
    expect(h.welcome(h.join('New', 'p_newkey12345', { hv: 11 }))).toBeDefined();
    const waves = await host(undefined, DEFAULT_RULES['core.zombies']);
    expect(waves.welcome(waves.join('Old', 'p_oldkey12345', { hv: 10 }))).toBeDefined();
  });

  it('any other mode lets the older build in as ever', async () => {
    const h = await host();
    expect(h.welcome(h.join('Old', 'p_oldkey12345', { hv: undefined }))).toBeDefined();
  });
});

describe('MV01: a guest that cannot read the map is refused before a seat (browser host)', () => {
  const OLD = MAP_FORMAT_VERSION - 3;

  it('the older reader really refuses what this host sends (the fixture is sound)', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    expect(readsAt(h.welcome(a)!.map, OLD)).toMatch(/newer than this game supports/);
    expect(readsAt(h.welcome(a)!.map, MAP_FORMAT_VERSION)).toBeNull();
  });

  it('a guest saying it reads map formats up to an older version is refused before it gets a seat', async () => {
    const h = await host();
    // `mf`: the newest map format the guest reads (the hello's field since the fix).
    const old = h.join('Old', 'p_oldkey12345', { mf: OLD });
    // The loss: welcomed with a slot (a bot's place taken, on the roster), then exits on "invalid map".
    expect(h.welcome(old)).toBeUndefined();
    expect(h.seated.size).toBe(0);
    expect(h.reject(old)).toMatch(/map format/);
  });
  it('a guest with no `mf` (an older build) against a host above MF_INTRODUCED: refused before a seat, told to update', async () => {
    const map = yard4();
    (map as { formatVersion: number }).formatVersion = MF_INTRODUCED + 1;
    const h = await host(map);
    const old = h.join('Old', 'p_oldkey12345', { mf: undefined });
    expect(h.welcome(old)).toBeUndefined();
    expect(h.seated.size).toBe(0);
    expect(h.reject(old)).toMatch(/newer map format.*Reload the page to update/);
    expect(h.closedLinks.has(old)).toBe(true);
  });

  it('a guest with no `mf` at or below MF_INTRODUCED: joins as before (it checks the map itself)', async () => {
    const map = yard4();
    (map as { formatVersion: number }).formatVersion = MF_INTRODUCED;
    const h = await host(map);
    expect(h.welcome(h.join('Old', 'p_oldkey12345', { mf: undefined }))!.map.formatVersion).toBeLessThanOrEqual(MF_INTRODUCED);
    expect(h.seated.size).toBe(1);
  });

  it('a newer reader (a guest on a later build) still joins', async () => {
    const h = await host();
    const n = h.join('New', 'p_newkey12345', { mf: MAP_FORMAT_VERSION + 5 });
    expect(h.welcome(n)).toBeTruthy();
    expect(h.seated.size).toBe(1);
  });
});

describe('MV02: an incompatible second tab with the same browser key (browser host)', () => {
  it('control: a compatible second tab takes the place over (N07)', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    const slot = h.welcome(a)!.slot;
    const b = h.join('Ann', 'p_annkey1234');
    expect(h.welcome(b)!.slot).toBe(slot);
    expect(h.closedLinks.has(a)).toBe(true);
    expect(h.seated.size).toBe(1);
  });

  it('rollback with an open tab: an older build\'s tab with the same key does not displace the working guest', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    expect(h.seated.get(a)).toBe(h.welcome(a)!.slot);
    const b = h.join('Ann', 'p_annkey1234', { mf: MAP_FORMAT_VERSION - 3 });
    // The new tab can't read the map it was sent: it leaves (its link closes).
    const w = h.welcome(b);
    if (w) expect(readsAt(w.map, MAP_FORMAT_VERSION - 3)).toMatch(/newer/);
    h.drop(b);
    // The loss: the working tab was retired ("replaced by a new connection") and nobody is connected.
    expect(h.closedLinks.has(a)).toBe(false);
    expect(h.seated.size).toBe(1);
  });
  it('reload onto a changed build: the new tab (it reads this map) takes the place over, one owner', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    const slot = h.welcome(a)!.slot;
    const b = h.join('Ann', 'p_annkey1234', { mf: MAP_FORMAT_VERSION + 1 });
    expect(h.welcome(b)!.slot).toBe(slot);
    expect(h.closedLinks.has(a)).toBe(true);
    expect([...h.seated.keys()]).toEqual([b]);
  });

  it('a refused replacement leaves the old link usable: it still plays and is answered', async () => {
    const h = await host();
    const a = h.join('Ann', 'p_annkey1234');
    await h.playing([a]);
    const b = h.join('Ann', 'p_annkey1234', { mf: MAP_FORMAT_VERSION - 1 });
    expect(h.reject(b)).toMatch(/map format/);
    h.drop(b);
    h.say(a, { t: 'ping', id: 7, ct: 1 });
    expect(h.got(a).some((m) => m.t === 'pong' && m.id === 7)).toBe(true);
    expect(h.reject(a)).toBeUndefined();
    expect(h.seated.get(a)).toBe(h.welcome(a)!.slot);
    expect(h.entries('Ann')).toBe(1);
  });
});
