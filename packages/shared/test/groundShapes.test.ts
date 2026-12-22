// MapMaker terrain T2 (docs/MAPMAKER_TERRAIN.md): ramps and plateaus, as commands and as headless actions.
import { beforeAll, describe, expect, it } from 'vitest';
import { BAY, BOT_SLOPE_DEGREES, MapActions, PLAYER, STOREY, applyBrush, applyCommand, initPhysics, newMapDocument, newTerrain, plateauCommand, plateauInfo, rampCommand, rampInfo, rampWalkVerdict, terrainHeightAt, type MapDocument, type TerrainData } from '../src/index.ts';
import { initNavigation, mapNavigation } from '../src/match.ts';
import { makeMap } from './helpers.ts';

beforeAll(() => Promise.all([initPhysics(), initNavigation()]));

const on = (t: TerrainData): MapDocument => ({ ...newMapDocument('Shapes', new Date(0)), terrain: t });
const after = (doc: MapDocument, r: ReturnType<typeof rampCommand> | ReturnType<typeof plateauCommand>): TerrainData => {
  if ('error' in r) throw new Error(r.error);
  return applyCommand(doc, r.command).terrain!;
};

describe('a ramp', () => {
  it('is a straight grade from its foot to its top, as wide as asked, with its numbers', () => {
    const doc = on(newTerrain(64, 2));
    const spec = { from: [-10, 0], to: [10, 0], width: 8, fromY: 0, toY: 4 } as const;
    expect(rampInfo(doc.terrain!, spec)).toEqual({ fromY: 0, toY: 4, length: 20, rise: 4, slopeDegrees: 11.3, walkable: true, bots: true, vehiclesStopped: [], noVehicles: false });
    const r = rampCommand(doc, spec);
    const t = after(doc, r);
    // On the grade across its whole width, to the centimetre; level landings past each end.
    for (const z of [-4, -2, 0, 2, 4]) for (let x = -10; x <= 10; x += 2) expect(terrainHeightAt(t, x, z)).toBeCloseTo(((x + 10) / 20) * 4, 2);
    expect(terrainHeightAt(t, -12, 0)).toBe(0);
    expect(terrainHeightAt(t, 12, 0)).toBe(4);
    // Banked: beside it the ground eases down, never steeper than a player walks.
    expect(terrainHeightAt(t, 10, 8)!).toBeGreaterThan(0);
    expect(terrainHeightAt(t, 10, 8)!).toBeLessThan(4);
    for (let i = 0; i < t.heights.length; i++) {
      const c = i % t.cols;
      if (c + 1 < t.cols) expect(Math.abs(t.heights[i + 1]! - t.heights[i]!) / 100 / t.spacing).toBeLessThan(Math.tan((PLAYER.maxSlopeDegrees * Math.PI) / 180));
    }
    // Far away nothing moved.
    expect(terrainHeightAt(t, -30, 20)).toBe(0);
  });

  it('takes the ground’s own heights at its ends unless told, and says when it is too steep to walk', () => {
    let t = newTerrain(64, 2);
    t = applyBrush(t, { brush: 'raise', x: 12, z: 0, radius: 10, strength: 5, falloff: 0 });
    const doc = on(t);
    const info = rampInfo(t, { from: [-12, 0], to: [8, 0], width: 6 })!;
    expect(info.fromY).toBe(0);
    expect(info.toY).toBe(5);
    expect(info.walkable).toBe(true);
    expect(rampInfo(t, { from: [0, 0], to: [2, 0], width: 6, fromY: 0, toY: 5 })!.walkable).toBe(false);
    expect(rampInfo(t, { from: [0, 0], to: [1, 0], width: 6 })).toBeNull();
    expect(rampInfo(t, { from: [0, 0], to: [500, 0], width: 6 })).toBeNull();
    expect(rampCommand(on(newTerrain(64, 2)), { from: [-10, 0], to: [10, 0], width: 8 })).toEqual({ error: 'the ground is that ramp already' });
    expect(rampCommand({ ...doc, terrain: null }, { from: [-10, 0], to: [10, 0], width: 8 })).toEqual({ error: 'this map has no terrain' });
  });

  it('is how bots reach a mesa: a path up a ramp they can walk, none up one too steep', () => {
    // A mesa 6 m high with sheer sides.
    let t = newTerrain(64, 2);
    t = applyBrush(t, { brush: 'raise', x: 8, z: 0, radius: 9, strength: 6, falloff: 0 });
    const top = { x: 8, y: 6, z: 0 };
    const spawn = { x: -26, y: 0, z: 0 };
    const reach = (terrain: TerrainData) => {
      const built = mapNavigation({ ...makeMap([], [[spawn.x, 0, spawn.z]]), terrain });
      const path = built.nav.findPath(spawn, top);
      built.physics.free();
      built.nav.destroy();
      return path !== null;
    };
    expect(reach(t)).toBe(false);
    const doc = on(t);
    expect(reach(after(doc, rampCommand(doc, { from: [-18, 0], to: [2, 0], width: 6, fromY: 0, toY: 6 })))).toBe(true);
    // 6 m up in 4 m: 56°, steeper than anyone walks; no banks to go round by.
    expect(reach(after(doc, rampCommand(doc, { from: [-4, 0], to: [0, 0], width: 6, fromY: 0, toY: 6, blend: 0 })))).toBe(false);
  });
});

describe('how steep a ramp bots walk', () => {
  // A slope of `deg` running `turn` degrees off the ground's grid, 6 m up, level below and above it.
  const way = (deg: number, turn: number, spacing: number): boolean => {
    const t = newTerrain(64, spacing);
    const [ux, uz] = [Math.cos((turn * Math.PI) / 180), Math.sin((turn * Math.PI) / 180)];
    const grade = Math.tan((deg * Math.PI) / 180);
    for (let r = 0; r < t.rows; r++) {
      for (let c = 0; c < t.cols; c++) {
        const s = (t.origin[0] + c * spacing) * ux + (t.origin[1] + r * spacing) * uz;
        t.heights[r * t.cols + c] = Math.round(Math.min(6, Math.max(0, s * grade)) * 100);
      }
    }
    const [foot, top] = [{ x: -14 * ux, y: 0, z: -14 * uz }, { x: 18 * ux, y: 6, z: 18 * uz }];
    const built = mapNavigation({ ...makeMap([], [[foot.x, 0, foot.z]]), terrain: t });
    const path = built.nav.findPath(foot, top);
    built.physics.free();
    built.nav.destroy();
    return path !== null;
  };

  it('up to BOT_SLOPE_DEGREES in every direction; a little more along the ground’s grid and there is no way up', () => {
    for (const spacing of [1, 2]) for (const turn of [0, 20, 45, 90]) expect(way(BOT_SLOPE_DEGREES, turn, spacing), `${BOT_SLOPE_DEGREES}° turned ${turn}°, a point every ${spacing} m`).toBe(true);
    for (const turn of [0, 90]) expect(way(BOT_SLOPE_DEGREES + 2, turn, 2), `${BOT_SLOPE_DEGREES + 2}° turned ${turn}°`).toBe(false);
  });

  it('the ramp says so: both walk it, players only, nobody', () => {
    const t = newTerrain(64, 2);
    const at = (deg: number) => rampInfo(t, { from: [0, 0], to: [10, 0], width: 6, fromY: 0, toY: 10 * Math.tan((deg * Math.PI) / 180) })!;
    expect([30, 36, 40, 49, 52].map((d) => [at(d).walkable, at(d).bots])).toEqual([
      [true, true],
      [true, true],
      [true, false],
      [true, false],
      [false, false],
    ]);
    expect(rampWalkVerdict(at(30))).toBe('players and bots can walk it');
    expect(rampWalkVerdict(at(40))).toBe('players can walk it, bots may find no way up (over 36°): make it longer');
    expect(rampWalkVerdict(at(52))).toBe('too steep to walk (over 50°): make it longer');
    // In a step list's log too.
    const log = new MapActions(on(newTerrain(64, 2))).runSteps([{ op: 'ramp', from: [0, 0], to: [8, 0], fromY: 0, toY: 7 }]);
    expect(log[0]!.note).toBe('ramp 8 m long, 7 m up, 41.2° (bots may find no way up) (too steep for the Troop Buggy (over 37°), other vehicles can drive it)');
  });
});

describe('a plateau', () => {
  it('snaps to bay lines and a storey level, is exactly level, and banks out inside Fit ground’s reach', () => {
    let t = newTerrain(96, 2);
    t = applyBrush(t, { brush: 'raise', x: 4, z: 4, radius: 30, strength: 5 });
    const doc = on(t);
    const here = terrainHeightAt(t, 1, 1)!;
    const info = plateauInfo(t, { from: [1, 1], to: [9, 6] })!;
    expect(info.min).toEqual([0, 0]);
    expect(info.max).toEqual([3 * BAY, 2 * BAY]);
    expect(info.y).toBe(Math.round(here / STOREY) * STOREY);
    expect(info.level).toBe(info.y / STOREY);
    const made = after(doc, plateauCommand(doc, { from: [1, 1], to: [9, 6] }));
    for (let x = 0; x <= 12; x += 2) for (let z = 0; z <= 8; z += 2) expect(terrainHeightAt(made, x, z)).toBe(info.y);
    // The bank: 2 m out for each metre, 6 m at least; nothing moves further out than that.
    const most = Math.max(...t.heights.map((h, i) => Math.abs(h / 100 - info.y) * (made.heights[i] !== h ? 1 : 0)));
    const reach = 2 + Math.max(6, 2 * most) + 0.01;
    for (let i = 0; i < t.heights.length; i++) {
      if (made.heights[i] === t.heights[i]) continue;
      const x = t.origin[0] + (i % t.cols) * t.spacing;
      const z = t.origin[1] + Math.floor(i / t.cols) * t.spacing;
      expect(Math.hypot(Math.max(0, 0 - x, x - 12), Math.max(0, 0 - z, z - 8))).toBeLessThanOrEqual(reach);
    }
  });

  it('takes a height and corners as given when told not to snap, and one bay at least when clicked', () => {
    const t = newTerrain(64, 2);
    expect(plateauInfo(t, { from: [1, 1], to: [9, 6], y: 3.3, snap: false })).toEqual({ min: [1, 1], max: [9, 6], y: 3.3, level: null });
    expect(plateauInfo(t, { from: [5, 5], to: [5, 5] })).toEqual({ min: [4, 4], max: [8, 8], y: 0, level: 0 });
    expect(plateauInfo(t, { from: [5, 5], to: [5, 5], y: 8 })!.level).toBe(2);
    expect(plateauCommand(on(t), { from: [5, 5], to: [5, 5] })).toEqual({ error: 'the ground is level at that height there already' });
  });
});

describe('ramps and plateaus without the browser', () => {
  it('MapActions and step lists make them, one undo step each', () => {
    const maker = new MapActions(on(newTerrain(64, 2)));
    const flat = maker.doc.terrain!;
    expect(maker.plateau({ from: [4, 4], to: [11, 11], y: 4 })).toEqual({ min: [4, 4], max: [12, 12], y: 4, level: 1 });
    expect(terrainHeightAt(maker.doc.terrain!, 8, 8)).toBe(4);
    const info = maker.ramp({ from: [-12, 8], to: [2, 8], width: 6 });
    expect(info.rise).toBeGreaterThan(0);
    expect(info.walkable).toBe(true);
    expect(() => maker.ramp({ from: [0, 0], to: [0.5, 0], width: 6 })).toThrow(/at least a cell apart/);
    const log = new MapActions(on(flat)).runSteps([
      { op: 'plateau', from: [4, 4], to: [11, 11], y: 4 },
      { op: 'ramp', from: [-12, 8], to: [2, 8], width: 6 },
    ]);
    expect(log.map((l) => l.ok)).toEqual([true, true]);
    expect(log[0]!.note).toBe('plateau 8 × 8 m at 4 m');
    expect(log[1]!.note).toMatch(/^ramp 14 m long, [\d.]+ m up, [\d.]+°$/);
  });
});
