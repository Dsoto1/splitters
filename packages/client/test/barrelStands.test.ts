// What people walk against at a moved barrel is in the same place for the host and for every player's page, to the bit:
// the host kept it at the barrel's exact place, the page has it from the snapshot's row, rounded to a centimetre. At a
// leaning barrel that decided whether one could step up on it, and the page was put right by over a metre.
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_DEATHMATCH_RULES, PhysicsWorld, buildMapGeometry, environmentShapes, initPhysics, isPhysicalBarrel, loadMap, mapTerrainMesh } from '@tiletrigger/shared';
import { Match, initNavigation } from '@tiletrigger/shared/match';
import { ScenarioState } from '../src/game/scenarioState.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

interface Bodies {
  bodies: { colliderOf(i: number): { translation(): { x: number; y: number; z: number }; rotation(): { x: number; y: number; z: number; w: number } } };
}

describe('a barrel stands in the same place for the host and the page', () => {
  it('pushed, tipped, rolling, at rest, with its fuse lit, and back where placed', () => {
    const r = loadMap(readFileSync(new URL('../../../maps/m4_outpost.json', import.meta.url), 'utf8'));
    if (!r.ok) throw new Error('map');
    const match = new Match(r.map, { ...DEFAULT_DEATHMATCH_RULES, scoreLimit: 0, timeLimitSeconds: 0 }, 5);
    const pages = [0, 1].map(() => new PhysicsWorld(buildMapGeometry(r.map), mapTerrainMesh(r.map), environmentShapes(r.map)));
    const states = pages.map((p) => new ScenarioState(r.map, p));
    const ids = r.map.entities.flatMap((e, i) => (isPhysicalBarrel(e) ? [i] : []));
    expect(ids.length).toBe(2);
    const at = (s: unknown) => ids.map((i) => {
      const c = (s as Bodies).bodies.colliderOf(i);
      return [c.translation(), c.rotation()];
    });
    const same = () => {
      const s = match.snapshot([]);
      for (const page of states) {
        page.applyBarrels(s.bp, s.tick);
        expect(at(page)).toEqual(at(match.scenario));
      }
    };
    const barrels = match.scenario.barrels;
    same();
    for (let t = 0; t < 400; t++) {
      if (t % 90 === 5) ids.forEach((i, k) => barrels.push(i, { x: 2 - k, y: 0.4, z: 1.3 + k }, { x: barrels.get(i)!.pos.x, y: barrels.get(i)!.pos.y + 0.4, z: barrels.get(i)!.pos.z }));
      match.step();
      if (t % 2 === 0) same();
    }
    expect(barrels.get(ids[0]!)!.awake).toBe(false);
    expect(barrels.get(ids[0]!)!.moved).toBe(true);
    barrels.reset();
    same();
    barrels.light(ids[1]!, match.tick);
    same();
    match.destroy();
    pages.forEach((p) => p.free());
  });
});
