/**
 * Wrapped splats (owner, 2026-12-05; docs/LOOK.md, "Splats"): what a splat is laid on (the triangles near it, a road's
 * top over the ground under it, not the wall beside a pool), the second decal a splash leaves on a wall it reaches,
 * the cap on how many lie at once, their look over their life, and their drawn shapes.
 */
import { describe, expect, it } from 'vitest';
import { FX_MAP } from '../src/game/fxMap.generated.ts';
import { coverage, shapeColours, splatShape } from '../src/game/splatShapes.ts';
import { RECEIVER_CELL, ReceiverIndex, boxInto, gatherTriangles, splatBox, triangleGrid, type Box3, type Gathered } from '../src/game/splatSurfaces.ts';
import { SplatBudget, formFor, overCap, receives, splatGone, splatState, wallSplash, type Raycast, type ReceiverInfo } from '../src/game/splatPlace.ts';

const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const translate = (x: number, y: number, z: number) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const invTranslate = (x: number, y: number, z: number) => translate(-x, -y, -z);

/** A flat square of ground, `n` × `n` cells of 1 m, at height `y`, facing up. */
function ground(n: number, y = 0) {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) positions.push(i - n / 2, y, j - n / 2);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const a = i * (n + 1) + j;
      indices.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
    }
  }
  const normals = positions.map((_, k) => (k % 3 === 1 ? 1 : 0));
  return { positions, normals, indices };
}

/** A wall: a vertical square at x = `x`, facing -x, 4 m wide and 3 m high. */
function wall(x: number) {
  return { positions: [x, 0, -2, x, 3, -2, x, 0, 2, x, 3, 2], normals: [-1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0, 0], indices: [0, 1, 2, 1, 3, 2] };
}

const empty = (): Gathered => ({ positions: [], normals: [], indices: [] });
const UP = [0, 1, 0] as const;

describe('what a splat is laid on', () => {
  it('takes only the triangles near it, the same with a big mesh\'s grid as without', () => {
    const g = ground(80);
    const box = splatBox({ x: 3, y: 0, z: -4 }, 1, 0.35);
    const a = empty();
    const b = empty();
    gatherTriangles(a, { ...g, world: IDENTITY }, box);
    gatherTriangles(b, { ...g, world: IDENTITY, grid: triangleGrid(g.positions, g.indices) }, box);
    expect(a.indices.length / 3).toBeGreaterThan(2);
    // A 1 m splat's box touches a handful of 1 m cells, not 12,800 triangles.
    expect(a.indices.length / 3).toBeLessThan(40);
    expect(b.indices.length).toBe(a.indices.length);
    // Every corner is near it, in world space.
    for (let i = 0; i < a.positions.length; i += 3) expect(Math.hypot(a.positions[i]! - 3, a.positions[i + 2]! + 4)).toBeLessThan(3);
  });

  it('finds the meshes a splat may meet through the receivers\' index, each once, and every moving one', () => {
    const box = (x0: number, z0: number, x1: number, z1: number): Box3 => ({ min: [x0, 0, z0], max: [x1, 3, z1] });
    // Still: a wall across four cells, a crate far off, one at a cell's edge, a ground too big for cells; and a door that moves.
    const index = new ReceiverIndex([
      { item: 'wall', still: box(-20, 4, 20, 5) },
      { item: 'far', still: box(200, 200, 201, 201) },
      { item: 'edge', still: box(RECEIVER_CELL - 0.5, 0, RECEIVER_CELL + 0.5, 1) },
      { item: 'ground', still: box(-500, -500, 500, 500) },
      { item: 'door', still: null },
    ]);
    index.add('new');
    expect(index.size).toEqual({ still: 3, loose: 3 });
    const near = (b: Box3) => [...index.near(b)].sort();
    // A splat by the wall (cells are candidates: their boxes are checked after): the wall once though it lies in
    // several cells, the ground, the door and the one added; not the far crate.
    const byWall = near(splatBox({ x: -2, y: 1, z: 4.5 }, 2, 0.3));
    expect(byWall).toEqual(['door', 'ground', 'new', 'wall']);
    // Either side of a cell's edge finds what straddles it.
    expect(near(splatBox({ x: RECEIVER_CELL - 1, y: 0, z: 0.5 }, 0.5, 0.2))).toContain('edge');
    expect(near(splatBox({ x: RECEIVER_CELL + 1, y: 0, z: 0.5 }, 0.5, 0.2))).toContain('edge');
    expect(near(splatBox({ x: 200.5, y: 1, z: 200.5 }, 1, 0.3))).toContain('far');
    expect(near(splatBox({ x: 100, y: 1, z: 100 }, 1, 0.3))).toEqual(['door', 'ground', 'new']);
  });

  it('takes the same triangles through a grid splat after splat as by walking the mesh, each once', () => {
    // A mid-sized mesh (now gridded: GRID_FROM) with big triangles that lie in several 4 m cells, gathered by boxes over
    // many cells, again and again with one grid (each gathering marks what it took by its own stamp).
    const g = ground(24);
    for (let i = 0; i < g.positions.length; i += 3) g.positions[i]! *= 3;
    const grid = triangleGrid(g.positions, g.indices);
    const sorted = (x: Gathered) => {
      const tris: string[] = [];
      for (let t = 0; t < x.indices.length; t += 3) tris.push([0, 1, 2].map((k) => x.positions.slice(x.indices[t + k]! * 3, x.indices[t + k]! * 3 + 3).map((n) => n.toFixed(3)).join(',')).join(' '));
      return tris.sort();
    };
    for (const [x, z, size] of [[3, -4, 6], [-20, 7, 9], [3, -4, 6], [30, 10, 4]] as const) {
      const box = splatBox({ x, y: 0, z }, size, 0.35);
      const a = empty();
      const b = empty();
      gatherTriangles(a, { ...g, world: IDENTITY }, box);
      gatherTriangles(b, { ...g, world: IDENTITY, grid }, box);
      expect(a.indices.length).toBeGreaterThan(0);
      expect(sorted(b)).toEqual(sorted(a));
      expect(new Set(sorted(b)).size).toBe(b.indices.length / 3);
    }
  });

  it('lays a splat on a road\'s top and on the ground under it alike (the road, lifted, is what shows)', () => {
    const terrain = ground(20);
    // A road ribbon 4 cm over the ground, placed by its mesh's world matrix.
    const road = ground(4);
    const box = splatBox({ x: 0, y: 0, z: 0 }, 1.2, 0.35);
    const into = empty();
    gatherTriangles(into, { ...terrain, world: IDENTITY }, boxInto(box, IDENTITY));
    const groundTris = into.indices.length / 3;
    gatherTriangles(into, { ...road, world: translate(0, 0.04, 0) }, boxInto(box, invTranslate(0, 0.04, 0)));
    expect(groundTris).toBeGreaterThan(0);
    expect(into.indices.length / 3).toBeGreaterThan(groundTris);
    expect(Math.max(...into.positions.filter((_, i) => i % 3 === 1))).toBeCloseTo(0.04, 5);
  });

  it('leaves the wall beside a pool to the wall\'s own decal, and the floor to a drip\'s', () => {
    const box = splatBox({ x: 0.5, y: 0, z: 0 }, 1.4, 0.5);
    const pool = empty();
    gatherTriangles(pool, { ...wall(1), world: IDENTITY }, box, 4000, { n: UP, min: 0.3 });
    expect(pool.indices.length).toBe(0);
    const drip = empty();
    gatherTriangles(drip, { ...wall(1), world: IDENTITY }, box, 4000, { n: [-1, 0, 0], min: 0.3 });
    expect(drip.indices.length).toBe(6);
    gatherTriangles(drip, { ...ground(4), world: IDENTITY }, box, 4000, { n: [-1, 0, 0], min: 0.3 });
    expect(drip.indices.length).toBe(6);
  });

  it('is laid on the drawn, still world only', () => {
    const base: ReceiverInfo = { name: 'map_merged_512_0', enabled: true, visible: true, drawn: true, skinned: false, alpha: 1, renderingGroupId: 0, outside: false, metadata: null };
    expect(receives(base)).toBe(true);
    expect(receives({ ...base, name: 'path_osm_3' })).toBe(true);
    expect(receives({ ...base, metadata: { staticThin: true, propBatch: true } })).toBe(true);
    // Characters, effects, glass and water, shadow-only copies, the backdrop, the gun in hand, splats, things that break.
    expect(receives({ ...base, skinned: true })).toBe(false);
    expect(receives({ ...base, metadata: { effect: true } })).toBe(false);
    expect(receives({ ...base, alpha: 0.5 })).toBe(false);
    expect(receives({ ...base, drawn: false, metadata: { envShadow: true } })).toBe(false);
    expect(receives({ ...base, metadata: { shadowProxy: true } })).toBe(false);
    expect(receives({ ...base, name: 'backdrop_ground' })).toBe(false);
    expect(receives({ ...base, outside: true })).toBe(false);
    expect(receives({ ...base, metadata: { splat: true } })).toBe(false);
    expect(receives({ ...base, metadata: { breakable: true } })).toBe(false);
    expect(receives({ ...base, renderingGroupId: 1 })).toBe(false);
    expect(receives({ ...base, name: 'foliage_grass_3' })).toBe(false);
  });
});

/** A world with a floor at y = 0 and a wall at x = `wx` facing -x. */
const room = (wx: number): Raycast => (from, dir, max) => {
  if (dir.x > 0) {
    const d = (wx - from.x) / dir.x;
    if (d >= 0 && d <= max) return { dist: d, normal: { x: -1, y: 0, z: 0 } };
  }
  if (dir.y < 0) {
    const d = from.y / -dir.y;
    if (d <= max) return { dist: d, normal: { x: 0, y: 1, z: 0 } };
  }
  return null;
};

describe('a splash beside a wall', () => {
  it('leaves a second decal, a drip, on the wall it reaches', () => {
    const main = { at: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, size: 2, form: 'pool' as const };
    const drip = wallSplash(main, room(0.6));
    expect(drip).not.toBeNull();
    expect(drip!.form).toBe('drip');
    expect(drip!.normal).toEqual({ x: -1, y: 0, z: 0 });
    expect(drip!.at.x).toBeCloseTo(0.6, 5);
    // Its middle a little up the wall (its drips run down to the floor), and smaller than the pool.
    expect(drip!.at.y).toBeGreaterThan(0.2);
    expect(drip!.size).toBeLessThan(main.size);
  });

  it('takes a kerb or a step for no wall', () => {
    const main = { at: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, size: 2, form: 'pool' as const };
    // A kerb 15 cm high at x = 0.6: the level ray at the splat's lift hits it only below its top.
    const kerb: Raycast = (from, dir, max) => (from.y <= 0.15 ? room(0.6)(from, dir, max) : null);
    expect(wallSplash(main, kerb)).toBeNull();
  });

  it('leaves none with no wall in reach, and none from a wall splat', () => {
    const main = { at: { x: 0, y: 0, z: 0 }, normal: { x: 0, y: 1, z: 0 }, size: 1, form: 'pool' as const };
    expect(wallSplash(main, room(5))).toBeNull();
    expect(wallSplash({ ...main, normal: { x: -1, y: 0, z: 0 }, form: 'drip' }, room(0.2))).toBeNull();
  });

  it('is a drip on a wall, a pool on a floor or a slope', () => {
    expect(formFor({ x: -1, y: 0, z: 0 })).toBe('drip');
    expect(formFor({ x: 0.3, y: 0.95, z: 0 })).toBe('pool');
  });
});

describe('the cap and a splat\'s life', () => {
  const life = { spread: 0.25, stay: 8, dry: 5, fade: 2 };

  it('sends the oldest out past the cap, a hazard\'s patch last', () => {
    const list = Array.from({ length: 50 }, (_, i) => ({ pinned: i === 0, going: false }));
    expect(overCap(list, 48)).toEqual([1, 2]);
    // Ones already going don't count.
    expect(overCap(list.map((s, i) => ({ ...s, going: i < 2 })), 48)).toEqual([]);
    // All pinned: the oldest still goes.
    expect(overCap(Array.from({ length: 3 }, () => ({ pinned: true, going: false })), 2)).toEqual([0]);
  });

  it('spreads in over a quarter second, loses its gloss before its colour, then goes', () => {
    expect(splatState(0, life).spread).toBe(0);
    expect(splatState(0.1, life).spread).toBeGreaterThan(0.5);
    expect(splatState(0.25, life).spread).toBe(1);
    const mid = splatState(6, life);
    expect(mid.wet).toBeLessThan(1);
    expect(mid.alpha).toBe(1);
    expect(splatState(8, life).wet).toBe(0);
    expect(splatState(9, life).alpha).toBeCloseTo(0.5, 5);
    expect(splatGone(10, life)).toBe(true);
    // A hazard's patch stays wet and whole until it is released, then fades (gloss first).
    expect(splatState(60, life, true)).toEqual({ spread: 1, wet: 1, alpha: 1 });
    expect(splatGone(60, life, true)).toBe(false);
    const going = splatState(60, life, true, 0.6);
    expect(going.wet).toBeLessThan(going.alpha);
    expect(splatGone(60, life, true, 2)).toBe(true);
  });
});

describe('its drawn shapes and shared look', () => {
  it('draws irregular variants, clear at the square\'s edge (a spreading splat samples past it)', () => {
    const shapes = [0, 1, 2, 3].map((v) => splatShape('pool', v, 64));
    const covers = shapes.map(coverage);
    for (const c of covers) expect(c).toBeGreaterThan(0.12);
    for (const c of covers) expect(c).toBeLessThan(0.7);
    expect(new Set(covers.map((c) => c.toFixed(3))).size).toBe(4);
    for (const s of shapes) {
      for (let i = 0; i < 64; i++) {
        expect(s.thick[i]).toBe(0);
        expect(s.thick[63 * 64 + i]).toBe(0);
      }
    }
  });

  it('runs a wall splat\'s drips down from its blob', () => {
    const s = splatShape('drip', 1, 64);
    const half = (top: boolean) => s.thick.filter((t, i) => t > 0 && (Math.floor(i / 64) < 32) === top).length;
    // Row 0 is the top: the blob up there, the narrow runs below.
    expect(half(true)).toBeGreaterThan(half(false));
    expect(half(false)).toBeGreaterThan(0);
  });

  it('darkens the rim and adds oil\'s sheen on', () => {
    const s = splatShape('pool', 0, 64);
    const px = shapeColours(s, { color: [1, 1, 1], rim: 0.4 });
    let rim = 255;
    let mid = 0;
    for (let row = 0; row < 64; row++) {
      for (let col = 0; col < 64; col++) {
        const t = s.thick[row * 64 + col]!;
        const v = px[((63 - row) * 64 + col) * 4]!;
        if (t > 0.15 && t < 0.3) rim = Math.min(rim, v);
        if (t === 1) mid = Math.max(mid, v);
      }
    }
    expect(rim).toBeLessThan(mid * 0.7);
    const dark = shapeColours(s, { color: [0.05, 0.05, 0.05], rim: 0.5 });
    const sheen = shapeColours(s, { color: [0.05, 0.05, 0.05], rim: 0.5, sheen: 0.5 });
    expect(sheen.reduce((a, b) => a + b, 0)).toBeGreaterThan(dark.reduce((a, b) => a + b, 0));
  });

  it('is shared data: a cap, a life, and oil, goo, blood and scorch looks that never glow brighter than the old discs', () => {
    const data = (FX_MAP as unknown as { splats: { cap: number; spread: number; life: { stay: number }; looks: Record<string, { glow: number; alpha: number }> } }).splats;
    expect(data.cap).toBe(48);
    expect(data.spread).toBeCloseTo(0.25, 5);
    expect(Object.keys(data.looks).sort()).toEqual(['acid', 'blood', 'goo', 'oil', 'scorch']);
    // Reduce flashing: the old goo disc's 0.35 emissive is the most any splat has.
    for (const l of Object.values(data.looks)) expect(l.glow).toBeLessThanOrEqual(0.35);
  });
});

describe('the optional splats\' budget (fix batch 2026-12-05h: St. Jasper\'s effects time)', () => {
  const o = { perSecond: 8, burst: 3, frameMs: 1.5, reach: 30 };
  /** Optional splats built over `seconds` at `fps`, each asked for `asks` times a frame and costing `ms`. */
  function built(fps: number, seconds: number, asks: number, ms: number, dist = 5, load = 0) {
    const b = new SplatBudget(o);
    let n = 0;
    for (let f = 0; f < fps * seconds; f++) {
      b.frame(1 / fps, load);
      for (let i = 0; i < asks; i++) {
        if (!b.allows(dist)) continue;
        b.spent(ms, true);
        n++;
      }
    }
    return n;
  }

  it('builds about as many a second at 26 fps as at 120 (the old rule, three a frame, built 78 and 360)', () => {
    const slow = built(26, 10, 10, 0.5);
    const fast = built(120, 10, 10, 0.5);
    expect(slow).toBeLessThanOrEqual(8 * 10 + 3);
    expect(fast).toBeLessThanOrEqual(8 * 10 + 3);
    expect(slow).toBeGreaterThan(70);
    expect(fast).toBeGreaterThan(70);
  });

  it('stops for the frame once its building took 1.5 ms, and builds none far from the camera', () => {
    expect(built(26, 1, 10, 2) / 26).toBeLessThanOrEqual(1);
    expect(built(26, 10, 10, 0.5, 31)).toBe(0);
  });

  it('a kill\'s pool always lands, but its time counts toward the frame', () => {
    const b = new SplatBudget(o);
    b.frame(1);
    b.spent(2, false);
    expect(b.allows(5)).toBe(false);
    b.frame(0.04);
    expect(b.allows(5)).toBe(true);
  });

  it('while the frame governor cuts, half as many a second and none past 20 m (big battles)', () => {
    const cut = built(26, 10, 10, 0.5, 5, 1);
    expect(cut).toBeLessThanOrEqual(4 * 10 + 3);
    expect(cut).toBeGreaterThan(30);
    expect(built(26, 10, 10, 0.5, 21, 1)).toBe(0);
    expect(built(26, 10, 10, 0.5, 19, 1)).toBeGreaterThan(30);
  });
});
