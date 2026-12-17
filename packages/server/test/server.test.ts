import { afterEach, describe, expect, it, vi } from 'vitest';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';
import { BUTTON_FIRE, DEFAULT_DEATHMATCH_RULES, MAP_FORMAT_VERSION, MAX_PLAYER_SLOTS, PLAYER, PROTOCOL_VERSION, SnapshotDecoder, lookAngles, type MapDocument, type ServerMessage } from '@tiletrigger/shared';
import { startServer, type RunningServer } from '../src/server.ts';
import { parseClientMessage } from '@tiletrigger/shared';

const room: MapDocument = {
  format: 'tiletrigger.map',
  formatVersion: MAP_FORMAT_VERSION,
  metadata: {
    id: 'test_room',
    name: 'Test Room',
    author: '',
    description: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    parentId: null,
    recommendedPlayers: { min: 2, max: 2 },
    supportedModes: ['core.deathmatch'],
  },
  classicStructure: { cellSize: 8, levelHeight: 4, theme: 'core.prototype', tiles: [{ id: 'room', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 }] },
  entities: [
    { id: 'spawn_a', kind: 'spawn', position: [-2, 0, -2], yaw: 0, faction: null },
    { id: 'spawn_b', kind: 'spawn', position: [2, 0, 2], yaw: 0, faction: null },
  ],
  factions: [],
  logic: { variables: [], timers: [], objectives: [], rules: [] },
  terrain: null,
  bounds: null,
  teamSetup: null,
  backdrop: null,
    blood: null,
    physics: null,
  dependencies: [],
};

type Snapshot = Extract<ServerMessage, { t: 'snapshot' }>;

/** Minimal headless network client used to prove two-client play. */
class TestClient {
  readonly ws: WebSocket;
  readonly messages: ServerMessage[] = [];
  latest?: Snapshot;
  seq = 0;
  /** Snapshots come as deltas on the connection (protocol 4): rebuilt as the game's transports do. */
  private readonly decoder = new SnapshotDecoder();

  constructor(port: number, name: string) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    this.ws.on('open', () => this.ws.send(JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name })));
    this.ws.on('message', (d) => {
      const m = JSON.parse(d.toString()) as ServerMessage;
      this.messages.push(m);
      if (m.t === 'snapshot') this.latest = this.decoder.snapshot(m);
    });
  }

  waitFor<T extends ServerMessage['t']>(t: T, pred: (m: Extract<ServerMessage, { t: T }>) => boolean = () => true, timeoutMs = 5000): Promise<Extract<ServerMessage, { t: T }>> {
    return new Promise((resolve, reject) => {
      const check = () => {
        const m = this.messages.find((x): x is Extract<ServerMessage, { t: T }> => x.t === t && pred(x as Extract<ServerMessage, { t: T }>));
        if (m) {
          clearInterval(iv);
          clearTimeout(to);
          resolve(m);
        }
      };
      const iv = setInterval(check, 5);
      const to = setTimeout(() => {
        clearInterval(iv);
        reject(new Error(`timed out waiting for ${t}`));
      }, timeoutMs);
      check();
    });
  }

  input(yaw: number, pitch: number, buttons: number): void {
    this.ws.send(JSON.stringify({ t: 'input', inputs: [{ seq: ++this.seq, forward: 0, right: 0, yaw, pitch, buttons }] }));
  }
}

/** Waits for a condition the server reaches on its own time (a busy machine runs its ticks and sockets late). */
const until = (ok: () => unknown, timeout = 20_000) => vi.waitFor(() => expect(ok(), ok.toString()).toBeTruthy(), { timeout, interval: 20 });

let server: RunningServer | undefined;
afterEach(async () => {
  await server?.close();
  server = undefined;
});

describe('dedicated server', () => {
  it('hosts Capture the Flag on a map with flag bases, sending flag state, and refuses it on one without', async () => {
    const ctfMap = fileURLToPath(new URL('../../../maps/bunker_cross.json', import.meta.url));
    server = await startServer({ port: 0, map: ctfMap, botFill: 0, seed: 1, mode: 'core.ctf' });
    expect(server.match.rules.mode).toBe('core.ctf');
    const a = new TestClient(server.port, 'Alice');
    const welcome = await a.waitFor('welcome');
    expect(welcome.rules.mode).toBe('core.ctf');
    const snap = await a.waitFor('snapshot');
    expect(snap.md?.fl?.length).toBe(2);
    expect(snap.md?.ts).toEqual([0, 0]);
    a.ws.close();
    await server.close();
    server = undefined;
    await expect(startServer({ port: 0, map: room, botFill: 0, mode: 'core.ctf' })).rejects.toThrow(/Capture the Flag/);
  }, 60000);

  it('runs a two-client match: welcome, snapshots, acked inputs, and a networked kill', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 1, startGate: false, rules: { ...DEFAULT_DEATHMATCH_RULES, respawnDelayTicks: 600 } });
    const a = new TestClient(server.port, 'Alice');
    const b = new TestClient(server.port, 'Bob');
    const [wa, wb] = await Promise.all([a.waitFor('welcome'), b.waitFor('welcome')]);
    expect(wa.slot).not.toBe(wb.slot);
    expect(wa.maxSlots).toBe(MAX_PLAYER_SLOTS);
    expect(wa.map.metadata.id).toBe('test_room');
    await a.waitFor('roster', (r) => r.players.length === 2);

    const first = await a.waitFor('snapshot', (s) => s.players.length === 2);
    // Each client gets its own private inventory: knife (slot 1) and pistol (slot 2) at spawn.
    expect(first.me?.inv.map((w) => w[0])).toEqual([1, 2]);
    const kill = new Promise<void>((resolve, reject) => {
      const iv = setInterval(() => {
        const snap = a.latest!;
        const me = snap.players.find((p) => p.s === wa.slot)!;
        const them = snap.players.find((p) => p.s === wb.slot)!;
        const aim = lookAngles({ x: me.p[0], y: me.p[1] + PLAYER.eyeHeight, z: me.p[2] }, { x: them.p[0], y: them.p[1] + 1.1, z: them.p[2] });
        // The pistol is semi-automatic: tap the trigger, press then release.
        a.input(aim.yaw, aim.pitch, a.seq % 2 ? 0 : BUTTON_FIRE);
        b.input(0, 0, 0);
        if (a.messages.some((m) => m.t === 'snapshot' && m.ev.some((e) => e.e === 'kill' && e.killer === wa.slot && e.victim === wb.slot))) {
          clearInterval(iv);
          resolve();
        }
      }, 1000 / 60);
      setTimeout(() => {
        clearInterval(iv);
        reject(new Error('no kill within 5s'));
      }, 5000);
    });
    await kill;
    const after = await b.waitFor('snapshot', (s) => s.score.some((e) => e.s === wa.slot && e.k === 1));
    expect(after.players.find((p) => p.s === wb.slot)?.alive).toBe(0);
    // The server acknowledges the inputs it applied.
    const latestA = await a.waitFor('snapshot', (s) => s.ack > 10);
    expect(latestA.ack).toBeLessThanOrEqual(a.seq);
    a.ws.close();
    b.ws.close();
  });

  it('fills empty slots with bots and makes room when a human joins', async () => {
    server = await startServer({ port: 0, map: room, botFill: 3, seed: 2 });
    expect(server.match.combatants().filter((c) => c.kind === 'bot')).toHaveLength(3);
    const a = new TestClient(server.port, 'Alice');
    await a.waitFor('welcome');
    const roster = await a.waitFor('roster');
    expect(roster.players.filter((p) => p.bot)).toHaveLength(2);
    expect(roster.players.filter((p) => !p.bot).map((p) => p.name)).toEqual(['Alice']);
    a.ws.close();
    // Alice's place goes back to a bot once the server has seen her leave.
    await until(() => server!.match.combatants().filter((c) => c.kind === 'bot').length === 3);
  });

  it('a player joining a running match replaces the worst-scoring bot and spawns normally, and a fresh bot fills their place when they leave', async () => {
    server = await startServer({ port: 0, map: room, botFill: 3, seed: 4, startGate: false });
    await new Promise((r) => setTimeout(r, 100));
    const bots = server.match.combatants();
    bots[0]!.kills = 2;
    bots[1]!.deaths = 1;
    const worst = [...bots].sort((x, y) => x.kills - x.deaths - (y.kills - y.deaths))[0]!.name;
    const a = new TestClient(server.port, 'Alice');
    const welcome = await a.waitFor('welcome');
    const me = server.match.slots[welcome.slot]!;
    expect(me.kind).toBe('human');
    expect(server.match.combatants()).toHaveLength(3);
    expect(server.match.combatants().some((c) => c.name === worst)).toBe(false);
    expect(me.kills).toBe(0);
    const snap = await a.waitFor('snapshot', (s) => s.ev.some((e) => e.e === 'takeover'));
    expect(snap.ev.find((e) => e.e === 'takeover')).toEqual({ e: 'takeover', s: welcome.slot, from: worst, to: 'Alice' });
    a.ws.close();
    await until(() => server!.match.combatants().every((c) => c.kind === 'bot'));
    expect(server.match.combatants()).toHaveLength(3);
  });

  it('lets a player spectate (a bot fills their place, snapshots go on without them) and join again in the same slot', async () => {
    server = await startServer({ port: 0, map: room, botFill: 3, seed: 6, startGate: false });
    const a = new TestClient(server.port, 'Alice');
    const welcome = await a.waitFor('welcome');
    expect(welcome.spectate).toBe(1);
    a.ws.send(JSON.stringify({ t: 'spectate', on: true }));
    await a.waitFor('roster', (r) => r.players.some((p) => p.slot === welcome.slot && p.sp === 1));
    expect(server.match.slots[welcome.slot]).toBeNull();
    expect(server.match.combatants().filter((c) => c.kind === 'bot')).toHaveLength(3);
    const n = a.messages.length;
    const snap = await a.waitFor('snapshot', (s) => a.messages.indexOf(s) >= n);
    expect(snap.me).toBeUndefined();
    expect(a.latest!.players.some((p) => p.s === welcome.slot)).toBe(false);
    // Camera input from the spectator is taken (activity) without a body to move.
    a.ws.send(JSON.stringify({ t: 'input', inputs: [{ seq: ++a.seq, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, sp: 1 }] }));
    const m = a.messages.length;
    a.ws.send(JSON.stringify({ t: 'spectate', on: false }));
    await a.waitFor('roster', (r) => a.messages.indexOf(r) >= m && r.players.some((p) => p.slot === welcome.slot && !p.sp && p.name === 'Alice'));
    expect(server.match.slots[welcome.slot]).toMatchObject({ kind: 'human', name: 'Alice' });
    expect(server.match.combatants()).toHaveLength(3);
  });

  it('relays text chat: cleaned and filtered to everyone, a flood held back with a word to the sender only', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 7, startGate: false });
    const a = new TestClient(server.port, 'Alice');
    const b = new TestClient(server.port, 'Bob');
    const wa = await a.waitFor('welcome');
    await b.waitFor('welcome');
    expect(wa.ch).toBe(1);
    // ROT13 of the filter's word (net/chatWords.ts keeps them so).
    const bad = 'shpx'.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
    a.ws.send(JSON.stringify({ t: 'chat', x: `gg\u200b ${bad} lag` }));
    const got = await b.waitFor('chat', (m) => m.s === wa.slot);
    expect(got).toEqual({ t: 'chat', s: wa.slot, x: 'gg **** lag' });
    await a.waitFor('chat', (m) => m.s === wa.slot);
    // No teams here: team chat is all chat (no `tm`).
    a.ws.send(JSON.stringify({ t: 'chat', x: 'team?', tm: 1 }));
    expect(await b.waitFor('chat', (m) => m.x === 'team?')).toEqual({ t: 'chat', s: wa.slot, x: 'team?' });
    for (let i = 0; i < 6; i++) a.ws.send(JSON.stringify({ t: 'chat', x: `spam ${i}` }));
    const slow = await a.waitFor('chat', (m) => m.s === -1);
    expect(slow.x).toMatch(/slow down/i);
    await new Promise((r) => setTimeout(r, 300));
    expect(b.messages.filter((m) => m.t === 'chat' && m.x.startsWith('spam'))).toHaveLength(2);
    expect(b.messages.some((m) => m.t === 'chat' && m.s === -1)).toBe(false);
  });

  it('rejects mismatched protocol versions', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0 });
    const ws = new WebSocket(`ws://127.0.0.1:${server.port}`);
    const msg = await new Promise<ServerMessage>((resolve) => {
      ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', protocol: 999, name: 'x' })));
      ws.on('message', (d) => resolve(JSON.parse(d.toString())));
    });
    expect(msg.t).toBe('reject');
  });
});

describe('client message parsing', () => {
  it('rejects malformed or oversized messages', () => {
    expect(parseClientMessage('nope')).toBeNull();
    expect(parseClientMessage('{"t":"input","inputs":[{"seq":"1"}]}')).toBeNull();
    expect(parseClientMessage(JSON.stringify({ t: 'input', inputs: new Array(33).fill({ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }) }))).toBeNull();
    expect(parseClientMessage('{"t":"admin"}')).toBeNull();
    expect(parseClientMessage('{"t":"ping","id":1,"ct":2}')).toEqual({ t: 'ping', id: 1, ct: 2 });
    expect(parseClientMessage('{"t":"input","inputs":[{"seq":1,"forward":0,"right":0,"yaw":0,"pitch":0,"buttons":0,"weapon":3,"viewTick":99}]}')).toEqual({
      t: 'input',
      inputs: [{ seq: 1, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0, weapon: 3, viewTick: 99 }],
    });
  });
});

describe('dedicated server message budget', () => {
  it('disconnects a client that floods it with pings, and keeps answering a normal one', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 1 });
    const flood = new TestClient(server.port, 'Flood');
    const calm = new TestClient(server.port, 'Calm');
    await Promise.all([flood.waitFor('welcome'), calm.waitFor('welcome')]);
    const closed = new Promise<number>((resolve) => flood.ws.on('close', (code) => resolve(code)));
    for (let i = 0; i < 5000 && flood.ws.readyState === WebSocket.OPEN; i++) flood.ws.send(JSON.stringify({ t: 'ping', id: i, ct: 0 }));
    expect(await closed).toBe(4008);
    // Far fewer answers than pings: the excess was dropped.
    expect(flood.messages.filter((m) => m.t === 'pong').length).toBeLessThan(1000);
    calm.ws.send(JSON.stringify({ t: 'ping', id: 1, ct: 5 }));
    await calm.waitFor('pong', (m) => m.ct === 5);
    calm.ws.close();
  }, 30000);
});
