// A floor that goes, set among solid ones: it has polygons of its own on the navmesh, so that routes keep off it while it
// is gone (nav/solo.ts `goes`; docs/BOTS.md, "Ground that goes"). Recast made one strip of a bridge's planks before.
import { readFileSync, readdirSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { initPhysics, loadMap, type MapDocument, type MapEntity, type Vec3 } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { LOW_AREA } from '../src/nav/solo.ts';
import { floorsThatGo } from '../src/sim/mapNav.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const slab = (id: string, x: number, z: number, w: number, d: number, behaviour: 'solid' | 'crumble' | 'trapdoor', yaw = 0): MapEntity =>
  ({ id, kind: 'block', position: [x, 5, z], size: [w, 0.2, d], yaw, material: null, tint: null, behaviour, trigger: 'step', delaySeconds: 0.8, respawnSeconds: 10, health: 120 }) as MapEntity;

/** Two decks 5 m up with a bridge of five planks of 1.6 m between them, the fourth of which goes (off the strip's middle, as Recast's strip was caught by its middle); `round`: a second, solid bridge 14 m along. */
function bridge(behaviour: 'crumble' | 'trapdoor', round: boolean): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 4; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [[2, 0, 2]]);
  doc.entities.push(slab('west', 6, 12, 8, 22, 'solid'), slab('east', 22, 12, 8, 22, 'solid'));
  for (let i = 0; i < 5; i++) doc.entities.push(slab(`plank_${i}`, 10.8 + i * 1.6, 5, 1.6, 3, i === 3 ? behaviour : 'solid'));
  if (round) doc.entities.push(slab('other', 14, 19, 8, 3, 'solid'));
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}

const W: Vec3 = { x: 8, y: 5.2, z: 5 };
const E: Vec3 = { x: 20, y: 5.2, z: 5 };
const goes = (match: Match) => {
  const sc = (match as any).scenario; // eslint-disable-line @typescript-eslint/no-explicit-any
  sc.destroy([...sc.destructibles.values()][0], null);
  match.nav.setGone(sc.surfacesGone());
};
/** Whether a route goes over the fourth plank (x 14.8 to 16.4, z 3.5 to 6.5). */
const over = (path: Vec3[] | null) =>
  !!path?.some((c, i) => {
    const a = path[i - 1];
    if (!a) return false;
    for (let s = 0; s <= 60; s++) {
      const x = a.x + ((c.x - a.x) * s) / 60;
      const z = a.z + ((c.z - a.z) * s) / 60;
      if (x > 15 && x < 16.2 && z > 3.5 && z < 6.5) return true;
    }
    return false;
  });

describe('a plank that goes, among solid ones', () => {
  for (const behaviour of ['crumble', 'trapdoor'] as const) {
    it(`${behaviour}: standing, the bridge is the way; gone, no route goes over it, back again when it is back`, () => {
      const match = new Match(bridge(behaviour, false), undefined, 1, {});
      expect(over(match.nav.findPath(W, E))).toBe(true);
      goes(match);
      expect(over(match.nav.findPath(W, E))).toBe(false);
      expect(over(match.nav.findPath(E, W))).toBe(false);
      match.nav.setGone([false]);
      expect(over(match.nav.findPath(W, E))).toBe(true);
      match.destroy();
    });
    it(`${behaviour}: gone, the route takes the other bridge`, () => {
      const match = new Match(bridge(behaviour, true), undefined, 1, {});
      goes(match);
      const way = match.nav.findPath(W, E);
      expect(way).not.toBeNull();
      expect(over(way)).toBe(false);
      expect(Math.hypot(way![way!.length - 1]!.x - E.x, way![way!.length - 1]!.z - E.z)).toBeLessThan(0.5);
      expect(way!.some((p) => p.z > 15)).toBe(true);
      match.destroy();
    });
  }
});

/** Two decks as bridge()'s with `blocks` between or over them. */
function yard(blocks: MapEntity[]): MapDocument {
  const tiles: MapDocument['classicStructure']['tiles'] = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 4; z++) tiles.push({ id: `y${x}_${z}`, tile: 'core.yard', x, y: z, z: 0, rotation: 0 });
  const doc = makeMap(tiles, [[2, 0, 2]]);
  doc.entities.push(...blocks);
  const r = loadMap(doc);
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.map;
}
/** The polygon under a place, its area and how high the mesh is there. */
const under = (match: Match, x: number, y: number, z: number) => {
  const nav = match.nav as any; // eslint-disable-line @typescript-eslint/no-explicit-any
  const q = nav.query.findNearestPoly({ x, y, z }, { halfExtents: { x: 0.05, y: 0.4, z: 0.05 } });
  if (!q.success || !q.nearestRef || !q.isOverPoly) return null;
  return { ref: q.nearestRef as number, area: nav.navMesh.getPolyArea(q.nearestRef).area as number };
};

describe('a floor that goes under a low ceiling', () => {
  // 2.1 m of room: a large body (2.17 m) stoops there, so its polygons are low ground (LOW_AREA), going or not.
  for (const behaviour of ['solid', 'crumble', 'trapdoor'] as const)
    it(`${behaviour}: stays low ground${behaviour === 'solid' ? '' : ', with a polygon of its own'}`, () => {
      const blocks = [slab('west', 6, 12, 8, 22, 'solid'), slab('east', 22, 12, 8, 22, 'solid')];
      for (let i = 0; i < 5; i++) blocks.push(slab(`plank_${i}`, 10.8 + i * 1.6, 5, 1.6, 3, i === 3 ? behaviour : 'solid'));
      blocks.push({ ...slab('ceiling', 14, 5, 12, 6, 'solid'), position: [14, 7.3, 5] } as MapEntity); // (its underside 2.1 m over the planks)
      const match = new Match(yard(blocks), undefined, 1, {});
      const plank = under(match, 15.6, 5.1, 5);
      const next = under(match, 12.4, 5.1, 5);
      expect(next?.area).toBe(LOW_AREA);
      expect(plank?.area).toBe(LOW_AREA);
      if (behaviour !== 'solid') {
        expect(plank!.ref).not.toBe(next!.ref);
        expect(over(match.nav.findPath(W, E))).toBe(true);
        goes(match);
        expect(over(match.nav.findPath(W, E))).toBe(false);
      }
      match.destroy();
    });
});

describe('a tilted floor that goes', () => {
  it('is apart from the decks at both its ends, all of it', () => {
    // A ramp of 5 m of ground from a deck at 5.1 m up to one at 6.6 m.
    const pitch = Math.atan(1.5 / 5);
    const ramp = { ...slab('ramp', 14, 12.5, 3, Math.hypot(5, 1.5), 'crumble'), pitch } as MapEntity & { position: [number, number, number] };
    ramp.position = [14, 5.85 - 0.1 / Math.cos(pitch) - 0.1, 12.5];
    const match = new Match(yard([slab('deck_low', 14, 6, 10, 8, 'solid'), { ...slab('deck_high', 14, 19, 10, 8, 'solid'), position: [14, 6.5, 19] } as MapEntity, ramp]), undefined, 1, {});
    const lo: Vec3 = { x: 14, y: 5.2, z: 5 };
    const hi: Vec3 = { x: 14, y: 6.7, z: 20 };
    const refs = [10.8, 11.6, 12.5, 13.4, 14.2].map((z) => under(match, 14, 5.1 + ((z - 10) * 1.5) / 5, z)?.ref);
    expect(refs).not.toContain(undefined);
    const decks = [under(match, 14, 5.1, 6)!.ref, under(match, 14, 6.6, 19)!.ref];
    for (const r of refs) expect(decks).not.toContain(r);
    const climbs = (p: Vec3[] | null) => !!p && p[p.length - 1]!.y > 6.2;
    expect(climbs(match.nav.findPath(lo, hi))).toBe(true);
    goes(match);
    expect(climbs(match.nav.findPath(lo, hi))).toBe(false);
    const nav = match.nav as any; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(refs.map((r) => (nav.navMesh.getPolyFlags(r).flags & nav.goneFlag) !== 0)).toEqual([true, true, true, true, true]);
    for (const r of decks) expect(nav.navMesh.getPolyFlags(r).flags & nav.goneFlag).toBe(0);
    match.destroy();
  });
});

describe('two trapdoors by two', () => {
  it('one of them gone: the other three stay, and the route goes round it over them', () => {
    const blocks = [slab('west', 7, 12, 8, 6, 'solid'), slab('east', 21, 12, 8, 6, 'solid')]; // (a gap from x 11 to 17)
    for (const [i, x] of [12.5, 15.5].entries()) for (const [k, z] of [10.5, 13.5].entries()) blocks.push(slab(`door_${i}${k}`, x, z, 3, 3, 'trapdoor'));
    const match = new Match(yard(blocks), undefined, 1, {});
    const at = [[12.5, 10.5], [12.5, 13.5], [15.5, 10.5], [15.5, 13.5]].map(([x, z]) => under(match, x!, 5.1, z!)?.ref);
    expect(new Set(at).size).toBe(4);
    expect(at).not.toContain(undefined);
    goes(match); // (the first: x 11 to 14, z 9 to 12)
    const way = match.nav.findPath({ x: 6, y: 5.2, z: 10.5 }, { x: 22, y: 5.2, z: 10.5 });
    expect(way).not.toBeNull();
    expect(Math.hypot(way![way!.length - 1]!.x - 22, way![way!.length - 1]!.z - 10.5)).toBeLessThan(0.5);
    let on = 0;
    way!.forEach((c, i) => {
      const a = way![i - 1];
      if (!a) return;
      for (let s = 0; s <= 60; s++) {
        const x = a.x + ((c.x - a.x) * s) / 60;
        const z = a.z + ((c.z - a.z) * s) / 60;
        if (x > 11.4 && x < 13.6 && z > 9.4 && z < 11.6) on++;
      }
    });
    expect(on).toBe(0);
    match.destroy();
  });
});

describe('every shipped map', () => {
  const dir = new URL('../../../maps/', import.meta.url);
  const maps = readdirSync(dir)
    .filter((f) => f.endsWith('.json') && /"behaviour": *"(crumble|trapdoor)"/.test(readFileSync(new URL(f, dir), 'utf8')));
  it('some have floors that go', () => expect(maps.length).toBeGreaterThan(5));
  for (const f of maps)
    it(`${f}: each floor that goes and has room to walk on it has its own polygon under its middle`, () => {
      const r = loadMap(readFileSync(new URL(f, dir), 'utf8'));
      if (!r.ok) throw new Error(JSON.stringify(r.issues));
      const match = new Match(r.map, undefined, 1, {});
      const nav = match.nav as any; // eslint-disable-line @typescript-eslint/no-explicit-any
      const sc = (match as any).scenario; // eslint-disable-line @typescript-eslint/no-explicit-any
      expect(floorsThatGo(r.map).length).toBeGreaterThan(0);
      const owner = new Map<number, string>();
      const without: string[] = [];
      sc.surfaceList().forEach((s: any, k: number) => { // eslint-disable-line @typescript-eslint/no-explicit-any
        const e = s.d ? r.map.entities[s.d.i] : undefined;
        if (e?.kind !== 'block' || (e.behaviour !== 'crumble' && e.behaviour !== 'trapdoor')) return;
        const b = sc.surfaces()[k];
        const on = nav.query.findNearestPoly({ x: (b.min.x + b.max.x) / 2, y: b.max.y, z: (b.min.z + b.max.z) / 2 }, { halfExtents: { x: 0.05, y: 0.35, z: 0.05 } });
        if (!on.success || !on.nearestRef || !on.isOverPoly || Math.abs(on.nearestPoint.y - b.max.y) > 0.25) return;
        // (Its edges may be in a neighbour's list too, where the two touch: the polygon under its middle is its alone.)
        if (owner.has(on.nearestRef)) without.push(`${e.id} is one with ${owner.get(on.nearestRef)}`);
        owner.set(on.nearestRef, e.id);
        if (nav.goneFlag && !nav.surfacePolys[k].includes(on.nearestRef)) without.push(e.id);
      });
      expect(without).toEqual([]);
      match.destroy();
    }, 60_000);
});
