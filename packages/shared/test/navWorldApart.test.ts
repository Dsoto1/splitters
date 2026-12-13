/**
 * Core-feel decision 16a (owner, 2026-12-13): a match's navmesh is built in a physics world of its own
 * (sim/mapNav.ts buildMapNavApart), so a match's world is the same whether its navmesh was built here or reused.
 * Before, the build's probes (nav/parkour.ts: a capsule and the scenario's blockers, added and removed) left the
 * match's world with other collider handles, and a bot match on Bunker Cross played apart from 117 s (seed 1) and
 * 138 s (seed 3) from the same match on a reused navmesh (each in a process of its own, 300 s; identical with 16a).
 */
import RAPIER from '@dimforge/rapier3d-compat';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, rulesForMode, type MapDocument } from '../src/index.ts';
import { Match, initNavigation, navCache } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const bunker = (): MapDocument => {
  const loaded = loadMap(readFileSync(new URL('../../../maps/bunker_cross.json', import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error('bunker_cross does not load');
  return loaded.map;
};

/** The world's colliders by handle, and the handle the next one gets (a removed collider's slot comes back changed). */
function worldState(match: Match): { handles: number[]; next: number } {
  const world = match.physics.world;
  const handles: number[] = [];
  world.colliders.forEach((c) => void handles.push(c.handle));
  const probe = world.createCollider(RAPIER.ColliderDesc.ball(0.1).setTranslation(0, -500, 0));
  const next = probe.handle;
  world.removeCollider(probe, false);
  return { handles: handles.sort((a, b) => a - b), next };
}

describe('the navmesh is built in a physics world of its own', () => {
  it("a match's world is the same whether its navmesh was built or reused", () => {
    const map = bunker();
    const rules = { ...rulesForMode(map, 'core.ctf'), scoreLimit: 0, timeLimitSeconds: 0 };
    navCache.clear();
    const built = new Match(map, rules, 3);
    const reused = new Match(map, rules, 3);
    expect([built.navReused, reused.navReused]).toEqual([false, true]);
    expect(worldState(built)).toEqual(worldState(reused));
    built.destroy();
    reused.destroy();
  });
});
