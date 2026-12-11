// MapMaker 2d, "Fights on the grid" (docs/MAPMAKER_SHELL.md "MapMaker 2d"; no map format change): the range bands from
// the weapon table, lengths in bays, each place's longest line of sight, the lines drawn (some of each band, one per
// view), the longest line from inside an area (the cards), the low cover's heights, and the whole run on a real map
// (with the navigation check's own navmesh handed over, so only the physics is built).
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  BAY,
  FAMILY_DEFAULTS,
  bandCounts,
  bandOf,
  bandWords,
  buildingArea,
  levelSpan,
  longestInside,
  baysOf,
  coverHeights,
  coverWords,
  fightBands,
  fightLines,
  inBays,
  initPhysics,
  lineWords,
  loadMap,
  longestFrom,
  mapAsPlayed,
  placeReach,
  type Vec3,
} from '../src/index.ts';
import { initNavigation, mapFights, validateMapNavigation } from '../src/match.ts';

const v = (x: number, z: number, y = 0): Vec3 => ({ x, y, z });

describe('range bands from the weapon table', () => {
  it('are the review’s: close up to 3 bays, mid 4-8, long 9 and more', () => {
    expect(fightBands()).toEqual({ close: 3, mid: 8 });
    // From the SMG family's falloff: its full-damage range and where it has fallen off.
    expect(FAMILY_DEFAULTS.smg.falloff).toMatchObject({ start: 15, end: 35 });
    expect(fightBands({ smg: { falloff: { start: 20, end: 60 } } })).toEqual({ close: 5, mid: 15 });
    // Never a mid band of nothing.
    expect(fightBands({ smg: { falloff: { start: 8, end: 8 } } })).toEqual({ close: 2, mid: 3 });
  });

  it('measure lines in whole bays and name the guns they suit', () => {
    expect(baysOf(0)).toBe(0);
    expect(baysOf(1)).toBe(1);
    expect(baysOf(12)).toBe(3);
    expect(baysOf(25)).toBe(6);
    expect(bandOf(12)).toBe('close');
    expect(bandOf(14)).toBe('mid'); // 3.5 bays: 4
    expect(bandOf(25)).toBe('mid'); // the assault rifle's "best within 25 m": about 6 bays
    expect(bandOf(32)).toBe('mid');
    expect(bandOf(36)).toBe('long');
    expect(bandWords('close')).toBe('close: up to 3 bays, shotguns and SMGs');
    expect(bandWords('mid')).toBe('mid: 4-8 bays, rifles and carbines');
    expect(bandWords('long')).toBe('long: 9 bays and more, rifles and snipers');
    expect(lineWords(28)).toBe('7 bays (mid: rifles and carbines)');
    expect(lineWords(4)).toBe('1 bay (close: shotguns and SMGs)');
  });
});

/** Walls as flat segments (x0, z0, x1, z1): a sight line is blocked when it crosses one. */
function wallsSee(walls: [number, number, number, number][]) {
  let rays = 0;
  const cross = (a: Vec3, b: Vec3, w: [number, number, number, number]) => {
    const [x0, z0, x1, z1] = w;
    const d = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
    const d1 = d(x0, z0, x1, z1, a.x, a.z);
    const d2 = d(x0, z0, x1, z1, b.x, b.z);
    const d3 = d(a.x, a.z, b.x, b.z, x0, z0);
    const d4 = d(a.x, a.z, b.x, b.z, x1, z1);
    return d1 * d2 < 0 && d3 * d4 < 0;
  };
  return {
    sees: (a: Vec3, b: Vec3) => {
      rays++;
      return !walls.some((w) => cross(a, b, w));
    },
    rays: () => rays,
  };
}

describe('lines of sight between places', () => {
  // A room 3 bays square (places 2 m in from its walls), with a long open lane east of it through a gap.
  const room = [v(2, 2), v(10, 2), v(2, 10), v(10, 10)];
  const lane = [v(20, 6), v(60, 6), v(100, 6)];
  const walls: [number, number, number, number][] = [
    [12, 0, 12, 5], // the room's east wall, with a gap from z 5 to 7
    [12, 7, 12, 12],
  ];

  it('finds each place’s longest line, asking each pair once', () => {
    const s = wallsSee(walls);
    const reach = placeReach([...room, ...lane], s.sees);
    expect(reach).toHaveLength(7);
    // The room's corners see only the room (the gap is between them): their longest is its diagonal.
    const corner = reach[0]!;
    expect(corner.line!.length).toBeCloseTo(Math.hypot(8, 8));
    expect(corner.line!.band).toBe('close');
    // The lane's west end sees its east end: 80 m, 20 bays, long.
    const west = reach[4]!;
    expect(west.line!.length).toBe(80);
    expect(west.line!.bays).toBe(20);
    expect(west.line!.band).toBe('long');
    // Eye to eye: a standing eye over each place.
    expect(west.line!.a.y).toBeCloseTo(1.5);
    // 7 places: 21 pairs at most.
    expect(s.rays()).toBeLessThanOrEqual(21);
  });

  it('leaves places that see nothing a bay away without a line', () => {
    const reach = placeReach([v(0, 0), v(2, 0)], () => true);
    expect(reach.every((r) => r.line === null)).toBe(true);
  });

  it('draws some of each band, one line per view, longest first', () => {
    const s = wallsSee(walls);
    const lines = fightLines(placeReach([...room, ...lane], s.sees));
    const c = bandCounts(lines);
    expect(c.long).toBeGreaterThan(0);
    expect(c.close).toBeGreaterThan(0);
    // The lane's two ends see each other along the same line: kept once.
    expect(lines.filter((l) => l.length === 80)).toHaveLength(1);
    // At most so many of a band, however many places see far.
    const many = Array.from({ length: 30 }, (_, i) => v(i * 40, 0));
    const open = fightLines(placeReach(many, () => true, { max: 2000 }), { perBand: 5, apart: 1 });
    expect(bandCounts(open).long).toBe(5);
  });

  it('keeps each place’s longest line in every band, and draws all three on an open map', () => {
    const row = [v(0, 0), v(12, 0), v(28, 0), v(60, 0)];
    const reach = placeReach(row, () => true);
    expect(reach[0]!.line!.length).toBe(60);
    expect(reach[0]!.bands.close!.length).toBe(12);
    expect(reach[0]!.bands.mid!.length).toBe(28);
    expect(reach[0]!.bands.long!.length).toBe(60);
    // Every place sees far here, yet the close and mid lines are drawn too.
    const c = bandCounts(fightLines(reach, { apart: 1 }));
    expect(c.close).toBeGreaterThan(0);
    expect(c.mid).toBeGreaterThan(0);
    expect(c.long).toBeGreaterThan(0);
  });

  it('gives the longest line from inside an area (a building’s bays, a storey range)', () => {
    const reach = placeReach([...room, ...lane], wallsSee(walls).sees);
    // The room's bays: x 0-12, z 0-12 (bays 1-3 by 1-3).
    const bays = new Set<string>();
    for (let x = 1; x <= 3; x++) for (let y = 1; y <= 3; y++) bays.add(`${x},${y}`);
    const inside = longestFrom(reach, inBays(bays, -1, 3));
    expect(inside!.length).toBeCloseTo(Math.hypot(8, 8));
    // Not on that storey: none.
    expect(longestFrom(reach, inBays(bays, 3.5, 8))).toBeNull();
    expect(BAY).toBe(4);
  });
});

describe('a room’s longest line inside', () => {
  it('takes only pairs with both ends inside, longest first', () => {
    const room = [v(2, 2), v(10, 2), v(2, 10), v(10, 10)];
    const out = [v(40, 6)];
    const bays = new Set<string>();
    for (let x = 1; x <= 3; x++) for (let y = 1; y <= 3; y++) bays.add(`${x},${y}`);
    const inside = inBays(bays, -Infinity, 3.5);
    const l = longestInside([...room, ...out], () => true, inside);
    expect(l!.length).toBeCloseTo(Math.hypot(8, 8));
    expect(l!.band).toBe('close');
    // A pillar in the middle blocks both diagonals: the sides are next.
    const pillar = (a: Vec3, b: Vec3) => !(Math.abs((a.x + b.x) / 2 - 6) < 1 && Math.abs((a.z + b.z) / 2 - 6) < 1);
    expect(longestInside(room, pillar, inside)!.length).toBe(8);
    expect(longestInside([v(2, 2)], () => true, inside)).toBeNull();
  });

  it('finds a building’s bays on the map and its storeys’ heights', () => {
    const a = buildingArea({ x: 0, y: 0, z: 0, rotation: 0, bay: [5, 1] }, { storeys: [{ z: 0, bays: ['1,1', '2,1'] }, { z: 1, bays: ['1,1'] }] } as never, 4);
    expect([...a.bays].sort()).toEqual(['6,2', '7,2']);
    expect(a.low).toBe(-Infinity);
    expect(a.high).toBe(7.5);
    expect(levelSpan(2, 2, 4)).toEqual([7, 11.5]);
  });
});

describe('cover heights', () => {
  // The world as boxes standing on a floor at y 0: a ray reports the first box face it meets.
  function boxesRay(boxes: { min: Vec3; max: Vec3 }[]) {
    return (o: Vec3, d: Vec3, max: number): number | null => {
      let best: number | null = null;
      for (const b of boxes) {
        let t0 = 0;
        let t1 = max;
        for (const k of ['x', 'y', 'z'] as const) {
          if (Math.abs(d[k]) < 1e-9) {
            if (o[k] < b.min[k] || o[k] > b.max[k]) t0 = Infinity;
            continue;
          }
          const a = (b.min[k] - o[k]) / d[k];
          const c = (b.max[k] - o[k]) / d[k];
          t0 = Math.max(t0, Math.min(a, c));
          t1 = Math.min(t1, Math.max(a, c));
        }
        if (t0 <= t1 && t0 <= max && (best === null || t0 < best)) best = t0;
      }
      // The floor.
      if (d.y < 0) {
        const t = -o.y / d.y;
        if (t <= max && (best === null || t < best)) best = t;
      }
      return best;
    };
  }
  const box = (x0: number, x1: number, z0: number, z1: number, h: number) => ({ min: v(x0, z0, 0), max: v(x1, z1, h) });

  it('finds a half wall and a crate, with their heights and what they hide', () => {
    const ray = boxesRay([box(1, 1.3, -2, 2, 1.1), box(-2, -1, -0.5, 0.5, 0.7)]);
    const spots = coverHeights([v(0, 0)], ray);
    const wall = spots.find((s) => s.dir.x > 0.9)!;
    expect(wall.height).toBeCloseTo(1.1);
    expect(wall.hides).toBe('crouched');
    expect(wall.at.x).toBeCloseTo(1);
    expect(coverWords(wall)).toBe('1.1 m: crouch behind it');
    const crate = spots.find((s) => s.dir.x < -0.9)!;
    expect(crate.height).toBeCloseTo(0.7);
    expect(crate.hides).toBe('prone');
    expect(coverWords(crate)).toBe('0.7 m: lie down behind it');
  });

  it('leaves out full walls, kerbs and stairs', () => {
    // A full wall east, a kerb north, a stair west (rising steps), nothing south.
    const steps = [0, 1, 2, 3, 4].map((i) => box(-1 - i * 0.3, -1.3 - i * 0.3, -1, 1, 0.3 * (i + 2)));
    const ray = boxesRay([box(1, 1.3, -2, 2, 3), box(-2, 2, 1, 1.3, 0.2), ...steps]);
    expect(coverHeights([v(0, 0)], ray)).toEqual([]);
  });

  it('keeps one spot per square and storey, at most so many', () => {
    const ray = boxesRay([box(1, 1.3, -10, 10, 1.2)]);
    const spots = coverHeights([v(0, 0), v(0, 0.2), v(0, 6)], ray);
    // The two places a step apart find the same stretch of wall.
    expect(spots.filter((s) => s.dir.x > 0.9)).toHaveLength(2);
    expect(coverHeights([v(0, 0), v(0, 6)], ray, { max: 1 })).toHaveLength(1);
  });
});

describe('fights on a real map', () => {
  beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

  it('measures lines, cover and spawns on the navigation check’s own navmesh', () => {
    const r0 = loadMap(JSON.parse(readFileSync(new URL('../../../maps/phase0_arena.json', import.meta.url), 'utf8')));
    if (!r0.ok) throw new Error('phase0_arena did not load');
    const map = mapAsPlayed(r0.map);
    const check = validateMapNavigation(map, false, { prebuilt: true });
    const r = mapFights(map, check.prebuilt);
    expect(r.reused).toBe(true);
    expect(r.bands).toEqual({ close: 3, mid: 8 });
    expect(r.places).toBeGreaterThan(30);
    expect(r.reach).toHaveLength(r.places);
    expect(r.lines.length).toBeGreaterThan(5);
    for (const l of r.lines) {
      expect(l.bays).toBe(baysOf(l.length));
      expect(l.band).toBe(bandOf(l.length));
    }
    expect(r.spawns.length).toBe(map.entities.filter((e) => e.kind === 'spawn').length);
    for (const c of r.cover) {
      expect(c.height).toBeGreaterThan(0.4);
      expect(c.height).toBeLessThan(1.8);
    }
    // Without the check's navmesh it builds its own, and finds the same.
    const own = mapFights(map, null);
    expect(own.reused).toBe(false);
    expect(own.lines.length).toBe(r.lines.length);
  });
});
