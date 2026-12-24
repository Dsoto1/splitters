import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BOT_DIFFICULTIES,
  CORE_BOT_PROFILES,
  DEFAULT_CTF_RULES,
  DEFAULT_ELIM_RULES,
  DEFAULT_KOTH_RULES,
  DEFAULT_TEAMS,
  FLAG_CARRIED,
  FLAG_DROPPED,
  FLAG_HOME,
  TICK_RATE,
  initPhysics,
  loadMap,
  playableModes,
  rulesForMap,
  rulesForMode,
  validateMap,
  type Faction,
  type GameEvent,
  type MapDocument,
} from '../src/index.ts';
import { CtfMode, ElimMode, KothMode, Match, elimRoundSeconds, initNavigation, onHill, type Combatant } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const [A, B] = DEFAULT_TEAMS as [Faction, Faction];

/** Three rooms in a row (x 0..16); team A spawns and keeps its flag in the west room, B in the east. */
function modeMap(mode: string, extra: MapDocument['entities'] = []): MapDocument {
  const map = makeMap(
    [
      { id: 'room_a', tile: 'core.room', x: 0, y: 0, z: 0, rotation: 0 },
      { id: 'room_m', tile: 'core.room', x: 1, y: 0, z: 0, rotation: 0 },
      { id: 'room_b', tile: 'core.room', x: 2, y: 0, z: 0, rotation: 0 },
    ],
    [[-2, 0, -2], [-2, 0, 2], [18, 0, -2], [18, 0, 2]],
  );
  map.metadata.supportedModes = [mode];
  map.entities.forEach((e, i) => {
    if (e.kind === 'spawn') e.faction = i < 2 ? A.id : B.id;
  });
  map.entities.push(...extra);
  return map;
}

const flagBases: MapDocument['entities'] = [
  { id: 'flag_a', kind: 'flag', position: [-1, 0, 0], yaw: 0, team: A.id },
  { id: 'flag_b', kind: 'flag', position: [17, 0, 0], yaw: 0, team: B.id },
];

const place = (c: Combatant, x: number, z = 0) => {
  c.move = { pos: { x, y: 0, z }, velY: 0, grounded: true };
};
const steps = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const kill = (m: Match, c: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(c, null, 'core.knife');

function ctfMatch(rules = DEFAULT_CTF_RULES) {
  const match = new Match(modeMap('core.ctf', flagBases), rules);
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  const a2 = match.addHuman('a2')!;
  const b2 = match.addHuman('b2')!;
  // Park everyone in the middle room, clear of both flags.
  for (const [i, c] of [a, b, a2, b2].entries()) place(c, 6 + i, 2);
  steps(match, 2);
  return { match, a, b, a2, b2, ctf: match.mode as CtfMode };
}

describe('Capture the Flag', () => {
  it('is offered only on maps with a flag base for each team', () => {
    const map = modeMap('core.ctf', flagBases);
    expect(rulesForMap(map).mode).toBe('core.ctf');
    expect(playableModes(map)).toContain('core.ctf');
    const bare = modeMap('core.tdm');
    expect(playableModes(bare)).not.toContain('core.ctf');
    expect(rulesForMap(modeMap('core.ctf', [flagBases[0]!])).mode).toBe('core.deathmatch');
    // Listing CTF without both bases is a map error.
    expect(validateMap(modeMap('core.ctf', [flagBases[0]!])).some((i) => i.code === 'ctf.flag_missing' && i.severity === 'error')).toBe(true);
    expect(validateMap(modeMap('core.ctf', flagBases)).some((i) => i.severity === 'error')).toBe(false);
  });

  it('migrates a v10 map unchanged', () => {
    const map = modeMap('core.deathmatch');
    const loaded = loadMap({ ...map, formatVersion: 10 });
    expect(loaded.ok && loaded.migratedFrom).toBe(10);
  });

  it('touching the enemy flag picks it up: the carrier is slowed and kept off jetpacks and vehicles', () => {
    const { match, b, ctf } = ctfMatch();
    b.jetFuel = 50;
    place(b, -1.5, 0.5);
    const ev = steps(match, 1);
    expect(ev).toContainEqual({ e: 'flag', a: 'take', team: A.id, s: b.slot });
    const flag = ctf.flagOf(A.id)!;
    expect(flag.state).toBe(FLAG_CARRIED);
    expect(flag.carrier).toBe(b.slot);
    expect(match.privateState(b.slot)!.ms).toBe(850);
    expect(b.jetFuel).toBeNull();
    expect(ctf.blocksVehicle(b)).toBe(true);
    // Touching your own flag at home does nothing.
    const { match: m2, a: a2, ctf: c2 } = ctfMatch();
    place(a2, -1, 0);
    expect(steps(m2, 1).some((e) => e.e === 'flag')).toBe(false);
    expect(c2.flagOf(A.id)!.state).toBe(FLAG_HOME);
  });

  it('a carrier who dies drops the flag at their feet; a defender touching it sends it home', () => {
    const { match, a, b, ctf } = ctfMatch();
    place(b, -1, 0);
    steps(match, 1);
    place(b, 6, -1);
    steps(match, 1);
    kill(match, b);
    const ev = steps(match, 1);
    const flag = ctf.flagOf(A.id)!;
    expect(ev).toContainEqual({ e: 'flag', a: 'drop', team: A.id, s: b.slot });
    expect(flag.state).toBe(FLAG_DROPPED);
    expect(flag.pos.x).toBeCloseTo(6, 1);
    expect(b.modeSpeed).toBeUndefined();
    expect(match.snapshot([]).md!.fl![0]![1]).toBe(FLAG_DROPPED);
    place(a, 6.5, -1);
    expect(steps(match, 1)).toContainEqual({ e: 'flag', a: 'return', team: A.id, s: a.slot });
    expect(flag.state).toBe(FLAG_HOME);
    expect(flag.pos.x).toBe(-1);
  });

  it('a carrier who dies in lava: the flag goes home at once (nobody could touch it there and live)', () => {
    // (Cinder Foundry: a flag in its lava pit was taken and dropped again by one carrier after another all match.)
    const lava: MapDocument['entities'] = [{ id: 'lava', kind: 'water', position: [6, 0, -1], size: [2, 0.85, 2], liquid: 'lava' } as MapDocument['entities'][number]];
    const match = new Match(modeMap('core.ctf', [...flagBases, ...lava]), DEFAULT_CTF_RULES);
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    place(a, 9, 2);
    place(b, 10, 2);
    steps(match, 2);
    const ctf = match.mode as CtfMode;
    place(b, -1, 0);
    steps(match, 1);
    expect(ctf.flagOf(A.id)!.state).toBe(FLAG_CARRIED);
    place(b, 6, -1);
    steps(match, 1);
    kill(match, b);
    const ev = steps(match, 1);
    expect(ev).toContainEqual({ e: 'flag', a: 'return', team: A.id, s: null });
    expect(ctf.flagOf(A.id)!.state).toBe(FLAG_HOME);
    // Dropped beside the lava, it stays where it fell.
    const m2 = ctfMatch();
    place(m2.b, -1, 0);
    steps(m2.match, 1);
    place(m2.b, 9, -1);
    steps(m2.match, 1);
    kill(m2.match, m2.b);
    steps(m2.match, 1);
    expect(m2.ctf.flagOf(A.id)!.state).toBe(FLAG_DROPPED);
  });

  it('a dropped flag goes home on its own after 30 s', () => {
    const { match, b, ctf } = ctfMatch();
    place(b, -1, 0);
    steps(match, 1);
    place(b, 6, -1);
    steps(match, 1);
    kill(match, b);
    steps(match, 2);
    expect(ctf.flagOf(A.id)!.state).toBe(FLAG_DROPPED);
    const ev = steps(match, 30 * TICK_RATE);
    expect(ev).toContainEqual({ e: 'flag', a: 'return', team: A.id, s: null });
    expect(ctf.flagOf(A.id)!.state).toBe(FLAG_HOME);
  });

  it('scores only while your own flag is home, and ends the round at the capture limit', () => {
    const { match, a, b, b2, ctf } = ctfMatch({ ...DEFAULT_CTF_RULES, scoreLimit: 2 });
    // Both flags taken.
    place(b, -1, 0);
    place(a, 17, 0);
    steps(match, 1);
    expect(ctf.flagOf(A.id)!.carrier).toBe(b.slot);
    expect(ctf.flagOf(B.id)!.carrier).toBe(a.slot);
    // B brings A's flag home, but B's own flag is away: no capture.
    place(b, 17, 0.4);
    place(a, 8, -2);
    let ev = steps(match, 2);
    expect(ev.some((e) => e.e === 'flag' && e.a === 'capture')).toBe(false);
    // A's carrier dies; the flag drops, a B player returns it, and B's carrier,
    // waiting at base, scores in that same tick (returns come before captures: ME02).
    kill(match, a);
    steps(match, 1);
    place(b2, 8.3, -2);
    ev = steps(match, 1);
    expect(ev).toContainEqual({ e: 'flag', a: 'return', team: B.id, s: b2.slot });
    expect(ev).toContainEqual({ e: 'flag', a: 'capture', team: A.id, s: b.slot });
    expect(ev.findIndex((e) => e.e === 'flag' && e.a === 'return')).toBeLessThan(
      ev.findIndex((e) => e.e === 'flag' && e.a === 'capture'),
    );
    expect(match.teamScores().get(B.id)).toBe(1);
    expect(ctf.flagOf(A.id)!.state).toBe(FLAG_HOME);
    expect(b.modeSpeed).toBeUndefined();
    expect(match.snapshot([]).md!.ts).toEqual([0, 1]);
    // The capture is the carrier's on the scoreboard.
    expect(match.scores().find((e) => e.s === b.slot)?.o).toBe(1);
    expect(match.scores().find((e) => e.s === a.slot)?.o).toBeUndefined();
    // Kills don't count in CTF: only captures.
    expect(match.teamScores().get(A.id)).toBe(0);
    // Second capture reaches the limit.
    place(b, -1, 0);
    steps(match, 1);
    place(b, 17, 0);
    ev = steps(match, 1);
    expect(ev).toContainEqual({ e: 'flag', a: 'capture', team: A.id, s: b.slot });
    expect(ev).toContainEqual({ e: 'round_end', winner: null, team: B.id });
    expect(match.phase).toBe('intermission');
    // The next round starts with both flags home and no captures.
    steps(match, DEFAULT_CTF_RULES.intermissionTicks + 1);
    expect(match.teamScores().get(B.id)).toBe(0);
    expect(ctf.flags.every((f) => f.state === FLAG_HOME)).toBe(true);
  });

  it('a carrier who leaves the match drops the flag', () => {
    const { match, b, ctf } = ctfMatch();
    place(b, -1, 0);
    steps(match, 1);
    place(b, 7, 1);
    steps(match, 1);
    match.remove(b.slot);
    expect(ctf.flagOf(A.id)!.state).toBe(FLAG_DROPPED);
  });
});

describe('Capture the Flag with bots', () => {
  it('bot-only 4v4s on Bunker Cross: the flag is taken in at least 10 of 12 matches, and most score a capture within five minutes', () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/bunker_cross.json', import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error('bunker_cross failed to load');
    expect(playableModes(loaded.map)).toContain('core.ctf');
    // Twelve matches (seeds 1-12), counted together (owner, 2026-12-12: "count over seeds"). A bot-only match is chaotic,
    // so one seed was a coin toss for any change to the map's shapes, the bots or movement (it sat on seed 4, moved there
    // from 42 and others). Measured on main 4e69d1dbc: a capture in 10 of 12 matches (19 captures, 55 takes); with the
    // core-feel movement pass 9 of 12 (24 captures, 58 takes), seed 4 among the three without. The fault this guards
    // against is bots that can't reach a flag or bring it home: a capture in at least 7 of the 12, and a take in at
    // least 10. (Not a take in every match, as it first stood: a five-minute 4v4 with no take at all is an ordinary
    // tail, one match in about 30 on any tree (measured 2026-12-12 over 24 seeds each: 1 with lane A's noticing, 1 with
    // the engage hysteresis (fix 9) off, none on two others), so twelve of them failed about one time in three whenever
    // anything reshuffled the matches, with flag play unchanged: noticing has 59 takes over these twelve seeds played
    // out in full, to main's 55. Owner, 2026-12-12: "ok, a take in 10 of 12 is fine".)
    // (Core-feel bot fixes, 2026-12-11: with objective runners running between fights and holding a target like everyone
    // else, flags were taken a fifth less often; they now do neither, and over seeds 1-42 flags taken are 195 as before,
    // captures 59 against 62: docs/BOTS.md, "Going for an objective".)
    let captured = 0;
    let taken = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const match = new Match(loaded.map, { ...rulesForMode(loaded.map, 'core.ctf'), scoreLimit: 0, timeLimitSeconds: 0 }, seed);
      // Every bot in one look (Cal): a new body anywhere in the roster's rotation reshuffles a match this long (2026-11-26).
      for (let i = 0; i < 8; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, false, { look: 'core.dale' });
      const seen = new Set<string>();
      for (let t = 0; t < 5 * 60 * TICK_RATE && !seen.has('capture'); t++) for (const e of match.step()) if (e.e === 'flag') seen.add(e.a);
      match.destroy();
      if (seen.has('take')) taken++;
      if (seen.has('capture')) captured++;
    }
    expect(taken).toBeGreaterThanOrEqual(10);
    expect(captured).toBeGreaterThanOrEqual(7);
  }, 600_000);
});

describe('King of the Hill', () => {
  const hills: MapDocument['entities'] = [
    { id: 'hill_1', kind: 'hill', position: [8, 0, 0], radius: 3 },
    { id: 'hill_2', kind: 'hill', position: [0, 0, 0], radius: 3 },
  ];

  it('scores a team for each second it alone holds the hill, which moves on a timer', () => {
    const match = new Match(modeMap('core.koth', hills), { ...DEFAULT_KOTH_RULES, hillSeconds: 4, scoreLimit: 100 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    const koth = match.mode as KothMode;
    place(a, 8, 0);
    place(b, 16, 0);
    let ev = steps(match, 2 * TICK_RATE);
    expect(ev).toContainEqual({ e: 'hill', a: 'hold', i: match.map.entities.findIndex((e) => e.id === 'hill_1'), team: A.id });
    expect(match.teamScores().get(A.id)).toBe(2);
    // Contested: nobody scores.
    place(b, 9, 1);
    ev = steps(match, TICK_RATE);
    expect(koth.holder).toBe('contested');
    expect(match.teamScores().get(A.id)).toBe(2);
    expect(match.teamScores().get(B.id)).toBe(0);
    // After 4 s the hill moves to the next spot.
    ev = steps(match, TICK_RATE + 2);
    expect(ev.some((e) => e.e === 'hill' && e.a === 'move')).toBe(true);
    expect(koth.hill.pos.x).toBe(0);
    expect(match.snapshot([]).md!.hl![0]).toBe(match.map.entities.findIndex((e) => e.id === 'hill_2'));
  });

  it('bots keep to the hill: a share of the side holding it, all of a side that does not (mode review fix 2)', () => {
    const match = new Match(modeMap('core.koth', hills), { ...DEFAULT_KOTH_RULES, scoreLimit: 0 });
    for (let i = 0; i < 8; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, false, { look: 'core.dale' });
    const koth = match.mode as KothMode;
    const side = (t: Faction) => match.combatants().filter((c) => c.faction === t.id).sort((a, b) => a.slot - b.slot);
    const [as, bs] = [side(A), side(B)];
    expect(as.length).toBe(4);
    expect(bs.length).toBe(4);
    // Nobody on it: everyone keeps to it, on it (push and stand), within the hill.
    for (const c of [...as, ...bs]) {
      const g = koth.botGoal(c)!;
      expect(g).toMatchObject({ pos: koth.hill.pos, push: true, stand: true });
      expect(g.radius).toBeLessThanOrEqual(koth.hill.radius);
    }
    // A holds it: half of A (at least two, the same ones while they live) keep to it, the rest hold round it; all of B
    // keep to it, to step on and contest it.
    for (const c of as) place(c, 8, 0);
    for (const c of bs) place(c, 16, 0);
    steps(match, 1);
    expect(koth.holder).toBe(A.id);
    expect(as.map((c) => !!koth.botGoal(c)!.stand)).toEqual([true, true, false, false]);
    expect(koth.botGoal(as[3]!)).toEqual({ pos: koth.hill.pos, radius: expect.any(Number) });
    expect(bs.every((c) => koth.botGoal(c)!.stand)).toBe(true);
    // A keeper down: the next one keeps to it.
    kill(match, as[0]!);
    steps(match, 1);
    expect(as.slice(1).map((c) => !!koth.botGoal(c)!.stand)).toEqual([true, true, false]);
  });

  it('a hill keeper in a fight stays on the hill and fights from it (mode review fix 2)', () => {
    const match = new Match(modeMap('core.koth', hills), { ...DEFAULT_KOTH_RULES, scoreLimit: 0, hillSeconds: 600 });
    const bot = match.addBot('keeper', CORE_BOT_PROFILES[0]!, BOT_DIFFICULTIES.normal, false, { look: 'core.dale' })!;
    const foe = match.addHuman('foe')!;
    const koth = match.mode as KothMode;
    expect(bot.faction).not.toBe(foe.faction);
    place(bot, 8, 0);
    let on = 0;
    const ticks = 6 * TICK_RATE;
    for (let i = 0; i < ticks; i++) {
      if (foe.alive) place(foe, 15, 1.5);
      foe.health = Math.max(foe.health, 50);
      match.step();
      if (bot.alive && onHill(koth.hill, bot.move.pos)) on++;
    }
    expect((bot.bot as unknown as { lastTargetTick: number }).lastTargetTick).toBeGreaterThan(0);
    expect(on / ticks).toBeGreaterThan(0.9);
  });

  it('ends the round at the score limit and needs a hill to be offered', () => {
    const match = new Match(modeMap('core.koth', hills), { ...DEFAULT_KOTH_RULES, scoreLimit: 2 });
    const a = match.addHuman('a')!;
    match.addHuman('b');
    place(a, 8, 0);
    const ev = steps(match, 2 * TICK_RATE + 1);
    expect(ev).toContainEqual({ e: 'round_end', winner: null, team: A.id });
    expect(playableModes(modeMap('core.tdm'))).not.toContain('core.koth');
    expect(playableModes(modeMap('core.tdm', hills))).toContain('core.koth');
  });
});

describe('Elimination', () => {
  it('keeps the dead out until the round is won, then starts a new round for everyone', () => {
    const match = new Match(modeMap('core.elim'), { ...DEFAULT_ELIM_RULES, scoreLimit: 2 });
    const a = match.addHuman('a')!;
    const b = match.addHuman('b')!;
    const a2 = match.addHuman('a2')!;
    const b2 = match.addHuman('b2')!;
    const elim = match.mode as ElimMode;
    steps(match, 2);
    kill(match, b);
    steps(match, DEFAULT_ELIM_RULES.respawnDelayTicks + 5);
    expect(b.alive).toBe(false);
    kill(match, b2);
    let ev = steps(match, 1);
    expect(ev).toContainEqual({ e: 'elim', a: 'win', round: 1, team: A.id });
    expect(match.teamScores().get(A.id)).toBe(1);
    expect(a.alive && a2.alive).toBe(true);
    ev = steps(match, 3 * TICK_RATE + 1);
    expect(ev).toContainEqual({ e: 'elim', a: 'start', round: 2, team: null });
    expect([a, b, a2, b2].every((c) => c.alive)).toBe(true);
    expect(elim.round).toBe(2);
    // Second round win reaches the limit.
    kill(match, b);
    kill(match, b2);
    ev = steps(match, 1);
    expect(ev).toContainEqual({ e: 'round_end', winner: null, team: A.id });
  });

  it('runs a round 120 s, 150 s from 12 a side (mode review fix 1: big maps ran their rounds to the clock)', () => {
    expect([2, 8, 11, 12, 24].map(elimRoundSeconds)).toEqual([120, 120, 120, 150, 150]);
    const match = new Match(modeMap('core.elim'), DEFAULT_ELIM_RULES);
    match.addHuman('a');
    match.addHuman('b');
    const elim = match.mode as ElimMode;
    expect(elim.roundSeconds()).toBe(120);
    // The round ends on its clock with both still standing: a drawn round, then the next one.
    let ev = steps(match, 120 * TICK_RATE - 3);
    expect(ev.some((e) => e.e === 'elim' && e.a === 'win')).toBe(false);
    ev = steps(match, 5);
    expect(ev).toContainEqual({ e: 'elim', a: 'win', round: 1, team: null, why: 'time' });
    const big = new Match(modeMap('core.elim'), DEFAULT_ELIM_RULES);
    for (let i = 0; i < 24; i++) big.addHuman(`p${i}`);
    expect((big.mode as ElimMode).roundSeconds()).toBe(150);
  });

  it('respawns as normal while only one team has players (warm-up)', () => {
    const match = new Match(modeMap('core.elim'), DEFAULT_ELIM_RULES);
    const a = match.addHuman('a')!;
    steps(match, 2);
    kill(match, a);
    steps(match, DEFAULT_ELIM_RULES.respawnDelayTicks + 5);
    expect(a.alive).toBe(true);
  });
});
