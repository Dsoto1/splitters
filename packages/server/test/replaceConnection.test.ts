import { afterEach, describe, expect, it } from 'vitest';
import WebSocket from 'ws';
import { MAP_FORMAT_VERSION, PROTOCOL_VERSION, REPLACED_REASON, type MapDocument, type ServerMessage } from '@tiletrigger/shared';
import { startServer, type RunningServer } from '../src/server.ts';

/**
 * GPT audit N07 (docs/audits/gpt/ARCH-RECOVERY.md on wip/gpt-engine-audit 2749213d; lane B's review:
 * docs/perf/2026-12-15-gpt-arch-review.md). One browser (one player key) joining again while its old connection still
 * holds its place: the new connection replaces the old one. The server checks "full" before it looks for the old
 * connection, so at a full host a player whose link dropped (and the server hasn't noticed yet) is turned away from
 * their own place; and it retires the old connection before the ban check, so a refused newcomer with the same key
 * still knocks the player out.
 *
 * Fixed on `wip/fix-rejoin-full` (one policy with the client's retry, `rejoinPolicy`): the old connection is found
 * first, the newcomer checked, and only then the old one retired; a same-key handoff takes its place at the cap.
 */
const room: MapDocument = {
  format: 'tiletrigger.map',
  formatVersion: MAP_FORMAT_VERSION,
  metadata: { id: 'test_room', name: 'Test Room', author: '', description: '', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', parentId: null, recommendedPlayers: { min: 2, max: 2 }, supportedModes: ['core.deathmatch'] },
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

/** A browser joining with its player key (`pk`): the messages it got and how its link closed. */
class Tab {
  readonly ws: WebSocket;
  readonly messages: ServerMessage[] = [];
  closed: { code: number; reason: string } | null = null;
  constructor(port: number, name: string, pk: string) {
    this.ws = new WebSocket(`ws://127.0.0.1:${port}`);
    this.ws.on('open', () => this.ws.send(JSON.stringify({ t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name, pk })));
    this.ws.on('message', (d) => this.messages.push(JSON.parse(d.toString()) as ServerMessage));
    this.ws.on('close', (code, reason) => (this.closed = { code, reason: reason.toString() }));
  }
  /** The welcome's slot, or the reject's reason, whichever comes first. */
  async outcome(timeoutMs = 10_000): Promise<{ slot: number } | { reject: string }> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end) {
      for (const m of this.messages) {
        if (m.t === 'welcome') return { slot: m.slot };
        if (m.t === 'reject') return { reject: m.reason };
      }
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error('no welcome or reject');
  }
  async closedWith(timeoutMs = 5_000): Promise<{ code: number; reason: string } | null> {
    const end = Date.now() + timeoutMs;
    while (Date.now() < end && !this.closed) await new Promise((r) => setTimeout(r, 10));
    return this.closed;
  }
}

let server: RunningServer | undefined;
const tabs: Tab[] = [];
afterEach(async () => {
  for (const t of tabs.splice(0)) t.ws.close();
  await server?.close();
  server = undefined;
});
const tab = (name: string, pk: string) => {
  const t = new Tab(server!.port, name, pk);
  tabs.push(t);
  return t;
};

describe('one player key, a second connection (GPT audit N07)', () => {
  it('below the cap, the new connection takes the old one’s place and the old one is closed (the behaviour a fix keeps)', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 1, maxPlayers: 2 });
    const a = tab('Alice', 'p_alice123');
    const first = await a.outcome();
    expect(first).toHaveProperty('slot');
    const again = tab('Alice', 'p_alice123');
    expect(await again.outcome()).toEqual(first);
    expect((await a.closedWith())?.code).toBe(4010);
  }, 30_000);

  it('at a full host, the same player getting back in takes their own place instead of being turned away', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 1, maxPlayers: 2 });
    const a = tab('Alice', 'p_alice123');
    const mine = await a.outcome();
    expect(await tab('Bob', 'p_bob12345').outcome()).toHaveProperty('slot');
    // Alice's link has dropped without the server noticing yet; her browser joins again.
    const back = tab('Alice', 'p_alice123');
    // Before the fix: rejected "server full (2 players)", the stale connection left holding her place.
    expect(await back.outcome()).toEqual(mine);
    // The stale tab is told why (a final reject, so it doesn't try again) and closed.
    expect((await a.closedWith())?.code).toBe(4010);
    expect(a.messages.find((m) => m.t === 'reject')).toEqual({ t: 'reject', reason: REPLACED_REASON });
  }, 30_000);

  it('a newcomer the host refuses does not knock out the player whose key it carries', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 1, maxPlayers: 2, admission: (who) => (who.name === 'Mallory' ? 'banned' : null) });
    const a = tab('Alice', 'p_alice123');
    expect(await a.outcome()).toHaveProperty('slot');
    const refused = tab('Mallory', 'p_alice123');
    expect(await refused.outcome()).toEqual({ reject: 'banned' });
    // Before the fix: Alice's connection was closed (4010) before the ban check refused the newcomer.
    expect(await a.closedWith(1_000)).toBeNull();
  }, 30_000);

  it('the race: once the old link has closed, another player who got in first has the room: "full", final', async () => {
    server = await startServer({ port: 0, map: room, botFill: 0, seed: 1, maxPlayers: 2 });
    const a = tab('Alice', 'p_alice123');
    expect(await a.outcome()).toHaveProperty('slot');
    expect(await tab('Bob', 'p_bob12345').outcome()).toHaveProperty('slot');
    // Alice's link closes (the server notices: her place is held for her)…
    a.ws.close();
    await a.closedWith();
    // …but Carol gets in before Alice's browser is back.
    const carol = tab('Carol', 'p_carol123');
    await new Promise((r) => setTimeout(r, 100));
    expect(await carol.outcome()).toHaveProperty('slot');
    const back = tab('Alice', 'p_alice123');
    // A refusal (the client's rejoinPolicy takes a reject as final: the menu says "The server filled up before you got
    // back in. Try again."), and nobody else was knocked out.
    expect(await back.outcome()).toEqual({ reject: 'server full (2 players)' });
    expect((await back.closedWith())?.code).toBe(4002);
    expect(await carol.closedWith(500)).toBeNull();
  }, 30_000);
});
