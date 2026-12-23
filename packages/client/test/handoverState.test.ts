import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BOT_DIFFICULTIES, DEFAULT_RULES, SnapshotStream, TICK_RATE, initPhysics, parseCheckpoint, type GameEvent, type MapDocument, type MatchCheckpoint, type MatchRules } from '@tiletrigger/shared';
import { BotFiller, Match, initNavigation, type BreakthroughMode, type Combatant } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost, restoreCheckpoint, type MatchHostSink } from '../src/game/matchHost.ts';

/**
 * What a mode has besides its score comes over a change of host (docs/MULTIPLAYER_PROTOCOL.md, "Host leaves"; the owner,
 * 2026-12-23: "A host change alone grants no lives"): the old host's own record (MatchHost.checkpoint), through JSON and
 * the next host's parser, put back on a fresh Match as MatchHost.start puts one back; then both play on.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
afterEach(() => vi.useRealTimers());

const SEED = 5;
type Entity = MapDocument['entities'][number];

/** Somebody hosting: their match, its bots, and who they are. */
interface Hosting {
  map: MapDocument;
  m: Match;
  bots: BotFiller;
  fill: number;
  me: Combatant;
}
const who = (m: Match, name: string): Combatant => m.combatants().find((c) => c.name === name || c.away?.name === name)!;
/** Bots stand still, so a match only does what the test does. */
const run = (m: Match, n: number, each?: () => void): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) {
    for (const c of m.combatants()) if (c.bot) c.bot.think = () => ({ seq: 0, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 });
    each?.();
    out.push(...m.step());
  }
  return out;
};
const kill = (m: Match, c: Combatant, by: Combatant | null = null) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, by, 'core.knife');
const put = (c: Combatant, x: number, z: number) => (c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true });

/** `h`'s MatchHost with everybody else a friend in it by browser key (pk:<name>; none for those in `keyless`), their messages in `sent`. */
function hostOf(h: Hosting, sent: { id: number; text: string }[] = [], keyless: string[] = []) {
  const sink = new Proxy({}, { get: (_t, k) => (k === 'send' ? (id: number, text: string) => sent.push({ id, text }) : () => undefined) }) as MatchHostSink;
  const host = new MatchHost(h.map, { name: h.me.name, botFill: h.fill, difficulty: 'normal', selfKey: `pk:${h.me.name}` } as ConstructorParameters<typeof MatchHost>[1], sink);
  const friends = h.m.combatants().filter((c) => c.kind === 'human' && c !== h.me);
  const remotes = new Map(friends.map((c, i) => [i + 1, { id: i + 1, slot: c.slot, early: null, stream: new SnapshotStream(), heardAt: Date.now(), rtt: 40, ...(keyless.includes(c.name) ? {} : { pk: c.name }) }]));
  Object.assign(host as unknown as Record<string, unknown>, { match: h.m, control: { fill: h.fill, state: () => ({}) }, bots: h.bots, me: h.me, remotes });
  return { host, idOf: (name: string) => [...remotes.values()].find((r) => r.slot === who(h.m, name).slot)!.id };
}

/** The record `h` would send `successor` now: as the text that goes out, and as the successor reads it. */
function recordOf(h: Hosting, successor: string, keyless: string[] = []): { cp: MatchCheckpoint; text: string } {
  const text = JSON.stringify(hostOf(h, [], keyless).host.checkpoint(who(h.m, successor).slot));
  const cp = parseCheckpoint(text);
  expect(cp).not.toBeNull();
  return { cp: cp!, text };
}

/** The successor hosts from a record `age` seconds old (the page moves its clock on: main.ts takeOver); everybody is back in their place by their key but those in `absent`. */
function takeOver(map: MapDocument, cp: MatchCheckpoint, o: { age?: number; absent?: string[] } = {}): Hosting {
  const restore: MatchCheckpoint = { ...cp, timeLeft: cp.timeLeft > 0 ? Math.max(1, Math.round(cp.timeLeft - (o.age ?? 0))) : 0 };
  const m = new Match(map, restore.rules, SEED, { startGate: true });
  const bots = new BotFiller(m, BOT_DIFFICULTIES[restore.skill]);
  const mine = restore.players.find((p) => p.succ === 1)!;
  const me = restoreCheckpoint(m, bots, restore, restore.fill, { name: mine.name, look: mine.look }, new Map());
  for (const p of restore.players) if (p.key && !p.succ && !o.absent?.includes(p.name)) expect(bots.reclaim(p.key, p.name)).not.toBeNull();
  return { map, m, bots, fill: restore.fill, me };
}

/** `h`'s real loop on fake timers (a tick per 1/60 s), `successor` ready and sent a record just now; `records()`: those sent since the start. */
function hosting(h: Hosting, successor: string) {
  const sent: { id: number; text: string }[] = [];
  const { host, idOf } = hostOf(h, sent);
  const inner = host as unknown as Record<string, unknown> & { asked: Set<number>; sendCheckpoint(): void; loop(m: Match): void; stop(): void };
  const id = idOf(successor);
  inner.successor = { id, code: 'ABC234', askedAt: Date.now(), since: Date.now() };
  inner.asked.add(id);
  inner.sendCheckpoint();
  inner.loop(h.m);
  const texts = () => sent.filter((x) => x.id === id && x.text.startsWith('{"t":"checkpoint"')).map((x) => x.text);
  return {
    tick: (n = 1) => vi.advanceTimersByTime((1000 / TICK_RATE) * n + 0.01),
    texts,
    records: () => texts().map((t) => parseCheckpoint((JSON.parse(t) as { cp: unknown }).cp)!),
    stop: () => inner.stop(),
  };
}
const fakeTimers = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'] });

// ------------------------------------------------------------------------------------- Breakthrough: who is out

/** Breakthrough along +z in two sectors, a zone each (5 s for one attacker), both sides' spawns either side of each line. */
function twoSectors(): MapDocument {
  const tiles = [];
  for (let x = 0; x < 3; x++) for (let y = 0; y < 8; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, []);
  map.metadata.supportedModes = ['core.breakthrough'];
  const add = (e: object) => map.entities.push(e as Entity);
  for (const [n, z] of [[1, 0], [2, 28]] as const) {
    add({ id: `sec_${n}`, kind: 'sector', position: [8, 0, z], yaw: 0, order: n, name: `Sector ${n}` });
    add({ id: `obj_${n}`, kind: 'objective', objective: 'zone', sector: n, label: `${n}`, position: [8, 0, z + 16], yaw: 0, radius: 3, seconds: 5 });
    add({ id: `spawn_a${n}`, kind: 'spawn', position: [4, 0, z - 2], yaw: 0, faction: null, sector: n, side: 'attack' });
    add({ id: `spawn_d${n}`, kind: 'spawn', position: [12, 0, z + 28], yaw: Math.PI, faction: null, sector: n, side: 'defend' });
  }
  return map;
}

describe('Breakthrough: whoever is out stays out with the next host', () => {
  const modeOf = (h: Hosting) => h.m.mode as unknown as BreakthroughMode;
  /** Ann (hosting), Bea, Cid and Dee attack, `pool` reinforcements left; Eve defends, far from everything. */
  const attack = (pool: number, rules: Partial<MatchRules> = {}): Hosting => {
    const map = twoSectors();
    const m = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [4, 1], breakthroughPool: 1, ...rules }, SEED);
    const mode = m.mode as unknown as BreakthroughMode;
    for (const n of ['Ann', 'Bea', 'Cid', 'Dee']) m.addHuman(n, undefined, mode.attackers);
    m.addHuman('Eve', undefined, mode.defenders);
    run(m, TICK_RATE);
    mode.pool = pool;
    return { map, m, bots: new BotFiller(m), fill: 5, me: who(m, 'Ann') };
  };
  const out = (h: Hosting) => modeOf(h).fallen.map((s) => h.m.slots[s]!).map((c) => c.away?.name ?? c.name);
  /** Who a record says is out. */
  const outIn = (cp: MatchCheckpoint) => (cp.bt!.fp ?? []).map((i) => cp.players[i]!.name);
  const up = (h: Hosting) => ['Ann', 'Bea', 'Cid', 'Dee'].filter((n) => who(h.m, n)?.alive);
  const fell = (h: Hosting, ...names: string[]) => {
    for (const n of names) {
      kill(h.m, who(h.m, n));
      run(h.m, 10);
    }
  };
  /** Longer than any respawn. */
  const wait = (h: Hosting) => run(h.m, h.m.rules.respawnDelayTicks + 2 * TICK_RATE);

  it('one whose return is paid for comes back, one who is out waits on, and the pool pays for neither', () => {
    const old = attack(1);
    fell(old, 'Dee', 'Bea');
    expect([modeOf(old).pool, out(old)]).toEqual([0, ['Bea']]);
    const { cp, text } = recordOf(old, 'Cid');
    const next = takeOver(old.map, cp);
    expect([modeOf(next).pool, up(next)]).toEqual([0, ['Ann', 'Cid']]);
    wait(next);
    expect([modeOf(next).pool, up(next), out(next)]).toEqual([0, ['Ann', 'Cid', 'Dee'], ['Bea']]);
    // The record has them by place only: the old host's slots mean nothing to the next.
    expect([outIn(cp), JSON.parse(text).bt.f]).toEqual([['Bea'], undefined]);
  });

  it('the next sector brings back the first to fall, one reinforcement each; the old host, gone, is no exception', () => {
    const old = attack(0);
    fell(old, 'Cid', 'Ann');
    const next = takeOver(old.map, recordOf(old, 'Bea').cp, { absent: ['Ann'] });
    expect(out(next)).toEqual(['Cid', 'Ann']);
    // Bea takes the sector: one reinforcement comes with it (a side of one, one each).
    Object.assign(modeOf(next), { attackerCount: () => 1 });
    run(next.m, 5 * TICK_RATE + 10, () => {
      put(who(next.m, 'Bea'), 8, 16);
      put(who(next.m, 'Eve'), 12, 56);
    });
    expect([modeOf(next).active, modeOf(next).pool, out(next)]).toEqual([1, 0, ['Ann']]);
    wait(next);
    expect(up(next)).toEqual(['Bea', 'Cid', 'Dee']);
  });

  it('two changes of host in a row say the same as one', () => {
    const old = attack(1);
    fell(old, 'Dee', 'Cid', 'Ann');
    const first = recordOf(old, 'Bea').cp;
    const next = takeOver(old.map, first);
    // At once, and after a while of play.
    for (const secs of [0, 6]) {
      run(next.m, secs * TICK_RATE);
      const { cp } = recordOf(next, 'Eve');
      const last = takeOver(old.map, cp);
      wait(last);
      expect([modeOf(last).pool, up(last), out(last)]).toEqual([0, ['Bea', 'Dee'], ['Cid', 'Ann']]);
      expect([outIn(cp), cp.bt!.p]).toEqual([outIn(first), first.bt!.p]);
    }
  });

  it('a friend who is not back yet: the bot in their place stays out too, and so do they once back', () => {
    const old = attack(0);
    fell(old, 'Bea');
    const { cp } = recordOf(old, 'Cid');
    const next = takeOver(old.map, cp, { absent: ['Bea'] });
    wait(next);
    expect([who(next.m, 'Bea').kind, up(next), out(next)]).toEqual(['bot', ['Ann', 'Cid', 'Dee'], ['Bea']]);
    expect(next.bots.reclaim(cp.players.find((p) => p.name === 'Bea')!.key!, 'Bea')).not.toBeNull();
    wait(next);
    expect([who(next.m, 'Bea').kind, up(next), out(next)]).toEqual(['human', ['Ann', 'Cid', 'Dee'], ['Bea']]);
  });

  it('whoever was out and has gone is passed over, and the rest keep their order', () => {
    const old = attack(0);
    fell(old, 'Bea', 'Cid', 'Ann');
    // Bea leaves the old host's game; Cid's page has no key, so nothing keeps a place for them with the next.
    old.m.remove(who(old.m, 'Bea').slot);
    const { cp } = recordOf(old, 'Dee', ['Cid']);
    expect(outIn(cp)).toEqual(['Cid', 'Ann']);
    const next = takeOver(old.map, { ...cp, fill: 3 });
    expect([who(next.m, 'Cid'), out(next)]).toEqual([undefined, ['Ann']]);
    wait(next);
    expect(up(next)).toEqual(['Dee']);
  });

  it('a record that says nothing of them (an older host): they come back, as before', () => {
    const old = attack(0);
    fell(old, 'Bea');
    const { cp } = recordOf(old, 'Cid');
    const { fp: _, ...bt } = cp.bt!;
    const next = takeOver(old.map, { ...cp, bt });
    wait(next);
    expect([out(next), up(next), modeOf(next).pool]).toEqual([[], ['Ann', 'Bea', 'Cid', 'Dee'], 0]);
  });

  it('nobody out: the record says nothing', () => {
    const old = attack(5);
    fell(old, 'Bea');
    expect(recordOf(old, 'Cid').cp.bt).not.toHaveProperty('fp');
  });

  it('a fall on the empty pool goes out in that tick (no score changes); a death the pool pays for waits for the next record', () => {
    fakeTimers();
    const old = attack(1);
    const h = hosting(old, 'Eve');
    try {
      expect(h.records()).toHaveLength(1);
      kill(old.m, who(old.m, 'Dee'));
      h.tick(2);
      expect(h.records()).toHaveLength(1);
      kill(old.m, who(old.m, 'Bea'));
      h.tick();
      expect(h.records()).toHaveLength(2);
      expect(outIn(h.records()[1]!)).toEqual(['Bea']);
      h.tick(5);
      expect(h.records()).toHaveLength(2);
    } finally {
      h.stop();
    }
  });
});
