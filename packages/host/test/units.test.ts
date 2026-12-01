import { EventEmitter } from 'node:events';
import { mkdtempSync, readFileSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { ChildProcess } from 'node:child_process';
import { describe, expect, it, vi } from 'vitest';
import { Unzipper } from '@tiletrigger/shared/peerZip';
import { DEFAULT_RULES, applyServerRules, claimsOfficial, parseAdvert, rulesForMode, setServerRule, validateBotSet, type BotSet, type MapDocument, type ServerRules } from '@tiletrigger/shared';
import { TicketSigner, verifyTicket } from '@tiletrigger/server/tickets';
import { LobbyAdvertiser } from '../src/advertiser.ts';
import { BanList } from '../src/bans.ts';
import { COMMANDS, complete, findMap, findMode, findPlayer, parseCommand, parseDuration, runMatchCommand, type MatchCommandTarget } from '../src/commands.ts';
import { ConfigError, DEFAULT_HUB, loadConfig, parseConfig } from '../src/config.ts';
import { liveArgs, originAllowed, ownPage, startConfig } from '../src/control.ts';
import { appWindowArgs, browserCandidates, findAppBrowser } from '../src/appWindow.ts';
import { LogBuffer, launcherCsp, launcherPage, mapCatalog } from '../src/launcher.ts';
import { DEFAULT_MAPS_DIR, TICKET_KEYS_REFETCH_MS, TICKET_KEYS_RETRY_MS, TicketKeys, suiteIds } from '../src/host.ts';
import { syncMaps } from '../src/published.ts';
import { loadMap as loadMapDoc, mapContentHash, serializeMap } from '@tiletrigger/shared';

/** The rules side of a match target, for fakes that don't use it. */
const noRules = () => ({
  rules: () => ({ set: {}, now: { ...DEFAULT_RULES['core.tdm'] }, map: 'frost_basin', pending: [] }),
  setRule: () => null,
  setLive: () => undefined,
  live: () => ({ maxPlayers: 16, motd: null, afkSeconds: 90, idleKickMinutes: 10 }),
});
import { admitWhenOpen, iceForLibdatachannel, makeJoinCode } from '../src/hubLink.ts';
import { LINK_LIMITS, peerConn, type DataLike } from '../src/peerConn.ts';
import { Supervisor } from '../src/supervisor.ts';
import type { PlayerInfo } from '@tiletrigger/server/server';
import type { GameMode, HostCommand, RotationState } from '@tiletrigger/shared';

const tmp = () => mkdtempSync(join(tmpdir(), 'tt-host-'));

describe('Host Service settings', () => {
  it('defaults to the official hub, Frost Basin, listed, 16 people', () => {
    const c = parseConfig({});
    expect(c).toMatchObject({ hub: DEFAULT_HUB, map: 'frost_basin', visibility: 'listed', maxPlayers: 16, botFill: 24 });
  });

  it('reads the environment over a JSON file, and refuses what is off', () => {
    const files: Record<string, string> = { '/cfg/host.json': JSON.stringify({ MAP: 'sandgate', botFill: 10, SERVER_NAME: 'From file' }) };
    const c = loadConfig({ HOST_CONFIG: 'host.json', BOT_FILL: '128', MODE: 'core.tdm' }, '/cfg', (p) => files[p]!);
    expect(c).toMatchObject({ map: 'sandgate', botFill: 128, mode: 'core.tdm', name: 'From file' });
    expect(() => loadConfig({ HOST_CONFIG: 'host.json' }, '/cfg', () => '{"SHELL":"rm -rf"}')).toThrow(ConfigError);
    expect(() => parseConfig({ botFill: 129 })).toThrow(/BOT_FILL/);
    expect(() => parseConfig({ mode: 'core.chess' })).toThrow(/MODE/);
    expect(() => parseConfig({ joinCode: 'ABCDE1' })).toThrow(/JOIN_CODE/);
    expect(() => parseConfig({ adminToken: 'short' })).toThrow(/ADMIN_TOKEN/);
    // Plain http only for a hub on this machine or the home network.
    expect(() => parseConfig({ hub: 'http://example.com' })).toThrow(/https/);
    expect(parseConfig({ hub: 'http://127.0.0.1:9000/' }).hub).toBe('http://127.0.0.1:9000');
    // A map that isn't a suite ID is a file path (a community map), resolved from where it was started.
    expect(parseConfig({ map: 'my maps/arena.json' }, '/home/me').map).toBe('/home/me/my maps/arena.json');
  });

  it("lets the /host page set only checked settings, a suite map by ID, never a path or the hub", () => {
    const base = parseConfig({ hub: 'http://127.0.0.1:9000' });
    const suite = new Set(['frost_basin', 'sandgate']);
    expect(startConfig({ map: 'sandgate', botFill: 32, visibility: 'code', adminToken: 'longenough' }, base, suite)).toMatchObject({ map: 'sandgate', botFill: 32, visibility: 'code', hub: 'http://127.0.0.1:9000', adminToken: 'longenough' });
    expect(() => startConfig({ map: '../../etc/passwd' }, base, suite)).toThrow(ConfigError);
    expect(() => startConfig({ map: 'not_ours' }, base, suite)).toThrow(ConfigError);
    expect(() => startConfig({ hub: 'https://evil.example' }, base, suite)).toThrow(/unknown setting/);
    expect(() => startConfig({ playlist: '/tmp/x.json' }, base, suite)).toThrow(/unknown setting/);
  });
});

describe('server console commands', () => {
  it('parses commands, quoted words, and suggests near misses', () => {
    expect(parseCommand('  kick "Big Bob" camping  ')).toEqual({ ok: true, name: 'kick', args: ['Big Bob', 'camping'], rest: '"Big Bob" camping' });
    expect(parseCommand('/say hello all')).toMatchObject({ ok: true, name: 'say', rest: 'hello all' });
    expect(parseCommand('')).toBeNull();
    expect(parseCommand('kik bob')).toMatchObject({ ok: false });
    expect((parseCommand('rm -rf /') as { error: string }).error).toMatch(/unknown command/);
  });

  it('completes command names and maps', () => {
    expect(complete('ba', [])[0]).toEqual(['ban', 'bans']);
    expect(complete('map fr', ['frost_basin', 'sandgate'])[0]).toEqual(['frost_basin']);
  });

  it('offers and takes no mode that is put away (Horde, until it is reworked)', () => {
    expect(findMode('horde')).toBeNull();
    expect(findMode('core.horde')).toBeNull();
    expect(findMode('ctf')).toBe('core.ctf');
    expect(complete('mode ', [])[0]).not.toContain('horde');
    expect(COMMANDS.find((c) => c.name === 'mode')!.help).not.toMatch(/horde/);
  });

  it('reads durations and finds players and maps', () => {
    expect([parseDuration('30'), parseDuration('2h'), parseDuration('7d'), parseDuration('1w'), parseDuration('soon')]).toEqual([30, 120, 10080, 10080, null]);
    const players = [{ slot: 3, name: 'Bob' }, { slot: 7, name: 'Bobby' }, { slot: 9, name: 'Ann' }] as PlayerInfo[];
    expect((findPlayer(players, '#7') as PlayerInfo).name).toBe('Bobby');
    expect((findPlayer(players, 'bob') as PlayerInfo).slot).toBe(3);
    expect(findPlayer(players, 'bo')).toMatch(/matches/);
    expect((findPlayer(players, 'an') as PlayerInfo).slot).toBe(9);
    const maps = new Map([['frost_basin', 'Frost Basin'], ['sandgate', 'Sandgate']]);
    expect(findMap(maps, 'Frost Basin')).toBe('frost_basin');
    expect(findMap(maps, 'sand')).toBe('sandgate');
    expect(findMap(maps, 'moon')).toBeNull();
  });

  it('turns console commands into the admin commands in-game admins have', () => {
    const sent: unknown[] = [];
    const t: MatchCommandTarget = {
      players: () => [{ slot: 4, name: 'Griefer', pk: 'p_abcdefgh', kills: 0, deaths: 0, ping: 50, team: null, admin: false }],
      command: (cmd) => (sent.push(cmd), null),
      say: (text) => sent.push({ say: text }),
      currentMapId: () => 'frost_basin',
      teams: () => 'teams',
      setVisibility: (v) => sent.push({ v }),
      setName: (n) => sent.push({ n }),
      maps: new Map([['sandgate', 'Sandgate']]),
      rotation: () => ({ entries: [], shuffle: false, next: null, current: null }),
      presets: [],
      botSet: () => null,
      botSetPresets: [],
      ...noRules(),
      modes: () => ['core.tdm'],
    };
    expect(runMatchCommand('kick', ['griefer', 'spawn', 'camping'], '', t)).toBe('kicked Griefer');
    expect(runMatchCommand('ban', ['#4', '1d', 'cheating'], '', t)).toMatch(/banned Griefer for 1d \(guest/);
    expect(runMatchCommand('map', ['sandgate'], 'sandgate', t)).toMatch(/Sandgate/);
    expect(runMatchCommand('mode', ['ctf'], 'ctf', t)).toMatch(/Capture/);
    expect(runMatchCommand('bots', ['32'], '32', t)).toMatch(/32/);
    expect(runMatchCommand('teams', ['8'], '8', t)).toMatch(/8 each/);
    runMatchCommand('say', ['hi'], 'hi there', t);
    runMatchCommand('visibility', ['code'], 'code', t);
    expect(sent).toEqual([
      { c: 'kick', slot: 4, reason: 'spawn camping' },
      { c: 'ban', slot: 4, minutes: 1440, reason: 'cheating' },
      { c: 'map', map: 'sandgate' },
      { c: 'map', map: 'frost_basin', mode: 'core.ctf' },
      { c: 'bots', fill: 32 },
      { c: 'bots', teamSize: 8 },
      { say: 'hi there' },
      { v: 'code' },
    ]);
    expect(runMatchCommand('kick', ['nobody'], '', t)).toMatch(/no player/);
  });

  it('edits the map rotation with the command in-game admins send (the whole list), and skips', () => {
    const MAPS: Record<string, { name: string; modes: GameMode[] }> = { sandgate: { name: 'Sandgate', modes: ['core.tdm', 'core.deathmatch'] }, frost_basin: { name: 'Frost Basin', modes: ['core.tdm', 'core.deathmatch'] }, maple_court: { name: 'Maple Court', modes: ['core.tdm', 'core.ctf'] } };
    let state: RotationState = { entries: [], shuffle: false, next: null, current: null };
    const sent: HostCommand[] = [];
    const t: MatchCommandTarget = {
      players: () => [],
      command: (cmd) => {
        sent.push(cmd);
        if (cmd.c === 'rotation') {
          const entries = cmd.entries ?? state.entries;
          state = { entries: entries.map((e) => ({ map: e.map, mode: e.mode, name: MAPS[e.map]!.name })), shuffle: cmd.shuffle ?? state.shuffle, next: entries.length ? 0 : null, current: null, vote: cmd.vote ?? state.vote ?? true };
        }
        return null;
      },
      say: () => undefined,
      currentMapId: () => 'frost_basin',
      teams: () => '',
      setVisibility: () => undefined,
      setName: () => undefined,
      maps: new Map(Object.entries(MAPS).map(([id, m]) => [id, m.name])),
      rotation: () => state,
      presets: [{ format: 'tiletrigger.rotation', id: 'flags', name: 'Flags', description: '', family: 'objective', shuffle: true, maps: [{ map: 'maple_court', mode: 'core.ctf' }] }],
      modes: (id) => MAPS[id]?.modes ?? null,
      botSet: () => null,
      botSetPresets: [],
      ...noRules(),
    };
    expect(runMatchCommand('rotation', [], '', t)).toMatch(/empty/);
    expect(runMatchCommand('rotation', ['add', 'sandgate'], '', t)).toMatch(/1\. Sandgate · Team Deathmatch/);
    expect(runMatchCommand('rotation', ['add', 'maple_court', 'ctf'], '', t)).toMatch(/2\. Maple Court · Capture the Flag/);
    expect(runMatchCommand('rotation', ['add', 'frost_basin', 'ctf'], '', t)).toMatch(/can't play Capture the Flag/);
    expect(runMatchCommand('rotation', ['move', '2', 'up'], '', t)).toMatch(/1\. Maple Court/);
    expect(runMatchCommand('rotation', ['remove', '2'], '', t)).not.toMatch(/Sandgate/);
    expect(runMatchCommand('rotation', ['shuffle', 'on'], '', t)).toMatch(/shuffled/);
    expect(runMatchCommand('rotation', ['preset', 'flags'], '', t)).toMatch(/rotation set to Flags/);
    expect(runMatchCommand('rotation', ['preset', 'nope'], '', t)).toMatch(/flags +Flags: 1 maps/);
    expect(runMatchCommand('skip', [], '', t)).toMatch(/next map/);
    expect(sent.at(-1)).toEqual({ c: 'skip' });
    expect(sent[0]).toEqual({ c: 'rotation', entries: [{ map: 'sandgate', mode: 'core.tdm' }] });
    expect(complete('rotation a', [])).toEqual([['add'], 'a']);
    expect(complete('rotation add sa', ['sandgate'])).toEqual([['sandgate'], 'sa']);
    expect(complete('rotation preset f', [], ['flags'])).toEqual([['flags'], 'f']);
    // The next-map vote (MAP_VOTE): on and off with the command in-game admins send; the list says which.
    expect(runMatchCommand('rotation', ['vote', 'off'], '', t)).toMatch(/no vote between matches/);
    expect(sent.at(-1)).toEqual({ c: 'rotation', vote: false });
    expect(runMatchCommand('rotation', [], '', t)).toMatch(/Vote on the next map: off/);
    expect(runMatchCommand('rotation', ['vote', 'on'], '', t)).toMatch(/everyone votes/);
    expect(runMatchCommand('rotation', ['vote'], '', t)).toMatch(/usage: rotation vote on\|off \(now on\)/);
    expect(complete('rotation v', [])).toEqual([['vote'], 'v']);
    expect(complete('rotation vote o', [])).toEqual([['on', 'off'], 'o']);
  });

  it("the site's /host page changes a running match's rules and vote as console commands: known rules, checked values only", () => {
    expect(liveArgs('/api/vote', { on: false })).toEqual(['rotation', 'vote', 'off']);
    expect(liveArgs('/api/rules', { key: 'score', value: 60 })).toEqual(['rules', 'score', '60']);
    expect(liveArgs('/api/rules', { key: 'ff', value: 'half' })).toEqual(['rules', 'ff', 'half']);
    expect(liveArgs('/api/rules', { key: 'fall', value: true })).toEqual(['rules', 'fall', 'on']);
    expect(liveArgs('/api/rules', { key: 'time', value: null })).toEqual(['rules', 'time', 'default']);
    expect(liveArgs('/api/rules', { key: 'gravity', value: 'low', map: true })).toEqual(['rules', 'map', 'gravity', 'low']);
    expect(liveArgs('/api/rules', { key: 'teamnames', value: ['Red Fox', 'Blues'] })).toEqual(['rules', 'teamnames', 'Red', 'Fox,', 'Blues']);
    expect(() => liveArgs('/api/vote', { on: 'yes' })).toThrow(ConfigError);
    expect(() => liveArgs('/api/rules', { key: 'nope', value: 1 })).toThrow(ConfigError);
    expect(() => liveArgs('/api/rules', { key: 'score', value: 99999 })).toThrow(ConfigError);
    expect(() => liveArgs('/api/rules', { key: 'ff', value: 'half; quit' })).toThrow(ConfigError);
    expect(() => liveArgs('/api/rules', { key: 'teamcolors', value: ['red'] })).toThrow(ConfigError);
  });

  it('edits the bot set with the command in-game admins send (the whole set)', () => {
    let set: BotSet | null = null;
    const sent: HostCommand[] = [];
    const t: MatchCommandTarget = {
      players: () => [],
      command: (cmd) => {
        sent.push(cmd);
        if (cmd.c === 'bots' && cmd.botSet !== undefined) set = cmd.botSet === null ? null : validateBotSet(cmd.botSet)!.set;
        return null;
      },
      say: () => undefined,
      currentMapId: () => 'frost_basin',
      teams: () => '',
      setVisibility: () => undefined,
      setName: () => undefined,
      maps: new Map(),
      rotation: () => ({ entries: [], shuffle: false, next: null, current: null }),
      presets: [],
      modes: () => null,
      botSet: () => set,
      botSetPresets: [{ format: 'tiletrigger.botset', id: 'duo', name: 'Duo', description: '', fill: 'only', entries: [{ name: 'Ann', look: 'core.knight' }, { name: 'Bo' }] }],
      ...noRules(),
    };
    expect(runMatchCommand('botset', [], '', t)).toMatch(/Random bots/);
    expect(runMatchCommand('botset', ['preset', 'duo'], 'preset duo', t)).toMatch(/Duo: 2 bots only:\n 1\. Ann, core\.knight\n 2\. Bo/);
    expect(runMatchCommand('botset', ['add', 'Sir Clank', 'Iron Knight', 'hard', '2'], 'add "Sir Clank" "Iron Knight" hard 2', t)).toMatch(/3\. Sir Clank, core\.knight, hard, -, 2/);
    expect(runMatchCommand('botset', ['remove', '1'], 'remove 1', t)).not.toMatch(/Ann/);
    expect(runMatchCommand('botset', ['random'], 'random', t)).toMatch(/random bots fill the rest/);
    expect(runMatchCommand('botset', ['list'], 'list Zed, zombie; Yo, core.astronaut, easy', t)).toMatch(/1\. Zed, npc:zombie\n 2\. Yo, core\.astronaut, easy/);
    expect(runMatchCommand('botset', ['clear'], 'clear', t)).toMatch(/Random bots/);
    expect(sent.at(-1)).toEqual({ c: 'bots', botSet: null });
    expect(complete('botset p', [], [], ['duo'])).toEqual([['preset'], 'p']);
    expect(complete('botset preset d', [], [], ['duo'])).toEqual([['duo'], 'd']);
  });

  it('reads BOTSET: a preset name or a list, from the environment, a file or a page; never a file from a page', () => {
    expect(parseConfig({ botSet: 'knights_vs_space' }).botSet).toBe('knights_vs_space');
    expect(parseConfig({ botSet: { name: 'X', entries: [{ name: 'A' }] } }).botSet).toEqual({ name: 'X', entries: [{ name: 'A' }] });
    expect(parseConfig({}).botSet).toBeUndefined();
    expect(() => parseConfig({ botSet: 'x'.repeat(5000) })).toThrow(/BOTSET/);
    expect(loadConfig({ BOTSET: 'bots.json' }, '/', () => '{"name":"Mine","entries":[{"name":"Ann"}]}').botSet).toEqual({ name: 'Mine', entries: [{ name: 'Ann' }] });
    const base = parseConfig({ botSet: 'zombie_horde' });
    expect(startConfig({ botSet: 'Ann, core.knight; Bo' }, base, new Set(['frost_basin'])).botSet).toBe('Ann, core.knight; Bo');
    expect(startConfig({}, base, new Set(['frost_basin'])).botSet).toBe('zombie_horde');
    expect(startConfig({ botSet: '' }, base, new Set(['frost_basin'])).botSet).toBeUndefined();
    expect(() => startConfig({ botSet: '/etc/passwd.json' }, base, new Set(['frost_basin']))).toThrow(ConfigError);
    expect(() => startConfig({ botSet: { name: 'x' } }, base, new Set(['frost_basin']))).toThrow(ConfigError);
  });

  it('reads ROTATION from the environment or a config file, and refuses what is not map:mode or preset:<name>', () => {
    expect(parseConfig({ rotation: 'frost_basin:tdm, maple_court:core.ctf preset:flag_run', rotationShuffle: '1' })).toMatchObject({ rotation: ['frost_basin:tdm', 'maple_court:core.ctf', 'preset:flag_run'], rotationShuffle: true });
    expect(parseConfig({ rotation: [{ map: 'sandgate', mode: 'tdm' }, 'frost_basin'] }).rotation).toEqual(['sandgate:tdm', 'frost_basin']);
    expect(parseConfig({}).rotation).toBeUndefined();
    expect(() => parseConfig({ rotation: '../maps/x:tdm' })).toThrow(/ROTATION/);
    expect(loadConfig({ ROTATION: 'sandgate:tdm', ROTATION_SHUFFLE: 'on' }, '/').rotationShuffle).toBe(true);
    const base = parseConfig({});
    expect(startConfig({ rotation: ['sandgate:tdm'], rotationShuffle: true }, base, new Set(['frost_basin', 'sandgate']))).toMatchObject({ rotation: ['sandgate:tdm'], rotationShuffle: true });
    expect(() => startConfig({ rotation: 'sandgate:tdm; rm -rf' }, base, new Set(['frost_basin']))).toThrow(ConfigError);
  });
});

describe('ban list', () => {
  it('bans accounts by account and guests by browser key or address, and survives a restart', () => {
    const file = join(tmp(), 'bans.json');
    let now = 1_000_000;
    const bans = new BanList(file, () => now);
    bans.add({ name: 'Signed', sub: 'acct-1', pk: 'p_aaaaaaaa', address: '203.0.113.5' }, 0, 'cheating', 'Console');
    bans.add({ name: 'Guest', pk: 'p_bbbbbbbb', address: '198.51.100.7' }, 60, '', 'Admin');
    // An account ban holds on to the account only (the same person on a shared address isn't caught by it).
    expect(bans.check({ name: 'x', sub: 'acct-1' })).toMatch(/banned.*cheating/);
    expect(bans.check({ name: 'x', address: '203.0.113.5' })).toBeNull();
    expect(bans.check({ name: 'x', pk: 'p_bbbbbbbb' })).toMatch(/banned/);
    expect(bans.check({ name: 'x', address: '198.51.100.7' })).toMatch(/until/);
    expect(JSON.parse(readFileSync(file, 'utf8')).bans).toHaveLength(2);
    // Another process (the match process) reads the same file.
    const again = new BanList(file, () => now);
    expect(again.list().map((b) => b.name)).toEqual(['Signed', 'Guest']);
    now += 61 * 60_000;
    expect(again.check({ name: 'x', pk: 'p_bbbbbbbb' })).toBeNull();
    expect(again.remove('signed')).toBe(1);
    utimesSync(file, new Date(), new Date(Date.now() + 5000));
    expect(bans.list()).toHaveLength(0);
    expect(() => bans.add({ name: 'Nobody' }, 0, '', 'x')).toThrow(/nothing to ban/);
  });
});

describe('listing', () => {
  it('lists the host as a dedicated host, and refuses names that pass for official', () => {
    const ad = { code: 'ABC234', name: 'Dave’s 48v48', host: 'Dave', map: 'Frost Basin', mode: 'core.tdm', players: 1, max: 16, version: 4, relay: true };
    expect(parseAdvert({ ...ad, hostType: 'dedicated' })?.hostType).toBe('dedicated');
    expect(parseAdvert({ ...ad, hostType: 'official' })?.hostType).toBeUndefined();
    expect(parseAdvert({ ...ad, official: true })).not.toHaveProperty('official');
    // A region the game knows is kept; anything else is dropped.
    expect(parseAdvert({ ...ad, region: 'eu' })?.region).toBe('eu');
    expect(parseAdvert({ ...ad, region: 'moon' })).not.toHaveProperty('region');
    for (const fake of ['Official EU #1', 'ToshiroPlay servers', 'T1le Tr1gger 0fficial', 'tile-trigger staff', 'OFFICIAL']) expect(claimsOfficial(fake), fake).toBe(true);
    for (const fine of ["Dave's 48v48", 'Frost Friday', 'Trigger happy', 'Tiles and more']) expect(claimsOfficial(fine), fine).toBe(false);
  });

  it('keeps the listing up: lists, checks in, lists again after the hub forgot it, takes it down', async () => {
    const calls: string[] = [];
    let forgotten = false;
    const fetcher = (async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method} ${url.replace('http://hub/lobby/games', '')}`);
      if (init?.method === 'POST') return new Response(JSON.stringify({ id: 'abc123abc123', secret: 's' }), { status: 201 });
      if (init?.method === 'PUT') return new Response(null, { status: forgotten ? 404 : 204 });
      return new Response(null, { status: 204 });
    }) as typeof fetch;
    const ad = new LobbyAdvertiser('http://hub', () => ({ code: 'ABC234', name: 'n', host: 'h', map: 'm', mode: 'core.tdm', players: 0, max: 16, relay: false }), () => undefined, fetcher, 1e9);
    await ad.tick();
    await ad.tick();
    forgotten = true;
    await ad.tick();
    expect(ad.listed).toBe(true);
    await ad.stop();
    expect(calls).toEqual(['POST ', 'PUT /abc123abc123', 'PUT /abc123abc123', 'POST ', 'DELETE /abc123abc123']);
  });

  it('keeps trying while the hub is down', async () => {
    let down = true;
    const fetcher = (async () => {
      if (down) throw new Error('ECONNREFUSED');
      return new Response(JSON.stringify({ id: 'abc123abc123', secret: 's' }), { status: 201 });
    }) as unknown as typeof fetch;
    const ad = new LobbyAdvertiser('http://hub', () => ({ code: 'ABC234', name: 'n', host: 'h', map: 'm', mode: 'core.tdm', players: 0, max: 16, relay: false }), () => undefined, fetcher, 1e9);
    await ad.tick();
    expect(ad.listed).toBe(false);
    expect(ad.error).toMatch(/couldn't reach/);
    down = false;
    await ad.tick();
    expect(ad.listed).toBe(true);
  });
});

/** A fake PeerJS DataConnection. */
class FakeDc extends EventEmitter implements DataLike {
  open = true;
  sent: (string | Uint8Array)[] = [];
  closed = false;
  bufferSize = 0;
  constructor(readonly metadata: unknown) {
    super();
  }
  send(d: string | Uint8Array) {
    this.sent.push(d);
  }
  close() {
    this.closed = true;
    this.open = false;
    this.emit('close');
  }
}

describe("a player's WebRTC link", () => {
  it('sends the compressed stream the browser expects, and counts its bytes', () => {
    const dc = new FakeDc({ z: 1 });
    const conn = peerConn(dc);
    const text = JSON.stringify({ t: 'snapshot', players: Array.from({ length: 50 }, (_, i) => ({ s: i, p: [i, 1, i] })) });
    const bytes = conn.send(text);
    const unzip = new Unzipper();
    const out = dc.sent.map((p) => unzip.piece(p as Uint8Array)).filter(Boolean);
    expect(out).toEqual([text]);
    expect(bytes).toBeLessThan(text.length / 2);
  });

  it("refuses binary or oversized messages from a player, and drops a player who can't keep up", async () => {
    vi.useFakeTimers();
    const dc = new FakeDc({ z: 1 });
    const conn = peerConn(dc);
    const got: string[] = [];
    conn.onMessage((t) => got.push(t));
    let closed = false;
    conn.onClose(() => (closed = true));
    dc.emit('data', '{"t":"ready"}');
    dc.emit('data', new Uint8Array([1, 2]));
    vi.advanceTimersByTime(LINK_LIMITS.closeDelayMs + 1);
    expect(got).toEqual(['{"t":"ready"}']);
    expect(dc.closed && closed).toBe(true);
    const slow = new FakeDc({ z: 1 });
    const c2 = peerConn(slow);
    slow.bufferSize = LINK_LIMITS.maxBacklog + 1;
    expect(c2.send('{"t":"snapshot"}')).toBe(0);
    vi.advanceTimersByTime(LINK_LIMITS.closeDelayMs + 1);
    expect(slow.closed).toBe(true);
    const big = new FakeDc({});
    peerConn(big).onMessage(() => undefined);
    big.emit('data', 'x'.repeat(70 * 1024));
    vi.advanceTimersByTime(LINK_LIMITS.closeDelayMs + 1);
    expect(big.closed).toBe(true);
    vi.useRealTimers();
  });
});

describe("a player's WebRTC link, up while the page is busy", () => {
  it('reports the peer connection up while it is connected and open, not once closing', () => {
    const dc = new FakeDc({ z: 1 }) as FakeDc & { peerConnection?: unknown };
    const state = { connectionState: 'connected' };
    dc.peerConnection = state;
    const conn = peerConn(dc);
    expect(conn.up?.()).toBe(true);
    state.connectionState = 'disconnected';
    expect(conn.up?.()).toBe(false);
    state.connectionState = 'connected';
    vi.useFakeTimers();
    try {
      conn.close(4009, 'no answer');
      expect(conn.up?.()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
    // No peer connection to ask (a test double): not up.
    expect(peerConn(new FakeDc({})).up?.()).toBe(false);
  });
});

describe("a player's WebRTC link, closed by the server", () => {
  it('stays open for a last message until the player hangs up, and closes on its own after closeWaitMs', () => {
    vi.useFakeTimers();
    try {
      // The player reads the reject and leaves: the link closes then, not on a timer.
      const dc = new FakeDc({ z: 1 });
      const conn = peerConn(dc);
      let closed = false;
      conn.onClose(() => (closed = true));
      conn.send('{"t":"reject","reason":"kicked"}');
      conn.close(4003, 'kicked');
      expect(conn.send('{"t":"snapshot"}')).toBe(0);
      vi.advanceTimersByTime(LINK_LIMITS.closeDelayMs + 1);
      expect(dc.closed || closed).toBe(false);
      dc.close();
      expect(closed).toBe(true);
      // A player that never hangs up: closed after closeWaitMs.
      const mute = new FakeDc({ z: 1 });
      const c2 = peerConn(mute);
      let closed2 = false;
      c2.onClose(() => (closed2 = true));
      c2.close(4005, 'travel');
      vi.advanceTimersByTime(LINK_LIMITS.closeWaitMs - 1);
      expect(mute.closed).toBe(false);
      vi.advanceTimersByTime(2);
      expect(mute.closed && closed2).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("the hub's ticket keys", () => {
  it('a fetch that failed is tried again in a few seconds, not after the 30 s between refreshes', async () => {
    vi.useFakeTimers();
    try {
      const signer = new TicketSigner();
      let up = false;
      let asked = 0;
      const fetcher = (async () => {
        asked++;
        if (!up) throw new Error('timed out');
        return new Response(JSON.stringify(signer.keys()), { status: 200 });
      }) as unknown as typeof fetch;
      const keys = new TicketKeys('http://hub.test', fetcher);
      await keys.refresh();
      expect(asked).toBe(1);
      up = true;
      await vi.advanceTimersByTimeAsync(TICKET_KEYS_RETRY_MS + 1);
      expect(asked).toBe(2);
      expect(keys.verify(signer.sign('acct-1', 'ABCDEF').ticket, 'ABCDEF')).toMatchObject({ sub: 'acct-1' });
      // Keys in hand: no more timers.
      await vi.advanceTimersByTimeAsync(TICKET_KEYS_REFETCH_MS * 2);
      expect(asked).toBe(2);
      keys.stop();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('WebRTC and relay details', () => {
  it("escapes coturn's REST usernames for libdatachannel", () => {
    const [stun, turn] = iceForLibdatachannel([{ urls: 'stun:x:3478' }, { urls: ['turn:x:3478'], username: '1798403600:s_ABC234.host', credential: 'a+b/c=' }]);
    expect(stun).toEqual({ urls: 'stun:x:3478' });
    expect(turn).toEqual({ urls: ['turn:x:3478'], username: '1798403600%3As_ABC234.host', credential: 'a%2Bb%2Fc%3D' });
    expect(makeJoinCode()).toMatch(/^[A-HJKMNP-Z2-9]{6}$/);
  });

  it('checks account tickets: signature, join code, expiry', () => {
    const hub = new TicketSigner();
    const keys = new Map(hub.keys().keys.map((k) => [k.kid, k.x]));
    const { ticket } = hub.sign('acct-42', 'ABC234', 1_000_000);
    expect(verifyTicket(ticket, 'ABC234', keys, 1_000_000)?.sub).toBe('acct-42');
    expect(verifyTicket(ticket, 'XYZ789', keys, 1_000_000)).toBeNull();
    expect(verifyTicket(ticket, 'ABC234', keys, 1_000_000 + 121_000)).toBeNull();
    const forged = `${Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(ticket.split('.')[0]!, 'base64url').toString()), sub: 'admin' })).toString('base64url')}.${ticket.split('.')[1]}`;
    expect(verifyTicket(forged, 'ABC234', keys, 1_000_000)).toBeNull();
    expect(verifyTicket(new TicketSigner().sign('a', 'ABC234', 1_000_000).ticket, 'ABC234', keys, 1_000_000)).toBeNull();
  });
});

describe('control API', () => {
  it('lets only the official site and local pages use it', () => {
    expect(originAllowed('https://trigger.toshiroplay.com')).toBe(true);
    expect(originAllowed('http://localhost:5173')).toBe(true);
    expect(originAllowed('http://127.0.0.1:4173')).toBe(true);
    expect(originAllowed('https://evil.example')).toBe(false);
    expect(originAllowed('https://trigger.toshiroplay.com.evil.example')).toBe(false);
    expect(originAllowed('http://trigger.toshiroplay.com')).toBe(false);
    expect(originAllowed('null')).toBe(false);
    expect(originAllowed('https://friend.example', ['https://friend.example'])).toBe(true);
  });

  it("gives the console only to the launcher's own page", () => {
    expect(ownPage('http://127.0.0.1:7797', 7797)).toBe(true);
    expect(ownPage('http://localhost:7797', 7797)).toBe(true);
    expect(ownPage(undefined, 7797)).toBe(true);
    // The site's /host page and other local pages use the API, not the console.
    expect(ownPage('https://trigger.toshiroplay.com', 7797)).toBe(false);
    expect(ownPage('http://localhost:5173', 7797)).toBe(false);
  });
});

describe('launcher', () => {
  it('keeps the last console lines, numbered, and starts a page over after a restart', () => {
    const b = new LogBuffer(5);
    b.push('log', 'a\nb');
    b.push('cmd', 'status', 'launcher');
    expect(b.since(0)).toMatchObject({ next: 3, reset: false, lines: [{ n: 1, text: 'a' }, { n: 2, text: 'b' }, { n: 3, kind: 'cmd', from: 'launcher' }] });
    for (let i = 0; i < 10; i++) b.push('out', `x${i}`);
    const r = b.since(3);
    expect(r.lines).toHaveLength(5);
    expect(r.lines[0]!.n).toBe(9);
    expect(b.since(13)).toEqual({ lines: [], next: 13, reset: false });
    expect(b.since(500)).toMatchObject({ reset: true, next: 13 });
  });

  it("lists our maps with their names and modes, and nothing in the page's data can end its script", () => {
    const maps = mapCatalog(DEFAULT_MAPS_DIR, suiteIds(DEFAULT_MAPS_DIR));
    expect(maps.length).toBeGreaterThan(20);
    expect(maps.find((m) => m.id === 'frost_basin')).toMatchObject({ name: 'Frost Basin', modes: expect.arrayContaining([expect.objectContaining({ id: 'core.tdm', team: true })]) });
    // Test maps (metadata.testOnly: maps/test_coverage.json) aren't offered.
    expect(maps.some((m) => m.id === 'test_coverage')).toBe(false);
    const html = launcherPage({ version: '1.0.0', commands: COMMANDS, maps: [{ id: 'x', name: '</script><script>alert(1)</script>', modes: [] }], site: 'https://trigger.toshiroplay.com' }, 'N0NCE');
    expect(html).not.toContain('</script><script>alert(1)');
    expect(html.match(/<script nonce="N0NCE">/g)).toHaveLength(1);
    expect(launcherCsp('N0NCE', 'https://trigger.toshiroplay.com')).toMatch(/script-src 'nonce-N0NCE'.*connect-src 'self'.*frame-ancestors 'none'/);
  });

  it('opens from the console with launcher', () => {
    expect(parseCommand('launcher')).toMatchObject({ ok: true, name: 'launcher' });
  });
});

/** A fake match process. */
class FakeChild extends EventEmitter {
  sent: unknown[] = [];
  killed: string | null = null;
  send(m: unknown) {
    this.sent.push(m);
    return true;
  }
  kill(sig: string) {
    this.killed = sig;
    queueMicrotask(() => this.emit('exit', null, sig));
    return true;
  }
}

describe('supervisor', () => {
  const config = parseConfig({});
  const policy = { firstDelayMs: 10, maxDelayMs: 40, maxCrashes: 3, windowMs: 60_000, hangMs: 60_000, stopGraceMs: 50 };

  it('restarts a crashed match under the same join code, and stops after a crash loop', async () => {
    const children: FakeChild[] = [];
    const sup = new Supervisor(() => (children.push(new FakeChild()), children.at(-1) as unknown as ChildProcess), () => undefined, policy);
    await sup.start(config);
    children[0]!.emit('message', { t: 'up', code: 'ABC234', token: 'tok123456' });
    expect(sup.state).toBe('running');
    children[0]!.emit('exit', 1, null);
    expect(sup.state).toBe('restarting');
    await vi.waitFor(() => expect(children).toHaveLength(2));
    expect(children[1]!.sent[0]).toMatchObject({ t: 'start', resume: { code: 'ABC234', token: 'tok123456' } });
    children[1]!.emit('exit', 1, null);
    await vi.waitFor(() => expect(children).toHaveLength(3));
    children[2]!.emit('exit', 1, null);
    expect(sup.state).toBe('crashloop');
    expect(sup.status().lastError?.summary).toMatch(/stopped unexpectedly/);
  });

  it("doesn't restart a server that can't start (a bad setting), and stops cleanly", async () => {
    const children: FakeChild[] = [];
    const sup = new Supervisor(() => (children.push(new FakeChild()), children.at(-1) as unknown as ChildProcess), () => undefined, policy);
    await sup.start(config);
    children[0]!.emit('message', { t: 'failed', error: 'MAP x is not one of our maps' });
    children[0]!.emit('exit', 3, null);
    expect(sup.state).toBe('stopped');
    expect(sup.status().lastError?.summary).toMatch(/MAP x/);
    await sup.start(config);
    children[1]!.emit('message', { t: 'up', code: 'ABC234', token: 'tok123456' });
    const stopping = sup.stop();
    expect(children[1]!.sent.at(-1)).toMatchObject({ t: 'stop' });
    children[1]!.emit('exit', 0, null);
    await stopping;
    expect(sup.state).toBe('stopped');
    expect(children).toHaveLength(2);
  });

  it('kills a hung match process (no status) and restarts it', async () => {
    const children: FakeChild[] = [];
    const sup = new Supervisor(() => (children.push(new FakeChild()), children.at(-1) as unknown as ChildProcess), () => undefined, { ...policy, hangMs: 60 });
    await sup.start(config);
    await vi.waitFor(() => expect(children[0]!.killed).toBe('SIGKILL'), { timeout: 2000 });
    await vi.waitFor(() => expect(children.length).toBeGreaterThanOrEqual(2), { timeout: 2000 });
    expect(sup.status().lastError?.summary).toMatch(/stopped responding/);
    await sup.stop();
  });
});

describe("a friend's connection is admitted once", () => {
  /** A PeerJS DataConnection whose channel is already open when handed over (node-datachannel), its own open event late. */
  class LateOpenConn extends EventEmitter {
    open = false;
    closed = false;
    dataChannel = { readyState: 'open', onopen: null as ((e: unknown) => void) | null };
    constructor() {
      super();
      // What PeerJS does with the channel's open event: mark the connection open and say so.
      this.dataChannel.onopen = () => {
        this.open = true;
        this.emit('open');
      };
    }
    close() {
      this.closed = true;
    }
  }

  it('admits on the first "open" only, whether PeerJS saw the event or hubLink supplied it', async () => {
    const conn = new LateOpenConn();
    const admitted: unknown[] = [];
    admitWhenOpen(conn, (c) => admitted.push(c), 5000);
    // hubLink gives PeerJS the open event it missed...
    await vi.waitFor(() => expect(admitted).toHaveLength(1), { timeout: 2000 });
    // ...then libdatachannel's replayed event arrives and PeerJS says "open" again: one player, not two.
    conn.dataChannel.onopen?.({ type: 'open' });
    expect(admitted).toHaveLength(1);
    expect(conn.closed).toBe(false);
  });

  it("refuses a second player on one channel (two deflate streams would garble the friend's)", () => {
    const dc = new FakeDc({ z: 1 });
    peerConn(dc);
    expect(() => peerConn(dc)).toThrow(/already has a player/);
  });
});

describe('published maps on a Host Service', () => {
  it('lays the published versions over its own maps, follows take-downs, and keeps going offline', async () => {
    const bundled = tmp();
    const dir = tmp();
    const { copyFileSync, readFileSync: read, existsSync } = await import('node:fs');
    for (const id of ['frost_basin', 'sandgate']) copyFileSync(join(DEFAULT_MAPS_DIR, `${id}.json`), join(bundled, `${id}.json`));
    const doc = (id: string, name: string, newId = id) => {
      const r = loadMapDoc(read(join(DEFAULT_MAPS_DIR, `${id}.json`), 'utf8'));
      if (!r.ok) throw new Error('map failed to load');
      return serializeMap({ ...r.map, metadata: { ...r.map.metadata, id: newId, name } });
    };
    let hub: Record<string, { text: string; hash: string; at: number }> | null = {};
    const fetcher = (async (url: string) => {
      if (!hub) throw new Error('offline');
      const m = /\/api\/v1\/maps(?:\/(\w+))?/.exec(url)!;
      if (!m[1]) return new Response(JSON.stringify({ maps: Object.entries(hub).map(([id, v]) => ({ id, hash: v.hash, at: v.at })) }));
      return hub[m[1]] ? new Response(hub[m[1]]!.text) : new Response('{}', { status: 404 });
    }) as unknown as typeof fetch;
    const name = (id: string) => JSON.parse(read(join(dir, `${id}.json`), 'utf8')).metadata.name;

    expect(await syncMaps(bundled, dir, 'http://hub', fetcher)).toMatchObject({ published: 0, online: true });
    expect(name('frost_basin')).toBe('Frost Basin');
    // Published a day after the bundled Frost Basin's release, so newer than it (shared publishedChoice.ts).
    const released = Date.parse(JSON.parse(read(join(DEFAULT_MAPS_DIR, 'frost_basin.json'), 'utf8')).metadata.release.releasedAt);
    hub = { frost_basin: { text: doc('frost_basin', 'Frost Basin Fixed'), hash: 'h1', at: released + 86_400_000 }, owner_new: { text: doc('sandgate', 'New One', 'owner_new'), hash: 'h2', at: 2 } };
    expect(await syncMaps(bundled, dir, 'http://hub', fetcher)).toMatchObject({ published: 2, added: ['owner_new'] });
    expect(name('frost_basin')).toBe('Frost Basin Fixed');
    expect(suiteIds(dir).has('owner_new')).toBe(true);
    // The hub can't be reached: everything stays as it was.
    const saved = hub;
    hub = null;
    expect(await syncMaps(bundled, dir, 'http://hub', fetcher)).toMatchObject({ online: false, published: 2 });
    expect(name('frost_basin')).toBe('Frost Basin Fixed');
    // Taken down: back to the map that came with it; the added one goes.
    expect(Object.keys(saved)).toHaveLength(2);
    hub = {};
    await syncMaps(bundled, dir, 'http://hub', fetcher);
    expect(name('frost_basin')).toBe('Frost Basin');
    expect(existsSync(join(dir, 'owner_new.json'))).toBe(false);
  });
});

describe('published maps older than the ones that came with the Host Service', () => {
  it('keeps its own map when it changed since the published version or is a later revision, until the owner publishes again', async () => {
    const { copyFileSync, readFileSync: read, writeFileSync: write } = await import('node:fs');
    const bundled = tmp();
    const dir = tmp();
    const own = join(bundled, 'frost_basin.json');
    copyFileSync(join(DEFAULT_MAPS_DIR, 'frost_basin.json'), own);
    const load = (text: string) => {
      const r = loadMapDoc(text, undefined, { forEditing: true });
      if (!r.ok) throw new Error('map failed to load');
      return r.map;
    };
    const shippedMap = load(read(own, 'utf8'));
    const rel = shippedMap.metadata.release!;
    expect(rel.revision).toBeGreaterThan(1);
    /** Frost Basin under another name, stamped as the given revision (its block describes it: the hash leaves the block out). */
    const variant = (name: string, versionId: string, revision: number) => {
      const m = { ...shippedMap, metadata: { ...shippedMap.metadata, name } };
      const hash = mapContentHash(m);
      const map = { ...m, metadata: { ...m.metadata, release: { ...rel, versionId, revision, contentHash: hash } } };
      return { map, text: serializeMap(map), hash };
    };
    let hub: Record<string, { text: string; hash: string; at: number; release?: unknown }> = {};
    const fetcher = (async (url: string) => {
      const m = /\/api\/v1\/maps(?:\/(\w+))?/.exec(url)!;
      if (!m[1]) return new Response(JSON.stringify({ maps: Object.entries(hub).map(([id, v]) => ({ id, hash: v.hash, at: v.at, ...(v.release ? { release: v.release } : {}) })) }));
      return hub[m[1]] ? new Response(hub[m[1]]!.text) : new Response('{}', { status: 404 });
    }) as unknown as typeof fetch;
    const name = () => JSON.parse(read(join(dir, 'frost_basin.json'), 'utf8')).metadata.name;
    const lines: string[] = [];
    const log = (l: string) => lines.push(l);
    const later = Date.parse(rel.releasedAt) + 86_400_000;

    // An older revision published after the bundled one was released (a hub that doesn't list release blocks: read from the file).
    const older = variant('Frost Basin Older', 'v_aaaaaaaaaaaaaaaa', rel.revision - 1);
    hub = { frost_basin: { text: older.text, hash: older.hash, at: later } };
    expect(await syncMaps(bundled, dir, 'http://hub', fetcher, log)).toMatchObject({ published: 0, online: true });
    expect(name()).toBe('Frost Basin');
    expect(lines.join('\n')).toMatch(/frost_basin: the version that came with the service \(.*older revision/);

    // The owner publishes a newer revision: it is used.
    const newer = variant('Frost Basin Newer', 'v_bbbbbbbbbbbbbbbb', rel.revision + 1);
    hub = { frost_basin: { text: newer.text, hash: newer.hash, at: later + 1000, release: { mapId: rel.mapId, versionId: 'v_bbbbbbbbbbbbbbbb', revision: rel.revision + 1, current: true } } };
    expect(await syncMaps(bundled, dir, 'http://hub', fetcher, log)).toMatchObject({ published: 1 });
    expect(name()).toBe('Frost Basin Newer');

    // The service is updated with a map changed since that published revision (its block records it): its own again.
    write(own, serializeMap({ ...newer.map, metadata: { ...newer.map.metadata, name: 'Frost Basin Rebuilt' } }));
    expect(await syncMaps(bundled, dir, 'http://hub', fetcher, log)).toMatchObject({ published: 0 });
    expect(name()).toBe('Frost Basin Rebuilt');
    expect(lines.at(-1)).toMatch(/which the built-in map has changed since/);
  });
});

describe('the launcher window', () => {
  it('prefers Edge on Windows, then Chrome', () => {
    const env = { 'ProgramFiles(x86)': 'C:\\Program Files (x86)', ProgramFiles: 'C:\\Program Files', LOCALAPPDATA: 'C:\\Users\\a\\AppData\\Local' };
    const all = browserCandidates('win32', env);
    expect(all[0]).toBe('C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe');
    const chromeOnly = (p: string) => p.endsWith('Google\\Chrome\\Application\\chrome.exe') && p.startsWith('C:\\Program Files\\');
    expect(findAppBrowser('win32', env, chromeOnly)).toBe('C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe');
  });
  it('looks on the PATH on Linux and finds nothing without a Chromium browser', () => {
    expect(findAppBrowser('linux', { PATH: '/usr/bin:/bin' }, (p) => p === '/usr/bin/chromium')).toBe('/usr/bin/chromium');
    expect(findAppBrowser('linux', { PATH: '/usr/bin' }, () => false)).toBeNull();
  });
  it('opens the page as an app with a profile of its own', () => {
    const a = appWindowArgs('http://127.0.0.1:7790/#key=k', '/state/launcher-window');
    expect(a).toContain('--app=http://127.0.0.1:7790/#key=k');
    expect(a).toContain('--user-data-dir=/state/launcher-window');
    expect(a).toContain('--no-first-run');
  });
});

describe('Host Service match rules (parity with the browser host)', () => {
  const field: MapDocument = { metadata: { id: 'frost_basin', name: 'Frost Basin', supportedModes: ['core.tdm'] }, teamSetup: null } as unknown as MapDocument;
  /** A match target that keeps RULES like the server does (applied at the "restart"). */
  const target = () => {
    let set: ServerRules = {};
    let now = rulesForMode(field, 'core.tdm');
    const live = { maxPlayers: 16, motd: null as string | null, afkSeconds: 90, idleKickMinutes: 10 };
    const sent: unknown[] = [];
    const t: MatchCommandTarget = {
      players: () => [],
      command: (cmd) => {
        sent.push(cmd);
        if (cmd.c === 'restart') now = applyServerRules(now, set, field, 16).rules;
        return null;
      },
      say: () => undefined,
      currentMapId: () => 'frost_basin',
      teams: () => '',
      setVisibility: () => undefined,
      setName: () => undefined,
      maps: new Map([['frost_basin', 'Frost Basin']]),
      rotation: () => ({ entries: [], shuffle: false, next: null, current: null }),
      presets: [],
      modes: () => ['core.tdm'],
      botSet: () => null,
      botSetPresets: [],
      rules: () => ({ set, now, map: 'frost_basin', pending: [] }),
      setRule: (key, value, _by, where) => ((set = setServerRule(set, key, value, { mode: now.mode, ...(where?.map ? { map: 'frost_basin' } : {}) })), null),
      setLive: (o) => Object.assign(live, o),
      live: () => live,
    };
    return { t, sent, set: () => set, now: () => now, live };
  };

  it('sets score and time limits (per mode) and they play from the restart', () => {
    const m = target();
    expect(runMatchCommand('rules', ['score', '75'], 'score 75', m.t)).toMatch(/Score limit set to 75 in Team Deathmatch: applies at the restart/);
    expect(runMatchCommand('rules', ['time', '25'], 'time 25', m.t)).toMatch(/Time limit set to 25/);
    expect(runMatchCommand('rules', [], '', m.t)).toMatch(/score\s+40\s+→ 75 at the restart/);
    expect(m.set()).toEqual({ modes: { tdm: { score: 75, time: 25 } } });
    runMatchCommand('restart', [], '', m.t);
    expect([m.now().scoreLimit, m.now().timeLimitSeconds]).toEqual([75, 1500]);
    expect(runMatchCommand('rules', ['map', 'gravity', 'low'], 'map gravity low', m.t)).toMatch(/Gravity set to low on this map: applies at the next match/);
    expect(m.set().maps).toEqual({ frost_basin: { gravity: 'low' } });
    expect(runMatchCommand('rules', ['score', 'default'], 'score default', m.t)).toMatch(/default/);
    expect(runMatchCommand('rules', ['wobble', '1'], 'wobble 1', m.t)).toMatch(/no rule "wobble"/);
    expect(runMatchCommand('rules', ['ff', 'sideways'], 'ff sideways', m.t)).toMatch(/one of off, half, on/);
  });

  it('runs skill, style, uneven teams, people at most, the join message and idle limits', () => {
    const m = target();
    expect(runMatchCommand('skill', ['hard'], 'hard', m.t)).toMatch(/hard/);
    expect(runMatchCommand('style', ['arena'], 'arena', m.t)).toMatch(/arena/);
    expect(runMatchCommand('teams', ['10', '8'], '10 8', m.t)).toMatch(/10v8/);
    expect(runMatchCommand('maxplayers', ['24'], '24', m.t)).toMatch(/24 people/);
    expect(runMatchCommand('motd', ['Welcome!'], 'Welcome!', m.t)).toMatch(/Welcome!/);
    expect(runMatchCommand('afk', ['0'], '0', m.t)).toMatch(/keep their place/);
    expect(runMatchCommand('idlekick', ['30'], '30', m.t)).toMatch(/30 min/);
    expect(m.sent).toEqual([{ c: 'bots', skill: 'hard' }, { c: 'bots', teamSizes: [10, 8] }]);
    expect(m.set()).toEqual({ style: 'arena' });
    expect(m.live).toEqual({ maxPlayers: 24, motd: 'Welcome!', afkSeconds: 0, idleKickMinutes: 30 });
    expect(complete('rules sc', [])[0]).toEqual(['score']);
    expect(complete('rules ff ', [])[0]).toEqual(['off', 'half', 'on', 'default']);
  });

  it('reads RULES and MOTD from the environment or host.json, and from a start request', () => {
    const c = loadConfig({ RULES: '{"ff":"half","modes":{"tdm":{"score":60}}}', MOTD: 'Hi all' }, '/tmp');
    expect(c.rules).toEqual({ ff: 'half', modes: { tdm: { score: 60 } } });
    expect(c.motd).toBe('Hi all');
    expect(() => loadConfig({ RULES: '{"score":60}' }, '/tmp')).toThrow(/per mode/);
    const base = parseConfig({});
    const s = startConfig({ map: 'frost_basin', rules: { modes: { tdm: { time: 30 } } }, motd: 'Yo', idleKickMinutes: 5 }, base, new Set(['frost_basin']));
    expect([s.rules, s.motd, s.idleKickMinutes]).toEqual([{ modes: { tdm: { time: 30 } } }, 'Yo', 5]);
    expect(() => startConfig({ rules: 'x' }, base, new Set())).toThrow(ConfigError);
  });

  it('offers every rule in the launcher, with when it applies', () => {
    const html = launcherPage({ version: '1', commands: COMMANDS, maps: [], site: 'https://x' }, 'n');
    const data = JSON.parse(html.split('id="launcher-data">')[1]!.split('</script>')[0]!) as { rules: { key: string; apply: string }[] };
    expect(data.rules.map((r) => r.key)).toContain('score');
    expect(data.rules.find((r) => r.key === 'mix')?.apply).toBe('live');
    expect(html).toContain('id="rules-card"');
  });
});
