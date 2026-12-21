import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_RULES, MAP_FORMAT_CLOSE, MAP_FORMAT_VERSION, MF_INTRODUCED, MIGRATIONS, PROTOCOL_VERSION, migrateMapDocument, type MapDocument, type ServerMessage } from '@tiletrigger/shared';
import { makeMap } from '../../shared/test/helpers.ts';
import { startServer, type PlayerConn, type RunningServer } from '../src/server.ts';

/**
 * GPT audit, 15 Dec 2026 (docs/audits/gpt/BOT-TRANSITIONS.md BT01, BT02 and MIXED-VERSIONS.md MV01, MV02 on
 * wip/gpt-engine-audit 394cf4bd), the dedicated server's side: its real accept path (`RunningServer.accept`, the one
 * the WebSocket listener and the Host Service's links use) with in-memory connections. Phase 1: `it.fails`
 * reproductions; a plain `it` fails at its last assertion (the loss). Design: docs/ADMISSION_COMPATIBILITY.md.
 */

/** Eight yard tiles, four spawns; the map's cap for Team Deathmatch set to 4. */
const yard4 = (): MapDocument => {
  const tiles = [];
  for (let x = 0; x < 8; x++) for (let y = 0; y < 2; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, [[0, 0, 4], [50, 0, 4], [10, 0, 10], [40, 0, 10]]);
  map.metadata.playerCaps = { 'core.tdm': { recommended: 4, max: 4 } };
  map.metadata.supportedModes = ['core.tdm'];
  return map;
};

/** A player's connection in memory: what it got, whether it was closed, and its own close. */
class Conn implements PlayerConn {
  readonly got: ServerMessage[] = [];
  closed: { code: number; reason: string } | null = null;
  private onMsg?: (text: string) => void;
  private onEnd?: () => void;
  send(text: string): void {
    this.got.push(JSON.parse(text) as ServerMessage);
  }
  close(code: number, reason: string): void {
    if (this.closed) return;
    this.closed = { code, reason };
    this.onEnd?.();
  }
  onMessage(cb: (text: string) => void): void {
    this.onMsg = cb;
  }
  onClose(cb: () => void): void {
    this.onEnd = cb;
  }
  address(): string {
    return '127.0.0.1';
  }
  say(m: object): void {
    this.onMsg?.(JSON.stringify(m));
  }
  welcome(): Extract<ServerMessage, { t: 'welcome' }> | undefined {
    return this.got.find((m): m is Extract<ServerMessage, { t: 'welcome' }> => m.t === 'welcome');
  }
  reject(): string | undefined {
    return this.got.find((m): m is Extract<ServerMessage, { t: 'reject' }> => m.t === 'reject')?.reason;
  }
}

let server: RunningServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});
const start = async (map: MapDocument = yard4()) => {
  server = await startServer({ port: null, map, botFill: 4, seed: 5, startGate: false, mode: 'core.tdm', rules: { ...DEFAULT_RULES['core.tdm'], teamSizes: [2, 2] }, maxPlayers: 16 });
  return server;
};
const conns: Conn[] = [];
afterEach(() => conns.splice(0));
const join = (name: string, pk: string, extra: Record<string, unknown> = {}): Conn => {
  const c = new Conn();
  conns.push(c);
  server!.accept(c);
  c.say({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name, pk, ...extra });
  return c;
};
/** Connections the server still treats as playing (welcomed, not closed). */
const connected = () => conns.filter((c) => c.welcome() && !c.closed).length;
const humans = () => server!.match.combatants().filter((c) => c.kind === 'human').length;
const entries = (name: string) => server!.match.roster().filter((p) => p.name === name).length;

describe('BT01: the last person leaves while spectating (dedicated server)', () => {
  it('no stale spectator stays on the roster with nobody connected', async () => {
    await start();
    const a = join('Ann', 'p_annkey1234');
    expect(a.welcome()).toBeTruthy();
    a.say({ t: 'spectate', on: true });
    expect(server!.match.spectatorCount).toBe(1);
    a.close(1000, 'gone');
    expect(connected()).toBe(0);
    // The loss: four bots and one spectator nobody is connected as.
    expect(server!.match.spectatorCount).toBe(0);
  });

  it('coming back, they are on the roster once', async () => {
    await start();
    const a = join('Ann', 'p_annkey1234');
    a.say({ t: 'spectate', on: true });
    a.close(1000, 'gone');
    const back = join('Ann', 'p_annkey1234');
    expect(back.welcome()).toBeTruthy();
    // The loss: two entries named Ann (the stale spectator and the new player).
    expect(entries('Ann')).toBe(1);
  });
  it('disconnect and reconnect while spectating, three times: one entry, nothing left behind', async () => {
    await start();
    for (let round = 0; round < 3; round++) {
      const c = join('Ann', 'p_annkey1234');
      expect(c.welcome()).toBeTruthy();
      expect(entries('Ann')).toBe(1);
      c.say({ t: 'spectate', on: true });
      c.close(1006, 'dropped');
      expect(entries('Ann')).toBe(0);
    }
    expect(server!.match.spectatorCount).toBe(0);
  });

  it('a spectating connection replaced by a new one with the same key: the old one closed 4010, one entry', async () => {
    await start();
    const a = join('Ann', 'p_annkey1234');
    a.say({ t: 'spectate', on: true });
    const b = join('Ann', 'p_annkey1234');
    expect(b.welcome()).toBeTruthy();
    expect(a.closed?.code).toBe(4010);
    expect(entries('Ann')).toBe(1);
    expect(server!.match.spectatorCount).toBe(0);
  });
});

describe('BT02: places held for dropped players count against the map cap (dedicated server, cap and fill 4, 2v2)', () => {
  const full = async () => {
    await start();
    const four = ['Ann', 'Bo', 'Cy', 'Dee'].map((n, i) => join(n, `p_friendkey${i}`));
    for (const c of four) expect(c.welcome()).toBeTruthy();
    expect(humans()).toBe(4);
    return four;
  };

  it('control: a fifth person is refused', async () => {
    await full();
    expect(join('Eve', 'p_evekey12345').reject()).toMatch(/^match full/);
    expect(humans()).toBe(4);
  });

  it('a dropped player returning within the hold after a newcomer took the room: never 5 humans', async () => {
    const [ann] = await full();
    ann!.close(1006, 'dropped');
    const eve = join('Eve', 'p_evekey12345');
    const back = join('Ann', 'p_friendkey0');
    expect(back.welcome()).toBeTruthy();
    // The loss: Eve and Ann both in, 3v2 on a 4-person map.
    expect(humans()).toBeLessThanOrEqual(4);
    expect(eve.reject()).toMatch(/full/);
  });
  it('the held place is free again once the hold runs out: a newcomer gets in', async () => {
    const [ann] = await full();
    ann!.close(1006, 'dropped');
    expect(join('Eve', 'p_evekey12345').reject()).toMatch(/^match full/);
    // The hold (60 s) runs out at the server's next once-a-second check.
    server!.match.tick += 61 * 60;
    const end = Date.now() + 5000;
    while (server!.match.combatants().some((c) => c.away) && Date.now() < end) await new Promise((r) => setTimeout(r, 50));
    expect(server!.match.combatants().some((c) => c.away)).toBe(false);
    expect(join('Fay', 'p_faykey12345').welcome()).toBeTruthy();
    expect(humans()).toBe(4);
  });

  it('a connected spectator keeps their place: a newcomer is refused', async () => {
    const [ann] = await full();
    ann!.say({ t: 'spectate', on: true });
    expect(join('Eve', 'p_evekey12345').reject()).toMatch(/^match full/);
  });
});

const readsAt = (map: MapDocument, max: number): string | null => {
  try {
    migrateMapDocument(map, MIGRATIONS, max);
    return null;
  } catch (e) {
    return (e as Error).message;
  }
};

describe('MV01 / MV02: a guest whose map reader is older than the map the server sends (dedicated server)', () => {
  const OLD = MAP_FORMAT_VERSION - 3;

  it('MV01: refused before it gets a seat, with a message that says why', async () => {
    await start();
    const old = join('Old', 'p_oldkey12345', { mf: OLD });
    const w = old.welcome();
    if (w) expect(readsAt(w.map, OLD)).toMatch(/newer than this game supports/);
    // The loss: welcomed with a slot (a bot's place taken), then the guest exits on "invalid map".
    expect(w).toBeUndefined();
    expect(old.reject()).toMatch(/map format/);
  });

  it('MV02, rollback with an open tab: the same browser key from an older build does not displace the working connection', async () => {
    await start();
    const a = join('Ann', 'p_annkey1234');
    a.say({ t: 'ready' });
    expect(a.welcome()).toBeTruthy();
    const b = join('Ann', 'p_annkey1234', { mf: OLD });
    // The older tab can't read the map and leaves.
    if (b.welcome()) b.close(1000, 'invalid map');
    // The loss: the working connection was closed 4010 "replaced by a new connection"; nobody is connected.
    expect(a.closed).toBeNull();
    expect(connected()).toBe(1);
  });
  it('MV01: the refusal closes with 4013, before any seat or roster entry', async () => {
    await start();
    const before = server!.match.roster().length;
    const old = join('Old', 'p_oldkey12345', { mf: OLD });
    expect(old.closed?.code).toBe(MAP_FORMAT_CLOSE);
    expect(old.reject()).toMatch(/newer map format.*Reload the page to update/);
    expect(entries('Old')).toBe(0);
    expect(server!.match.roster().length).toBe(before);
  });

  it('MV01: no `mf` (an older build) against a server above MF_INTRODUCED: refused before a seat, told to update', async () => {
    const map = yard4();
    (map as { formatVersion: number }).formatVersion = MF_INTRODUCED + 1;
    await start(map);
    const old = join('Old', 'p_oldkey12345', { mf: undefined });
    expect(old.welcome()).toBeUndefined();
    expect(old.closed?.code).toBe(MAP_FORMAT_CLOSE);
    expect(old.reject()).toMatch(/newer map format/);
  });

  it('MV01: no `mf` at or below MF_INTRODUCED joins as before; a newer reader joins too', async () => {
    const map = yard4();
    (map as { formatVersion: number }).formatVersion = MF_INTRODUCED;
    await start(map);
    expect(join('Old', 'p_oldkey12345', { mf: undefined }).welcome()).toBeTruthy();
    expect(join('New', 'p_newkey12345', { mf: MAP_FORMAT_VERSION + 5 }).welcome()).toBeTruthy();
    expect(humans()).toBe(2);
  });

  it('MV02, reload onto a changed build: the new connection takes the place over, the old one closed 4010', async () => {
    await start();
    const a = join('Ann', 'p_annkey1234');
    const slot = a.welcome()!.slot;
    const b = join('Ann', 'p_annkey1234', { mf: MAP_FORMAT_VERSION + 1 });
    expect(b.welcome()?.slot).toBe(slot);
    expect(a.closed?.code).toBe(4010);
    expect(connected()).toBe(1);
  });

  it('MV02: a refused replacement leaves the old connection usable', async () => {
    await start();
    const a = join('Ann', 'p_annkey1234');
    const b = join('Ann', 'p_annkey1234', { mf: OLD });
    expect(b.closed?.code).toBe(MAP_FORMAT_CLOSE);
    a.say({ t: 'ping', id: 7, ct: 1 });
    expect(a.got.some((m) => m.t === 'pong' && m.id === 7)).toBe(true);
    expect(a.closed).toBeNull();
    expect(entries('Ann')).toBe(1);
  });
});

describe("the server's /info names the map format it sends (game browser, LAN)", () => {
  it('info().mf is the map format of the welcome', async () => {
    await start();
    expect(server!.info().mf).toBe(MAP_FORMAT_VERSION);
    expect(join('Ann', 'p_annkey1234').welcome()!.map.formatVersion).toBe(server!.info().mf);
  });
});
