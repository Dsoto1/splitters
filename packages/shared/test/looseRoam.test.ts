// Where bots without a team go when nothing calls them (MODE-01, M1-D1; docs/BOTS.md, "Roaming without a team"): the
// map's places, not the points people come back at. A share of their goals over real matches on Sandsweep, wide enough
// for a bot to have no pickup in reach (on the small maps every goal is a pickup).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { BOT_DIFFICULTIES, CORE_BOT_PROFILES, TICK_RATE, initPhysics, loadMap, rulesForMode, type GameMode, type MapDocument, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

function map(id: string): MapDocument {
  const r = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!r.ok) throw new Error(`${id} failed validation`);
  return r.map;
}

/** Every goal a bot picked to roam to in `seconds`, and how many of them are a start point's own place. */
function goals(id: string, mode: GameMode, bots: number, seconds: number, change?: (m: Match) => void): { all: number; starts: number } {
  const doc = map(id);
  const match = new Match(doc, { ...rulesForMode(doc, mode), scoreLimit: 0, timeLimitSeconds: 0 }, 1);
  for (let i = 0; i < bots; i++) match.addBot(`bot${i}`, CORE_BOT_PROFILES[i % CORE_BOT_PROFILES.length]!, BOT_DIFFICULTIES.normal, true);
  change?.(match);
  const n = { all: 0, starts: 0 };
  const last = new Map<number, Vec3 | null>();
  for (let t = 0; t < seconds * TICK_RATE; t++) {
    match.step();
    for (const c of match.combatants()) {
      const goal = (c.bot as unknown as { roamGoal: Vec3 | null } | undefined)?.roamGoal ?? null;
      if (!goal || goal === last.get(c.slot)) continue;
      last.set(c.slot, goal);
      n.all++;
      if (match.spawnPoints.some((s) => s.pos.x === goal.x && s.pos.y === goal.y && s.pos.z === goal.z)) n.starts++;
    }
  }
  match.destroy();
  return n;
}

describe('bots without a team', () => {
  it('roam to the places of the map, not to the points people come back at', () => {
    const g = goals('sandsweep', 'core.deathmatch', 8, 40);
    expect(g.all).toBeGreaterThan(20);
    expect(g.starts / g.all).toBeLessThan(0.02);
  }, 60_000);

  it('still have somewhere to go on a map with no places to pick from: the start points, as before', () => {
    const g = goals('sandsweep', 'core.deathmatch', 4, 15, (m) => void (m.nav.mainPlaces = () => []));
    expect(g.starts).toBeGreaterThan(3);
  }, 60_000);
});
