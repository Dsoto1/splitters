/**
 * AS-B3 study, kit side (Ancient Suns, lane B; docs/ancient-suns/AS-B3-kit.md on wip/notes-b): named opponents against
 * the Boglurker and Hyena Warrior controls, reinforcement waves, asymmetric sides and the actor limits, with what the
 * engine has today (encounters, factions, logic). The cost side (tick and frame per actor) is perf's AS-B3-cost.md and
 * is not measured here. Observations are written to $ASB3_OUT and asserted as observed.
 * Study branch proto/as-b3: never merges.
 */
import { appendFileSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { CORE_BOT_PROFILES, DEFAULT_COOP_RULES, NPC_ROLE_SPECS, TICK_RATE, getWeapon, initPhysics, rulesForMode, type EncounterEntity, type MapDocument, type MatchRules } from '../../src/index.ts';
import { Match, initNavigation, type Combatant } from '../../src/match.ts';
import { makeMap } from '../helpers.ts';
import { Driver, act, loaded, rule } from '../kit20.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const CORE_PROFILE = CORE_BOT_PROFILES[0]!;
const sec = (s: number) => Math.round(s * TICK_RATE);
const OUT = process.env.ASB3_OUT;
const log = (...a: unknown[]) => { if (OUT) appendFileSync(OUT, `AS-B3 ${a.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ')}\n`); };

/** A 4 × 4 grid of 8 m rooms (32 m square), open between all of them: room for squads to spawn and fight. */
function yard(encounters: Partial<EncounterEntity>[], extra: Partial<MapDocument> = {}): MapDocument {
  const tiles = [];
  for (let x = 0; x < 4; x++) for (let z = 0; z < 4; z++) tiles.push({ id: `r_${x}_${z}`, tile: 'core.room', x, y: z, z: 0, rotation: 0 });
  const map = makeMap(tiles, [[0, 0, 0], [24, 0, 24], [0, 0, 24], [24, 0, 0]]);
  for (const [i, e] of encounters.entries()) {
    map.entities.push({
      id: `enc_${i + 1}`, kind: 'encounter', position: [12, 0, 12], yaw: 0, faction: 'syndicate',
      roster: { trooper: 0, gunner: 0, heavy: 0 }, activeCap: 4, reinforcements: 0, perPlayer: 0, respawnSeconds: 4, radius: 6,
      order: 'hold', orderTarget: null, startActive: true, difficulty: 'normal', ...e,
    } as EncounterEntity);
  }
  Object.assign(map, extra);
  return map;
}

type Dmg = (v: Combatant, a: number, k: Combatant | null, w: string) => void;
const damageOf = (m: Match): Dmg => (m as unknown as { damage: Dmg }).damage.bind(m);
const npcs = (m: Match, enc?: string) => [...m.npcs.values()].filter((c) => c.alive && (!enc || c.npc?.encounter === enc));
const killAll = (m: Match, enc?: string) => { const d = damageOf(m); for (const c of npcs(m, enc)) d(c, 100000, null, 'core.fall'); };
const rt = (m: Match, id: string) => (m.encounters as unknown as { list: Map<string, { budget: number; spawned: number; cleared: boolean }> }).list.get(id)!;

function begin(map: MapDocument, rules: MatchRules = DEFAULT_COOP_RULES, seed = 5): Driver {
  const match = new Match(loaded(map), rules, seed);
  const me = match.addHuman('me')!;
  const d = new Driver(match, me);
  d.run(2);
  return d;
}
/** Keep the human out of harm's way (the squads hold; nobody is meant to fight the observer). */
const park = (d: Driver) => { d.place(0, 0, 0); d.me.health = d.me.maxHealth ?? 100; };

describe('AS-B3 kit · named opponents against the controls', () => {
  it('K1 the Boglurker and Hyena Warrior as placed, and a "named" Boglurker made with the encounter multipliers', () => {
    const d = begin(yard([
      { roster: { trooper: 0, gunner: 0, heavy: 0, boglurker: 1 } },
      { roster: { trooper: 0, gunner: 0, heavy: 0, hyena: 1 } },
      { roster: { trooper: 0, gunner: 0, heavy: 0, boglurker: 1 }, health: 3, damage: 1.5, size: 1.3 },
    ]));
    d.run(10);
    const rifle = getWeapon('core.rifle');
    const row = (enc: string) => {
      const c = npcs(d.match, enc)[0]!;
      const w = c.weapons.get(c.current!)!.def;
      return { role: c.npc?.role, health: c.maxHealth, weapon: w.id, speed: c.speedMul, size: c.size, damageMul: c.npc?.damage, look: NPC_ROLE_SPECS[c.npc!.role].look ?? null, rifleShotsBody: Math.ceil((c.maxHealth ?? 0) / rifle.damage) };
    };
    const rows = { boglurker: row('enc_1'), hyena: row('enc_2'), namedBoglurker: row('enc_3') };
    log('K1', rows);
    expect(rows.boglurker).toMatchObject({ health: 200, weapon: 'core.shotgun' });
    expect(rows.hyena).toMatchObject({ health: 85, weapon: 'core.smg' });
    // The multipliers scale health, damage and size; the weapon, speed and look stay the role's.
    expect(rows.namedBoglurker).toMatchObject({ health: 600, weapon: 'core.shotgun', speed: rows.boglurker.speed, size: 1.3, damageMul: 1.5, look: rows.boglurker.look });
  });
});

describe('AS-B3 kit · reinforcements and waves', () => {
  it('K2 one encounter: the first wave together, then reinforcements one at a time, one per respawnSeconds', () => {
    const d = begin(yard([{ roster: { trooper: 4, gunner: 0, heavy: 0 }, activeCap: 4, reinforcements: 12, respawnSeconds: 4 }]));
    const spawnsAt: number[] = [];
    let seen = new Set<number>();
    let maxAlive = 0;
    let clearedAt = -1;
    for (let t = 0; t < sec(90) && clearedAt < 0; t++) {
      park(d);
      d.input();
      for (const c of npcs(d.match)) if (!seen.has(c.slot)) { seen.add(c.slot); spawnsAt.push(+(d.match.tick / TICK_RATE).toFixed(2)); }
      maxAlive = Math.max(maxAlive, npcs(d.match).length);
      // Players kill each member a second after it appears.
      if (t % TICK_RATE === 0) killAll(d.match);
      if (rt(d.match, 'enc_1').cleared) clearedAt = d.match.tick;
    }
    const gaps = spawnsAt.slice(4).map((x, i) => +(x - spawnsAt[3 + i]!).toFixed(2));
    log('K2', { spawned: spawnsAt.length, firstWave: spawnsAt.slice(0, 4), reinforcementGaps: gaps, maxAlive, clearedAtS: +(clearedAt / TICK_RATE).toFixed(1) });
    expect(spawnsAt.length).toBe(16);
    expect(maxAlive).toBeLessThanOrEqual(4);
    expect(clearedAt).toBeGreaterThan(0);
  });

  it('K3 waves by logic: wave 2 starts when wave 1 is cleared, wave 3 when wave 2 is; the gaps and the whole run', () => {
    const map = yard([
      { roster: { trooper: 6, gunner: 0, heavy: 0 }, activeCap: 6 },
      { roster: { trooper: 4, gunner: 2, heavy: 0 }, activeCap: 6, reinforcements: 6, respawnSeconds: 2, startActive: false },
      { roster: { trooper: 0, gunner: 0, heavy: 0, boglurker: 1, hyena: 4 }, activeCap: 5, startActive: false },
    ]);
    map.logic = {
      variables: [], timers: [], objectives: [],
      rules: [
        rule({ id: 'wave_2', when: { event: 'encounter_cleared', target: 'enc_1' }, do: [act('encounter_start', { target: 'enc_2' })] }),
        rule({ id: 'wave_3', when: { event: 'encounter_cleared', target: 'enc_2' }, do: [act('encounter_start', { target: 'enc_3' })] }),
      ],
    };
    const d = begin(map);
    const cleared: Record<string, number> = {};
    const firstSeen: Record<string, number> = {};
    for (let t = 0; t < sec(180) && !cleared.enc_3; t++) {
      park(d);
      d.input();
      for (const id of ['enc_1', 'enc_2', 'enc_3']) {
        if (firstSeen[id] === undefined && npcs(d.match, id).length) firstSeen[id] = +(d.match.tick / TICK_RATE).toFixed(2);
        if (cleared[id] === undefined && rt(d.match, id).cleared) cleared[id] = +(d.match.tick / TICK_RATE).toFixed(2);
      }
      if (t % sec(0.5) === 0) killAll(d.match);
    }
    log('K3', { firstSeen, cleared, total: Object.values(npcs(d.match)).length });
    expect(Object.keys(cleared).sort()).toEqual(['enc_1', 'enc_2', 'enc_3']);
    expect(firstSeen.enc_2!).toBeGreaterThanOrEqual(cleared.enc_1!);
    expect(firstSeen.enc_3!).toBeGreaterThanOrEqual(cleared.enc_2!);
  });

  it('K4 72 opponents in total with 12 alive at most: how long the trickle takes at respawnSeconds 0.5, 1 and 4', () => {
    const out: Record<string, unknown> = {};
    for (const rs of [0.5, 1, 4]) {
      const d = begin(yard([{ roster: { trooper: 8, gunner: 4, heavy: 0 }, activeCap: 12, reinforcements: 60, respawnSeconds: rs }]));
      let spawned = 0;
      const seen = new Set<number>();
      let done = -1;
      for (let t = 0; t < sec(400) && done < 0; t++) {
        park(d);
        d.input();
        for (const c of npcs(d.match)) if (!seen.has(c.slot)) seen.add(c.slot), spawned++;
        if (t % TICK_RATE === 0) killAll(d.match);
        if (rt(d.match, 'enc_1').cleared) done = d.match.tick;
      }
      out[`respawn ${rs} s`] = { spawned, allDeliveredS: +(done / TICK_RATE).toFixed(1) };
    }
    log('K4', out);
    expect(Object.values(out).every((r) => (r as { spawned: number }).spawned === 72)).toBe(true);
  });
});

describe('AS-B3 kit · actor limits', () => {
  it('K5 caps summing past the map-wide 64: who waits, and whether the starved squad catches up', () => {
    const big = { trooper: 16, gunner: 16, heavy: 0 };
    const d = begin(yard([
      { roster: big, activeCap: 32 },
      { roster: big, activeCap: 32 },
      { roster: { trooper: 8, gunner: 8, heavy: 0 }, activeCap: 16 },
    ]));
    const at = (s: number) => {
      while (d.match.tick < sec(s)) { park(d); d.input(); }
      return { enc_1: npcs(d.match, 'enc_1').length, enc_2: npcs(d.match, 'enc_2').length, enc_3: npcs(d.match, 'enc_3').length, total: npcs(d.match).length };
    };
    const t5 = at(5);
    killAll(d.match, 'enc_1');
    const t5b = at(5 + 6);
    const t60 = at(60);
    log('K5', { at5s: t5, after_enc1_killed_6s: t5b, at60s: t60, spawnedEnc3: rt(d.match, 'enc_3').spawned, budgetEnc3: rt(d.match, 'enc_3').budget });
    expect(t5.total).toBeLessThanOrEqual(64);
  });

  it('K6 perPlayer counts players (Player Bots too) when the encounter starts; late joiners add nothing', () => {
    const enc = { roster: { trooper: 2, gunner: 0, heavy: 0 }, activeCap: 4, reinforcements: 0, perPlayer: 2, startActive: false };
    const startRule = (map: MapDocument) => (map.logic = { variables: [], timers: [], objectives: [], rules: [rule({ id: 'start_enc', when: { event: 'timer_done', target: 't_start' }, do: [act('encounter_start', { target: 'enc_1' })] })] }, map.logic.timers = [{ id: 't_start', name: 'start', seconds: 1, loop: false, visible: false }], map.logic.rules.push(rule({ id: 'go_timer', when: { event: 'match_start', target: null }, do: [act('timer_start', { target: 't_start' })] })), map);
    // (a) five Player Bots in the match before the start.
    const a = begin(startRule(yard([enc])));
    for (let i = 0; i < 5; i++) a.match.addBot(`pb${i}`, CORE_PROFILE);
    a.run(sec(2));
    // (b) one player at the start, five more humans after it.
    const b = begin(startRule(yard([enc])));
    b.run(sec(2));
    for (let i = 0; i < 5; i++) b.match.addHuman(`late${i}`);
    b.run(sec(2));
    log('K6', { withBotsBudget: rt(a.match, 'enc_1').budget, lateJoinBudget: rt(b.match, 'enc_1').budget });
    expect(rt(b.match, 'enc_1').budget).toBe(2);
  });
});

describe('AS-B3 kit · asymmetric sides', () => {
  it('K7 an NPC faction allied to one team (temple ↔ embers): whom the squad hurts, and who hurts it', () => {
    // Qasr Medina as it is on main (read only; the encounter and faction are added to this in-memory copy).
    const map = JSON.parse(readFileSync(new URL('../../../../maps/qasr_medina.json', import.meta.url), 'utf8')) as MapDocument;
    map.entities.push({ id: 'enc_temple', kind: 'encounter', position: [0, 0, 0], yaw: 0, faction: 'temple', roster: { trooper: 0, gunner: 0, heavy: 0, hyena: 4 }, activeCap: 4, reinforcements: 40, perPlayer: 0, respawnSeconds: 2, radius: 6, order: 'attack', orderTarget: null, startActive: true, difficulty: 'normal' } as EncounterEntity);
    map.factions = [{ id: 'temple', name: 'Temple', color: '#c0a040', relations: { embers: 'ally' } }];
    const base = { ...rulesForMode(loaded(map), 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
    const match = new Match(loaded(map), base, 9);
    const bots: Combatant[] = [];
    for (let i = 0; i < 6; i++) bots.push(match.addBot(`b${i}`, CORE_PROFILE)!);
    const hits: Record<string, number> = {};
    const obs = match.addHuman('observer')!;
    const d = new Driver(match, obs);
    let seenNpcs = 0;
    for (let t = 0; t < sec(180); t++) {
      obs.health = obs.maxHealth ?? 100;
      d.input();
      for (const ev of d.events.splice(0)) {
        if (ev.e !== 'kill') continue;
        const side = (slot: number | null) => (slot === null ? 'world' : (match.combatants().find((c) => c.slot === slot) ?? match.npcs.get(slot))?.faction ?? 'ffa');
        const name = (slot: number) => (match.combatants().find((c) => c.slot === slot) ?? match.npcs.get(slot))?.name ?? String(slot);
        const key = `${side(ev.killer)} kills ${side(ev.victim)} (${ev.weapon}${ev.weapon === 'core.fall' ? ', ' + name(ev.victim) : ''})`;
        hits[key] = (hits[key] ?? 0) + 1;
      }
      seenNpcs = Math.max(seenNpcs, npcs(match).length);
    }
    const scores = Object.fromEntries(match.teamScores());
    const playerKillsOf = (team: string) => Object.entries(hits).filter(([k]) => k.startsWith(`${team} kills `) && !k.includes('kills temple')).reduce((a, [, n]) => a + n, 0);
    const npcKillsOf = (team: string) => Object.entries(hits).filter(([k]) => k.startsWith(`${team} kills temple`)).reduce((a, [, n]) => a + n, 0);
    log('K7', { teams: bots.map((b) => b.faction), observer: obs.faction, phase: match.phase, maxNpcs: seenNpcs, hits });
    log('K7 score', { teamScores: scores, tide: { playerKills: playerKillsOf('tide'), npcKills: npcKillsOf('tide') }, embers: { playerKills: playerKillsOf('embers'), npcKills: npcKillsOf('embers') }, botKills: bots.map((b) => [b.faction, b.kills]) });
    const sum = (pre: string) => Object.entries(hits).filter(([k]) => k.startsWith(pre)).reduce((a, [, n]) => a + n, 0);
    expect(sum('temple kills tide')).toBeGreaterThan(0);
    expect(sum('temple kills embers')).toBe(0);
  });
  it('K8 AS-B3-SCORE controlled repeat: player credit and NPC credit apart, same seeds, bots dealt the same to each side', () => {
    // Qasr Medina read only; per seed three conditions: no squad, the squad allied to embers, the squad allied to tide
    // (the mirror takes out the map's own side bias). Each team gets the same bots in the same order (CORE_BOT_PROFILES,
    // normal difficulty, set by team), no human. Scoring is the engine's own (teamScores), unchanged.
    const raw = readFileSync(new URL('../../../../maps/qasr_medina.json', import.meta.url), 'utf8');
    const rows: Record<string, unknown>[] = [];
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      for (const ally of [null, 'embers', 'tide'] as const) {
        const map = JSON.parse(raw) as MapDocument;
        if (ally) {
          map.entities.push({ id: 'enc_temple', kind: 'encounter', position: [0, 0, 0], yaw: 0, faction: 'temple', roster: { trooper: 0, gunner: 0, heavy: 0, hyena: 4 }, activeCap: 4, reinforcements: 40, perPlayer: 0, respawnSeconds: 2, radius: 6, order: 'attack', orderTarget: null, startActive: true, difficulty: 'normal' } as EncounterEntity);
          map.factions = [{ id: 'temple', name: 'Temple', color: '#c0a040', relations: { [ally]: 'ally' } }];
        }
        const rules = { ...rulesForMode(loaded(map), 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 } as MatchRules;
        const match = new Match(loaded(map), rules, seed);
        for (let i = 0; i < 3; i++) for (const team of ['embers', 'tide']) match.addBot(`${team}${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, undefined, false, { team });
        const t = { embers: { pvp: 0, npc: 0, toNpc: 0, other: 0 }, tide: { pvp: 0, npc: 0, toNpc: 0, other: 0 } } as Record<string, { pvp: number; npc: number; toNpc: number; other: number }>;
        const who = (slot: number | null) => (slot === null ? undefined : match.combatants().find((c) => c.slot === slot) ?? match.npcs.get(slot));
        for (let k = 0; k < sec(180); k++) {
          for (const ev of match.step()) {
            if (ev.e !== 'kill') continue;
            const a = who(ev.killer), v = who(ev.victim);
            const af = a?.faction, vf = v?.faction;
            if (af && t[af] && vf && t[vf] && af !== vf) t[af].pvp++;
            else if (af && t[af] && vf === 'temple') t[af].npc++;
            else if (af === 'temple' && vf && t[vf]) t[vf].toNpc++;
            else if (vf && t[vf]) t[vf].other++;
          }
        }
        const sc = Object.fromEntries(match.teamScores());
        rows.push({ seed, ally: ally ?? 'none', phase: match.phase, teams: match.combatants().map((c) => c.faction).join(''), score: sc, ...t });
        log('K8', rows.at(-1)!);
        for (const team of ['embers', 'tide']) expect(sc[team]).toBe(t[team]!.pvp + t[team]!.npc);
      }
    }
    const tot = (ally: string, f: (r: Record<string, { pvp: number; npc: number; toNpc: number }> & { score: Record<string, number> }, side: 'ally' | 'foe') => number, side: 'ally' | 'foe') =>
      rows.filter((r) => r.ally === ally).reduce((a, r) => a + f(r as never, side), 0);
    for (const ally of ['embers', 'tide']) {
      const foe = ally === 'embers' ? 'tide' : 'embers';
      const pick = (side: 'ally' | 'foe') => (side === 'ally' ? ally : foe);
      log('K8 sum', { ally, allyTeam: { score: tot(ally, (r, s) => r.score[pick(s)]!, 'ally'), pvp: tot(ally, (r, s) => r[pick(s)]!.pvp, 'ally'), npc: tot(ally, (r, s) => r[pick(s)]!.npc, 'ally'), deathsToNpc: tot(ally, (r, s) => r[pick(s)]!.toNpc, 'ally') },
        foeTeam: { score: tot(ally, (r, s) => r.score[pick(s)]!, 'foe'), pvp: tot(ally, (r, s) => r[pick(s)]!.pvp, 'foe'), npc: tot(ally, (r, s) => r[pick(s)]!.npc, 'foe'), deathsToNpc: tot(ally, (r, s) => r[pick(s)]!.toNpc, 'foe') } });
    }
    const none = rows.filter((r) => r.ally === 'none') as unknown as { embers: { pvp: number }; tide: { pvp: number } }[];
    log('K8 sum', { ally: 'none', embers: none.reduce((a, r) => a + r.embers.pvp, 0), tide: none.reduce((a, r) => a + r.tide.pvp, 0) });
  }, 600_000);
});
