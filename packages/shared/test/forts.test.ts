import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BOT_DIFFICULTIES,
  BUTTON_FIRE,
  BUTTON_ZOOM,
  BUILDER_WEAPON,
  CORE_BOT_PROFILES,
  DEFAULT_FORTS_RULES,
  FORT_BUILD,
  FORT_COMBAT,
  FORT_PIECES,
  FORT_PIECE_KINDS,
  TICK_RATE,
  fortAimPlacement,
  initPhysics,
  loadMap,
  lookAngles,
  mapCanRun,
  playableModes,
  type GameEvent,
  type MapDocument,
  type MatchRules,
} from '../src/index.ts';
import { CTF_OVERTIME_TEXT, FortsMode, Match, initNavigation, type Combatant } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function meadow(): MapDocument {
  const r = loadMap(readFileSync(new URL('../../../maps/fort_meadow.json', import.meta.url), 'utf8'));
  if (!r.ok) throw new Error('fort_meadow does not load');
  return r.map;
}

const RULES: MatchRules = { ...DEFAULT_FORTS_RULES, fortBuildSeconds: 20, fortCombatSeconds: 20, fortCycles: 2, fortBudget: 40 };

const steps = (m: Match, n: number): GameEvent[] => {
  const out: GameEvent[] = [];
  for (let i = 0; i < n; i++) out.push(...m.step());
  return out;
};
const fortsOf = (m: Match) => m.mode as FortsMode;
/** Stand a player on the ground at (x, z). */
const place = (m: Match, c: Combatant, x: number, z: number) => {
  const hit = m.physics.raycastHit({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60)!;
  c.move = { pos: { x, y: 30 - hit.dist, z }, velY: 0, grounded: true };
};
const ground = (m: Match, x: number, z: number) => 30 - m.physics.raycastHit({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60)!.dist;
const hurt = (m: Match, v: Combatant, by: Combatant | null, n: number) => (m as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(v, n, by, 'core.pistol');

function humans(rules = RULES) {
  const match = new Match(meadow(), rules);
  const a = match.addHuman('a')!;
  const b = match.addHuman('b')!;
  steps(match, 2);
  const forts = fortsOf(match);
  const ta = forts.teamIndex(a.faction);
  return { match, a, b, forts, ta, tb: 1 - ta };
}

// (2026-11-26: Lancer Mei, Barnaby Bruin, Imperial Guard and Zombie Soldier A got new models; six untouched ones instead.)
const CAST = ['core.dale', 'core.basile', 'core.pruitt', 'core.greyfang', 'core.dapper', 'core.butcher'];

describe('Fort Wars', () => {
  it('is offered on any map with flag bases for both teams', () => {
    const map = meadow();
    expect(playableModes(map)).toContain('core.forts');
    expect(mapCanRun(map, 'core.forts')).toBe(true);
    const bunker = loadMap(readFileSync(new URL('../../../maps/bunker_cross.json', import.meta.url), 'utf8'));
    if (bunker.ok) expect(playableModes(bunker.map)).toContain('core.forts');
  });

  it('runs build then combat phases, cycles, and ends the match after the last combat', () => {
    const { match, forts, a } = humans();
    expect(forts.phase).toBe(FORT_BUILD);
    expect(match.mode?.snapshot().fo?.slice(0, 4)).toEqual([FORT_BUILD, 20, 1, 2]);
    // Everyone holds the Builder, and only that.
    expect([...a.weapons.values()].map((w) => w.def.id)).toEqual([BUILDER_WEAPON]);
    steps(match, 20 * TICK_RATE);
    expect(forts.phase).toBe(FORT_COMBAT);
    expect([...a.weapons.values()].some((w) => w.def.id === BUILDER_WEAPON)).toBe(false);
    expect(a.weapons.size).toBeGreaterThan(0);
    steps(match, 20 * TICK_RATE);
    expect(forts.phase).toBe(FORT_BUILD);
    expect(forts.cycle).toBe(2);
    steps(match, 20 * TICK_RATE);
    expect(forts.phase).toBe(FORT_COMBAT);
    // (One side ahead: level, it would go to overtime, below.)
    forts.ctf.captures.set(a.faction!, 1);
    const ev = steps(match, 20 * TICK_RATE + 2);
    expect(ev.some((e) => e.e === 'round_end')).toBe(true);
    expect(match.phase).toBe('intermission');
  });

  describe('level after the last combat phase (MODE-02 F1)', () => {
    const SHORT: MatchRules = { ...RULES, fortBuildSeconds: 10, fortCombatSeconds: 10, fortCycles: 1 };
    const C = 10 * TICK_RATE;
    const ended = (ev: GameEvent[]) => ev.find((e): e is Extract<GameEvent, { e: 'round_end' }> => e.e === 'round_end');
    const kill = (m: Match, v: Combatant, by: Combatant) => (m as unknown as { kill(v: Combatant, k: Combatant | null, w: string): void }).kill(v, by, 'core.pistol');
    /** To the tick the last combat phase runs out; `hold`: every tick, before it. */
    const run = (m: Match, n: number, hold?: () => void) => {
      const out: GameEvent[] = [];
      for (let i = 0; i < n; i++) {
        hold?.();
        out.push(...m.step());
      }
      return out;
    };
    const toCombat = (g: ReturnType<typeof humans>) => {
      for (let i = 0; i < 2 * C && g.forts.phase !== FORT_COMBAT; i++) g.match.step();
      expect(g.forts.phase).toBe(FORT_COMBAT);
    };
    const toOvertime = (g: ReturnType<typeof humans>) => {
      const ev: GameEvent[] = [];
      for (let i = 0; i < C + 2 && !g.forts.ctf.inOvertime(); i++) ev.push(...g.match.step());
      expect(ended(ev)).toBeUndefined();
      expect(g.match.phase).toBe('playing');
      expect(g.forts.ctf.inOvertime()).toBe(true);
      return ev;
    };
    const at = (g: ReturnType<typeof humans>, c: Combatant, team: number) => {
      const b = g.forts.bases[team]!;
      c.move = { pos: { ...b }, velY: 0, grounded: true };
    };

    it("goes to Capture the Flag's overtime: the message once, its clock on the panel, the next capture wins", () => {
      const g = humans(SHORT);
      toCombat(g);
      const ev = toOvertime(g);
      expect(g.forts.snapshot().ft).toEqual([0, 0]); // (flag time, for the players' screens)
      expect(ev.filter((e) => e.e === 'msg' && e.text === CTF_OVERTIME_TEXT).length).toBe(1);
      expect(g.match.mode!.snapshot().fo!.slice(0, 2)).toEqual([FORT_COMBAT, 120]);
      expect(ended(run(g.match, TICK_RATE))).toBeUndefined();
      expect(g.match.mode!.snapshot().fo![1]).toBe(119);
      at(g, g.a, g.tb);
      expect(ended(run(g.match, 2))).toBeUndefined();
      at(g, g.a, g.ta);
      const end = ended(run(g.match, 2));
      expect(end?.team).toBe(g.a.faction);
      expect(end?.why).toBeUndefined();
      expect(g.match.phase).toBe('intermission');
    });

    it('a capture on the last tick decides it, with no overtime', () => {
      const g = humans(SHORT);
      toCombat(g);
      at(g, g.a, g.tb);
      run(g.match, 2);
      place(g.match, g.a, 0, 0);
      while (g.match.tick < g.forts.phaseEnd - 1) g.match.step();
      at(g, g.a, g.ta);
      const ev = g.match.step();
      expect(ev.some((e) => e.e === 'flag' && e.a === 'capture')).toBe(true);
      expect(ended(ev)?.team).toBe(g.a.faction);
      expect(ev.some((e) => e.e === 'msg' && e.text === CTF_OVERTIME_TEXT)).toBe(false);
    });

    it('overtime running out: more time with the enemy flag wins, then more kills, else a draw', () => {
      const play = (before: (g: ReturnType<typeof humans>) => void) => {
        const g = humans(SHORT);
        toCombat(g);
        before(g);
        toOvertime(g);
        const end = ended(run(g.match, 120 * TICK_RATE + 2));
        expect(end).toBeDefined();
        return { end: end!, g };
      };
      const flag = play((g) => {
        kill(g.match, g.a, g.b);
        run(g.match, 5 * TICK_RATE);
        at(g, g.a, g.tb);
        run(g.match, 30);
        kill(g.match, g.a, g.b);
      });
      expect([flag.end.team, flag.end.why]).toEqual([flag.g.a.faction, 'flag']);
      const kills = play((g) => kill(g.match, g.a, g.b));
      expect([kills.end.team, kills.end.why]).toEqual([kills.g.b.faction, 'kills']);
      const none = play(() => {});
      expect(none.end.team ?? null).toBeNull();
    });

    it('counts flag time, then kills, over every cycle, as it does captures', () => {
      const cycles = (first: (g: ReturnType<typeof humans>) => void) => {
        const g = humans({ ...SHORT, fortCycles: 2 });
        toCombat(g);
        first(g);
        for (let i = 0; i < 2 * C && g.forts.cycle < 2; i++) g.match.step();
        // Level after the first cycle: the next build phase, no overtime.
        expect(g.forts.phase).toBe(FORT_BUILD);
        expect(g.forts.ctf.inOvertime()).toBe(false);
        toCombat(g);
        return g;
      };
      const over = (g: ReturnType<typeof humans>) => {
        toOvertime(g);
        const end = ended(run(g.match, 120 * TICK_RATE + 2))!;
        return [end.team, end.why];
      };
      // The first cycle's second with the flag decides, against a kill in the last one.
      const flag = cycles((g) => {
        at(g, g.a, g.tb);
        run(g.match, 60);
        kill(g.match, g.a, g.b);
      });
      kill(flag.match, flag.a, flag.b);
      expect(over(flag)).toEqual([flag.a.faction, 'flag']);
      // Flag time level: the first cycle's kill, with none in the last one.
      const kills = cycles((g) => kill(g.match, g.b, g.a));
      expect(over(kills)).toEqual([kills.a.faction, 'kills']);
      const led = cycles((g) => {
        at(g, g.a, g.tb);
        run(g.match, 2);
        at(g, g.a, g.ta);
        run(g.match, 2);
      });
      expect(ended(run(led.match, C + 2))?.team).toBe(led.a.faction);
      expect(led.forts.ctf.inOvertime()).toBe(false);
    });

    it('a match after it starts afresh', () => {
      const g = humans(SHORT);
      toCombat(g);
      toOvertime(g);
      at(g, g.a, g.tb);
      run(g.match, 2);
      at(g, g.a, g.ta);
      run(g.match, 2);
      for (let i = 0; i < 60 * TICK_RATE && !(g.match.phase === 'playing' && g.forts.phase === FORT_BUILD); i++) g.match.step();
      expect(g.forts.phase).toBe(FORT_BUILD);
      expect(g.forts.ctf.inOvertime()).toBe(false);
      expect([...g.forts.teamScores().values()]).toEqual([0, 0]);
      expect([g.forts.ctf.carryTicks.size, g.forts.ctf.teamKills.size]).toEqual([0, 0]);
    });
  });

  it('walls the teams apart while they build, and nobody can hurt anybody', () => {
    const { match, forts, a, b, ta } = humans();
    const { mid, dir } = forts.midfield;
    // A shot along the line between the bases stops at the barrier.
    const from = { x: mid.x - dir.x * 5, y: mid.y + 1.5, z: mid.z - dir.z * 5 };
    expect(match.physics.raycastWorld(from, dir, 10)).not.toBeNull();
    expect(forts.barrierUp).toBe(true);
    // Somebody on the wrong half is put back on their own.
    const sign = ta === 0 ? 1 : -1;
    place(match, a, mid.x + dir.x * sign * 8 + 6, mid.z + dir.z * sign * 8);
    steps(match, 2);
    expect(forts.midfield.side(a.move.pos) * (ta === 0 ? -1 : 1)).toBeGreaterThan(0);
    const before = b.health;
    hurt(match, b, a, 50);
    expect(b.health).toBe(before);
    steps(match, 20 * TICK_RATE);
    expect(forts.barrierUp).toBe(false);
    expect(match.physics.raycastWorld(from, dir, 10)).toBeNull();
    hurt(match, b, a, 50);
    expect(b.health).toBe(before - 50);
  });

  it('keeps pieces on your own half, clear of flags, spawns, players and each other, within budget', () => {
    const { match, forts, a, ta, tb } = humans();
    const home = forts.bases[ta]!;
    const toward = forts.midfield.dir;
    const s = ta === 0 ? 1 : -1;
    const at = (f: number, r: number) => {
      const x = home.x + toward.x * s * f + toward.z * r;
      const z = home.z + toward.z * s * f - toward.x * r;
      return { x, y: ground(match, x, z), z };
    };
    place(match, a, home.x + 12, home.z);
    expect(forts.problem(ta, 'wall', 0, at(1, 0))).toBe('Too close to a flag or spawn');
    expect(forts.problem(tb, 'wall', 0, at(8, 0))).toBe('Build on your own side');
    const spot = at(8, 0);
    const first = forts.place(ta, 'wall', 0, spot);
    expect(typeof first).not.toBe('string');
    expect(forts.problem(ta, 'block', 0, spot)).toBe('Blocked by another piece');
    expect(forts.problem(ta, 'block', 0, { ...a.move.pos })).toBe('Someone is in the way');
    // 40 points: the wall took 4, then nine more walls fill the budget.
    for (let i = 0; i < 9; i++) expect(typeof forts.place(ta, 'wall', 0, at(10 + 3 * i, 6))).not.toBe('string');
    expect(forts.pointsLeft(ta)).toBe(0);
    expect(forts.problem(ta, 'plank', 0, at(10, -6))).toBe('Not enough build points');
    // Your pieces don't cost the other team anything.
    expect(forts.pointsLeft(tb)).toBe(40);
  });

  it('places with the Builder where you aim (snapped to the grid) and picks your own pieces back up for a refund', () => {
    const { match, forts, a, ta } = humans();
    const home = forts.bases[ta]!;
    const s = ta === 0 ? 1 : -1;
    place(match, a, home.x + 10, home.z + forts.midfield.dir.z * s * 6);
    const target = { x: a.move.pos.x, y: a.move.pos.y, z: a.move.pos.z + forts.midfield.dir.z * s * 4 };
    const eye = { x: a.move.pos.x, y: a.move.pos.y + 1.6, z: a.move.pos.z };
    const look = lookAngles(eye, target);
    const press = (buttons: number, kind: number, rot = 0) => {
      match.queueInputs(a.slot, [{ seq: a.lastSeq + 1, forward: 0, right: 0, yaw: look.yaw, pitch: look.pitch, buttons, build: kind + rot * 16 }]);
      steps(match, 1);
      match.queueInputs(a.slot, [{ seq: a.lastSeq + 1, forward: 0, right: 0, yaw: look.yaw, pitch: look.pitch, buttons: 0, build: kind + rot * 16 }]);
      steps(match, 1);
    };
    const want = fortAimPlacement(match.physics, { x: a.move.pos.x, y: a.move.pos.y + 1.6, z: a.move.pos.z }, look.yaw, look.pitch, 'wall', 1)!;
    expect(want).not.toBeNull();
    // The footprint's edges are on the 0.5 m grid.
    expect(((want.x - 0.25) / 0.5) % 1).toBeCloseTo(0, 6);
    press(BUTTON_FIRE, FORT_PIECE_KINDS.indexOf('wall'), 1);
    expect(forts.pieces).toHaveLength(1);
    expect(forts.pieces[0]!.rot).toBe(1);
    expect(forts.pieces[0]!.base.x).toBeCloseTo(want.x, 6);
    expect(forts.pointsLeft(ta)).toBe(40 - FORT_PIECES.wall.cost);
    // Movement now runs into it: it's in the collision world.
    const p = forts.pieces[0]!;
    expect(match.physics.boxClear({ x: p.base.x, y: p.base.y + 1, z: p.base.z }, { x: 0.1, y: 0.1, z: 0.1 })).toBe(false);
    press(BUTTON_ZOOM, 0);
    expect(forts.pieces).toHaveLength(0);
    expect(forts.pointsLeft(ta)).toBe(40);
    expect(match.physics.boxClear({ x: p.base.x, y: p.base.y + 1, z: p.base.z }, { x: 0.1, y: 0.1, z: 0.1 })).toBe(true);
  });

  it('sends pieces in snapshots when they change, and not every time', () => {
    const { match, forts, ta } = humans();
    const home = forts.bases[ta]!;
    match.mode!.snapshot();
    expect(match.mode!.snapshot().fp).toBeUndefined();
    const x = home.x + 12;
    const z = home.z;
    forts.place(ta, 'block', 0, { x: Math.round(x) + 0.5, y: ground(match, x, z), z: Math.round(z) + 0.5 });
    const md = match.mode!.snapshot();
    expect(md.fp).toHaveLength(1);
    expect(md.fp![0]![1]).toBe(FORT_PIECE_KINDS.indexOf('block'));
    expect(match.mode!.snapshot().fp).toBeUndefined();
  });

  it('pieces are untouchable while building; in combat bullets chip them and explosives smash them', () => {
    const { match, forts, a, b, ta, tb } = humans();
    const enemyHome = forts.bases[tb]!;
    const spot = (dx: number) => {
      const x = enemyHome.x + dx + 0.5;
      const z = enemyHome.z + 0.5;
      return { x, y: ground(match, x, z), z };
    };
    const wall = forts.place(tb, 'wall', 0, spot(10));
    const metal = forts.place(tb, 'metal_wall', 0, spot(-10));
    if (typeof wall === 'string' || typeof metal === 'string') throw new Error(`${wall} ${metal}`);
    expect(forts.damageBody(wall.colliders[0]!.handle, 100, a)).toBe(true);
    expect(wall.health).toBe(wall.max);
    steps(match, 20 * TICK_RATE);
    expect(forts.phase).toBe(FORT_COMBAT);
    // Their own side can't wreck it.
    forts.damageBody(wall.colliders[0]!.handle, 100, b);
    expect(wall.health).toBe(wall.max);
    forts.damageBody(wall.colliders[0]!.handle, 100, a);
    forts.damageBody(metal.colliders[0]!.handle, 100, a);
    expect(wall.max - wall.health).toBeCloseTo(100 * 0.5, 6);
    expect(metal.max - metal.health).toBeCloseTo(100 * 0.15, 6);
    // A rocket-sized blast next to the wood wall breaks it; the metal one far off is untouched.
    const c = { x: wall.base.x, y: wall.base.y + 1, z: wall.base.z - 1 };
    forts.splash(c, 4, 200, 30, a);
    expect(forts.pieces.includes(wall)).toBe(false);
    expect(metal.health).toBe(metal.max - 15);
    expect(match.physics.boxClear({ x: wall.base.x, y: wall.base.y + 1, z: wall.base.z }, { x: 0.1, y: 0.1, z: 0.1 })).toBe(true);
    void ta;
  });

  it('with the default budget bots build a big fort: two towers, an outer wall and metal facing', { timeout: 120_000 }, () => {
    const rules: MatchRules = { ...DEFAULT_FORTS_RULES, fortCombatSeconds: 60, teamSizes: [3, 3] };
    expect(rules.fortBudget).toBe(420);
    const match = new Match(meadow(), rules);
    for (let i = 0; i < 6; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
    const forts = fortsOf(match);
    steps(match, (rules.fortBuildSeconds ?? 150) * TICK_RATE - 5);
    expect(forts.phase).toBe(FORT_BUILD);
    for (const t of [0, 1]) {
      const mine = forts.pieces.filter((p) => p.team === t);
      const spent = rules.fortBudget! - forts.pointsLeft(t);
      expect(mine.length, `team ${t} built ${mine.length} pieces for ${spent} points`).toBeGreaterThanOrEqual(30);
      expect(spent).toBeGreaterThan(120);
      expect(mine.filter((p) => p.kind === 'stairs').length).toBeGreaterThanOrEqual(2);
    }
  });

  // Bots build round their flag for 60 s and play 150 s of Capture the Flag over the forts, in ten matches (seeds 1-10)
  // counted together (owner, 2026-12-13: a count over seeds with a limit, as botReact's, not a re-seed).
  // It was one seeded match, re-seeded whenever a change moved the bots: whether 150 s of combat reach the enemy flag
  // swings with the seed. Over seeds 1-11, before bots
  // checked their shot line (BotBrain.clearShot) they got within 6 m in 9 runs with 3 flag takes; after, 9 runs
  // with 8 takes, but no longer on seed 1 (the old default), so this used seed 4. Retiring six looks (2026-11-03)
  // moved the bots' looks: a team then built no stairs in 60 s on seed 4 (3 of seeds 1-12 miss them either way,
  // different seeds before and after), so seed 3 (seeds 3, 6 and 9 pass the whole test with this roster). CTF's
  // roles and defenders keeping watch toward the enemy (2026-11-06; one defender a side here) hold attackers off
  // longer: of seeds 1-6 and 9, combat reached within 6 m on 5, 6 and 9 (3 takes on 9), seed 3 10 m short; seed 9.
  // Bot AI Phase A with the 11-06 characters (2026-11-06), seeds 1-12: within 6 m on 1-6 and 8, takes on 1, 2, 3
  // and 6 (two on 6); 7 and 9-12 end 6.7-9.8 m short. Seed 6.
  // Movement speed per weapon (gun handling, 2026-11-18) moved the bots again, seeds 1-9: all build walls, every
  // team builds stairs but seed 6's first; combat within 6 m on 1, 2, 3, 6 and 9 (2.2-5.5 m), 4, 5, 7, 8 end
  // 6.2-9.1 m short, no takes in 150 s. Seed 2. The nature swap (2026-11-18: Fort Meadow's Kenney rocks now generated
  // boulders and an outcrop) moved them again, seeds 1-9: 1, 8 and 9 pass, 2-7 end 7.9-11.8 m short. Seed 1.
  // New models for the Salamander Warlord, Shiba and Bandit (2026-11-22) changed their hit shapes, seeds 1-9: 3-9
  // pass, 1 ends 7.9 m and 2 13.4 m short. Seed 3.
  // The cast is pinned (2026-11-24: retiring looks changed the dealt cast, and with it the bots' build and fight), so
  // a roster change no longer moves this test: six standard-size kept characters (seeds 1, 2 and 4 pass, 3 ends 7.2 m short). Seed 1.
  // Old Timer and Hazmat Joe got new models (2026-11-28: new hit shapes; seed 1 then ended 6.9 m short): Sgt. Mackie and
  // The Dapper in their places. Seed 1.
  // Bots move like people (2026-11-29: eased stops, glances, a turn controller; BOTS.md), seeds 1-9: 3, 4, 7, 8 and 9
  // pass (takes on 3, 4 and 8), 1 ends 9.7 m, 2 7.0 m, 5 7.8 m and 6 10.8 m short. Seed 4.
  // Mantling, loadouts and attachments (lane B) and bots minding stairs (going down a flight: no corner checks, the
  // look kept to the way it goes; 2026-11-29), seeds 1-9: 1, 2, 3, 5, 6 and 8 pass (takes on 5 and 6: three on 6),
  // 4 ends 7.3 m, 7 6.9 m and 9 7.2 m short (main without the stairs change: 6 of 9 too, 1, 2 and 9 short). Seed 6.
  // Bot review fixes 4, 5, 9 and 10 (2026-12-12: pickup claims and reach, holding a fight a moment, reading the
  // fight), seeds 1-9: 1, 3, 5, 7, 8 and 9 pass, 2 ends 8.7 m and 6 8.6 m short, 4 fails in the build. Seed 1.
  // Bot senses (2026-12-12: darkness, quieter guns, glass; with the core-feel move and guns), seeds 1-9: 2, 5, 6, 7
  // and 9 pass (a take on 2), 1 ends 7.1 m, 3 7.0 m and 8 8.1 m short, 4 builds no stairs. The quieter guns' doing (a
  // machine gun heard over 67 m, a pistol 38 m; BOT_SWITCHES.quietGuns off: 7 of 9, takes on 4, 6, 8 and 9); darkness
  // and glass change nothing here. Without the senses 1, 3 and 5-9 pass. Seed 5 (passes with each switch on or off).
  // Counted (2026-12-13), seeds 1-10: main cceb31347 builds walls and stairs on both sides in 9 (seed 4 a side without
  // stairs), reaches within 6 m of the enemy flag in 8 (takes on 1, 4, 7, 8 and 10; 3 ends 6.9 m and 5 6.5 m short);
  // with the bot senses (the quieter guns) built in 9 (4 again), reached in 7 (takes on 2 and 10; 1 ends 7.1 m, 3 7.0 m
  // and 8 8.1 m short). Kills in every match (27-37). So: built in at least 7, reached in at least 5, kills in all ten;
  // pieces on their own half and the navmesh rebuilt every time (the old one-seed history above had 3-8 of 9 reaching,
  // hence 5). Checked by breaking it: CTF attackers sent only to within 25 m of the flag (ctfBots.ts) reach it in 2 of
  // 10 and fail; within 12 m they still reach it in 5 (fights and chases carry them on), a near miss this count lets by.
  // FORTS_REPORT=1 prints each match.
  it('bots build a fort round their flag, then play Capture the Flag over it', { timeout: 300_000 }, () => {
    const rules: MatchRules = { ...DEFAULT_FORTS_RULES, fortBuildSeconds: 60, fortCombatSeconds: 180, fortBudget: 120, teamSizes: [3, 3] };
    const round = (seed: number) => {
      const match = new Match(meadow(), rules, seed);
      for (let i = 0; i < 6; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, undefined, { look: CAST[i]! });
      const forts = fortsOf(match);
      steps(match, 60 * TICK_RATE - 5);
      expect(forts.phase).toBe(FORT_BUILD);
      let built = true;
      for (const t of [0, 1]) {
        const mine = forts.pieces.filter((p) => p.team === t);
        // Every piece is on its own half, on every seed.
        for (const p of mine) expect(forts.midfield.side(p.base) * (t === 0 ? -1 : 1), `seed ${seed}`).toBeGreaterThan(0);
        if (mine.length < 8 || !mine.some((p) => p.kind === 'wall') || !mine.some((p) => p.kind === 'stairs')) built = false;
      }
      // Combat: they go for each other's flags, round (or through) the forts.
      let closest = Infinity;
      let takes = 0;
      let kills = 0;
      for (let t = 0; t < 150 * TICK_RATE; t++) {
        for (const e of match.step()) {
          if (e.e === 'flag' && e.a === 'take') takes++;
          if (e.e === 'kill') kills++;
        }
        for (const c of match.combatants()) {
          const enemy = forts.bases[1 - forts.teamIndex(c.faction)]!;
          if (c.alive) closest = Math.min(closest, Math.hypot(c.move.pos.x - enemy.x, c.move.pos.z - enemy.z));
        }
      }
      expect(forts.phase).toBe(FORT_COMBAT);
      // The meadow is small enough for the navmesh to be rebuilt with the forts in.
      expect(forts.navRebuilt, `seed ${seed}`).toBe(true);
      return { seed, built, reached: takes > 0 || closest < 6, takes, closest, kills };
    };
    const runs = [];
    for (let seed = 1; seed <= 10; seed++) runs.push(round(seed));
    const report = runs.map((r) => `seed ${r.seed}: ${r.built ? 'built' : 'NOT BUILT'}, ${r.takes} takes, closest ${r.closest.toFixed(1)} m, ${r.kills} kills`).join('\n');
    if (process.env.FORTS_REPORT) process.stderr.write(`${report}\n`);
    expect(runs.filter((r) => r.built).length, report).toBeGreaterThanOrEqual(7);
    expect(runs.filter((r) => r.reached).length, report).toBeGreaterThanOrEqual(5);
    expect(runs.filter((r) => r.kills > 0).length, report).toBe(10);
  });
});
