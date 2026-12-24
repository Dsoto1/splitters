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
import { LIFT_FLAG } from '../src/sim/constants.ts';
import type { NavWorld } from '../src/nav/index.ts';
import { Match, initNavigation, navCache } from '../src/match.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const open = (id: string): MapDocument => {
  const loaded = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!loaded.ok) throw new Error(`${id} does not load`);
  return loaded.map;
};
const bunker = () => open('bunker_cross');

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

/**
 * A built navmesh has read its graph already (the build needs it), a reused one reads it when the match first asks. The
 * marks a match sets go into the navmesh and into the graph's copy: on Express Lobby all 12 lift rides lacked theirs in
 * the copy of a built one, so in a process's first match there a group's corridor could lead a bot back to a lift it was
 * keeping off (NavWorld.pathAlong reads the copy).
 */
describe("the graph's copy of the marks", () => {
  /** How many polygons are marked otherwise in the graph than on the navmesh. */
  const apart = (nav: NavWorld) => {
    const g = nav.graph();
    let n = 0;
    for (let i = 0; i < g.count; i++) if (nav.navMesh.getPolyFlags(g.base + i).flags !== g.flags[i]) n++;
    return n;
  };

  it('is what the navmesh says, built or reused: lifts at the start, a link switched off in the match', () => {
    const map = open('express_lobby');
    const rules = { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 };
    navCache.clear();
    const matches = [new Match(map, rules, 3), new Match(map, rules, 3)];
    expect(matches.map((m) => m.navReused)).toEqual([false, true]);
    for (const m of matches) {
      const { nav } = m as unknown as { nav: NavWorld };
      const lifts = Array.from({ length: nav.graph().count }, (_, i) => i).filter((i) => nav.navMesh.getPolyFlags(nav.graph().base + i).flags & LIFT_FLAG).length;
      expect(lifts).toBeGreaterThan(0);
      expect(apart(nav), `lifts marked, navmesh ${m.navReused ? 'reused' : 'built'}`).toBe(0);
      expect(nav.parkour.length).toBeGreaterThan(0);
      nav.linkFailed(nav.parkour[0]!, true);
      expect(nav.linksOff).toBe(1);
      expect(apart(nav), `a link off, navmesh ${m.navReused ? 'reused' : 'built'}`).toBe(0);
      m.destroy();
    }
  });
});

/**
 * A ladder whose foot or top is a ledge behind a rail (NavWorld.ledges) has two links, up and down, over the same ledge.
 * A bot on that ledge weighs both. On a navmesh taken from the cache (or from MapMaker's or a host's storage) it knew one
 * of them only: the ledges were told apart as objects, and an import copies them. On Express Lobby a bot let go of on a
 * ledge was then sent up to the next floor for a goal below it (seed 4, 163 s: 24 December 2026).
 */
describe('routes from a ledge behind a rail', () => {
  it('are the same on a reused navmesh, up or down', () => {
    const map = open('express_lobby');
    const rules = { ...rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0 };
    navCache.clear();
    const matches = [new Match(map, rules, 3), new Match(map, rules, 3)];
    expect(matches.map((m) => m.navReused)).toEqual([false, true]);
    const [built, reused] = matches.map((m) => (m as unknown as { nav: NavWorld }).nav) as [NavWorld, NavWorld];
    const goals = built.mainPlaces().filter((_, i) => i % 8 === 0);
    expect(built.ledges.length).toBeGreaterThan(0);
    expect(goals.length).toBeGreaterThan(5);
    const other: string[] = [];
    let ways = 0;
    for (const l of built.ledges) {
      for (const v of l.via) {
        for (const goal of goals) {
          const a = built.findPath(v, goal);
          if (a) ways++;
          if (JSON.stringify(a) !== JSON.stringify(reused.findPath(v, goal))) other.push(`${v.x} ${v.y} ${v.z} to ${goal.x} ${goal.y} ${goal.z}`);
        }
      }
    }
    expect(ways).toBeGreaterThan(0);
    expect(other).toEqual([]);
    for (const m of matches) m.destroy();
  });
});
