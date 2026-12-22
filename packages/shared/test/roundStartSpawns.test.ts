import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, DEFAULT_FORTS_RULES, DEFAULT_RULES, FORT_BUILD, FORT_COMBAT, TICK_RATE, horizontalDistance, initPhysics, loadMap, type GameEvent, type MapDocument, type MatchRules } from '../src/index.ts';
import { FortsMode, Match, initNavigation, type Combatant } from '../src/match.ts';
import type { SpawnSpot } from '../src/sim/spawns.ts';
import { makeMap } from './helpers.ts';

/**
 * A new round starts everyone at their own spawns (ROUND-START-SPAWNS, 2026-12-22): last round's survivors still stood
 * where they finished while the others came back one by one, so a squad spawn (seven in ten) put those beside them.
 */
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

type Entity = MapDocument['entities'][number];
const PER_SIDE = 8;
const SEEDS = [1, 2, 3, 4];
/** Where last round's survivors stand: the middle, over 50 m from every spawn (nearer, an enemy just back would see them there). */
const MIDDLE = { x: 60, y: 0, z: 8 };

/** A 128 x 24 m yard, eight spawn points at each end. */
function yard(extra: Entity[]): MapDocument {
  const tiles = [];
  for (let x = 0; x < 16; x++) for (let y = 0; y < 3; y++) tiles.push({ id: `y${x}_${y}`, tile: 'core.yard', x, y, z: 0, rotation: 0 as const });
  const ends = [0, 1, 2, 3].flatMap((k) => [[-1, k], [4, k]] as const);
  const map = makeMap(tiles, [...ends.map(([x, k]): [number, number, number] => [x, 0, k * 6 - 1]), ...ends.map(([x, k]): [number, number, number] => [120 - x, 0, k * 6 - 1])]);
  map.entities.push(...extra);
  return map;
}

const teamIds = (m: Match) => (m as unknown as { teams: { id: string }[] }).teams.map((t) => t.id);
const kill = (m: Match, c: Combatant) => (m as unknown as { damage(v: Combatant, n: number, a: Combatant | null, w: string): void }).damage(c, 10_000, null, 'core.fall');
const put = (m: Match, c: Combatant, x: number, z: number) => {
  const y = 30 - m.physics.raycastHit({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60)!.dist;
  c.move = { pos: { x, y, z }, velY: 0, grounded: true };
};

/** The spots a player may start at: the mode's own for them, else their side's. */
function ownSpots(m: Match, c: Combatant): readonly SpawnSpot[] {
  const forMode = m.mode?.spawnSpots?.(c);
  if (forMode?.length) return forMode;
  const base = m.mode?.spawnTeam?.(c.faction!) ?? c.faction;
  return (m as unknown as { spawnPoints: SpawnSpot[] }).spawnPoints.filter((sp) => sp.team === base);
}
/** Who stands more than 3 m from every spot of their own. */
const strays = (m: Match) => m.combatants().filter((c) => c.alive && !ownSpots(m, c).some((sp) => horizontalDistance(sp.pos, c.move.pos) < 3)).map((c) => `${c.name} at ${c.move.pos.x.toFixed(0)}, ${c.move.pos.z.toFixed(0)}`);

/** Two players nearer each other than a step (0.8 m): put on top of one another. */
const crowded = (m: Match) => {
  const all = m.combatants().filter((c) => c.alive);
  return all.flatMap((a, i) => all.slice(i + 1).filter((b) => horizontalDistance(a.move.pos, b.move.pos) < 0.8).map((b) => `${a.name} on ${b.name}`));
};

/** A full match in its first round, everyone on foot at their spawns. In squads: a person a side, bots for the rest. */
function start(map: MapDocument, rules: MatchRules, seed: number): Match {
  const m = new Match(map, { ...rules, teamSizes: [PER_SIDE, PER_SIDE] }, seed);
  for (let i = 0; i < PER_SIDE * 2; i++) {
    if (rules.fireteams && i > 1) m.addBot(`b${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal);
    else m.addHuman(`p${i}`);
  }
  for (let i = 0; i < 3; i++) m.step();
  return m;
}

/** `loser` is wiped out, and half of the others; the rest (squad leaders first) stand in the middle until `done`. */
function playOut(m: Match, loser: string, done: (ev: GameEvent) => boolean): void {
  const leads = (c: Combatant) => m.fireteams?.squadOf(c.slot)?.leader === c.slot;
  const winners = m.combatants().filter((c) => c.faction !== loser);
  const left = [...winners.filter((c) => !leads(c)), ...winners.filter(leads)].slice(PER_SIDE / 2);
  for (const c of m.combatants()) if (!left.includes(c)) kill(m, c);
  for (let t = 0; t < 12 * TICK_RATE; t++) {
    left.forEach((c, i) => put(m, c, MIDDLE.x + (i % 2) * 3, MIDDLE.z + (i >> 1) * 3));
    if (m.step().some(done)) return;
  }
  throw new Error('no new round');
}

describe('a new round starts everyone at their own spawns', () => {
  const bomb = { id: 'site_a', kind: 'bombsite', position: [60, 0, 14], label: 'A', radius: 4 } as Entity;
  const hostage = [{ id: 'hostage_1', kind: 'hostage', position: [100, 0, 8], yaw: 0 }, { id: 'rescue_1', kind: 'rescue', position: [12, 0, 8], radius: 3 }] as Entity[];
  // (In squads, a member comes back beside its leader where that is safe: last round's leader, still standing, drew them.)
  const modes: [mode: string, extra: Entity[], loser: number, squads: number][] = [
    ['core.elim', [], 1, 0],
    ['core.bomb', [bomb], 1, 0],
    ['core.hostage', hostage, 0, 0],
    ['core.bomb', [bomb], 1, 4],
    ['core.hostage', hostage, 0, 4],
  ];
  for (const [mode, extra, loser, squads] of modes) {
    it(`${mode}${squads ? ', in squads' : ''}: nobody beside a teammate where last round left them`, { timeout: 60_000 }, () => {
      const map = yard(extra);
      map.metadata.supportedModes = [mode];
      const rules: MatchRules = { ...DEFAULT_RULES[mode as keyof typeof DEFAULT_RULES], ...(squads ? { fireteams: squads } : {}) };
      const off: string[] = [];
      for (const seed of SEEDS) {
        const teams = teamIds(start(map, rules, seed));
        const m = start({ ...map, entities: map.entities.map((e, i) => (e.kind === 'spawn' ? { ...e, faction: teams[i < PER_SIDE ? 0 : 1]! } : e)) }, rules, seed);
        expect(strays(m), 'the first round').toEqual([]);
        if (squads) expect(m.fireteams!.squads.filter((s) => s.members.length > 1).length).toBeGreaterThanOrEqual(4);
        playOut(m, teams[loser]!, (e) => e.e === 'elim' && e.a === 'start');
        expect(m.combatants().every((c) => c.alive)).toBe(true);
        off.push(...strays(m), ...crowded(m));
      }
      expect(off).toEqual([]);
    });
  }

  it('during a round nothing changes: the shot still come back beside a teammate out of the fight', () => {
    let beside = 0;
    let back = 0;
    for (const seed of SEEDS) {
      const map = yard([]);
      map.metadata.supportedModes = ['core.tdm'];
      const rules = DEFAULT_RULES['core.tdm'];
      const teams = teamIds(start(map, rules, seed));
      const m = start({ ...map, entities: map.entities.map((e, i) => (e.kind === 'spawn' ? { ...e, faction: teams[i < PER_SIDE ? 0 : 1]! } : e)) }, rules, seed);
      const mine = m.combatants().filter((c) => c.faction === teams[0]);
      const shot = mine.slice(PER_SIDE / 2);
      const stand = () => mine.slice(0, PER_SIDE / 2).forEach((c, i) => put(m, c, MIDDLE.x + (i % 2) * 3, MIDDLE.z + (i >> 1) * 3));
      stand();
      for (const c of shot) kill(m, c);
      for (let t = 0; t < 15 * TICK_RATE && shot.some((c) => !c.alive); t++) {
        stand();
        m.step();
        for (const c of shot) if (c.alive && c.spawnedAt === m.tick) [back, beside] = [back + 1, beside + (horizontalDistance(c.move.pos, MIDDLE) < 10 ? 1 : 0)];
      }
    }
    expect(back).toBe((SEEDS.length * PER_SIDE) / 2);
    // Seven in ten, as before.
    expect(beside).toBeGreaterThanOrEqual(back / 2);
  });

  it('Fort Wars: the build phase and the fight both start at home, and what was built stays', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/fort_meadow.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('fort_meadow does not load');
    const fight: string[] = [];
    const build: string[] = [];
    for (const seed of SEEDS) {
      const m = start(r.map, { ...DEFAULT_FORTS_RULES, fortBuildSeconds: 10, fortCombatSeconds: 10, fortCycles: 2 }, seed);
      const forts = m.mode as FortsMode;
      const [a, b] = forts.bases;
      // Two walls and a tower's first floor a side, 9 to 15 m from the flag.
      const s = forts.midfield.dir;
      const built = [a, b].flatMap((home, team) =>
        [9, 12, 15].map((d, k) => {
          const x = Math.round(home.x + s.x * (team ? -d : d)) + 0.5;
          const z = Math.round(home.z + s.z * (team ? -d : d)) + 0.5;
          const p = forts.place(team, k === 2 ? 'block' : 'wall', 0, { x, y: 30 - m.physics.raycastHit({ x, y: 30, z }, { x: 0, y: -1, z: 0 }, 60)!.dist, z });
          if (typeof p === 'string') throw new Error(p);
          return p;
        }),
      );
      const kept = () => ({ standing: forts.pieces.filter((p) => built.includes(p) && p.health === p.max && p.colliders.every((c) => forts.pieceByHandle(c.handle) === p)).length, left: [forts.pointsLeft(0), forts.pointsLeft(1)] });
      const before = kept();
      expect(before.standing).toBe(6);
      const until = (phase: number, cycle: number, each: () => void) => {
        for (let t = 0; t < 30 * TICK_RATE; t++) {
          each();
          m.step();
          if (forts.phase === phase && forts.cycle === cycle) return;
        }
        throw new Error('no new phase');
      };
      // Building: half of each side far out, near the middle on their own half.
      const out = (share: number) => () =>
        m.combatants().forEach((c, i) => {
          if (i % 4 < 2) return;
          const [own, other] = c.faction === teamIds(m)[0] ? [a, b] : [b, a];
          put(m, c, own.x + (other.x - own.x) * share + ((i >> 2) % 2) * 3, own.z + (other.z - own.z) * share + (i >> 3) * 3);
        });
      until(FORT_COMBAT, 1, out(0.35));
      fight.push(...strays(m), ...crowded(m));
      expect(kept()).toEqual(before);
      // The fight ends with some of the first side deep in the other half and the other side just shot.
      until(FORT_BUILD, 2, () => {
        const last = forts.phaseEnd - m.tick < 20;
        m.combatants().forEach((c, i) => {
          if (c.faction !== teamIds(m)[0]) return last && c.alive ? kill(m, c) : undefined;
          if (i % 4 >= 2) put(m, c, a.x + (b.x - a.x) * 0.8 + ((i >> 2) % 2) * 3, a.z + (b.z - a.z) * 0.8 + (i >> 3) * 3);
        });
      });
      build.push(...strays(m), ...crowded(m));
      expect(kept()).toEqual(before);
    }
    expect({ fight, build }).toEqual({ fight: [], build: [] });
  }, 60_000);
});
