import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { BOT_DIFFICULTIES, BUILDER_WEAPON, DEFAULT_RULES, DEFAULT_TEAMS, FORT_BUILD, FORT_COMBAT, MAP_FORMAT_VERSION, PROTOCOL_VERSION, SnapshotStream, TICK_RATE, initPhysics, parseCheckpoint, type GameEvent, type MapDocument, type MatchCheckpoint, type MatchRules } from '@tiletrigger/shared';
import { BotFiller, Match, initNavigation, placesTaken, type BreakthroughMode, type Combatant, type FortsMode, type KothMode } from '@tiletrigger/shared/match';
import { makeMap } from '../../shared/test/helpers.ts';
import { MatchHost, restoreCheckpoint, type MatchHostSink } from '../src/game/matchHost.ts';
import { EmpOut } from '../src/game/empOut.ts';
import { EMP_START } from '../../shared/src/sim/emp.ts';
import { TINY_SIZE } from '../../shared/src/sim/roulette.ts';
import { CORE_BOT_PROFILES, CORE_LOOKS, matchStats, MOUNT_FLAG_OFF, THROWABLE_DEFS, throwableWeaponId } from '@tiletrigger/shared';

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

/**
 * The successor hosts from a record `age` seconds old (the page moves its clock on: main.ts takeOver); everybody is back in their place by their key but those in `absent`.
 * `as`: the successor's name, where it has no place in the record (it was watching).
 */
function takeOver(map: MapDocument, cp: MatchCheckpoint, o: { age?: number; absent?: string[]; as?: string } = {}): Hosting {
  const restore: MatchCheckpoint = { ...cp, timeLeft: cp.timeLeft > 0 ? Math.max(1, Math.round(cp.timeLeft - (o.age ?? 0))) : 0 };
  const m = new Match(map, restore.rules, SEED, { startGate: true });
  const bots = new BotFiller(m, BOT_DIFFICULTIES[restore.skill]);
  const mine = restore.players.find((p) => p.succ === 1) ?? { name: o.as!, look: undefined };
  const me = restoreCheckpoint(m, bots, restore, restore.fill, { name: mine.name, look: mine.look }, new Map());
  for (const p of restore.players) if (p.key && !p.succ && !o.absent?.includes(p.name)) expect(bots.reclaim(p.key, p.name)).not.toBeNull();
  return { map, m, bots, fill: restore.fill, me };
}

/**
 * `h`'s MatchHost with everybody else in it by a link, each with a browser key of its own (none for those in `keyless`), and what their links and keys do.
 * `signedInHost`: the host's own page is signed in (localTransport.ts gives its account as `selfKey`), else the host is known by its browser.
 */
function linksOf(h: Hosting, keyless: string[] = [], signedInHost = false) {
  const { host } = hostOf(h);
  const inner = host as unknown as { remotes: Map<number, { slot: number | null; pk?: string }>; opts: { selfKey: string }; control: { bots?: BotFiller }; mod: object };
  const pk = (name: string) => (keyless.includes(name) ? undefined : `p_browser_${name}`);
  inner.mod = { placesTaken };
  inner.control.bots = h.bots;
  inner.opts.selfKey = signedInHost ? `sub:account-${h.me.name}` : `pk:${pk(h.me.name)}`;
  const ids = new Map<string, number>();
  for (const [id, r] of inner.remotes) {
    const { name } = h.m.slots[r.slot!]!;
    ids.set(name, id);
    r.pk = pk(name);
  }
  let last = 100;
  const say = (name: string, m: object) => host.message(ids.get(name)!, JSON.stringify(m));
  const text = (successor: string) => JSON.stringify(host.checkpoint(inner.remotes.get(ids.get(successor)!)!.slot));
  const hello = (name: string, account?: string, browser = name): Combatant => {
    ids.set(name, ++last);
    host.open(last);
    if (account) host.verified(last, account, name);
    say(name, { t: 'hello', protocol: PROTOCOL_VERSION, mf: MAP_FORMAT_VERSION, name, pk: pk(browser) });
    return h.m.slots[inner.remotes.get(last)!.slot!]!;
  };
  return {
    /** They choose to spectate. */
    watch: (name: string) => (name === h.me.name ? host.spectate(true) : say(name, { t: 'spectate', on: true })),
    close: (name: string) => host.closed(ids.get(name)!),
    /** Their link closes, and the place held for them runs out. */
    lapse: (name: string) => {
      host.closed(ids.get(name)!);
      who(h.m, name).away!.until = h.m.tick;
      h.bots.watch(h.fill, new Set());
    },
    /** A new link says hello: the player it gets. */
    hello: (name: string) => hello(name),
    /** The same, signed in: the page has checked their account's ticket. (`browser`, `account`: whose they use, if not their own.) */
    signedIn: (name: string, browser = name, account = name) => hello(name, `account-${account}`, browser),
    /** The record for `successor` now: as it goes out, and as they read it. */
    text,
    record: (successor: string) => parseCheckpoint(text(successor))!,
  };
}
const scoreOf = (c: Combatant) => [c.kills, c.deaths];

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
/** `w` by `h` open yards (8 m each) with these spawns, for `mode`. */
function yards(mode: string, w: number, h: number, spawns: [number, number, number][], extra: object[] = []): MapDocument {
  const tiles = [];
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const map = makeMap(tiles, spawns);
  map.metadata.supportedModes = [mode];
  map.entities.push(...(extra as Entity[]));
  return map;
}

// ------------------------------------------------------------------------------------- Breakthrough: who is out

/** Breakthrough along +z in two sectors, a zone each (5 s for one attacker), both sides' spawns either side of each line. */
function twoSectors(): MapDocument {
  const map = yards('core.breakthrough', 3, 8, []);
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

  it("a second player at the old host's screen, who has no key: a bot has their place for good, and no other bot is new or gone", () => {
    const map = twoSectors();
    const m = new Match(map, { ...DEFAULT_RULES['core.breakthrough'], teamSizes: [4, 2], breakthroughPool: 1 }, SEED);
    const mode = m.mode as unknown as BreakthroughMode;
    const bots = new BotFiller(m);
    for (const n of ['Ann', 'Bo']) m.addHuman(n, undefined, mode.attackers);
    m.addHuman('Eve', undefined, mode.defenders);
    bots.rebalance(6);
    run(m, TICK_RATE);
    mode.pool = 0;
    const old: Hosting = { map, m, bots, fill: 6, me: who(m, 'Ann') };
    const [low, down] = m.combatants().filter((c) => c.kind === 'bot' && c.faction === mode.attackers) as [Combatant, Combatant];
    // (Bo plays the character one of the bots plays: the bot that takes over gets another name.)
    Object.assign(who(m, 'Bo'), { kills: 4, deaths: 1, look: low.look });
    low.deaths = 3;
    down.deaths = 5;
    fell(old, down.name);
    const lines = (h: Hosting) => h.m.combatants().map((c) => `${c.faction} ${c.kills}-${c.deaths} ${c.alive ? 'up' : 'out'}`).sort();
    const names = (h: Hosting) => h.m.combatants().filter((c) => c.kind === 'bot' && !c.away).map((c) => c.name);
    const was = [lines(old), names(old)] as const;
    const next = takeOver(map, recordOf(old, 'Eve', ['Bo']).cp, { absent: ['Ann'] });
    expect(lines(next)).toEqual(was[0]);
    expect(names(next)).toEqual(expect.arrayContaining(was[1]));
    expect([names(next).length, names(next).includes('Bo'), out(next)]).toEqual([was[1].length + 1, false, [down.name]]);
    expect(new Set(names(next)).size).toBe(names(next).length);
    wait(next);
    expect(lines(next)).toEqual(was[0]);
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

  it('who left play is back as with the old host: a respawn the pool paid for is theirs, else it pays; on an empty pool they wait behind the fallen', () => {
    for (const pool of [10, 0]) {
      const old = attack(pool);
      // (No bot comes for their places.)
      old.fill = 3;
      const links = linksOf(old);
      who(old.m, 'Cid').kills = 3;
      fell(old, 'Dee', ...(pool ? [] : ['Bea']));
      for (const n of ['Cid', 'Dee']) links.watch(n);
      links.close('Dee');
      const next = takeOver(old.map, links.record('Bea'));
      const { hello } = linksOf(next);
      const [dee, cid] = ['Dee', 'Cid'].map(hello) as [Combatant, Combatant];
      run(next.m, 2);
      expect([dee, cid].map((c) => [c.alive, c.faction === modeOf(next).attackers, ...scoreOf(c)])).toEqual([[false, true, 0, 1], [false, true, 3, 0]]);
      expect([modeOf(next).pool, out(next)]).toEqual(pool ? [8, []] : [0, ['Bea', 'Dee', 'Cid']]);
      wait(next);
      expect([modeOf(next).pool, up(next)]).toEqual(pool ? [8, ['Ann', 'Bea', 'Cid', 'Dee']] : [0, ['Ann']]);
    }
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

// ------------------------------------------------------------------------------------ Zombies and Horde: the wave

describe.each([['core.zombies', undefined], ['core.zombies', 'soldiers'], ['core.zombies', 'mixed'], ['core.horde', undefined]] as const)('%s, enemies %s: the wave goes on with the next host', (mode, kind) => {
  const yard = () => yards(mode, 5, 5, [[4, 0, 4], [8, 0, 4], [12, 0, 4]]);
  const enemies = (h: Hosting) => h.m.actors().filter((c) => c.npc && c.alive);
  const said = (ev: GameEvent[], text: string | RegExp) => ev.filter((e) => e.e === 'msg' && (typeof text === 'string' ? e.text === text : text.test(e.text))).length;
  const waveOf = (h: Hosting) => [h.m.zombies!.wave, h.m.zombies!.best, h.m.zombies!.left, h.m.zombies!.breakSeconds];
  const up = (h: Hosting) => h.m.combatants().filter((c) => c.alive).map((c) => c.away?.name ?? c.name);
  /** Until the wave in play is beaten (every one of them dies as it rises); returns how many that took and what was said. */
  const beat = (h: Hosting): { n: number; ev: GameEvent[] } => {
    const ev: GameEvent[] = [];
    let n = 0;
    for (let t = 0; t < 90 * TICK_RATE && h.m.zombies!.fought !== null; t++) {
      for (const c of enemies(h)) {
        kill(h.m, c);
        n++;
      }
      ev.push(...run(h.m, 1));
    }
    return { n, ev };
  };
  /** Ann (hosting), Bea and Cid, whom nothing hurts, in wave `n` with `left` to beat, three of them up. */
  const inWave = (n: number, left: number, rules: Partial<MatchRules> = {}): Hosting => {
    const map = yard();
    const m = new Match(map, { ...DEFAULT_RULES[mode], ...(kind ? { enemies: kind } : {}), ...rules }, SEED);
    for (const name of ['Ann', 'Bea', 'Cid']) m.addHuman(name)!.invulnerable = true;
    const h = { map, m, bots: new BotFiller(m), fill: 3, me: who(m, 'Ann') };
    const z = m.zombies!;
    for (let t = 0; t < 30 * TICK_RATE && enemies(h).length < 3; t++) run(m, 1);
    Object.assign(z, { wave: n, best: n, toSpawn: left - 3 });
    expect([enemies(h).length, z.left]).toEqual([3, left]);
    return h;
  };
  /** The same, the wave beaten and `secs` of the break to go. */
  const inBreak = (n: number, secs: number, rules: Partial<MatchRules> = {}): Hosting => {
    const h = inWave(n, 3, rules);
    beat(h);
    run(h.m, (h.m.zombies!.breakSeconds - secs) * TICK_RATE);
    expect(waveOf(h)).toEqual([n, n, 0, secs]);
    return h;
  };

  it('wave 9 with 7 left: seven rise anew, the first after 5 s, the wave is beaten once, and whoever was down waits for the next', () => {
    const old = inWave(9, 7);
    kill(old.m, who(old.m, 'Cid'));
    const next = takeOver(old.map, recordOf(old, 'Bea').cp, { age: 2 });
    expect([waveOf(next), up(next), next.m.rules.enemies]).toEqual([[9, 9, 7, 0], ['Ann', 'Bea'], kind]);
    const ev = run(next.m, 5 * TICK_RATE - 1);
    expect(enemies(next)).toHaveLength(0);
    ev.push(...run(next.m, 1));
    expect(enemies(next)).toHaveLength(1);
    const done = beat(next);
    ev.push(...done.ev);
    expect([done.n, said(ev, 'Wave 9 cleared'), said(ev, /^Wave \d+$/), up(next)]).toEqual([7, 1, 0, ['Ann', 'Bea']]);
    const more = run(next.m, 16 * TICK_RATE);
    expect([next.m.zombies!.wave, said(more, 'Wave 10'), up(next)]).toEqual([10, 1, ['Ann', 'Bea', 'Cid']]);
  });

  it.each([0, 600])('a break goes on, less the age of the record, a second at least; the beaten wave is not beaten again (time limit %s)', (timeLimitSeconds) => {
    const old = inBreak(9, 4, { timeLimitSeconds });
    kill(old.m, who(old.m, 'Cid'));
    const { cp } = recordOf(old, 'Bea');
    for (const [age, secs] of [[0, 4], [1, 3], [4, 1], [25, 1]] as const) {
      const next = takeOver(old.map, cp, { age });
      expect(waveOf(next)).toEqual([9, 9, 0, secs]);
      const ev = run(next.m, secs * TICK_RATE - 1);
      expect([ev.filter((e) => e.e === 'msg'), next.m.zombies!.wave, up(next)]).toEqual([[], 9, ['Ann', 'Bea']]);
      ev.push(...run(next.m, 1));
      expect([said(ev, 'Wave 10'), next.m.zombies!.wave, up(next)]).toEqual([1, 10, ['Ann', 'Bea', 'Cid']]);
    }
    // A break with nothing left of it.
    const last = takeOver(old.map, { ...cp, zo: [9, 9, 0, 0] });
    expect(waveOf(last)).toEqual([9, 9, 0, 1]);
  });

  it('everyone down in the record: the match ends, once, on that wave', () => {
    const old = inWave(9, 7);
    for (const c of old.m.combatants()) kill(old.m, c);
    const { cp } = recordOf(old, 'Bea');
    expect(cp.phase).toBe('playing');
    const next = takeOver(old.map, cp);
    const ev = run(next.m, 3 * TICK_RATE);
    expect([ev.filter((e) => e.e === 'round_end'), said(ev, /^Overrun on wave 9/), next.m.phase]).toEqual([[expect.objectContaining({ outcome: 'defeat' })], 1, 'intermission']);
  });

  it('two changes of host in a row say the same as one, in a wave and in a break', () => {
    for (const old of [inWave(9, 7), inBreak(9, 4)]) {
      const first = recordOf(old, 'Bea').cp;
      const second = recordOf(takeOver(old.map, first), 'Cid').cp;
      expect(second.zo).toEqual(first.zo);
      expect(waveOf(takeOver(old.map, second))).toEqual(waveOf(old));
    }
  });

  it('between matches the best wave comes over, and the next game starts before its first wave', () => {
    const old = inWave(9, 7);
    old.m.zombies!.best = 12;
    for (const c of old.m.combatants()) kill(old.m, c);
    run(old.m, 5);
    const { cp } = recordOf(old, 'Bea');
    expect(cp.phase).toBe('intermission');
    const next = takeOver(old.map, cp);
    expect(waveOf(next).slice(0, 3)).toEqual([0, 12, 0]);
    for (let t = 0; t < 60 * TICK_RATE && next.m.phase !== 'playing'; t++) run(next.m, 1);
    expect([next.m.phase, ...waveOf(next).slice(0, 3), up(next).length]).toEqual(['playing', 0, 12, 0, 3]);
  });

  it('a record that says nothing of the wave (an older host): from before the first wave, as before', () => {
    const { cp } = recordOf(inWave(9, 7), 'Bea');
    const { zo: _zo, c: _c, ...older } = cp;
    const next = takeOver(yard(), older);
    const fresh = new Match(yard(), next.m.rules, SEED);
    expect(waveOf(next)).toEqual([0, 0, 0, fresh.zombies!.breakSeconds]);
  });

  /** Wave 9 with seven more in it: Dee, Eve and Fay fell, Gil and Hal didn't; Dee and Gil watch, Eve and Hal did as their links closed, and the place held for Fay ran out. */
  const left = () => {
    const old = inWave(9, 7);
    for (const [name, kills] of [['Dee', 7], ['Eve', 5], ['Fay', 4], ['Gil', 3], ['Hal', 2]] as const) Object.assign(old.m.addHuman(name)!, { invulnerable: true, kills });
    const links = linksOf(old);
    for (const name of ['Dee', 'Eve', 'Fay']) kill(old.m, who(old.m, name));
    run(old.m, 1);
    for (const name of ['Dee', 'Eve', 'Gil', 'Hal']) links.watch(name);
    for (const name of ['Eve', 'Hal']) links.close(name);
    links.lapse('Fay');
    run(old.m, 1);
    return { old, links };
  };
  /** Everyone of them back by key: who is alive, and their scores. */
  const backAt = (h: Hosting, names = ['Dee', 'Eve', 'Fay', 'Gil', 'Hal', 'Ida']) => {
    const links = linksOf(h);
    const all = names.map((name) => links.hello(name));
    run(h.m, 2);
    return all.map((c) => [c.name, c.alive, ...scoreOf(c)]);
  };

  it('whoever fell and watches, or is gone, waits for the next wave at the next host too, with their score; nobody else does', () => {
    const { old, links } = left();
    const cp = links.record('Bea');
    expect(cp.lf!.map((l) => [l.out, l.k, l.d])).toEqual([[1, 7, 1], [undefined, 3, undefined], [1, undefined, undefined], [undefined, 2, undefined], [1, 5, 1]]);
    const next = takeOver(old.map, cp, { age: 2, absent: ['Ann'] });
    // (Fay's score went with the place; Ida is new.)
    expect(backAt(next)).toEqual([['Dee', false, 7, 1], ['Eve', false, 5, 1], ['Fay', false, 0, 0], ['Gil', true, 3, 0], ['Hal', true, 2, 0], ['Ida', true, 0, 0]]);
    beat(next);
    expect(up(next)).not.toContain('Dee');
    run(next.m, 16 * TICK_RATE);
    expect([next.m.zombies!.wave, up(next)]).toEqual([10, ['Ann', 'Bea', 'Cid', 'Dee', 'Eve', 'Fay', 'Gil', 'Hal', 'Ida']]);
  });

  it('two changes of host in a row say the same as one of who left', () => {
    const { old, links } = left();
    const first = links.record('Bea');
    const second = linksOf(takeOver(old.map, first)).record('Cid');
    expect(second.lf).toEqual(first.lf);
    expect(backAt(takeOver(old.map, second), ['Dee', 'Eve', 'Fay'])).toEqual([['Dee', false, 7, 1], ['Eve', false, 5, 1], ['Fay', false, 0, 0]]);
  });

  it('the wave they sit out is over by the time they are back: they play at once', () => {
    const { old, links } = left();
    const next = takeOver(old.map, links.record('Bea'));
    beat(next);
    expect(backAt(next)).toEqual([['Dee', true, 7, 1], ['Eve', true, 5, 1], ['Fay', true, 0, 0], ['Gil', true, 3, 0], ['Hal', true, 2, 0], ['Ida', true, 0, 0]]);
  });

  it.each([true, false])('the successor and the old host, both watching (fallen before: %s)', (fell) => {
    const old = inWave(9, 7);
    const links = linksOf(old);
    for (const [name, kills] of [['Bea', 6], ['Ann', 4]] as const) {
      who(old.m, name).kills = kills;
      if (fell) kill(old.m, who(old.m, name));
      run(old.m, 1);
      links.watch(name);
    }
    const next = takeOver(old.map, links.record('Bea'), { as: 'Bea' });
    run(next.m, 2);
    expect([next.me.name, next.me.alive, ...scoreOf(next.me)]).toEqual(['Bea', !fell, 6, fell ? 1 : 0]);
    expect(backAt(next, ['Ann'])).toEqual([['Ann', !fell, 4, fell ? 1 : 0]]);
    expect(next.m.combatants()).toHaveLength(3);
  });

  it.each([true, false])('the old host back signed in: the record has them by their browser alone (watching: %s)', (watching) => {
    const old = inWave(9, 7);
    const links = linksOf(old);
    who(old.m, 'Ann').kills = 4;
    kill(old.m, who(old.m, 'Ann'));
    run(old.m, 1);
    if (watching) links.watch('Ann');
    const next = takeOver(old.map, links.record('Bea'), { absent: ['Ann'] });
    const ann = linksOf(next).signedIn('Ann');
    run(next.m, 2);
    expect([ann.name, ann.alive, ...scoreOf(ann)]).toEqual(['Ann', false, 4, 1]);
    expect(next.m.combatants()).toHaveLength(3);
  });

  // Somebody else signs in on the same computer: a place, its score and its wait are an account's own.
  it.each(['held', 'run out'])("another account at a signed-in friend's browser gets nothing of theirs (their place: %s)", (place) => {
    const old = inWave(9, 7);
    const links = linksOf(old);
    links.close('Cid');
    const cid = links.signedIn('Cid');
    cid.kills = 5;
    kill(old.m, cid);
    run(old.m, 1);
    if (place === 'held') links.close('Cid');
    else links.lapse('Cid');
    const cp = links.record('Bea');
    const next = takeOver(old.map, cp, { absent: ['Cid'] });
    for (const [h, l] of [[old, links], [next, linksOf(next)]] as const) {
      const dee = l.signedIn('Dee', 'Cid');
      run(h.m, 2);
      expect([dee.name, dee.alive, ...scoreOf(dee)]).toEqual(['Dee', true, 0, 0]);
      const back = l.signedIn('Cid');
      run(h.m, 2);
      expect(back).not.toBe(dee);
      expect([back.name, back.alive, ...scoreOf(back)]).toEqual(['Cid', false, ...(place === 'held' ? [5, 1] : [0, 0])]);
    }
  });

  it.each([true, false])("another account at the old host's browser gets nothing of theirs, the host itself all of it (watching: %s)", (watching) => {
    const old = inWave(9, 7);
    const links = linksOf(old, [], true);
    who(old.m, 'Ann').kills = 4;
    kill(old.m, who(old.m, 'Ann'));
    run(old.m, 1);
    if (watching) links.watch('Ann');
    const next = takeOver(old.map, links.record('Bea'), { absent: ['Ann'] });
    const at = linksOf(next);
    const [dee, ann] = [at.signedIn('Dee', 'Ann'), at.signedIn('Ann')];
    run(next.m, 2);
    expect([dee, ann].map((c) => [c.name, c.alive, ...scoreOf(c)])).toEqual([['Dee', true, 0, 0], ['Ann', false, 4, 1]]);
  });

  // One person tries it alone: their computer hosts, their phone joins, both signed in. Among friends an account has one place.
  it.each(['in play', 'its link gone', 'watching'])("the host's account is on a friend's device too (%s) and somebody else takes over: that device gets its own place back, not the host's", (phone) => {
    const old = inWave(9, 7);
    const links = linksOf(old, [], true);
    links.close('Cid');
    links.signedIn('Cid', 'Cid', 'Ann').kills = 7;
    who(old.m, 'Ann').kills = 4;
    kill(old.m, who(old.m, 'Ann'));
    run(old.m, 1);
    if (phone === 'its link gone') links.close('Cid');
    if (phone === 'watching') links.watch('Cid');
    const next = takeOver(old.map, links.record('Bea'), { absent: ['Ann', 'Cid'] });
    const cid = linksOf(next).signedIn('Cid', 'Cid', 'Ann');
    run(next.m, 2);
    expect([cid.name, cid.alive, ...scoreOf(cid)]).toEqual(['Cid', true, 7, 0]);
    expect(next.m.combatants().filter((c) => c.away)).toEqual([]);
  });

  it("the host's account is on a friend's device too, and that device takes over: the host gets its place back", () => {
    const old = inWave(9, 7);
    const links = linksOf(old, [], true);
    links.close('Cid');
    links.signedIn('Cid', 'Cid', 'Ann').kills = 7;
    who(old.m, 'Ann').kills = 4;
    kill(old.m, who(old.m, 'Ann'));
    run(old.m, 1);
    const next = takeOver(old.map, links.record('Cid'), { absent: ['Ann'] });
    expect([next.me.name, next.me.alive, ...scoreOf(next.me)]).toEqual(['Cid', true, 7, 0]);
    const ann = linksOf(next).signedIn('Ann');
    run(next.m, 2);
    expect([ann.name, ann.alive, ...scoreOf(ann)]).toEqual(['Ann', false, 4, 1]);
  });

  it('a record that says nothing of who left (an older host): they play at once, as before', () => {
    const { old, links } = left();
    const { lf: _lf, ...older } = links.record('Bea');
    expect(backAt(takeOver(old.map, older), ['Dee', 'Fay'])).toEqual([['Dee', true, 0, 0], ['Fay', true, 0, 0]]);
  });

  it('who has no key is not in the record; everybody else who left is, with a life of their own as long as no bot has it', () => {
    const old = inWave(9, 7);
    for (const name of ['Dee', 'Eve']) old.m.addHuman(name)!.invulnerable = true;
    const links = linksOf(old, ['Dee']);
    kill(old.m, who(old.m, 'Dee'));
    run(old.m, 1);
    for (const name of ['Dee', 'Eve']) links.watch(name);
    const eve = [{ key: expect.any(String), due: 1 }];
    expect(links.record('Bea').lf).toEqual(eve);
    for (const name of ['Dee', 'Eve']) links.close(name);
    expect(links.record('Bea').lf).toEqual(eve);
    // A successor watching who left standing: in play at once.
    links.watch('Bea');
    expect(links.record('Bea').lf).toEqual([{ ...eve[0], succ: 1 }, eve[0]]);
    expect(takeOver(old.map, links.record('Bea'), { as: 'Bea' }).me.alive).toBe(true);
  });

  it.each(['still stands', 'has fallen since'])("who left the wave standing and is back with the next host: the bot that has their life %s, and no fallen one stands up", (bot) => {
    const old = inWave(9, 7);
    old.fill = 4;
    old.bots.rebalance(old.fill);
    const bots = () => old.m.combatants().filter((c) => c.kind === 'bot');
    for (const c of bots()) kill(old.m, c);
    run(old.m, 1);
    const links = linksOf(old);
    links.watch('Cid');
    old.bots.rebalance(old.fill);
    run(old.m, 1);
    expect(up(old)).toHaveLength(3);
    if (bot !== 'still stands') for (const c of bots().filter((x) => x.alive)) kill(old.m, c);
    run(old.m, 1);
    const next = takeOver(old.map, links.record('Bea'));
    run(next.m, 1);
    const before = up(next).length;
    const cid = linksOf(next).hello('Cid');
    run(next.m, 2);
    expect([before, up(next).length, cid.alive]).toEqual(bot === 'still stands' ? [3, 3, true] : [2, 2, false]);
    expect(next.m.combatants()).toHaveLength(4);
  });

  it('who fell in the same wave of the last game, and only watches since, is not in the record either', () => {
    const old = inWave(1, 7);
    const links = linksOf(old);
    who(old.m, 'Cid').kills = 5;
    kill(old.m, who(old.m, 'Cid'));
    run(old.m, 1);
    links.watch('Cid');
    expect(links.record('Bea').lf).toEqual([expect.objectContaining({ out: 1, k: 5 })]);
    old.m.endMatch();
    run(old.m, 1);
    old.m.restartMatch();
    while (old.m.zombies!.fought !== 1) run(old.m, 1);
    expect(links.text('Bea')).not.toContain('"lf"');
  });

  it('a wave starting, being cleared, and somebody falling in it go out in that tick', () => {
    fakeTimers();
    const old = inWave(9, 3);
    const h = hosting(old, 'Bea');
    const last = () => h.records().at(-1)!;
    try {
      h.tick(3);
      expect(h.records()).toHaveLength(1);
      kill(old.m, who(old.m, 'Cid'));
      h.tick();
      expect([h.records().length, last().players.filter((p) => !p.alive).map((p) => p.name)]).toEqual([2, ['Cid']]);
      for (const c of enemies(old)) kill(old.m, c);
      h.tick();
      expect([h.records().length, last().zo]).toEqual([3, [9, 9, 0, old.m.zombies!.breakSeconds]]);
      // Lost right after it, and everyone hurt since: what the clearing gave (Horde's resupply) isn't given again.
      const next = takeOver(old.map, last());
      for (const c of next.m.combatants()) c.health = Math.min(c.health, 40);
      const ev = run(next.m, 5 * TICK_RATE);
      expect([ev.filter((e) => e.e === 'msg'), who(next.m, 'Ann').health]).toEqual([[], 40]);
      (old.m.zombies as unknown as { breakUntil: number }).breakUntil = old.m.tick + 1;
      h.tick();
      expect([h.records().length, last().zo!.slice(0, 2)]).toEqual([4, [10, 10]]);
    } finally {
      h.stop();
    }
  });
});

// ------------------------------------------------------------------------------------ King of the Hill: the hill

describe('King of the Hill: the hill stays where it is with the next host', () => {
  /** A row of five yards with `n` hills along it. */
  const row = (n = 3): MapDocument => yards('core.koth', 5, 2, [[0, 0, 0], [34, 0, 0]], Array.from({ length: n }, (_, i) => ({ id: `hill_${i}`, kind: 'hill', position: [4 + 12 * i, 0, 6], radius: 3 })));
  const modeOf = (h: Hosting) => h.m.mode as unknown as KothMode;
  /** [which hill, the seconds it stays, the sides' points]. */
  const hill = (h: Hosting) => [modeOf(h).active, h.m.snapshot([]).md!.hl![2], ...h.m.teamScores().values()];
  /** Ann (hosting) and Bea, a side each, `secs` into a match whose hill moves every 30 s; Ann stands on whichever is in play. */
  const holding = (secs: number, rules: Partial<MatchRules> = {}): Hosting => {
    const map = row();
    const m = new Match(map, { ...DEFAULT_RULES['core.koth'], hillSeconds: 30, ...rules }, SEED);
    const h = { map, m, bots: new BotFiller(m), fill: 2, me: m.addHuman('Ann')! };
    m.addHuman('Bea');
    hold(h, secs);
    return h;
  };
  const hold = (h: Hosting, secs: number) => run(h.m, secs * TICK_RATE, () => put(who(h.m, 'Ann'), modeOf(h).hill.pos.x, 6));

  it.each([600, 0])('the second hill for the 20 s it has left, less the age of the record; then the third for its whole time (time limit %s)', (timeLimitSeconds) => {
    const old = holding(40, { timeLimitSeconds });
    const [, , a] = hill(old) as [number, number, number];
    expect(hill(old)).toEqual([1, 20, a, 0]);
    const { cp } = recordOf(old, 'Bea');
    const next = takeOver(old.map, cp, { age: 3 });
    expect(hill(next)).toEqual([1, 17, a, 0]);
    hold(next, 16);
    expect(hill(next)).toEqual([1, 1, a + 16, 0]);
    hold(next, 1);
    // As with the old host, had it stayed.
    hold(old, 20);
    expect([hill(next).slice(0, 2), hill(old).slice(0, 2)]).toEqual([[2, 30], [2, 30]]);
  });

  it('a hill whose time ran out on the way moves on by itself', () => {
    const old = holding(57);
    expect(hill(old).slice(0, 2)).toEqual([1, 3]);
    const next = takeOver(old.map, recordOf(old, 'Bea').cp, { age: 8 });
    const ev = run(next.m, 1);
    expect([ev.filter((e) => e.e === 'hill' && e.a === 'move').length, ...hill(next).slice(0, 2)]).toEqual([1, 2, 30]);
  });

  it('two changes of host in a row say the same as one', () => {
    const old = holding(40);
    const first = recordOf(old, 'Bea').cp;
    const second = recordOf(takeOver(old.map, first), 'Ann').cp;
    expect(second.kh).toEqual(first.kh);
    expect(hill(takeOver(old.map, second))).toEqual(hill(old));
  });

  it('a map with other hills, and a record that says nothing of it (an older host): the first hill for its whole time, as before', () => {
    const { cp } = recordOf(holding(40), 'Bea');
    const points = hill(takeOver(row(), cp)).slice(2);
    for (const n of [2, 4]) expect(hill(takeOver(row(n), cp))).toEqual([0, 30, ...points]);
    const { kh: _kh, c: _c, ...older } = cp;
    expect(hill(takeOver(row(), older))).toEqual([0, 30, ...points]);
  });
});

// ------------------------------------------------------------------------------------ Round modes: the round's number

describe('Elimination, Bomb and Hostage Rescue: the round keeps its number with the next host', () => {
  type Mode = 'core.elim' | 'core.bomb' | 'core.hostage';
  /** Ann (hosting) and Bea, a side each, in round 1. */
  const inRound = (mode: Mode = 'core.elim', rules: Partial<MatchRules> = {}): Hosting => {
    const map = yards(mode, 3, 1, [[0, 0, 0], [18, 0, 0]], [
      { id: 'site_a', kind: 'bombsite', position: [8, 0, 0], label: 'A', radius: 3 },
      { id: 'hostage_1', kind: 'hostage', position: [12, 0, 0], yaw: 0 },
      { id: 'rescue_1', kind: 'rescue', position: [0, 0, 0], radius: 2 },
    ]);
    const m = new Match(map, { ...DEFAULT_RULES[mode], scoreLimit: 5, timeLimitSeconds: 600, teamSizes: [1, 1], ...rules }, SEED);
    const h = { map, m, bots: new BotFiller(m), fill: 2, me: m.addHuman('Ann')! };
    m.addHuman('Bea');
    run(m, 5);
    return h;
  };
  /** [the round, the rounds each side won]. */
  const at = (h: Hosting) => [h.m.mode!.snapshot().el![0], ...h.m.teamScores().values()];
  /** The round is over, `names` down; `secs` later. */
  const down = (h: Hosting, names: string[], secs = 0) => {
    for (const n of names) kill(h.m, who(h.m, n));
    return run(h.m, 1 + secs * TICK_RATE);
  };
  const starts = (ev: GameEvent[]) => ev.flatMap((e) => (e.e === 'elim' && e.a === 'start' ? [e.round] : []));

  it('a round nobody won counts, in the break after it and in the round that follows', () => {
    const old = inRound();
    down(old, ['Bea'], 4);
    down(old, ['Ann', 'Bea']);
    for (const secs of [0, 5]) {
      run(old.m, secs * TICK_RATE);
      const next = takeOver(old.map, recordOf(old, 'Bea').cp);
      const ev = run(next.m, 5 * TICK_RATE);
      expect([at(next), starts(ev), next.m.handedRound]).toEqual([[3, 1, 0], [3], null]);
      expect(next.m.combatants().every((c) => c.alive)).toBe(true);
      // And again from there, at once or a while later.
      expect(at(takeOver(old.map, recordOf(next, 'Ann').cp))).toEqual([3, 1, 0]);
    }
    expect(at(old)).toEqual([3, 1, 0]);
  });

  it.each(['core.elim', 'core.bomb', 'core.hostage'] as const)('%s: after a won round, the next one', (mode) => {
    const old = inRound(mode);
    down(old, ['Bea']);
    const { cp } = recordOf(old, 'Bea');
    expect(cp.rn).toBe(2);
    const next = takeOver(old.map, cp);
    expect([starts(run(next.m, TICK_RATE)), at(next)]).toEqual([[2], [2, 1, 0]]);
  });

  it('a record that says nothing of it (an older host): counted from the rounds won, as before', () => {
    const old = inRound();
    down(old, ['Ann', 'Bea'], 4);
    down(old, ['Bea']);
    const { rn: _, ...older } = recordOf(old, 'Bea').cp;
    expect(at(takeOver(old.map, older))).toEqual([2, 1, 0]);
  });

  it('between matches it says nothing, and the next match starts with round 1', () => {
    const old = inRound('core.elim', { scoreLimit: 1 });
    down(old, ['Ann', 'Bea'], 4);
    down(old, ['Bea']);
    const { cp } = recordOf(old, 'Bea');
    expect([cp.phase, cp.rn]).toEqual(['intermission', undefined]);
    const next = takeOver(old.map, cp);
    for (let t = 0; t < 60 * TICK_RATE && next.m.phase !== 'playing'; t++) run(next.m, 1);
    expect([next.m.phase, at(next)]).toEqual(['playing', [1, 0, 0]]);
  });

  it('a round nobody won goes out in the tick it ends', () => {
    fakeTimers();
    const old = inRound();
    const h = hosting(old, 'Bea');
    try {
      h.tick(3);
      expect(h.records().map((r) => r.rn)).toEqual([1]);
      for (const c of old.m.combatants()) kill(old.m, c);
      h.tick();
      expect(h.records().map((r) => r.rn)).toEqual([1, 2]);
    } finally {
      h.stop();
    }
  });
});

// ------------------------------------------------------------------------------------ Teams: who left play

describe('who left play goes back to their side at the next host, with their score', () => {
  it.each(['core.tdm', 'core.elim'] as const)('%s', (mode) => {
    const [a, b] = DEFAULT_TEAMS.map((t) => t.id) as [string, string];
    const map = yards(mode, 3, 1, [[0, 0, 0], [18, 0, 0]]);
    const m = new Match(map, { ...DEFAULT_RULES[mode], timeLimitSeconds: 600, teamSizes: [4, 4] }, SEED);
    const h: Hosting = { map, m, bots: new BotFiller(m), fill: 8, me: m.addHuman('Ann', undefined, a)! };
    // (Without their key they'd go to Ann's side, which has the fewest people.)
    for (const name of ['Bea', 'Cid', 'Dee', 'Eve']) m.addHuman(name, undefined, b);
    h.bots.rebalance(h.fill);
    run(m, 5);
    const links = linksOf(h);
    for (const [name, kills] of [['Dee', 3], ['Eve', 2]] as const) {
      who(m, name).kills = kills;
      kill(m, who(m, name));
      run(m, 1);
      links.watch(name);
    }
    links.close('Eve');
    // (Cid has neither a wait nor a score: not in the record.)
    links.watch('Cid');
    const cp = links.record('Bea');
    expect(cp.lf!.map((l) => [l.team, l.out, l.k, l.d])).toEqual([[b, undefined, 3, 1], [b, undefined, 2, 1]]);
    const next = takeOver(map, cp);
    const { hello } = linksOf(next);
    const back = ['Dee', 'Eve'].map(hello);
    expect(back.map((c) => [c.faction, ...scoreOf(c)])).toEqual([[b, 3, 1], [b, 2, 1]]);
    // A respawn's wait; or the round again from its start, with everyone in it.
    run(next.m, 2);
    expect(back.map((c) => c.alive)).toEqual(mode === 'core.elim' ? [true, true] : [false, false]);
    run(next.m, next.m.rules.respawnDelayTicks);
    expect([back.map((c) => c.alive), next.m.combatants().length]).toEqual([[true, true], 8]);
  });
});

// ------------------------------------------------------------------------------------ Fort Wars: the forts, the phase, the cycle

describe('Fort Wars: the forts, the phase and the cycle go on with the next host', () => {
  const [A, B] = DEFAULT_TEAMS.map((t) => t.id) as [string, string];
  const modeOf = (h: Hosting) => h.m.mode as unknown as FortsMode;
  /** Two cycles of 10 s each phase; the flags 48 m apart. */
  const RULES: Partial<MatchRules> = { fortBuildSeconds: 10, fortCombatSeconds: 10, fortCycles: 2 };
  /** Ann (hosting) and Bea, a side each, in the first build phase. */
  const inBuild = (rules: Partial<MatchRules> = {}, bots = 0): Hosting => {
    const map = yards('core.forts', 7, 3, [[-2, 0, 0], [-2, 0, 16], [50, 0, 0], [50, 0, 16]], [
      { id: 'flag_a', kind: 'flag', position: [0, 0, 8], yaw: 0, team: A },
      { id: 'flag_b', kind: 'flag', position: [48, 0, 8], yaw: 0, team: B },
    ]);
    map.entities.forEach((e, i) => e.kind === 'spawn' && (e.faction = i < 2 ? A : B));
    const m = new Match(map, { ...DEFAULT_RULES['core.forts'], ...RULES, ...rules }, SEED);
    const h = { map, m, bots: new BotFiller(m), fill: 2 + bots, me: m.addHuman('Ann')! };
    m.addHuman('Bea');
    h.bots.rebalance(h.fill);
    run(m, 1);
    return h;
  };
  /** The panel: [phase, its seconds left, cycle, cycles, each side's points left, each side's pieces, the budget]. */
  const panel = (h: Hosting) => h.m.mode!.snapshot().fo!;
  const pieces = (h: Hosting) => modeOf(h).pieces.map((p) => [p.kind, p.team, p.base, p.rot, p.health]);
  /** A line of walls across each half with a gap at one end, a block on one of them, stairs, sandbags. */
  const fortify = (h: Hosting) => {
    const put = (team: number, kind: 'wall' | 'block' | 'stairs' | 'sandbags', rot: number, x: number, y: number, z: number) => expect(modeOf(h).place(team, kind, rot, { x, y, z })).toBeTypeOf('object');
    for (const [team, x] of [[0, 14.25], [1, 33.75]] as const) for (let z = -2; z < 16; z += 2) put(team, 'wall', 1, x, 0, z);
    put(0, 'block', 0, 14.5, 2, 6.5);
    put(0, 'stairs', 3, 9, 0, 4.5);
    put(1, 'sandbags', 0, 40, 0, 12.5);
  };
  const toPhase = (h: Hosting, phase: number, cycle = 1) => {
    const ev: GameEvent[] = [];
    for (let i = 0; i < 40 * TICK_RATE && !(modeOf(h).phase === phase && modeOf(h).cycle === cycle); i++) ev.push(...run(h.m, 1));
    expect(panel(h).slice(0, 3)).toEqual([phase, 10, cycle]);
    return ev;
  };
  const holds = (h: Hosting, name: string) => [...who(h.m, name).weapons.values()].map((w) => w.def.id);
  const said = (ev: GameEvent[]) => ev.flatMap((e) => (e.e === 'msg' ? [e.text] : []));
  const ended = (ev: GameEvent[]) => ev.filter((e) => e.e === 'round_end');
  /** The bots' walk between the flags. */
  const walk = (h: Hosting) => {
    const path = h.m.nav.findPath({ x: 0, y: 0, z: 8 }, { x: 48, y: 0, z: 8 })!;
    return Math.round(path.reduce((d, p, i) => (i ? d + Math.hypot(p.x - path[i - 1]!.x, p.z - path[i - 1]!.z) : 0), 0));
  };

  it('building: the same forts, points and time left behind the barrier, everyone with the Builder; then the fight, when it would have started', () => {
    const old = inBuild();
    fortify(old);
    run(old.m, 3 * TICK_RATE);
    const next = takeOver(old.map, recordOf(old, 'Bea').cp, { age: 2 });
    expect(panel(next)).toEqual(panel(old).map((n, i) => (i === 1 ? n - 2 : n)));
    expect(pieces(next)).toEqual(pieces(old));
    expect([modeOf(next).barrierUp, holds(next, 'Ann'), holds(next, 'Bea')]).toEqual([true, [BUILDER_WEAPON], [BUILDER_WEAPON]]);
    // They build on: what stands is in the way, what is picked up is paid back.
    expect(modeOf(next).problem(0, 'wall', 1, { x: 14.25, y: 0, z: 0 })).toBe('Blocked by another piece');
    modeOf(next).removePiece(modeOf(next).pieces[0]!);
    expect(panel(next)[4]).toBe(panel(old)[4]! + 4);
    const ev = run(next.m, panel(next)[1]! * TICK_RATE);
    expect([said(ev), panel(next).slice(0, 3)]).toEqual([['The barrier is down: capture their flag!'], [FORT_COMBAT, 10, 1]]);
    expect(holds(next, 'Ann')).not.toContain(BUILDER_WEAPON);
  });

  it.each([4, 1])('taking over in the last second of the build phase from a record 3 s old (%s s left in it): the fight starts a second later, once, everyone armed for it', (left) => {
    const old = inBuild();
    fortify(old);
    run(old.m, (10 - left) * TICK_RATE);
    expect(panel(old).slice(0, 3)).toEqual([FORT_BUILD, left, 1]);
    const { cp } = recordOf(old, 'Bea');
    // Ann, whose page it was, is on their way back as the fight starts.
    const next = takeOver(old.map, cp, { age: 3, absent: ['Ann'] });
    expect([panel(next).slice(0, 3), modeOf(next).barrierUp, holds(next, 'Bea')]).toEqual([[FORT_BUILD, 1, 1], true, [BUILDER_WEAPON]]);
    expect(said(run(next.m, TICK_RATE - 1))).toEqual([]);
    expect([modeOf(next).phase, modeOf(next).barrierUp]).toEqual([FORT_BUILD, true]);
    expect(said(run(next.m, 1))).toEqual(['The barrier is down: capture their flag!']);
    expect([panel(next).slice(0, 3), modeOf(next).barrierUp]).toEqual([[FORT_COMBAT, 10, 1], false]);
    expect(said(run(next.m, 5 * TICK_RATE))).toEqual([]);
    expect(panel(next).slice(0, 3)).toEqual([FORT_COMBAT, 5, 1]);
    expect(next.bots.reclaim(cp.players.find((p) => p.name === 'Ann')!.key!, 'Ann')).not.toBeNull();
    // The same forts, and the same in everyone's hands, as where the first host stayed.
    toPhase(old, FORT_COMBAT);
    expect(pieces(next)).toEqual(pieces(old));
    for (const n of ['Ann', 'Bea']) {
      const [now, then] = [who(next.m, n), who(old.m, n)];
      expect([now.alive, holds(next, n), now.current, now.throwable]).toEqual([true, holds(old, n), then.current, then.throwable]);
      expect(holds(next, n)).not.toContain(BUILDER_WEAPON);
    }
  });

  it('fighting: the pieces as battered as they were, the barrier down, everyone as armed as they were, and the bots go round the forts', () => {
    const old = inBuild();
    const open = walk(old);
    fortify(old);
    toPhase(old, FORT_COMBAT);
    const [first, second, third] = modeOf(old).pieces;
    modeOf(old).hurtPiece(first!, 123.456, null);
    modeOf(old).hurtPiece(second!, 319.999, null);
    modeOf(old).hurtPiece(third!, 400, null);
    run(old.m, 3 * TICK_RATE);
    const next = takeOver(old.map, recordOf(old, 'Bea').cp, { age: 2 });
    expect(panel(next)).toEqual(panel(old).map((n, i) => (i === 1 ? n - 2 : n)));
    expect(pieces(next)).toEqual(pieces(old).map((p) => [...p.slice(0, 4), Math.round(Math.max(0.01, p[4] as number) * 100) / 100]));
    expect(pieces(next).slice(0, 3).map((p) => p[4])).toEqual([196.54, 0.01, 320]);
    expect([modeOf(next).barrierUp, holds(next, 'Ann'), who(next.m, 'Ann').throwable]).toEqual([false, holds(old, 'Ann'), who(old.m, 'Ann').throwable]);
    expect(who(next.m, 'Ann').throwable).not.toBeNull();
    expect(walk(next)).toBeGreaterThan(open + 5);
    // Shot at, a piece breaks as it would have.
    expect(said(run(next.m, 1))).toEqual([]);
    modeOf(next).damageBody(modeOf(next).pieces[1]!.colliders[0]!.handle, 1, who(next.m, 'Bea'));
    expect(pieces(next)).toHaveLength(pieces(old).length - 1);
  });

  it('the second cycle: its build phase, then its fight, the last; flag time and kills of the first decide a level match', () => {
    const rest = 3 * TICK_RATE;
    for (const how of ['flag', 'kills'] as const) {
      const old = inBuild();
      fortify(old);
      toPhase(old, FORT_COMBAT);
      // Kills one way; flag time, which comes first, the other.
      if (how === 'flag') run(old.m, 2 * TICK_RATE, () => put(who(old.m, 'Bea'), 0, 8));
      kill(old.m, who(old.m, 'Bea'), who(old.m, 'Ann'));
      toPhase(old, FORT_BUILD, 2);
      run(old.m, rest);
      const next = takeOver(old.map, recordOf(old, 'Bea').cp);
      expect([panel(next), pieces(next), walk(next)]).toEqual([panel(old), pieces(old), walk(old)]);
      const ends = [old, next].map((h) => {
        toPhase(h, FORT_COMBAT, 2);
        const ev = run(h.m, 131 * TICK_RATE);
        return [ended(ev), said(ev)];
      });
      expect(ends[1]).toEqual(ends[0]);
      expect(ends[1]![0]).toEqual([expect.objectContaining({ team: how === 'flag' ? B : A, why: how })]);
    }
  });

  it('overtime goes on with its clock: the next capture wins, or its end decides it as it would have', () => {
    const old = inBuild({ fortCycles: 1 });
    fortify(old);
    toPhase(old, FORT_COMBAT);
    kill(old.m, who(old.m, 'Bea'), who(old.m, 'Ann'));
    run(old.m, 30 * TICK_RATE);
    expect(modeOf(old).ctf.inOvertime()).toBe(true);
    const { cp } = recordOf(old, 'Bea');
    const next = takeOver(old.map, cp, { age: 5 });
    expect(panel(next)).toEqual(panel(old).map((n, i) => (i === 1 ? n - 5 : n)));
    const left = panel(next)[1]!;
    const quiet = run(next.m, left * TICK_RATE - 1);
    expect([ended(quiet), said(quiet)]).toEqual([[], []]);
    const end = run(next.m, 2);
    const same = run(old.m, (left + 5) * TICK_RATE + 1);
    expect([ended(end), said(end)]).toEqual([ended(same), said(same)]);
    expect(ended(end)).toEqual([expect.objectContaining({ team: A, why: 'kills' })]);
    // And with a capture: Bea's.
    const other = takeOver(old.map, cp, { age: 5 });
    put(who(other.m, 'Bea'), 0, 8);
    run(other.m, 2);
    put(who(other.m, 'Bea'), 48, 8);
    const won = ended(run(other.m, 2));
    expect(won).toHaveLength(1);
    expect(won[0]).toMatchObject({ team: B });
    expect(won[0]).not.toHaveProperty('why');
  });

  it('two changes of host in a row say the same as one, in every phase', () => {
    const old = inBuild({ fortCycles: 1 });
    fortify(old);
    for (const secs of [3, 10, 10]) {
      run(old.m, secs * TICK_RATE);
      modeOf(old).hurtPiece(modeOf(old).pieces[0]!, 33.25, null);
      const first = recordOf(old, 'Bea').cp;
      const second = recordOf(takeOver(old.map, first), 'Ann').cp;
      expect([second.fw, second.kt, second.c]).toEqual([first.fw, first.kt, first.c]);
      const last = takeOver(old.map, second);
      expect([panel(last), pieces(last)]).toEqual([panel(old), pieces(old)]);
    }
    expect(modeOf(old).ctf.inOvertime()).toBe(true);
  });

  it('the bots build on from where they were, nothing twice', () => {
    const old = inBuild({ fortBuildSeconds: 60 }, 4);
    /** Every bot stands where its next piece wants it. */
    const build = (h: Hosting, secs: number) =>
      run(h.m, secs * TICK_RATE, () => {
        for (const c of h.m.combatants()) {
          const g = c.bot && c.alive ? modeOf(h).bots.goal(c) : null;
          if (g) put(c, g.pos.x, g.pos.z);
        }
      });
    const sorted = (h: Hosting) => pieces(h).map((p) => JSON.stringify(p)).sort();
    build(old, 8);
    const some = pieces(old).length;
    expect(some).toBeGreaterThan(20);
    const next = takeOver(old.map, recordOf(old, 'Bea').cp);
    expect(pieces(next)).toEqual(pieces(old));
    build(next, 45);
    build(old, 45);
    expect(pieces(old).length).toBeGreaterThan(some + 20);
    expect(sorted(next)).toEqual(sorted(old));
  });

  it('a record that says nothing of it (an older host): the first build phase again and no forts, the captures kept, as before', () => {
    const old = inBuild();
    fortify(old);
    toPhase(old, FORT_COMBAT);
    modeOf(old).ctf.captures.set(B, 2);
    const { fw: _fw, c: _c, ...older } = recordOf(old, 'Bea').cp;
    const next = takeOver(old.map, { ...older, timeLeft: 0 });
    expect(panel(next)).toEqual([FORT_BUILD, 10, 1, 2, 420, 420, 0, 0, 420]);
    expect([modeOf(next).barrierUp, holds(next, 'Ann'), [...next.m.teamScores().values()]]).toEqual([true, [BUILDER_WEAPON], [0, 2]]);
  });

  it('between matches it says nothing, and the next match starts with an open field', () => {
    const old = inBuild({ fortCycles: 1 });
    fortify(old);
    toPhase(old, FORT_COMBAT);
    modeOf(old).ctf.captures.set(B, 2);
    run(old.m, 11 * TICK_RATE);
    const { cp } = recordOf(old, 'Bea');
    expect([cp.phase, cp.fw]).toEqual(['intermission', undefined]);
    const next = takeOver(old.map, cp);
    for (let t = 0; t < 60 * TICK_RATE && next.m.phase !== 'playing'; t++) run(next.m, 1);
    expect(panel(next)).toEqual([FORT_BUILD, 10, 1, 1, 420, 420, 0, 0, 420]);
  });
});

describe('an EMP and a change of host (docs/weapons/2026-12-26-emp-plan.md, "A change of host")', () => {
  const [A, B] = DEFAULT_TEAMS.map((t) => t.id) as [string, string];
  type Rt = { offUntil?: number; pos: { x: number; y: number; z: number }; seats: (number | null)[] };
  type Mine = { offUntil?: number; armAt?: number; stuck?: boolean; spec: unknown };
  type Inner = { mounts: Rt[]; projectiles: Mine[]; nextProjectileId: number; enterMount(c: Combatant): boolean; pulse(p: unknown, at: unknown): void };
  const inner = (h: Hosting) => h.m as unknown as Inner;
  const off = (h: Hosting) => h.m.snapshot([]).mt!.map((x) => (x[8]! & MOUNT_FLAG_OFF) !== 0);

  it('everything runs on the new host at once: vehicle, turret, a new mine, and the display with its first snapshot', () => {
    const tiles = [];
    for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
    const map = makeMap(tiles, [[0, 0, 0], [30, 0, 30]]);
    map.entities.forEach((e, i) => e.kind === 'spawn' && (e.faction = i ? B : A));
    for (const [model, x] of [['gun_jeep', 14], ['turret_mg', 20]] as const) map.entities.push({ id: model, kind: 'mount', model, position: [x, 0, 16], yaw: 0, faction: null, respawnSeconds: null } as Entity);
    const m = new Match(map, { ...DEFAULT_RULES['core.tdm'], respawnDelayTicks: 100_000, scoreLimit: 0 }, SEED);
    const old: Hosting = { map, m, bots: new BotFiller(m), fill: 2, me: m.addHuman('Ann', undefined, A)! };
    const bea = m.addHuman('Bea', undefined, B)!;
    run(m, 300);
    expect(m.phase).toBe('playing');
    const lay = (h: Hosting, c: Combatant): Mine => {
      const spec = THROWABLE_DEFS.mine.projectile;
      const mine = { id: inner(h).nextProjectileId++, owner: c.slot, by: c, side: c.faction, spec, weapon: throwableWeaponId('mine'), pos: { x: 17, y: 0.06, z: 14 }, vel: { x: 0, y: 0, z: 0 }, ticksLeft: 100_000, age: 100, stuck: true, armAt: h.m.tick };
      inner(h).projectiles.push(mine);
      return mine;
    };
    const lain = lay(old, bea);
    put(bea, 21, 16);
    expect(inner(old).enterMount(bea)).toBe(true);
    const at = { x: 17, y: 2, z: 16 };
    inner(old).pulse({ owner: old.me.slot, by: old.me, side: A, weapon: 'core.laser_rifle', spec: { emp: { ...EMP_START, radius: 6 } } }, at);
    expect([off(old), lain.offUntil! > m.tick, m.privateState(bea.slot)!.eu! > m.tick, m.privateState(bea.slot)!.eo! > m.tick]).toEqual([[true, true], true, true, true]);
    // Bea's page, told by the old host.
    const list = new Set<string>();
    const root = { classList: { contains: (c: string) => list.has(c), toggle: (c: string, v: boolean) => void (v ? list.add(c) : list.delete(c)) } } as unknown as HTMLElement;
    const page = new EmpOut(root, () => null);
    page.told(m.privateState(bea.slot)!.eu, m.tick, 0);
    expect(page.out).toBe(true);

    const { cp, text } = recordOf(old, 'Bea');
    expect(text).not.toMatch(/"(eu|eo|offUntil|emp)":/);
    const next = takeOver(map, cp);
    // Its very first word, before a tick has run.
    const first = next.m.privateState(who(next.m, 'Bea').slot);
    page.told(first?.eu, next.m.tick, 100);
    page.frame(100);
    expect([page.out, list.has('emp'), first?.eo]).toEqual([false, false, undefined]);
    expect(off(next)).toEqual([false, false]);
    // Vehicles and turrets stand empty and run, lying mines are gone (as after every change of host), and a new one arms in its usual time.
    expect(inner(next).projectiles).toEqual([]);
    expect(inner(next).mounts.map((r) => [r.offUntil, r.seats.every((x) => x === null)])).toEqual([[undefined, true], [undefined, true]]);
    const fresh = lay(next, who(next.m, 'Bea'));
    run(next.m, 10);
    expect([off(next), fresh.offUntil, fresh.armAt! <= next.m.tick]).toEqual([[false, false], undefined, true]);
    // And whoever joins it hears of nothing either.
    const cid = next.m.addHuman('Cid', undefined, A)!;
    expect([next.m.privateState(cid.slot)?.eu, next.m.privateState(cid.slot)?.eo]).toEqual([undefined, undefined]);
  });

  it('whoever joins while something is off is told so by what everybody sees, and their own display is whole', () => {
    const map = makeMap([{ id: 'y', tile: 'core.yard', x: 0, y: 0, z: 0, rotation: 0 as const }], [[0, 0, 0], [3, 0, 3]]);
    map.entities.push({ id: 'jeep', kind: 'mount', model: 'gun_jeep', position: [0, 0, 0], yaw: 0, faction: null, respawnSeconds: null } as Entity);
    const m = new Match(map, { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0 }, SEED);
    const h: Hosting = { map, m, bots: new BotFiller(m), fill: 0, me: m.addHuman('Ann')! };
    run(m, 5);
    inner(h).pulse({ owner: h.me.slot, by: h.me, side: null, weapon: 'core.laser_rifle', spec: { emp: EMP_START } }, { x: 0, y: 3, z: 0 });
    const bo = m.addHuman('Bo')!;
    expect([off(h), m.privateState(bo.slot)?.eu]).toEqual([[true], undefined]);
    run(m, EMP_START.vehicle * TICK_RATE + 1);
    expect(off(h)).toEqual([false]);
  });
});

// ------------------------------------------------------------------------------------- Bots: their character's own body

describe('A bot has its own character\'s size, speed and full health with the next host', () => {
  const rules = (mode: 'core.deathmatch' | 'core.roulette'): MatchRules => ({ ...DEFAULT_RULES[mode], scoreLimit: 0, killstreaks: false });
  const dm = rules('core.deathmatch');
  /** A large, a small and an ordinary character, in turn, each only once. */
  const kinds = [(n: number) => n > 1.1, (n: number) => n < 0.9, (n: number) => n === 1].map((is) => CORE_LOOKS.filter((l) => !l.variantOf && l.id !== 'core.dale' && l.id !== 'core.visitor' && is(matchStats(l.id, dm).size)).map((l) => l.id));
  const looks = Array.from({ length: 12 }, (_, i) => kinds[i % 3]![Math.floor(i / 3)]!);
  /** Ann hosts, Bea is next, and a bot of each of these characters. */
  const playing = (r: MatchRules, map = yards('core.deathmatch', 6, 4, [[0, 0, 0], [40, 0, 0], [0, 0, 24], [40, 0, 24], [20, 0, 12], [20, 0, 0], [20, 0, 24], [0, 0, 12]])): Hosting => {
    const m = new Match(map, r, SEED);
    const me = m.addHuman('Ann', 'core.dale')!;
    m.addHuman('Bea', 'core.visitor');
    looks.forEach((look, i) => m.addBot(`Bot ${i}`, CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, true, { look }));
    run(m, 5);
    return { map, m, bots: new BotFiller(m), fill: 14, me };
  };
  const bots = (m: Match) => m.combatants().filter((c) => c.name.startsWith('Bot '));
  const body = (c: Combatant) => ({ name: c.name, look: c.look, size: c.size, speed: c.speedMul, health: c.maxHealth });
  const own = (c: Combatant, r: MatchRules) => ({ name: c.name, look: c.look, size: matchStats(c.look, r).size, speed: matchStats(c.look, r).speed, health: matchStats(c.look, r).health });

  it('at the change of host, and in every life after it', () => {
    const h = playing(dm);
    expect(bots(h.m).map((c) => c.look)).toEqual(looks);
    const next = takeOver(h.map, recordOf(h, 'Bea').cp);
    expect(bots(next.m).map(body)).toEqual(bots(h.m).map(body));
    for (const c of bots(next.m)) kill(next.m, c);
    run(next.m, 10 * TICK_RATE);
    expect(bots(next.m).every((c) => c.alive)).toBe(true);
    expect(bots(next.m).map(body)).toEqual(bots(next.m).map((c) => own(c, dm)));
  });

  it('health, armour, place and a death in the record come through as they were', () => {
    const h = playing(dm);
    const was = bots(h.m);
    // Whole, wounded, above an ordinary body's full health, and down.
    was.forEach((c, i) => {
      if (i % 4 === 1) c.health = 7;
      if (i % 4 === 2) c.health = Math.max(1, c.maxHealth - 3);
      c.armor = i * 5;
    });
    was.forEach((c, i) => i % 4 === 3 && kill(h.m, c));
    const next = takeOver(h.map, recordOf(h, 'Bea').cp);
    const row = (c: Combatant) => (c.alive ? [c.name, c.health, c.armor, ...[c.move.pos.x, c.move.pos.y, c.move.pos.z].map((n) => Math.round(n * 100) + 0)] : [c.name, 'down']);
    // (By name: who lives is brought back before who is down.)
    const there = (c: Combatant) => bots(next.m).find((b) => b.name === c.name)!;
    expect(was.map(there).map(row)).toEqual(was.map(row));
    expect(was.some((c) => c.alive && c.health > 100)).toBe(true);
  });

  it('a large one that crouched under a low roof keeps its place and gets out from under it', () => {
    const map = yards('core.deathmatch', 4, 1, [[0, 0, 0], [28, 0, 0]]);
    map.entities.push({ id: 'roof', kind: 'block', position: [12, 1.7, 0], size: [7, 0.4, 7], yaw: 0, material: null, tint: null } as unknown as Entity);
    const h = playing(dm, map);
    const big = bots(h.m)[0]!;
    big.move = { pos: { x: 12, y: 0.02, z: 0 }, velY: 0, grounded: true, stance: 1 };
    const next = takeOver(map, recordOf(h, 'Bea').cp);
    const c = bots(next.m)[0]!;
    expect([c.size, c.move.pos]).toEqual([matchStats(c.look, dm).size, { x: 12, y: 0.02, z: 0 }]);
    expect(c.size).toBeGreaterThan(1.1);
    for (const o of next.m.combatants()) if (o !== c) put(o, 0, 0);
    for (let i = 0; i < 240; i++) {
      for (const o of next.m.combatants()) if (o.bot) o.bot.think = () => ({ seq: 0, forward: o === c ? 1 : 0, right: 0, yaw: Math.PI / 2, pitch: 0, buttons: 0 });
      next.m.step();
    }
    expect(Math.abs(c.move.pos.x - 12)).toBeGreaterThan(5);
    expect(c.move.pos.y).toBeLessThan(0.1);
  });

  it('with body sizes off everybody stays ordinary', () => {
    const r = { ...dm, bodySizes: false };
    const next = takeOver(yards('core.deathmatch', 2, 2, [[0, 0, 0]]), recordOf(playing(r), 'Bea').cp);
    expect(new Set(bots(next.m).map((c) => c.size))).toEqual(new Set([1]));
  });

  it('Roulette: a tiny roll of the life begun with the next host stays tiny, and no other is', () => {
    const r: MatchRules = { ...rules('core.roulette'), rouletteJackpots: true };
    const tiny = (m: Match, c: Combatant) => (m as unknown as { roulette: { rollOf(c: Combatant): string | null } }).roulette.rollOf(c) === 'tiny';
    let seen = 0;
    const h = playing(r);
    const { cp } = recordOf(h, 'Bea');
    for (let seed = 1; seed <= 12; seed++) {
      const m = new Match(h.map, r, seed, { startGate: true });
      restoreCheckpoint(m, new BotFiller(m), cp, cp.fill, { name: 'Bea', look: 'core.visitor' }, new Map());
      for (const c of bots(m)) {
        if (tiny(m, c)) seen++;
        expect([c.name, Math.round((c.size / matchStats(c.look, r).size) * 1000)]).toEqual([c.name, tiny(m, c) ? Math.round(TINY_SIZE * 1000) : 1000]);
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});
