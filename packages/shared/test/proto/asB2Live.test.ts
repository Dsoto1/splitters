/**
 * AS-B2 study (Ancient Suns, lane B; docs/ancient-suns/AS-B2.md on wip/notes-b): the runtime side of a pickup that
 * opens a timed shortcut, and a reward kept apart from completion. Lane A's AS-LOGIC study (proto/as-logic e21167b68,
 * docs/design/logic/2026-12-20-as-logic.md) covers the authoring and the scripted cases; its fixtures courtyard() and
 * braceHall() are copied here unchanged. This file runs what it didn't: live bots claiming, the operator dying in the
 * window, a carried gun taken from a body, another team taking the prize, pickup respawn against the window, and the
 * mix-up / set-without-the-weapon / spears-only cases. Observations are printed (AS-B2 lines) and asserted as observed.
 * Study branch proto/as-b2: never merges.
 */
import { appendFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_COOP_RULES, TICK_RATE, initPhysics, rulesForMode, type MapDocument, type MapEntity, type MatchRules } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, act, loaded, rule } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const E = Math.PI / 2;
const sec = (s: number) => Math.round(s * TICK_RATE);
const OUT = process.env.ASB2_OUT;
const log = (...a: unknown[]) => { if (OUT) appendFileSync(OUT, `AS-B2 ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`); };

// ---- lane A's fixtures (proto/as-logic e21167b68), unchanged
/**
 * The neutral gate courtyard, six 8 m rooms (cell centres x = 0, 8, 16; z = 0, 8):
 *
 *   A(0,0) ─[gate]─ G(8,0) ── B(16,0)      portal_a on A's north wall, portal_b on B's north wall (shortcut A→B)
 *     │              │          │
 *   C(0,8) ─────── D(8,8) ─── E(16,8)      crossbow pickup in C, stormvolt pickup in D
 *
 * The A–G doorway holds a locked manual door (the Stormvolt gate). Every other doorway is permanently open:
 * A → C → D → G/E → B is the unconditional route.
 */
function courtyard(extra: { entities?: MapEntity[]; logic?: Partial<MapDocument['logic']>; crossbow?: Partial<Extract<MapEntity, { kind: 'pickup' }>> } = {}): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_g', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
      { id: 'room_c', tile: 'core.room', x: 0, y: 1, z: 0, rotation: 0 },
      { id: 'room_d', tile: 'core.room', x: 1, y: 1, z: 0, rotation: 0 },
      { id: 'room_e', tile: 'core.room', x: 2, y: 1, z: 0, rotation: 0 },
    ],
    [[-2, 0, 0], [18, 0, 10]],
  );
  map.entities.push(
    { id: 'gate_1', kind: 'door', position: [4, 0, 0], yaw: E, startOpen: false, locked: true, auto: false },
    { id: 'portal_a', kind: 'portal', position: [0, 0, -3.6], yaw: 0, size: [2.4, 3.2], pair: 'shortcut', startEnabled: false },
    { id: 'portal_b', kind: 'portal', position: [16, 0, -3.6], yaw: 0, size: [2.4, 3.2], pair: 'shortcut', startEnabled: false },
    { id: 'pk_crossbow', kind: 'pickup', position: [0, 0, 8], item: 'core.weapon_crossbow', respawnSeconds: null, ...extra.crossbow },
    { id: 'pk_stormvolt', kind: 'pickup', position: [8, 0, 8], item: 'core.weapon_stormvolt', respawnSeconds: null },
    ...(extra.entities ?? []),
  );
  map.logic = {
    variables: [],
    timers: [
      { id: 't_portals', name: 'portals', seconds: 12, loop: false, visible: true },
      { id: 't_gate', name: 'gate', seconds: 18, loop: false, visible: true },
    ],
    objectives: [],
    rules: [
      rule({ id: 'r_xbow_open', name: 'crossbow opens the portals', when: { event: 'pickup_taken', target: 'pk_crossbow' }, do: [act('enable', { target: 'portal_a' }), act('enable', { target: 'portal_b' }), act('timer_start', { target: 't_portals' }), act('sound', { state: 'chime' }), act('message', { text: 'The portals wake', value: 3 })] }),
      rule({ id: 'r_xbow_shut', name: 'portals sleep', when: { event: 'timer_done', target: 't_portals' }, do: [act('disable', { target: 'portal_a' }), act('disable', { target: 'portal_b' }), act('sound', { state: 'buzzer' })] }),
      rule({ id: 'r_storm_open', name: 'stormvolt opens the gate', when: { event: 'pickup_taken', target: 'pk_stormvolt' }, do: [act('door_unlock', { target: 'gate_1' }), act('door_open', { target: 'gate_1' }), act('timer_start', { target: 't_gate' }), act('sound', { state: 'chime' })] }),
      rule({ id: 'r_storm_shut', name: 'gate shuts', when: { event: 'timer_done', target: 't_gate' }, do: [act('door_close', { target: 'gate_1' }), act('door_lock', { target: 'gate_1' }), act('sound', { state: 'buzzer' })] }),
    ],
    ...extra.logic,
  };
  return map;
}

/**
 * AS-B2 follow-up (GPT MASTER c72f1df63): the same courtyard, but the gate is opened by reaching the Stormvolt's spot,
 * not by taking the pickup. A plain `zone` (who: any) sits on the pickup; WHEN Players enter zone, IF the gate is
 * locked (so a second entry inside the window neither restarts nor extends it), DO the same unlock/open/timer. The
 * pickup stays as the lure and is whatever the host's settings make it. Existing pieces only, no new field.
 */
function courtyardZone(): MapDocument {
  const map = courtyard();
  map.entities.push({ id: 'zn_storm', kind: 'zone', position: [8, 0, 8], yaw: 0, size: [3, 3, 3], who: 'any', count: 1, startEnabled: true } as MapEntity);
  const r = map.logic.rules.find((x) => x.id === 'r_storm_open')!;
  r.name = 'reaching the stormvolt spot opens the gate';
  r.when = { event: 'zone_enter', target: 'zn_storm' } as typeof r.when;
  r.if = [{ type: 'door', target: 'gate_1', op: '==', value: 0, state: 'locked' }];
  return map;
}

function braceHall(brace: MapEntity): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_c', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, 0]],
  );
  map.entities.push(
    brace,
    { id: 'enc_1', kind: 'encounter', position: [16, 0, 0], yaw: -E, faction: 'syndicate', roster: { trooper: 2, gunner: 0, heavy: 0 }, activeCap: 4, reinforcements: 0, perPlayer: 0, respawnSeconds: 1, radius: 2, order: 'hold', orderTarget: null, startActive: false, difficulty: 'normal' },
    { id: 'pk_reward', kind: 'pickup', position: [8, 0, 3], item: 'core.health_small', respawnSeconds: null },
  );
  map.logic = {
    variables: [{ id: 'var_reward', name: 'reward taken', initial: 0 }],
    timers: [],
    objectives: [
      { id: 'obj_brace', text: 'Break the brace', startActive: true, marker: 'brace_1' },
      { id: 'obj_clear', text: 'Clear the hall', startActive: false, marker: 'enc_1' },
    ],
    rules: [
      rule({ id: 'r_hide_reward', name: 'reward waits', when: { event: 'match_start', target: null }, do: [act('disable', { target: 'pk_reward' })] }),
      rule({ id: 'r_brace', name: 'brace breaks', once: true, when: { event: 'destroyed', target: 'brace_1' }, do: [act('objective', { target: 'obj_brace', state: 'complete' })] }),
      rule({ id: 'r_wake', name: 'squad wakes', when: { event: 'objective_completed', target: 'obj_brace' }, do: [act('objective', { target: 'obj_clear', state: 'active' }), act('encounter_start', { target: 'enc_1' }), act('sound', { state: 'alarm' })] }),
      rule({ id: 'r_clear', name: 'hall cleared', when: { event: 'encounter_cleared', target: 'enc_1' }, do: [act('objective', { target: 'obj_clear', state: 'complete' }), act('enable', { target: 'pk_reward' }), act('sound', { state: 'chime' }), act('message', { text: 'The hall is clear', value: 3 })] }),
      rule({ id: 'r_reward', name: 'reward taken', once: true, when: { event: 'pickup_taken', target: 'pk_reward' }, do: [act('set_var', { target: 'var_reward', value: 1 })] }),
    ],
  };
  return map;
}

const boards = (extra: Partial<Extract<MapEntity, { kind: 'destructible' }>> = {}): MapEntity => ({ id: 'brace_1', kind: 'destructible', model: 'boards', position: [2, 0, 0], yaw: E, health: 20, explosiveOnly: false, ...extra });

// ---- helpers
type Dmg = (v: Combatant, a: number, k: Combatant | null, w: string) => void;
const damageOf = (m: Match): Dmg => (m as unknown as { damage: Dmg }).damage.bind(m);

function begin(map: MapDocument, rules?: MatchRules, seed = 3): Driver {
  const match = new Match(loaded(map), rules, seed);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.run(2);
  return d;
}

function stepOn(d: Driver, at: [number, number, number], who: Combatant = d.me): void {
  who.move = { pos: { x: at[0], y: at[1], z: at[2] }, velY: 0, grounded: true };
  for (let i = 0; i < 3; i++) {
    if (who !== d.me) d.match.queueInputs(who.slot, [{ seq: d.match.tick + 1000 + i, forward: 0, right: 0, yaw: 0, pitch: 0, buttons: 0 }]);
    d.input();
  }
}

/** Break the brace as a hit would (lane A's 2a covers the shooting): the scenario's own destroy, with an instigator. */
function breakBrace(m: Match, by: number): void {
  const sc = m.scenario as unknown as { destructibles: Map<unknown, { id: string }>; destroy(d: unknown, i: number | null): void };
  const d = [...sc.destructibles.values()].find((x) => x.id === 'brace_1');
  if (!d) throw new Error('no brace');
  sc.destroy(d, by);
}

const gateOpen = (m: Match) => m.scenario.doorOpen('gate_1') === 1;
const portalsOn = (m: Match) => m.scenario.isEnabled('portal_a') === true && m.scenario.isEnabled('portal_b') === true;
const carries = (c: Combatant, weapon: string) => [...c.weapons.values()].some((w) => w.def.id === weapon);

/**
 * A live match of bots only (the human parked outside the rooms, never hit): who takes the two shortcut pickups, how
 * soon, how often the windows are open, and who walks through the gate while it is open.
 */
function liveBots(rules: MatchRules, seed: number, bots: { team?: string }[], seconds: number, map: MapDocument = courtyard()) {
  const match = new Match(loaded(map), rules, seed);
  const me = match.addHuman('observer')!;
  const d = new Driver(match, me);
  const slots: Combatant[] = [];
  for (const [i, b] of bots.entries()) slots.push(match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, undefined, false, b.team ? { team: b.team } : undefined)!);
  const takes: { t: number; id: string; item: string; slot: number; team: string | undefined }[] = [];
  let gateTicks = 0;
  let portalTicks = 0;
  const crossings: { slot: number; team: string | undefined; takerTeam: string | undefined; byTaker: boolean }[] = [];
  let lastGateTaker: Combatant | undefined;
  const side = new Map<number, number>();
  const total = sec(seconds);
  const opens: { t: number; slot: number | null; team: string | undefined }[] = [];
  const zoneEnters: number[] = [];
  const sc = match.scenario as unknown as { fire(ev: string, id: string | null, s: number | null): void };
  const fire = sc.fire.bind(sc);
  sc.fire = (ev, id, s) => {
    if (ev === 'door_opened' && id === 'gate_1') {
      const c = match.combatants().find((x) => x.slot === s);
      opens.push({ t: +(match.tick / TICK_RATE).toFixed(1), slot: s, team: c?.faction ?? undefined });
      if (map.entities.some((e) => e.id === 'zn_storm')) lastGateTaker = c;
    }
    if (ev === 'zone_enter' && id === 'zn_storm') zoneEnters.push(match.tick);
    fire(ev, id, s);
  };
  for (let t = 0; t < total; t++) {
    me.move = { pos: { x: -40, y: 0, z: -40 }, velY: 0, grounded: true };
    me.health = me.maxHealth ?? 100;
    d.input();
    for (const ev of d.events.splice(0)) {
      if (ev.e !== 'pickup' || !ev.id.startsWith('pk_')) continue;
      const c = match.combatants().find((x) => x.slot === ev.s);
      takes.push({ t: +(match.tick / TICK_RATE).toFixed(1), id: ev.id, item: ev.item, slot: ev.s, team: c?.faction ?? undefined });
      if (ev.id === 'pk_stormvolt' && !map.entities.some((e) => e.id === 'zn_storm')) lastGateTaker = c;
    }
    const open = gateOpen(match);
    if (open) gateTicks++;
    if (portalsOn(match)) portalTicks++;
    for (const c of slots) {
      if (!c.alive) { side.delete(c.slot); continue; }
      const p = c.move.pos;
      // The gate doorway is x = 4 between rooms A and G (z within the 8 m row 0).
      const s = Math.abs(p.z) < 3.5 ? Math.sign(p.x - 4) : 0;
      const was = side.get(c.slot);
      if (s !== 0 && was !== undefined && was !== 0 && s !== was && Math.abs(p.z) < 3.5 && Math.abs(p.x - 4) < 2.5) {
        crossings.push({ slot: c.slot, team: c.faction ?? undefined, takerTeam: lastGateTaker?.faction ?? undefined, byTaker: c === lastGateTaker });
      }
      if (s !== 0) side.set(c.slot, s);
    }
  }
  const first = (id: string) => takes.find((x) => x.id === id)?.t ?? null;
  return { takes, opens, zoneEnters: zoneEnters.length, first: { crossbow: first('pk_crossbow'), stormvolt: first('pk_stormvolt'), gate: opens[0]?.t ?? null }, gateOpenFrac: +(gateTicks / total).toFixed(3), portalsOnFrac: +(portalTicks / total).toFixed(3), crossings };
}

describe('AS-B2 · pickup-timed shortcuts under live play', () => {
  it('B1 bots claiming, free-for-all: how often and how fast bots take the shortcut pickups, and how long the windows stay open', () => {
    const rules = rulesForMode(loaded(courtyard()), 'core.deathmatch');
    const rows = [11, 12, 13].map((seed) => ({ seed, ...liveBots({ ...rules, scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, seed, [{}, {}, {}, {}], 180) }));
    for (const r of rows) {
      const per = (id: string) => r.takes.filter((x) => x.id === id).length;
      log('B1 ffa', JSON.stringify({ seed: r.seed, first: r.first, crossbowTakes: per('pk_crossbow'), stormvoltTakes: per('pk_stormvolt'), gateOpenFrac: r.gateOpenFrac, portalsOnFrac: r.portalsOnFrac, gateCrossings: r.crossings.length, crossingsByTaker: r.crossings.filter((c) => c.byTaker).length }));
    }
    // Recorded, not judged here: the doc reads the numbers.
    expect(rows).toHaveLength(3);
  });

  it('B2 bots claiming, two teams: which side opens the gate, and which side walks through it while it is open', () => {
    const rules = rulesForMode(loaded(courtyard()), 'core.tdm');
    const rows = [21, 22, 23].map((seed) => ({ seed, ...liveBots({ ...rules, scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules, seed, [{}, {}, {}, {}], 180) }));
    for (const r of rows) {
      const byTeam = (id: string) => r.takes.filter((x) => x.id === id).reduce<Record<string, number>>((a, x) => ((a[String(x.team)] = (a[String(x.team)] ?? 0) + 1), a), {});
      const sameSide = r.crossings.filter((c) => c.team === c.takerTeam).length;
      log('B2 tdm', JSON.stringify({ seed: r.seed, first: r.first, stormvoltByTeam: byTeam('pk_stormvolt'), crossbowByTeam: byTeam('pk_crossbow'), gateOpenFrac: r.gateOpenFrac, gateCrossings: r.crossings.length, crossingsTakerSide: sameSide, crossingsOtherSide: r.crossings.length - sameSide }));
    }
    expect(rows).toHaveLength(3);
  });

  it('B3 the operator dies inside the window: the window runs its 18 s regardless, and nothing reopens it on the operator\'s respawn', () => {
    const d = begin(courtyard());
    const other = d.match.addHuman('other')!;
    d.run(2);
    stepOn(d, [8, 0, 8]);
    const opened = d.match.tick;
    d.run(sec(2));
    expect(gateOpen(d.match)).toBe(true);
    damageOf(d.match)(d.me, 1000, other, 'core.pistol');
    expect(d.me.alive).toBe(false);
    let shut = -1;
    for (let t = 0; t < sec(30) && shut < 0; t++) {
      d.input();
      if (!gateOpen(d.match)) shut = d.match.tick;
    }
    const windowS = (shut - opened) / TICK_RATE;
    log('B3 operator dead at 2 s: gate closed after', windowS.toFixed(2), 's; operator alive again:', d.me.alive);
    expect(windowS).toBeGreaterThan(17.5);
    expect(windowS).toBeLessThan(19.5);
  });

  it('B4 a Stormvolt carried off a body (a weapon drop) never fires the pickup\'s event: only the placed pickup opens the gate', () => {
    const d = begin(courtyard());
    const other = d.match.addHuman('other')!;
    d.run(2);
    stepOn(d, [8, 0, 8]);
    expect(carries(d.me, 'core.stormvolt')).toBe(true);
    d.run(sec(19));
    expect(gateOpen(d.match)).toBe(false);
    d.me.current = [...d.me.weapons.keys()].find((k) => d.me.weapons.get(k)!.def.id === 'core.stormvolt') ?? d.me.current;
    damageOf(d.match)(d.me, 1000, other, 'core.pistol');
    d.run(sec(1.2));
    const drop = d.match.drops.find((x) => x.item.id.includes('stormvolt'));
    log('B4 drops after the carrier died:', JSON.stringify(d.match.drops.map((x) => x.item.id)));
    if (!drop) {
      log('B4 no Stormvolt drop lay (this mode drops nothing, or a held gun only): the carried gun is gone with the carrier');
      return;
    }
    d.run(sec(2));
    const before = d.of('pickup').length;
    stepOn(d, [drop.pos.x, drop.pos.y, drop.pos.z], other);
    d.run(5);
    const took = d.of('pickup').slice(before);
    log('B4 the other player stepped on the drop:', JSON.stringify(took), 'gate open:', gateOpen(d.match));
    expect(took.every((p) => !p.id.startsWith('pk_'))).toBe(true);
    expect(gateOpen(d.match)).toBe(false);
  });

  it('B5 respawn against the window: one pickup alone leaves the shortcut shut for most of each cycle', () => {
    const d = begin(courtyard());
    const other = d.match.addHuman('other')!;
    d.run(2);
    // Whoever stands nearest the pickup steps on it the moment it is back, as a camping player or bot would.
    let openTicks = 0;
    let n = 0;
    const total = sec(120);
    const takers = [d.me, other];
    for (let t = 0; t < total; t++) {
      const who = takers[n % 2]!;
      // Empty the taker's crossbow and stormvolt so applyItem never refuses on a full reserve (lane A's 1e).
      for (const c of takers) for (const k of [...c.weapons.keys()]) { const w = c.weapons.get(k)!; if (w.def.id === 'core.crossbow' || w.def.id === 'core.stormvolt') c.weapons.delete(k); }
      const before = d.of('pickup').length;
      stepOn(d, [8, 0, 8], who);
      t += 2;
      if (d.of('pickup').length > before) n++;
      if (gateOpen(d.match)) openTicks += 3;
    }
    const frac = openTicks / total;
    log('B5 stormvolt (window 18 s, respawn 30 s) taken as soon as it is back:', n, 'takes in 120 s; gate open', (frac * 100).toFixed(0), '% of the time');
    expect(n).toBeGreaterThanOrEqual(3);
    expect(frac).toBeLessThan(0.75);
  });

  it('B6 pickups under the host\'s settings: mix-up, a set without the weapon (kept fixed or not), spears only', () => {
    const base = rulesForMode(loaded(courtyard()), 'core.deathmatch');
    const cases: { name: string; rules: MatchRules; fixed?: boolean }[] = [
      { name: 'standard', rules: base },
      { name: 'mix-up', rules: { ...base, mixPickups: true } as MatchRules },
      { name: 'medieval set', rules: { ...base, weaponSet: 'medieval' } as MatchRules },
      { name: 'medieval set, kept fixed', rules: { ...base, weaponSet: 'medieval' } as MatchRules, fixed: true },
      { name: 'scifi set, kept fixed', rules: { ...base, weaponSet: 'scifi' } as MatchRules, fixed: true },
      { name: 'spears only', rules: { ...base, weapons: 'spears' } as MatchRules },
    ];
    const out: Record<string, unknown> = {};
    for (const c of cases) {
      const map = courtyard();
      if (c.fixed) for (const e of map.entities) if (e.kind === 'pickup') (e as Extract<MapEntity, { kind: 'pickup' }>).keepFixed = true;
      const d = begin(map, c.rules);
      stepOn(d, [8, 0, 8]);
      d.run(sec(1));
      const taken = d.of('pickup').find((p) => p.id === 'pk_stormvolt');
      out[c.name] = { item: taken?.item ?? null, gate: gateOpen(d.match) };
      log('B6', c.name, JSON.stringify(out[c.name]));
    }
    expect(out['standard']).toEqual({ item: 'core.weapon_stormvolt', gate: true });
    // Spears only: weapon pickups are never collected, so a weapon pickup can never open its shortcut.
    expect(out['spears only']).toEqual({ item: null, gate: false });
  });
});

describe('AS-B2 · reward apart from completion, live', () => {
  it('B7 another team takes the prize: the reward rule fires for whoever takes it, and completion is untouched', () => {
    const rules = { ...rulesForMode(loaded(braceHall(boards())), 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
    const d = begin(braceHall(boards()), rules);
    const rival = d.match.addHuman('rival')!;
    d.run(2);
    log('B7 teams: me', d.me.faction, 'rival', rival.faction);
    const sc = d.match.scenario;
    // Complete the chain by its own events: the brace destroyed, the squad cleared.
    breakBrace(d.match, d.me.slot);
    d.run(10);
    log('B7 after obj_brace complete: obj_clear', sc.objectiveState('obj_clear'), 'squad', [...d.match.npcs.values()].filter((c) => c.alive).length);
    for (const c of [...d.match.npcs.values()].filter((x) => x.alive)) damageOf(d.match)(c, 1000, d.me, 'core.pistol');
    d.run(5);
    log('B7 cleared: obj_clear', sc.objectiveState('obj_clear'), 'reward enabled', sc.isEnabled('pk_reward'));
    // The clearer (me) is at full health: the heal is refused. The rival, hurt, takes it.
    stepOn(d, [8, 0, 3]);
    const mine = d.of('pickup').filter((p) => p.id === 'pk_reward').length;
    rival.health = 40;
    stepOn(d, [8, 0, 3], rival);
    const theirs = d.of('pickup').filter((p) => p.id === 'pk_reward' && p.s === rival.slot).length;
    log('B7 full-health clearer took it:', mine, '; hurt rival took it:', theirs, '; var_reward', sc.variable('var_reward'), '; obj_clear', sc.objectiveState('obj_clear'));
    expect(mine).toBe(0);
    expect(theirs).toBe(1);
    expect(sc.variable('var_reward')).toBe(1);
    expect(sc.objectiveState('obj_clear')).toBe('complete');
  });

  it('B8 the reward is not one-shot: it respawns and can be taken again; the once rule counts it once', () => {
    const d = begin(braceHall(boards()), DEFAULT_COOP_RULES);
    const sc = d.match.scenario;
    breakBrace(d.match, d.me.slot);
    d.run(10);
    for (const c of [...d.match.npcs.values()].filter((x) => x.alive)) damageOf(d.match)(c, 1000, d.me, 'core.pistol');
    d.run(5);
    let takes = 0;
    for (let i = 0; i < 4; i++) {
      d.me.health = 30;
      const before = d.of('pickup').length;
      stepOn(d, [8, 0, 3]);
      takes += d.of('pickup').length - before;
      d.place(-2, 0, 0);
      d.run(sec(31));
    }
    log('B8 reward taken', takes, 'times in ~2 min; var_reward', sc.variable('var_reward'));
    expect(takes).toBeGreaterThan(1);
    expect(sc.variable('var_reward')).toBe(1);
  });
});

describe('AS-B2 follow-up · a shared shortcut opened by reaching the pickup spot (zone), with the ordinary route', () => {
  const report = (tag: string, r: ReturnType<typeof liveBots> & { seed: number }) => {
    const per = (id: string) => r.takes.filter((x) => x.id === id).length;
    const sameSide = r.crossings.filter((c) => c.team === c.takerTeam).length;
    const opensByTeam = r.opens.reduce<Record<string, number>>((a, x) => ((a[String(x.team)] = (a[String(x.team)] ?? 0) + 1), a), {});
    log(tag, { seed: r.seed, first: r.first, opens: r.opens.length, opensByTeam, zoneEnters: r.zoneEnters, stormvoltTakes: per('pk_stormvolt'), gateOpenFrac: r.gateOpenFrac, gateCrossings: r.crossings.length, crossingsByOpener: r.crossings.filter((c) => c.byTaker).length, crossingsOpenerSide: sameSide, crossingsOtherSide: r.crossings.length - sameSide });
  };

  it('Z1 bots claiming, free-for-all: how soon and how often bots open the gate by walking onto the spot (B1 for comparison: pickup-driven)', () => {
    const rules = { ...rulesForMode(loaded(courtyard()), 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
    for (const seed of [11, 12, 13]) {
      const r = { seed, ...liveBots(rules, seed, [{}, {}, {}, {}], 180, courtyardZone()) };
      report('Z1 ffa zone', r);
      expect(r.opens.length).toBeGreaterThan(0);
      // Every opening is by someone on the spot: the zone's entrant is the door's instigator.
      expect(r.opens.every((o) => o.slot !== null)).toBe(true);
    }
  });

  it('Z2 bots claiming, two teams: which side opens the shared gate and which side uses it (B2 for comparison)', () => {
    const rules = { ...rulesForMode(loaded(courtyard()), 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
    for (const seed of [21, 22, 23]) {
      const r = { seed, ...liveBots(rules, seed, [{ team: 'embers' }, { team: 'tide' }, { team: 'embers' }, { team: 'tide' }], 180, courtyardZone()) };
      report('Z2 tdm zone', r);
      expect(r.opens.length).toBeGreaterThan(0);
    }
  });

  it('Z3 unavailable pickups: the host\'s weapon settings still decide the pickup, and the spot opens the gate in every one', () => {
    const base = rulesForMode(loaded(courtyard()), 'core.deathmatch');
    const cases: { name: string; rules: MatchRules; fixed?: boolean; disabled?: boolean; gone?: boolean }[] = [
      { name: 'standard', rules: base },
      { name: 'mix-up', rules: { ...base, mixPickups: true } as MatchRules },
      { name: 'medieval set', rules: { ...base, weaponSet: 'medieval' } as MatchRules },
      { name: 'medieval set, kept fixed', rules: { ...base, weaponSet: 'medieval' } as MatchRules, fixed: true },
      { name: 'scifi set, kept fixed', rules: { ...base, weaponSet: 'scifi' } as MatchRules, fixed: true },
      { name: 'spears only', rules: { ...base, weapons: 'spears' } as MatchRules },
      { name: 'pickup disabled by logic', rules: base, disabled: true },
      { name: 'pickup already taken (respawning)', rules: base, gone: true },
    ];
    const out: Record<string, { item: string | null; gate: boolean; sameItemAsPickupMap: boolean; rules: string }> = {};
    for (const c of cases) {
      const run = (map: MapDocument) => {
        if (c.fixed) for (const e of map.entities) if (e.kind === 'pickup') (e as Extract<MapEntity, { kind: 'pickup' }>).keepFixed = true;
        if (c.disabled) map.logic.rules.push(rule({ id: 'r_no_storm', when: { event: 'match_start', target: null }, do: [act('disable', { target: 'pk_stormvolt' })] }));
        const d = begin(map, c.rules);
        if (c.gone) {
          // Someone else took it first (zone off for that, so the gate stays shut) and is gone; the pickup is respawning.
          const other = d.match.addHuman('other')!;
          d.run(2);
          const en = (d.match.scenario as unknown as { setEnabled(id: string, on: boolean): void }).setEnabled.bind(d.match.scenario);
          const zone = map.entities.find((e) => e.id === 'zn_storm');
          if (zone) en('zn_storm', false);
          stepOn(d, [8, 0, 8], other);
          stepOn(d, [-30, 0, -30], other);
          d.run(sec(20));
          if (zone) en('zn_storm', true);
          d.run(2);
        }
        const before = d.of('pickup').length;
        stepOn(d, [8, 0, 8]);
        d.run(sec(1));
        const taken = d.of('pickup').slice(before).find((p) => p.id === 'pk_stormvolt');
        return { item: taken?.item ?? null, gate: gateOpen(d.match), rules: `${d.match.rules.weaponSet ?? '-'} / ${d.match.rules.weapons ?? '-'} / mix ${d.match.rules.mixPickups ?? false}` };
      };
      const z = run(courtyardZone());
      const p = run(courtyard());
      out[c.name] = { item: z.item, gate: z.gate, sameItemAsPickupMap: z.item === p.item, rules: z.rules };
      log('Z3', c.name, out[c.name], 'pickup-driven gate:', p.gate);
    }
    for (const v of Object.values(out)) {
      expect(v.gate).toBe(true);
      expect(v.sameItemAsPickupMap).toBe(true);
    }
    expect(out['spears only']!.item).toBeNull();
  });

  it('Z4 reset: the window is the timer\'s, re-entry inside it changes nothing, it re-arms after, and a restart puts it back', () => {
    const d = begin(courtyardZone());
    const sc = d.match.scenario;
    stepOn(d, [8, 0, 8]);
    const opened = d.match.tick;
    expect(gateOpen(d.match) || sc.doorOpen('gate_1')! > 0).toBe(true);
    // Leave and come back 10 s in: the IF (gate locked) is false, so the timer is not restarted.
    stepOn(d, [0, 0, 8]);
    d.run(sec(10));
    stepOn(d, [8, 0, 8]);
    let shut = -1;
    for (let t = 0; t < sec(30) && shut < 0; t++) { d.input(); if (sc.doorOpen('gate_1') === 0) shut = d.match.tick; }
    const windowS = (shut - opened) / TICK_RATE;
    // Still standing on the spot when it shut: no new entry, no reopening.
    d.run(sec(3));
    const whileStanding = sc.doorOpen('gate_1');
    // Step off and on again: re-armed.
    stepOn(d, [0, 0, 8]);
    stepOn(d, [8, 0, 8]);
    d.run(sec(1));
    const reopened = gateOpen(d.match);
    // Restart mid-window: the gate, timer and zone go back to the map's start.
    d.match.restartMatch();
    d.run(2);
    const afterRestart = { open: sc.doorOpen('gate_1'), phase: d.match.phase };
    let firstOpenAfter = -1;
    const t0 = d.match.tick;
    for (let t = 0; t < sec(25) && firstOpenAfter < 0; t++) { d.input(); if (gateOpen(d.match)) firstOpenAfter = d.match.tick; }
    stepOn(d, [8, 0, 8]);
    d.run(sec(1));
    const opensAfterRestart = gateOpen(d.match);
    log('Z4', { opensOnEntryAfterRestart: opensAfterRestart, windowS: +windowS.toFixed(2), whileStandingAfterShut: whileStanding, reopenedOnReentry: reopened, afterRestart, openedAgainWithinS: firstOpenAfter < 0 ? null : +((firstOpenAfter - t0) / TICK_RATE).toFixed(2), mePosAfterRestart: [d.me.move.pos.x, d.me.move.pos.z].map((v) => +v.toFixed(1)) });
    expect(windowS).toBeGreaterThan(17.5);
    expect(windowS).toBeLessThan(19.5);
    expect(whileStanding).toBe(0);
    expect(reopened).toBe(true);
    expect(afterRestart.open).toBe(0);
    expect(firstOpenAfter).toBe(-1);
    expect(opensAfterRestart).toBe(true);
  });
});
