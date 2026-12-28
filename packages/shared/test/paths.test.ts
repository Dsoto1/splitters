import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { applyCommand, buildMapGeometry, invertCommand, layPathsIntoTerrain, onDrawnPath, relaidPaths, pathDrawLevels, pathDrawRanks, pathIsRoad, pathJoins, pathLiftNear, pathRoadTier, pathsOverlap, pathGeometry, pathsExtent, terrainRaycast, loadMap, newMapDocument, newTerrain, serializeMap, terrainHeightAt, withPathsLaid, TrackGeometry, type MapDocument, type MapPath } from '../src/index.ts';

/** A map on a slope (rising 1 m every 4 m east) with one dirt path across it, west to east. */
function sloped(path: Partial<MapPath> = {}): MapDocument {
  const doc = newMapDocument('Paths');
  const t = newTerrain(40);
  for (let r = 0; r < t.rows; r++) for (let c = 0; c < t.cols; c++) t.heights[r * t.cols + c] = Math.round(((t.origin[0] + c * t.spacing) / 4) * 100) + (r % 2 ? 60 : 0);
  return { ...doc, terrain: t, paths: [{ id: 'path_a', style: 'dirt', width: 4, points: [[-12, 0, 0], [12, 0, 0]], closed: false, uses: ['road'], lay: true, ...path }] };
}

describe('paths', () => {
  it('laid again after the ground moved away from them: the old laying kept, the change copied over it, the same as laying again', () => {
    const doc = sloped();
    const from = doc.terrain!;
    const laid = layPathsIntoTerrain(from, doc.paths!);
    // A pad levelled in the north-east corner (the path runs along z 0), a cell repainted and its plants taken away.
    const far = { ...from, heights: from.heights.slice(), materials: from.materials.slice(), foliage: from.foliage.slice() };
    const w = far.cols - 1;
    for (let r = far.rows - 3; r < far.rows; r++) for (let c = far.cols - 3; c < far.cols; c++) far.heights[r * far.cols + c] = 700;
    far.materials[(far.rows - 2) * w + (w - 2)] = 2;
    if (far.foliage.length) far.foliage[(far.rows - 2) * w + (w - 2)] = 0;
    const kept = relaidPaths(from, laid, far, doc.paths!);
    expect(kept).not.toBeNull();
    const again = layPathsIntoTerrain(far, doc.paths!);
    expect(kept!.heights).toEqual(again.heights);
    expect(kept!.materials).toEqual(again.materials);
    expect(kept!.foliage).toEqual(again.foliage);
    // A change by the path: lay it again.
    const near = { ...from, heights: from.heights.slice() };
    const mid = Math.floor(near.rows / 2) * near.cols + Math.floor(near.cols / 2);
    near.heights[mid] = near.heights[mid]! + 300;
    expect(relaidPaths(from, laid, near, doc.paths!)).toBeNull();
    // Every vertex raised in turn: kept or laid again, never a different ground (the reach is exact at its edge).
    let keptCount = 0;
    for (let i = 0; i < from.heights.length; i++) {
      const one = { ...from, heights: from.heights.slice() };
      one.heights[i] = one.heights[i]! + 250;
      const k = relaidPaths(from, laid, one, doc.paths!);
      if (!k) continue;
      keptCount++;
      expect(k.heights, `vertex ${i}`).toEqual(layPathsIntoTerrain(one, doc.paths!).heights);
    }
    expect(keptCount).toBeGreaterThan(from.heights.length / 3);
    // Another grid: lay it again.
    expect(relaidPaths(from, laid, { ...far, spacing: far.spacing * 2 }, doc.paths!)).toBeNull();
  });

  // (docs/perf/2026-12-22-mapmaker-save.md: a structure's Save moves the ground near a road, and every road is laid again.)
  it('laid again on a ground that moved: no point looks for its nearest road again, and the ground is as if laid for the first time', () => {
    const doc = sloped({ points: [[-12, 0, -6], [0, 0, 4], [12, 0, 2]] });
    const one = doc.paths![0]!;
    const paths: MapPath[] = [
      one,
      { ...one, id: 'path_b', style: 'asphalt', width: 6, points: [[2, 0, -14], [-3, 0, 14]] },
      { ...one, id: 'ring', width: 2, closed: true, points: [[-8, 0, -8], [8, 0, -9], [0, 0, 9]] },
      { ...one, id: 'brook', width: 3, uses: ['river'], points: [[-15, 0, 12], [14, 0, 9]] },
    ];
    const t = { ...doc.terrain!, foliage: doc.terrain!.materials.map(() => 3) };
    /** The same paths as new objects: nothing kept from an earlier laying. */
    const afresh = (g: typeof t) => layPathsIntoTerrain(g, JSON.parse(JSON.stringify(paths)) as MapPath[]);
    expect(layPathsIntoTerrain(t, paths)).toEqual(afresh(t));
    const nearest = vi.spyOn(TrackGeometry.prototype, 'nearest');
    const moved = { ...t, heights: t.heights.map((h, i) => h + (i % 7) * 30) };
    const again = layPathsIntoTerrain(moved, paths);
    expect(nearest).not.toHaveBeenCalled();
    nearest.mockRestore();
    expect(again).toEqual(afresh(moved));
    // Another grid (Change grid), and back.
    const fine = newTerrain(40, 1);
    const finer = { ...fine, heights: fine.heights.map((_, i) => (i * 13) % 90) };
    expect(layPathsIntoTerrain(finer, paths)).toEqual(afresh(finer));
    expect(layPathsIntoTerrain(t, paths)).toEqual(afresh(t));
    // A road through a hill's tunnel leaves the ground over it alone, wherever the hill is by then.
    const cut = [{ min: [-20, -5, -20] as [number, number, number], max: [20, 5, 20] as [number, number, number] }];
    const hill = { ...t, heights: t.heights.map(() => 900) };
    expect(layPathsIntoTerrain(hill, paths, cut).heights).toEqual(layPathsIntoTerrain(hill, JSON.parse(JSON.stringify(paths)) as MapPath[], cut).heights);
  });

  it('lay into the ground: level across, painted, and only near the path', () => {
    const doc = sloped();
    const t = layPathsIntoTerrain(doc.terrain!, doc.paths!);
    // Across the path the ground is level (the bumps every other row are gone under it).
    const across = [-1.5, 0, 1.5].map((z) => terrainHeightAt(t, 4, z)!);
    expect(Math.max(...across) - Math.min(...across)).toBeLessThan(0.05);
    // Far away it is untouched.
    expect(terrainHeightAt(t, 4, 16)).toBeCloseTo(terrainHeightAt(doc.terrain!, 4, 16)!, 5);
    // Painted dirt only where a whole cell is under it: a 4 m path on a 2 m grid covers no whole cell, so no
    // squares of paint stick out past its edges.
    const cell = (x: number, z: number) => Math.floor((z - t.origin[1]) / t.spacing) * (t.cols - 1) + Math.floor((x - t.origin[0]) / t.spacing);
    expect(t.materials).toEqual(doc.terrain!.materials);
    const wide = sloped({ width: 8 });
    const tw = layPathsIntoTerrain(wide.terrain!, wide.paths!);
    expect(tw.materials[cell(0, 0.5)]).not.toBe(wide.terrain!.materials[cell(0, 0.5)]);
    expect(tw.materials[cell(0, 3.5)]).toBe(wide.terrain!.materials[cell(0, 3.5)]);
    // Nor past its ends: the path runs x -12 to 12, so the cells beyond (in line with it) keep their ground, and
    // the last whole cells before each end are painted (Low graphics showed a square of path ground past an end).
    for (const x of [12.5, 13.5, 15, -12.5, -13.5, -15]) expect(tw.materials[cell(x, 0.5)], `x ${x}`).toBe(wide.terrain!.materials[cell(x, 0.5)]);
    for (const x of [10.5, -10.5]) expect(tw.materials[cell(x, 0.5)], `x ${x}`).not.toBe(wide.terrain!.materials[cell(x, 0.5)]);
  });

  it('load lays them once, and a loaded map loads the same again', () => {
    const r1 = loadMap(serializeMap(sloped()));
    expect(r1.ok).toBe(true);
    if (!r1.ok) return;
    expect(r1.map.paths![0]!.lay).toBe(false);
    const r2 = loadMap(serializeMap(r1.map));
    expect(r2.ok && r2.map.terrain!.heights).toEqual(r1.map.terrain!.heights);
    // MapMaker keeps them apart: the ground is as it would be with no paths (only lowered under floors).
    const ed = loadMap(serializeMap(sloped()), undefined, { forEditing: true });
    const none = loadMap(serializeMap({ ...sloped(), paths: undefined }), undefined, { forEditing: true });
    expect(ed.ok && ed.map.paths![0]!.lay).toBe(true);
    expect(ed.ok && ed.map.terrain!.heights).toEqual(none.ok && none.map.terrain!.heights);
    expect(withPathsLaid(r1.map)).toBe(r1.map);
  });

  it('setPaths is one undoable step', () => {
    const doc = { ...sloped(), paths: undefined };
    const p = sloped().paths!;
    const cmd = { kind: 'setPaths' as const, before: null, after: p };
    const after = applyCommand(doc, cmd);
    expect(after.paths).toEqual(p);
    expect(applyCommand(after, invertCommand(cmd)).paths).toBeUndefined();
  });

  it('the curve passes through every point and never doubles back, even at sharp, uneven corners', () => {
    // A long stretch, then a short hook and a hairpin: uniform Catmull-Rom overshoots and loops here.
    const p: MapPath = { id: 'path_z', style: 'dirt', width: 6, points: [[-30, 0, 0], [0, 0, 0], [1, 0, 2], [-20, 0, 3], [-20, 0, 20]], closed: false, uses: ['road'], lay: false };
    const g = pathGeometry(p);
    for (const q of p.points) {
      const near = g.nearest(q[0], q[2], 5)!;
      expect(near.dist).toBeLessThan(0.05);
    }
    // Consecutive samples go forwards along their own tangent, about a metre apart.
    for (let i = 1; i < g.samples.length; i++) {
      const a = g.samples[i - 1]!;
      const b = g.samples[i]!;
      expect((b.x - a.x) * a.dx + (b.z - a.z) * a.dz).toBeGreaterThan(0);
      expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeLessThan(1.6);
    }
  });

  it('a map with no terrain has ground under its paths, past the buildings', () => {
    const doc = { ...newMapDocument('Road'), paths: [{ id: 'path_r', style: 'dirt' as const, width: 4, points: [[0, 0, 10], [0, 0, 60]] as [number, number, number][], closed: false, uses: ['road' as const], lay: true }] };
    expect(pathsExtent(doc.paths)!.max[1]).toBeGreaterThanOrEqual(62);
    const slab = buildMapGeometry(doc).find((b) => b.kind === 'barrier' && b.sourceId === 'ground' && b.max[1] - b.min[1] < 3)!;
    expect(slab.max[2]).toBeGreaterThan(62);
    // The fence round that ground stands past the road's end.
    expect(buildMapGeometry({ ...doc, paths: undefined }).find((b) => b.sourceId === 'ground')!.max[2]).toBeLessThan(40);
  });

  it('MapMaker finds the ground from far out (the camera zoomed right back)', () => {
    const doc = sloped();
    const hit = terrainRaycast(doc.terrain!, { x: 0, y: 250, z: -700 }, (() => {
      const d = { x: 0, y: -250, z: 700 };
      const l = Math.hypot(d.x, d.y, d.z);
      return { x: d.x / l, y: d.y / l, z: d.z / l };
    })());
    expect(hit).not.toBeNull();
    expect(Math.abs(hit!.y - terrainHeightAt(doc.terrain!, hit!.x, hit!.z)!)).toBeLessThan(0.05);
  });
});

describe('where laid paths meet, the one that goes on keeps its own height', () => {
  // A street along the foot of a bank, falling 1 in 20 on its way east, and what comes down to it over the bank.
  const ground = (() => {
    const t = newTerrain(80, 2);
    return { ...t, heights: t.heights.map((_, i) => Math.round((-0.05 * (t.origin[0] + (i % t.cols) * 2) + 0.3 * Math.max(0, t.origin[1] + Math.floor(i / t.cols) * 2)) * 100)) };
  })();
  const path = (id: string, points: [number, number][], style: MapPath['style'], width: number, extra: Partial<MapPath> = {}): MapPath => ({ id, points: points.map(([x, z]) => [x, 0, z]), closed: false, uses: ['road'], width, style, lay: true, ...extra });
  const street = path('street', [[-36, 0], [36, 0]], 'asphalt', 7);
  const drive = path('drive', [[10, 30], [10, 0]], 'concrete', 5);
  const walk = path('walk', [[-14, 30], [-14, 1]], 'cobble', 3);
  /** The most (m) the ground under a path differs from what it is with that path alone. */
  const off = (paths: readonly MapPath[], p: MapPath, from = 0, to = Infinity): number => {
    const [all, alone] = [layPathsIntoTerrain(ground, paths), layPathsIntoTerrain(ground, [p])];
    return Math.max(...pathGeometry(p).samples.filter((q) => q.s >= from && q.s <= to).flatMap((q) => [-0.4, 0, 0.4].map((f) => {
      const [x, z] = [q.x + q.dz * f * p.width, q.z - q.dx * f * p.width];
      return Math.abs(terrainHeightAt(all, x, z)! - terrainHeightAt(alone, x, z)!);
    })));
  };
  const lists = <T,>(of: readonly T[]): T[][] => (of.length < 2 ? [[...of]] : of.flatMap((v, i) => lists([...of.slice(0, i), ...of.slice(i + 1)]).map((rest) => [v, ...rest])));

  it('a street a drive and a walk end on, whatever the order they were drawn in (each pressed its own height across it, the drive 1.5 m)', () => {
    const grounds = lists([street, drive, walk]).map((list) => {
      expect(off(list, street), list.map((p) => p.id).join(', ')).toBeLessThan(0.011);
      return layPathsIntoTerrain(ground, list).heights;
    });
    for (const g of grounds) expect(g).toEqual(grounds[0]);
  });

  it('of a kind the one another ends on, and where two cross the later one', () => {
    const [through, end] = [path('through', [[-36, 0], [36, 0]], 'cobble', 3), path('end', [[10, 30], [10, 0]], 'brick', 3)];
    const third = path('third', [[24, 20], [10, 16]], 'cobble', 3);
    for (const list of lists([through, end, third])) {
      expect(off(list, through)).toBeLessThan(0.011);
      // (Down to where its own end comes to the other.)
      expect(off(list, end, 0, 24)).toBeLessThan(0.011);
    }
    const across = path('across', [[-14, 30], [-14, -20]], 'cobble', 3);
    expect(off([across, through], through)).toBeLessThan(0.011);
    expect(off([through, across], across)).toBeLessThan(0.011);
  });

  it('a river keeps its turn: its bed is dug through a road drawn before it, and one drawn after it runs over it', () => {
    const brook = path('brook', [[-4, 34], [-2, 0], [0, -34]], 'gravel', 5, { uses: ['river'], river: { depth: 1 } });
    const at = (list: MapPath[]) => terrainHeightAt(layPathsIntoTerrain(ground, list), -2, 0)! - terrainHeightAt(layPathsIntoTerrain(ground, [street]), -2, 0)!;
    for (const more of [[], [drive], [drive, walk]]) {
      expect(at([street, brook, ...more])).toBeLessThan(-0.5);
      expect(at([street, ...more, brook])).toBeLessThan(-0.5);
      expect(at([...more, brook, street])).toBeCloseTo(0, 1);
      for (const list of [[street, brook, ...more], [street, ...more, brook], [brook, street, ...more]]) expect(off(list, street, 40), 'where the drive ends on it').toBeLessThan(0.011);
    }
    // Roads that join none are laid as they were before this order, to the last bit (sums of that laying).
    const alone = path('alone', [[-30, -12], [30, -14]], 'gravel', 5);
    const sum = (list: MapPath[]) => layPathsIntoTerrain(ground, list).heights.reduce((n, h) => (n * 31 + h) | 0, 7);
    expect([[brook, alone, street], [alone, brook, street], [street, alone, brook]].map(sum)).toEqual([-283252253, -1907994333, 1949560108]);
  });

  it('their grounds are listed in the order they were drawn in, as they always were', () => {
    const bricks = path('bricks', [[-30, -20], [30, -20]], 'brick', 9);
    const t = layPathsIntoTerrain(ground, [{ ...street, width: 9 }, bricks]);
    expect(t.grounds).toEqual(['core.pbr_gravel', 'core.pbr_rock']);
    const cell = (x: number, z: number) => t.materials[Math.floor((z - t.origin[1]) / t.spacing) * (t.cols - 1) + Math.floor((x - t.origin[0]) / t.spacing)];
    expect([cell(5, 0.5), cell(5, -19.5)]).toEqual([1, 2]);
  });

  it('two that are drawn as one street, and a street that runs on past its end for a walk: painted and cleared of plants under what is drawn, not beside it', () => {
    const bare = { ...ground, foliage: Array.from({ length: ground.materials.length }, () => 1) };
    const turned = [path('a', [[-34, 0], [0, 0]], 'asphalt', 9), path('b', [[0, 0], [-11, 30]], 'asphalt', 9)];
    const ended = [path('street', [[-34, 0], [0, 0]], 'asphalt', 7), path('walk', [[1, 0], [1, 30]], 'cobble', 4)];
    // (Round the bend, and as far as the street runs on: onDrawnPath goes round its end.)
    for (const [list, to] of [[turned, 24], [ended, 4]] as const) {
      const t = layPathsIntoTerrain(bare, list);
      const [on, by] = [onDrawnPath(list, 0)!, onDrawnPath(list, t.spacing * 0.75)!];
      const cells = t.foliage.map((_, i) => ({ i, x: t.origin[0] + ((i % (t.cols - 1)) + 0.5) * t.spacing, z: t.origin[1] + (Math.floor(i / (t.cols - 1)) + 0.5) * t.spacing })).filter((c) => Math.hypot(c.x, c.z) < 24 && c.x < to);
      const where = (wrong: (c: (typeof cells)[number]) => boolean) => cells.filter(wrong).map((c) => `${c.x}, ${c.z}`);
      expect(cells.filter((c) => t.materials[c.i]).length).toBeGreaterThan(30);
      expect(where((c) => t.materials[c.i] !== 0 && !on(c.x, c.z)), 'painted beside it').toEqual([]);
      expect(where((c) => t.foliage[c.i] !== 0 && on(c.x, c.z)), 'plants through it').toEqual([]);
      expect(where((c) => t.foliage[c.i] === 0 && !by(c.x, c.z)), 'plants gone beside it').toEqual([]);
    }
    // Each its own share of it, whether the other is laid or not: here the narrow one widens over its last metres.
    const wider = [path('narrow', [[-34, 0], [0, 0]], 'asphalt', 3), path('wide', [[0, 0], [26, 14]], 'asphalt', 11)];
    const [both, first, second] = [[0, 1], [0], [1]].map((on) => layPathsIntoTerrain(bare, wider.map((p, i) => ({ ...p, lay: on.includes(i) }))));
    expect(first!.foliage.map((f, i) => f && second!.foliage[i])).toEqual(both!.foliage);
    expect(first!.materials.map((m, i) => m || second!.materials[i])).toEqual(both!.materials);
  });

  it('laid again after the ground moved away from them, it is the ground as laid for the first time', () => {
    const list = [street, drive, walk];
    const laid = layPathsIntoTerrain(ground, list);
    let kept = 0;
    for (let i = 0; i < ground.heights.length; i += 7) {
      const heights = ground.heights.slice();
      heights[i] = heights[i]! + 250;
      const quick = relaidPaths(ground, laid, { ...ground, heights }, list);
      if (quick) expect(quick.heights, `vertex ${i}`).toEqual(layPathsIntoTerrain({ ...ground, heights }, list).heights);
      kept += quick ? 1 : 0;
    }
    expect(kept).toBeGreaterThan(100);
    // And after plants were put there or taken away, also by a bend that is wider than the laid one of its two.
    const bend = [path('narrow', [[-34, 0], [0, 0]], 'asphalt', 3), path('wide', [[0, 0], [26, 14]], 'asphalt', 11, { lay: false })];
    const planted = { ...ground, foliage: Array.from({ length: ground.materials.length }, () => 1) };
    const [first, again] = [layPathsIntoTerrain(planted, bend), { kept: 0, wrong: [] as number[] }];
    for (let i = 0; i < planted.foliage.length; i++) {
      const next = { ...planted, foliage: planted.foliage.map((f, j) => (j === i ? 2 : f)) };
      const quick = relaidPaths(planted, first, next, bend);
      if (!quick) continue;
      again.kept++;
      if (quick.foliage[i] !== layPathsIntoTerrain(next, bend).foliage[i]) again.wrong.push(i);
    }
    expect(again.wrong).toEqual([]);
    expect(again.kept).toBeGreaterThan(100);
  });
});

describe('pathDrawRanks', () => {
  const road = (id: string, points: [number, number, number][], extra: Partial<MapPath> = {}): MapPath => ({ id, points, closed: false, uses: ['road'], width: 10, style: 'dirt', lay: false, ...extra });

  it('puts a later overlapping path on top, so overlapping ribbons never share a height (a concrete apron along a haul road)', () => {
    // An apron that runs along a haul road, half on it.
    const haul = road('haul', [[-60, 0, 130], [0, 0, 145], [30, 0, 132]], { width: 13 });
    const apron = road('apron', [[-50, 0, 126], [0, 0, 138], [24, 0, 128]], { width: 12, style: 'concrete' });
    const far = road('far', [[-60, 0, -100], [30, 0, -100]]);
    const route = { ...road('route', [[-60, 0, 130], [30, 0, 132]]), uses: ['route' as const] };
    const ranks = pathDrawRanks([haul, route, apron, far]);
    expect(ranks.get('haul')).toBe(0);
    expect(ranks.get('apron')).toBe(1);
    // Paths that overlap nothing drawn before them stay as they were; routes aren't drawn at all.
    expect(ranks.get('far')).toBe(0);
    expect(ranks.has('route')).toBe(false);
    // A third path along both goes above the highest of them.
    expect(pathDrawRanks([haul, apron, road('third', [[-52, 0, 128], [0, 0, 141], [26, 0, 130]])]).get('third')).toBe(2);
    // One that ends on it at both of its own ends lies at its height (pathJoins.test.ts).
    expect(pathDrawRanks([haul, road('ends', [[-50, 0, 130], [-30, 0, 115], [0, 0, 117], [19, 0, 134]], { width: 12, style: 'concrete' })]).get('ends')).toBe(0);
  });

  it('lays the shipped Iron Maw\'s concrete crusher apron at one height with the rim haul road it ends on', () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/iron_maw.json', import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error('Iron Maw does not load');
    const levels = pathDrawLevels(loaded.map.paths);
    expect(levels.get('rim_haul_road')!.rank).toBe(0);
    expect(levels.get('crusher_apron')).toEqual(levels.get('rim_haul_road'));
  });

  it('draws a road over a footpath or trail it overlaps, whatever the list order (owner, 2026-11-13)', () => {
    const street = road('street', [[-40, 0, 0], [40, 0, 0]], { width: 7, style: 'asphalt' });
    // A cobbled footpath placed after the street, along its edge; a boardwalk (drawn a little proud of the ground) along the other.
    const walk = road('walk', [[-30, 0, 4], [30, 0, 4]], { width: 3, style: 'cobble' });
    const boards = road('boards', [[-30, 0, -4], [30, 0, -4]], { width: 2.5, style: 'planks' });
    expect(pathIsRoad(street)).toBe(true);
    expect(pathIsRoad(walk)).toBe(false);
    for (const list of [[street, walk, boards], [walk, boards, street]]) {
      const lv = pathDrawLevels(list);
      for (const id of ['walk', 'boards']) {
        // Lower in the depth bias (rank) and in height (lift): the road surface wins where they overlap.
        expect(lv.get(id)!.rank).toBeLessThan(lv.get('street')!.rank);
        expect(lv.get(id)!.lift).toBeLessThan(lv.get('street')!.lift);
      }
    }
    // Two footpaths keep the list order between them; so do two roads (the apron above).
    const walk2 = road('walk2', [[-5, 0, 5], [5, 0, 5]], { width: 3, style: 'gravel' });
    expect(pathDrawRanks([walk, walk2]).get('walk2')).toBe(1);
    // A gravel track 5 m wide is a road; a 3 m dirt trail onto it goes under (Backwoods).
    expect(pathIsRoad(road('track', [[0, 0, 0], [1, 0, 0]], { width: 5, style: 'gravel' }))).toBe(true);
    // A concrete way 5 m wide along the street, placed after it, goes under the street too.
    const way = road('way', [[-30, 0, 5], [30, 0, 5]], { width: 5, style: 'concrete' });
    expect(pathRoadTier(way)).toBeLessThan(pathRoadTier(street));
    const lv = pathDrawLevels([street, way, walk]);
    expect(lv.get('way')!.lift).toBeLessThan(lv.get('street')!.lift);
    expect(lv.get('way')!.rank).toBeLessThan(lv.get('street')!.rank);
    // Those that end on it or cross it lie as they would alone: they open into it (pathJoins.test.ts).
    const into = [road('ends', [[0, 0, 30], [0, 0, 1]], { width: 3, style: 'cobble' }), road('crosses', [[10, 0, 20], [10, 0, -20]], { width: 5, style: 'concrete' }), road('dock', [[20, 0, 30], [20, 0, 0]], { width: 2.5, style: 'planks' })];
    for (const [id, level] of pathDrawLevels([street, ...into])) expect(level, id).toEqual({ rank: 0, lift: id === 'dock' ? 0.12 : 0.04 });
  });

  it('lays St. Jasper\'s cobbled paths and concrete ways at one height with the streets they join, and under the ones they overlap', () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'));
    if (!loaded.ok) throw new Error("St. Jasper's does not load");
    const paths = loaded.map.paths ?? [];
    const lv = pathDrawLevels(paths);
    // Footpaths under the concrete ways and streets, the concrete ways under the streets.
    const shown = paths.filter((p) => lv.has(p.id));
    expect(shown.some((p) => !pathIsRoad(p))).toBe(true);
    const joined = pathJoins(paths);
    let joins = 0;
    for (const w of shown) {
      for (const m of (joined.mouths.get(w.id) ?? []).flat()) {
        if (pathRoadTier(m.on) <= pathRoadTier(w) || lv.get(m.on.id)!.rank || lv.get(w.id)!.rank) continue;
        joins++;
        expect(lv.get(w.id)!.lift, `${w.id} on ${m.on.id}`).toBe(lv.get(m.on.id)!.lift);
      }
      for (const r of shown.filter(pathIsRoad)) {
        if (pathRoadTier(r) <= pathRoadTier(w)) continue;
        // Do these two overlap elsewhere?
        if (!pathsOverlap(w, r, joined)) continue;
        expect(lv.get(w.id)!.rank, `${w.id} under ${r.id}`).toBeLessThan(lv.get(r.id)!.rank);
        expect(lv.get(w.id)!.lift, `${w.id} under ${r.id}`).toBeLessThan(lv.get(r.id)!.lift);
      }
    }
    // The owner's cobbled paths do join the streets and the concrete ways.
    expect(joins).toBeGreaterThan(3);
  });
});

describe('pathLiftNear: how high the walks are drawn over the ground at a place', () => {
  const road = (over: Partial<MapPath> = {}): MapPath => ({ id: 'r', points: [[0, 0, 0], [20, 0, 0]], closed: false, uses: ['road'], width: 4, style: 'dirt', lay: true, ...over });
  it('a walk\'s own lift on it and beside it, a boardwalk\'s more, the higher one where one lies over another, one height where two cross, none elsewhere', () => {
    const crossing = road({ id: 'x', points: [[10, 0, -20], [10, 0, 20]] });
    const beside = road({ id: 'y', points: [[0, 0, 103.5], [20, 0, 103.5]] });
    const lift = pathLiftNear([road(), crossing, road({ id: 'c', points: [[-20, 0, 100], [20, 0, 100]] }), beside, road({ id: 'b', points: [[0, 0, 60], [20, 0, 60]], style: 'planks' })], 1);
    expect(lift(0, 0)).toBeCloseTo(0.04, 5);
    expect(lift(0, 2.9)).toBeCloseTo(0.04, 5);
    expect(lift(0, 3.1)).toBe(0);
    expect(lift(10, 0)).toBeCloseTo(0.04, 5);
    expect(lift(-10, 100)).toBeCloseTo(0.04, 5);
    expect(lift(10, 102)).toBeCloseTo(0.07, 5);
    expect(lift(10, 60)).toBeCloseTo(0.12, 5);
    expect(pathLiftNear(undefined, 1)(0, 0)).toBe(0);
    expect(pathLiftNear([road({ uses: ['route'] })], 1)(10, 0)).toBe(0);
  });

  it('is found once for a list of paths: MapMaker asks after every edit, and the paths seldom move', () => {
    const paths = [road(), road({ id: 'b', points: [[0, 0, -20], [0, 0, 20]] })];
    const lift = pathLiftNear(paths, 1);
    expect(pathLiftNear(paths, 1)).toBe(lift);
    // (Another margin, or another list, is another question.)
    expect(pathLiftNear(paths, 2)).not.toBe(lift);
    const moved = [paths[0]!, { ...paths[1]!, points: [[60, 0, -20], [60, 0, 20]] as MapPath['points'] }];
    expect(pathLiftNear(moved, 1)).not.toBe(lift);
    // The highest anywhere: what is further under a floor than that needs no asking.
    const all = Array.from({ length: 41 * 41 }, (_, i) => lift((i % 41) - 20, Math.floor(i / 41) - 20));
    expect(Math.max(...all)).toBe(lift.most);
  });
});

describe('onDrawnPath: where the ground\'s own plants keep off (owner, 2026-12-14)', () => {
  const road = (over: Partial<MapPath> = {}): MapPath => ({ id: 'r', points: [[0, 0, 0], [20, 0, 0]], closed: false, uses: ['road'], width: 4, style: 'dirt', lay: true, ...over });
  it('the width plus the margin either side, round the ends too', () => {
    const on = onDrawnPath([road()], 0.5)!;
    expect(on(10, 0)).toBe(true);
    expect(on(10, 2.4)).toBe(true);
    expect(on(10, -2.4)).toBe(true);
    expect(on(10, 2.6)).toBe(false);
    expect(on(-2.4, 0)).toBe(true);
    expect(on(22.6, 0)).toBe(false);
    expect(on(50, 50)).toBe(false);
  });
  it('a laid or unlaid road, a race road; not a route alone; none drawn: null', () => {
    expect(onDrawnPath([road({ lay: false })])!(10, 1)).toBe(true);
    expect(onDrawnPath([road({ uses: ['road', 'race'] })])!(10, 1)).toBe(true);
    expect(onDrawnPath([road({ uses: ['route'] })])).toBeNull();
    expect(onDrawnPath(undefined)).toBeNull();
  });
  it('a closed path joins its last point to its first', () => {
    const on = onDrawnPath([road({ points: [[0, 0, 0], [40, 0, 0], [40, 0, 40], [0, 0, 40]], closed: true })])!;
    // (The smooth curve bows out between the corners: about 5 m at the middle of a side.)
    expect(on(-4.5, 20)).toBe(true);
    expect(on(20, 20)).toBe(false);
  });
});
