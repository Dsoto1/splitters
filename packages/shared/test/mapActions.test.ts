/**
 * MapMaker's actions without the browser (editor/mapActions.ts): each step list run headless makes the map the browser
 * made when it was replayed through the real MapMaker (the commits that applied them: tools/maps/step-fixtures.ts
 * wrote the map before and what the browser's run changed), and the actions behave as MapMaker's buttons do.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { applyBrush, coreCatalog, GROUND_MATERIALS, isCoveredTile, loadMap, MapActions, newMapDocument, newTerrain, presetTiles, terrainHeightAt, type MapDocument, type MapStep, type TerrainData } from '../src/index.ts';
import { stepChanges, type StepChanges } from './stepChanges.ts';

const FIX = join(__dirname, 'fixtures/steps');
const STEPS = join(__dirname, '../../../docs/map-briefs/st_johns');
const open = (text: string): MapDocument => {
  const r = loadMap(text, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]?.message);
  return r.map;
};
const stepsOf = (raw: MapStep[] | { steps: MapStep[] }): MapStep[] => (Array.isArray(raw) ? raw : raw.steps);

interface Fixture {
  list: string;
  commit: string;
  map: string;
  base: string;
  steps?: MapStep[] | { steps: MapStep[] };
  changes: StepChanges;
}

/** A thing's key without its height (the ground under a flatten is worked out per frame in the browser). */
const noHeight = (k: string): string => {
  const o = JSON.parse(k) as { position?: number[] };
  if (o.position) o.position = [o.position[0]!, o.position[2]!];
  return JSON.stringify(o);
};
const heightOf = (k: string): number => (JSON.parse(k) as { position: number[] }).position[1]!;

describe('step lists run headless make the map the browser made', () => {
  const cases = readdirSync(FIX).filter((f) => f.endsWith('.expected.json'));
  it('has a case for every kind of step', () => expect(cases.length).toBeGreaterThanOrEqual(9));
  for (const file of cases) {
    it(file.replace('.expected.json', ''), () => {
      const fx = JSON.parse(readFileSync(join(FIX, file), 'utf8')) as Fixture;
      const steps = stepsOf(fx.steps ?? JSON.parse(readFileSync(join(STEPS, fx.list), 'utf8')));
      const base = open(brotliDecompressSync(readFileSync(join(FIX, fx.base))).toString());
      const maker = new MapActions(base);
      const t0 = performance.now();
      maker.runSteps(steps);
      const ms = performance.now() - t0;
      const got = stepChanges(base, maker.doc);
      const want = fx.changes;
      expect(got.setPieces).toEqual(want.setPieces);
      expect(got.tiles).toEqual(want.tiles);
      expect(got.fields).toEqual(want.fields);
      const flattens = steps.filter((s) => s.op === 'flatten');
      if (!flattens.length) {
        expect(got.entities).toEqual(want.entities);
        expect(got.terrain).toEqual(want.terrain);
      } else {
        // A held brush changes the ground per frame (the browser's frames, about 30 a second here): the same things
        // placed and moved, at heights within 15 cm; the ground levelled at every point the brush was held on, and
        // changed only under the brush.
        expect(got.entities.removed).toEqual(want.entities.removed);
        expect(got.entities.added.map(noHeight).sort()).toEqual(want.entities.added.map(noHeight).sort());
        const byXZ = new Map(want.entities.added.map((k) => [noHeight(k), heightOf(k)]));
        for (const k of got.entities.added) expect(Math.abs(heightOf(k) - byXZ.get(noHeight(k))!)).toBeLessThan(0.15);
        const t = maker.doc.terrain!;
        const under = new Set<number>();
        for (const s of flattens)
          for (const [x, z] of s.points as [number, number][]) {
            expect(terrainHeightAt(t, x, z)).toBeCloseTo(Number(s.y), 1);
            const r = Number(s.radius ?? 8);
            for (let row = 0; row < t.rows; row++)
              for (let col = 0; col < t.cols; col++) if (Math.hypot(t.origin[0] + col * t.spacing - x, t.origin[1] + row * t.spacing - z) < r) under.add(row * t.cols + col);
          }
        for (const [i] of got.terrain) expect(under.has(i)).toBe(true);
      }
      // Seconds in the browser per step; here the whole list on St. Jasper's in well under a few seconds.
      expect(ms).toBeLessThan(20000);
    });
  }
});

describe('MapActions', () => {
  const blank = (): MapDocument => newMapDocument('Steps', new Date(0));
  const onGround = (t: TerrainData = newTerrain(64, 2)): MapActions => new MapActions({ ...blank(), terrain: t });

  it('holds the Terrain tab’s sculpt brushes as MapMaker does: a stroke is one undo step at a steady rate', () => {
    const m = onGround();
    // Raise at full strength: 6 m a second at the centre. Held 0.7 s after the stroke's first 1/30 s: 22 frames of 20 cm.
    m.brush('raise', 0, 0, { radius: 10 });
    expect(terrainHeightAt(m.doc.terrain!, 0, 0)).toBeCloseTo(4.4, 5);
    expect(terrainHeightAt(m.doc.terrain!, 10, 0)).toBe(0);
    // Lower at half strength, held 1 s (a touch over, clear of the frame's edge): 31 frames of 10 cm down.
    m.brush('lower', 20, 20, { radius: 6, strength: 0.5, holdMs: 1010 });
    expect(terrainHeightAt(m.doc.terrain!, 20, 20)).toBeCloseTo(-3.1, 5);
    // The frames' length doesn't change how fast the ground moves (a slower machine sculpts the same hill).
    const slow = onGround();
    slow.brushFps = 15;
    slow.brush('raise', 0, 0, { radius: 10, holdMs: 1010 });
    const fast = onGround();
    fast.brush('raise', 0, 0, { radius: 10, holdMs: 1010 });
    expect(Math.abs(terrainHeightAt(slow.doc.terrain!, 0, 0)! - terrainHeightAt(fast.doc.terrain!, 0, 0)!)).toBeLessThan(0.25);
    // Flatten with no height typed levels to the ground where the stroke starts; a typed height from anywhere.
    const top = terrainHeightAt(m.doc.terrain!, 4, 0)!;
    expect(top).toBeGreaterThan(1);
    m.brush('flatten', 4, 0, { radius: 4, holdMs: 2000, falloff: 0 });
    expect(terrainHeightAt(m.doc.terrain!, 4, 0)).toBeCloseTo(top, 1);
    expect(terrainHeightAt(m.doc.terrain!, 2, 0)).toBeCloseTo(top, 1);
    // A Flatten held long enough reaches its height exactly (the stroke keeps the fractions rounding takes), level
    // right across with a hard Falloff, whatever the frame rate and Strength.
    for (const [fps, strength] of [[30, 1], [60, 0.5], [120, 0.25]] as const) {
      const pad = onGround(m.doc.terrain!);
      pad.brushFps = fps;
      pad.brush('flatten', 4, 0, { y: 2.5, radius: 6, holdMs: 20000, strength, falloff: 0 });
      for (const [x, z] of [[4, 0], [8, 0], [0, 0], [4, 4]] as const) expect(terrainHeightAt(pad.doc.terrain!, x, z)).toBe(2.5);
    }
    // The Flatten action is that brush with its height typed.
    const a = onGround(m.doc.terrain!);
    const b = onGround(m.doc.terrain!);
    a.flatten(-10, -10, 2, 6, 700);
    b.brush('flatten', -10, -10, { y: 2, radius: 6, holdMs: 700 });
    expect(a.doc.terrain!.heights).toEqual(b.doc.terrain!.heights);
    expect(terrainHeightAt(a.doc.terrain!, -10, -10)).toBeCloseTo(2, 1);
    // Smooth takes a bump down; roughen makes the same bumps for the same seed, others for another.
    const bump = terrainHeightAt(m.doc.terrain!, 0, 0)!;
    m.brush('smooth', 0, 0, { radius: 12, holdMs: 1500 });
    expect(terrainHeightAt(m.doc.terrain!, 0, 0)!).toBeLessThan(bump);
    const rough = (seed: number) => {
      const r = onGround();
      r.brush('roughen', 0, 0, { radius: 10, seed });
      return r.doc.terrain!.heights;
    };
    expect(rough(7)).toEqual(rough(7));
    expect(rough(7)).not.toEqual(rough(8));
    expect(rough(7).some((h) => h !== 0)).toBe(true);
    // Falloff: hard is a mesa, level right across (soft is MapMaker's own bump).
    const mesa = onGround();
    mesa.brush('raise', 0, 0, { radius: 10, falloff: 0 });
    for (const [x, z] of [[0, 0], [8, 0], [6, 6]] as const) expect(terrainHeightAt(mesa.doc.terrain!, x, z)).toBeCloseTo(4.4, 5);
    expect(terrainHeightAt(mesa.doc.terrain!, 12, 0)).toBe(0);
    // The brush's size stays inside the slider's 2 to 40 m.
    const wide = onGround();
    wide.brush('raise', 0, 0, { radius: 900, falloff: 0, holdMs: 0 });
    expect(wide.doc.terrain!.heights).toEqual(applyBrush(newTerrain(64, 2), { brush: 'raise', x: 0, z: 0, radius: 40, strength: 0.2, falloff: 0 }).heights);
    // Each stroke is one step in the history, named as MapMaker's undo names it; a stroke that changes nothing is none.
    expect(m.history).toEqual(['Terrain raise', 'Terrain lower', 'Terrain flatten', 'Terrain smooth']);
    const still = onGround();
    still.brush('smooth', 0, 0);
    still.brush('lower', 500, 500);
    expect(still.history).toEqual([]);
    // No terrain: refused, as the Terrain tab has no brushes then.
    expect(() => new MapActions(blank()).brush('raise', 0, 0)).toThrow('the map has no terrain');
    expect(() => m.brush('dig' as never, 0, 0)).toThrow('no terrain brush dig');
  });

  it('paints the ground and lays plants as the Terrain tab does', () => {
    const m = onGround();
    m.brush('paint', 0, 0, { radius: 6, ground: 'core.pbr_forest' });
    const t = m.doc.terrain!;
    expect(t.grounds).toEqual(['core.pbr_forest']);
    const painted = t.materials.filter((v) => v === 1).length;
    expect(painted).toBeGreaterThan(20);
    // Held however long, a ground is laid once: the same cells as one application of the brush.
    expect(t.materials).toEqual(applyBrush(newTerrain(64, 2), { brush: 'paint', x: 0, z: 0, radius: 6, strength: 1, ground: 'core.pbr_forest' }).materials);
    // Back to the base (Shift+drag, or the Base chip): the cells follow the Ground theme again.
    m.brush('paint', 0, 0, { radius: 3, ground: null });
    const left = m.doc.terrain!.materials.filter((v) => v === 1).length;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThan(painted);
    // Plants: the first stroke turns the automatic cover into a painted layer.
    expect(t.foliage).toEqual([]);
    m.brush('foliage', 10, 10, { radius: 4, level: 4 });
    expect(m.doc.terrain!.foliage.filter((l) => l === 4).length).toBeGreaterThan(8);
    m.brush('foliage', 10, 10, { radius: 2 });
    expect(m.doc.terrain!.foliage.filter((l) => l === 3).length).toBeGreaterThan(0);
    expect(m.history).toEqual(['Paint Forest Floor', 'Ground back to the base', 'Plants: Overgrown', 'Plants: Lush']);
    // Refusals, with MapMaker's reasons: a ground must be named, must be a ground, and must have room.
    expect(() => m.brush('paint', 0, 0)).toThrow('Ground paint needs its ground');
    expect(() => m.brush('paint', 0, 0, { ground: 'core.no_such_ground' })).toThrow('core.no_such_ground is not a ground material');
    let full = newTerrain(64, 2);
    GROUND_MATERIALS.slice(0, 16).forEach((g, i) => (full = applyBrush(full, { brush: 'paint', x: -28 + (i % 4) * 16, z: -28 + Math.floor(i / 4) * 16, radius: 3, strength: 1, ground: g })));
    expect(full.grounds).toHaveLength(16);
    const crowded = onGround(full);
    expect(() => crowded.brush('paint', 0, 0, { ground: GROUND_MATERIALS[16]! })).toThrow('This terrain already uses 16 grounds: no room for');
    // A ground it already uses still paints, and the base always does.
    crowded.brush('paint', 0, 0, { ground: GROUND_MATERIALS[3]! });
    crowded.brush('paint', 0, 0, { ground: null });
    expect(crowded.history).toHaveLength(2);
  });

  it('runs the Terrain brushes from a step list', () => {
    const m = onGround();
    const log = m.runSteps([
      { op: 'raise', points: [[0, 0], [20, 0]], radius: 8 },
      { op: 'lower', points: [[-20, -20]], radius: 6, strength: 0.5, hold: 1010 },
      { op: 'smooth', points: [[0, 0]], radius: 10 },
      { op: 'roughen', points: [[20, 20]], radius: 6, seed: 3 },
      { op: 'raise', points: [[-20, 20]], radius: 6, falloff: 0 },
      { op: 'groundpaint', ground: 'core.pbr_forest', points: [[0, 0], [20, 0]], radius: 4 },
      { op: 'groundpaint', ground: 'base', points: [[20, 0]], radius: 4 },
      { op: 'plants', level: 'Lush', points: [[0, 0]], radius: 4 },
      { op: 'plants', level: 0, points: [[20, 0]], radius: 4 },
    ]);
    expect(log.map((l) => l.note)).toEqual(['raise at 2 spots', 'lower at 1 spot', 'smooth at 1 spot', 'roughen at 1 spot', 'raise at 1 spot', 'painted 2 spots Forest Floor', 'painted 1 spot the base (Grass)', 'plants at 1 spot: Lush', 'plants at 1 spot: Bare']);
    const t = m.doc.terrain!;
    expect(terrainHeightAt(t, 20, 0)).toBeCloseTo(4.4, 5);
    expect(terrainHeightAt(t, -20, -20)).toBeCloseTo(-3.1, 5);
    expect(terrainHeightAt(t, -16, 20)).toBeCloseTo(4.4, 5);
    expect(t.grounds).toEqual(['core.pbr_forest']);
    expect(t.foliage.filter((l) => l === 3).length).toBeGreaterThan(8);
    expect(t.foliage.filter((l) => l === 0).length).toBeGreaterThan(8);
    // One undo step a point.
    expect(m.history).toHaveLength(11);
    expect(() => m.step({ op: 'groundpaint', points: [[0, 0]] })).toThrow('the step needs `ground`');
    expect(() => m.step({ op: 'plants', level: 9, points: [[0, 0]] })).toThrow('no plant cover 9');
    expect(() => m.step({ op: 'plants', points: [[0, 0]] })).toThrow('the step needs `level`');
    expect(() => m.step({ op: 'raise' })).toThrow('the step needs `points`');
  });

  it('finds a set piece by its piece and anchor cell, a thing by its model near a point', () => {
    const m = new MapActions(blank());
    const id = m.placeSetPiece('setpiece.chapel_aisle', 3, 4, 0);
    expect(m.find({ piece: 'setpiece.chapel_aisle', at: [3, 4, 0] })).toBe(id);
    expect(m.find({ piece: 'setpiece.chapel_aisle', x: 3, y: 4, z: 0 })).toBe(id);
    expect(m.find({ piece: 'setpiece.chapel_aisle', at: [3, 5, 0] })).toBeNull();
    const prop = m.placeProp('kit.monument.chain_posts', 60, 60);
    expect(m.find({ model: 'kit.monument.chain_posts', near: [60.2, 60.1] })).toBe(prop);
    expect(m.find({ model: 'kit.monument.chain_posts', near: [70, 60] })).toBeNull();
  });

  it('refuses what MapMaker refuses, with its reason, and names an unknown op', () => {
    const m = new MapActions(blank());
    m.placeSetPiece('setpiece.chapel_aisle', 10, 10, 0);
    expect(() => m.placeSetPiece('setpiece.chapel_aisle', 10, 10, 0)).toThrow(/overlaps/);
    expect(() => m.step({ op: 'explode' })).toThrow(/unknown step op "explode"/);
    expect(() => m.step({ op: 'option', find: { piece: 'setpiece.chapel_aisle', at: [9, 9, 0] }, name: 'form', value: 'enclosed' })).toThrow(/nothing matches/);
  });

  it('sets an option as the inspector does: the first choice is the default, left unset', () => {
    const m = new MapActions(blank());
    const id = m.placeSetPiece('setpiece.chapel_aisle', 10, 10, 0);
    m.setOption(id, 'form', 'enclosed');
    expect(m.doc.setPieces![0]!.overrides?.options).toEqual({ form: 'enclosed' });
    const first = m.placeLib.pieces.get('setpiece.chapel_aisle')!.options!.find((o) => o.name === 'form')!.choices[0]!.value;
    m.setOption(id, 'form', first);
    expect(m.doc.setPieces![0]!.overrides).toBeUndefined();
    expect(() => m.setOption(id, 'form', 'nope')).toThrow(/no choice/);
  });

  it('builds with the Build tool’s parts and places a tile preset as parts', () => {
    const m = new MapActions(blank());
    m.step({ op: 'room', rect: [21, 21, 22, 22] });
    m.step({ op: 'opening', edge: [21, 21, 'S'], style: 'door' });
    m.step({ op: 'stair', bay: [22, 22] });
    const b = m.doc.setPieceDefs!.find((d) => d.building)!.building!;
    expect(b.storeys[0]!.bays.length).toBe(4);
    expect(Object.values(b.storeys[0]!.edges ?? {})).toContain('door');
    expect(b.storeys[0]!.stairs?.length).toBe(1);
    // (MapMaker 2c) the door's options, as the wall's card sets them: its id in play comes back.
    expect(m.step({ op: 'door', edge: [21, 21, 'S'], kind: 'oak', opens: 'press' })).toMatch(/^door sp_.+_d1$/);
    expect(Object.values(m.doc.setPieceDefs!.find((d) => d.building)!.building!.storeys[0]!.edges ?? {})).toContainEqual({ style: 'door', door: { kind: 'oak', press: true, ref: 1 } });
    const before = m.doc.classicStructure.tiles.length;
    m.step({ op: 'preset', tile: 'core.corner', x: 4, y: -6 });
    expect(m.doc.classicStructure.tiles.length).toBe(before);
    expect(m.doc.setPieces!.length).toBe(2);
  });

  it('sets map properties picked by their field (Ambience, Indoors)', () => {
    const m = new MapActions(blank());
    m.step({ op: 'select', id: 'ed-ambience', value: 'campus' });
    m.step({ op: 'select', id: 'ed-ambience-indoor', value: 'hall' });
    expect([m.doc.ambience, m.doc.indoorAmbience]).toEqual(['campus', 'hall']);
  });

  it('exports as MapMaker does: the file opens again as the same map', () => {
    const m = new MapActions(blank());
    m.placeSetPiece('setpiece.chapel_aisle', 10, 10, 0);
    const again = open(m.exportJson(new Date(0)));
    expect(again.setPieces).toEqual(m.doc.setPieces);
  });
});

describe('tile presets', () => {
  it('cover the plain tiles only: not the rooms with options, nor the Platform', () => {
    const ids = presetTiles().map((d) => d.id);
    expect(ids).toEqual(expect.arrayContaining(['core.corner', 'core.junction_t', 'core.corridor_clear']));
    expect(ids).not.toContain('core.room');
    expect(ids).not.toContain('core.platform');
    expect(isCoveredTile(coreCatalog.get('core.yard'))).toBe(false);
  });
});
