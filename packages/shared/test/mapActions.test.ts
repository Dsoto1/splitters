/**
 * MapMaker's actions without the browser (editor/mapActions.ts): each step list run headless makes the map the browser
 * made when it was replayed through the real MapMaker (the commits that applied them: tools/maps/step-fixtures.ts
 * wrote the map before and what the browser's run changed), and the actions behave as MapMaker's buttons do.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { applyBrush, buildMapGeometry, builtInSetPieces, placePropGroupCommand, propGroupFromSelection, SetPieceDefinition, cellGround, coreCatalog, ENTITY_ROWS, GROUND_MATERIALS, isCoveredTile, LEGACY_PACK_PROPS, LEGACY_PACK_TILES, loadMap, MapActions, MapPath, newMapDocument, newTerrain, OPENING_STYLES, serializeMap, pathGeometry, presetTiles, terrainHeightAt, type MapDocument, type MapStep, type TerrainData } from '../src/index.ts';
import { vehicleGuides } from '../src/bots/guides.ts';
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

  it('changes the Ground theme as Map settings does: the unpainted ground follows, or keeps its look as paint', () => {
    const m = onGround();
    m.step({ op: 'groundpaint', ground: 'core.pbr_forest', points: [[0, 0]], radius: 4 });
    const grounds = () => m.doc.terrain!.materials.map((_, i) => cellGround(m.doc.terrain!, i));
    const before = grounds();
    expect(m.step({ op: 'groundtheme', value: 'ground.lawn' })).toBe('Ground theme ground.lawn');
    expect(grounds()).toEqual(before.map((g) => (g === 'core.pbr_grass' ? 'core.mown_lawn' : g)));
    const lawn = grounds();
    m.step({ op: 'groundtheme', value: 'ground.desert', keep: true });
    expect([m.doc.terrain!.groundTheme, grounds()]).toEqual(['ground.desert', lawn]);
    expect(m.history.slice(-2)).toEqual(['Change Ground theme', 'Change Ground theme']);
    expect(() => m.step({ op: 'groundtheme', value: 'ground.golf' })).toThrow('no Ground theme "ground.golf" (ground.meadow, ');
    const bare = new MapActions(blank());
    bare.doc.terrain = null;
    expect(() => bare.step({ op: 'groundtheme', value: 'ground.lawn' })).toThrow('the map has no terrain');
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
    // (In MapMaker's own sentence, refusalWords: not "Can't no wall: …".)
    expect(() => m.wall([{ bay: [3, 3], side: 'N' }], 0, 'none')).toThrow(/^No wall: nothing changed\. \S/);
    expect(() => m.step({ op: 'explode' })).toThrow(/unknown step op "explode"/);
    expect(() => m.step({ op: 'option', find: { piece: 'setpiece.chapel_aisle', at: [9, 9, 0] }, name: 'form', value: 'enclosed' })).toThrow(/nothing matches/);
  });

  it('puts down no new piece of the two old asset packs; one the map has can still be moved, turned and scaled', () => {
    const m = new MapActions(blank());
    for (const id of LEGACY_PACK_PROPS) expect(() => m.placeProp(id, 60, 60), id).toThrow(/old asset pack/);
    expect(() => m.step({ op: 'place', pick: 'prop:prop.hm_oven', x: 60, z: 60 })).toThrow('Oven (prop.hm_oven) comes from an old asset pack we no longer build with: take a piece of ours (maps that have one keep it)');
    expect(m.history).toEqual([]);
    const map = blank();
    const had = new MapActions({ ...map, entities: [...map.entities, { id: 'oven', kind: 'prop', model: 'prop.hm_oven', position: [60, 0, 60], yaw: 0, scale: 1, solid: true, tint: null }] });
    had.step({ op: 'move', id: 'oven', to: [62, null, 61], facing: 90, fields: { Scale: 1.5 } });
    expect(had.doc.entities.find((e) => e.id === 'oven')).toMatchObject({ model: 'prop.hm_oven', position: [62, 0, 61], scale: 1.5 });
  });

  it('nor a tile drawn with a model of theirs; the streets of ours go down as before', () => {
    const m = new MapActions(blank());
    for (const id of LEGACY_PACK_TILES) expect(() => m.placeTile(id, 8, 8), id).toThrow(/old asset pack/);
    expect(() => m.step({ op: 'tile', tile: 'city.street', x: 8, y: 8 })).toThrow('City Street (city.street) comes from an old asset pack we no longer build with: take a piece of ours (maps that have one keep it)');
    expect(m.history).toEqual([]);
    m.step({ op: 'tile', tile: 'core.street', x: 8, y: 8 });
    expect(m.doc.classicStructure.tiles.map((t) => t.tile)).toEqual(['core.room', 'core.street']);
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
    expect(Object.values(b.storeys[0]!.edges ?? {})).toContainEqual({ style: 'door', door: { press: true } });
    expect(b.storeys[0]!.stairs?.length).toBe(1);
    // (MapMaker 2c) the door's options, as the wall's card sets them: its id in play comes back.
    expect(m.step({ op: 'door', edge: [21, 21, 'S'], kind: 'oak', opens: 'press' })).toMatch(/^door sp_.+_d1$/);
    expect(Object.values(m.doc.setPieceDefs!.find((d) => d.building)!.building!.storeys[0]!.edges ?? {})).toContainEqual({ style: 'door', door: { kind: 'oak', press: true, ref: 1 } });
    const before = m.doc.classicStructure.tiles.length;
    m.step({ op: 'preset', tile: 'core.corner', x: 4, y: -6 });
    expect(m.doc.classicStructure.tiles.length).toBe(before);
    expect(m.doc.setPieces!.length).toBe(2);
  });

  describe('a building’s card: its name, its style and materials, its height, how the ground meets it', () => {
    const find = { piece: 'local.building_1', at: [10, 10, 0] as const };
    /** A blank map with ground and one room of two by two bays on it: the building `find` names. */
    const built = (): MapActions => {
      const m = onGround();
      m.step({ op: 'room', rect: [21, 21, 22, 22] });
      return m;
    };
    const card = (doc: MapDocument) => {
      const def = doc.setPieceDefs!.find((d) => d.id === find.piece)!;
      const p = doc.setPieces!.find((q) => q.piece === find.piece)!;
      return { name: def.displayName, building: def.building, height: p.z * 4 + (p.lift ?? 0), seat: p.seat, ground: p.ground };
    };
    const inLists = (file: string) => JSON.parse(readFileSync(join(FIX, file), 'utf8')) as { steps: MapStep[]; expect: ReturnType<typeof card>; cases: { name: string; steps?: MapStep[]; step: MapStep; refusal: string }[] };

    it('a clean list: each step does it, and the map saved and opened again holds the same', () => {
      const { steps, expect: want } = inLists('building-card.json');
      const m = onGround();
      m.runSteps(steps);
      expect(card(m.doc)).toMatchObject(want);
      const now = new Date(1);
      const saved = m.exportJson(now);
      const again = open(saved);
      expect(card(again)).toEqual(card(m.doc));
      expect(JSON.parse(new MapActions(again).exportJson(now))).toEqual(JSON.parse(saved));
    });

    it('snapped, it sits on the ground under it and goes with it; at a height of its own it stays', () => {
      const m = onGround(newTerrain(64, 2, [84, 84]));
      // (Two bays by two, 80 to 88 either way, on the foot of a hill.)
      m.step({ op: 'raise', points: [[84, 100]], radius: 26, hold: 700, strength: 0.6 });
      m.step({ op: 'room', rect: [21, 21, 22, 22] });
      const ground = () => [[80, 80], [88, 80], [80, 88], [88, 88]].map(([x, z]) => terrainHeightAt(m.doc.terrain!, x!, z!)!);
      const mean = () => ground().reduce((a, b) => a + b) / 4;
      const height = () => card(m.doc).height;
      expect(height()).toBe(0);
      m.step({ op: 'seat', find, at: 'average' });
      expect(Math.abs(height() - mean())).toBeLessThan(0.03);
      m.step({ op: 'seat', find, at: 'lowest' });
      expect(Math.abs(height() - Math.min(...ground()))).toBeLessThan(0.03);
      expect(mean() - height()).toBeGreaterThan(0.4);
      // The hill grows: the building rises with its ground.
      const was = height();
      m.step({ op: 'raise', points: [[84, 84]], radius: 20, hold: 700, strength: 0.6 });
      expect(height()).toBeGreaterThan(was + 1);
      expect(Math.abs(height() - Math.min(...ground()))).toBeLessThan(0.03);
      m.step({ op: 'seat', find, at: 'free' });
      const own = height();
      m.step({ op: 'raise', points: [[84, 84]], radius: 20, hold: 700, strength: 0.6 });
      expect(height()).toBe(own);
    });

    it('`unique` cuts one linked copy loose: the steps after it change that one alone; the only copy has nothing to be cut from', () => {
      const m = onGround();
      m.step({ op: 'room', rect: [21, 21, 22, 22] });
      const only = JSON.stringify(m.doc);
      expect(() => m.step({ op: 'unique', find })).toThrow(/^Can't make unique: it is the only copy of /);
      expect(JSON.stringify(m.doc)).toBe(only);
      const p = m.doc.setPieces!.find((q) => q.piece === find.piece)!;
      const two = new MapActions({ ...m.doc, setPieces: [...m.doc.setPieces!, { ...p, id: 'secondcopy', x: p.x + 6 }] });
      const name = two.doc.setPieceDefs!.find((d) => d.id === find.piece)!.displayName;
      expect(two.step({ op: 'unique', id: 'secondcopy' })).toBe(`secondcopy: ${name} 2 (${two.doc.setPieces!.find((q) => q.id === 'secondcopy')!.piece})`);
      const was = two.doc.setPieceDefs!.find((d) => d.id === find.piece);
      two.step({ op: 'dress', id: 'secondcopy', dress: { style: 'gothic' } });
      expect(two.doc.setPieceDefs!.find((d) => d.id === find.piece)).toBe(was);
      expect(two.doc.setPieceDefs!.find((d) => d.displayName === `${name} 2`)!.building!.style).toBe('gothic');
      expect(() => two.step({ op: 'unique', find: { model: 'prop.none', near: [0, 0] } })).toThrow();
    });

    it('`propgroup` puts a prop group down as its card does, `group` and `ungroup` keep things together and let them go', () => {
      const group = SetPieceDefinition.parse({
        id: 'setpiece.test_row',
        displayName: 'Sink row',
        family: 'groups',
        category: 'Washroom',
        footprint: { cells: [[0, 0]], levels: [0, 0] },
        parts: [-0.6, 0.6].map((x) => ({ kind: 'prop', model: 'kit.cabinet.sink_mirror', position: [x, 0, 0], yaw: 0 })),
      });
      const library = { ...builtInSetPieces(), pieces: new Map([...builtInSetPieces().pieces, [group.id, group]]) };
      const m = new MapActions(newMapDocument('Room', new Date(0)), { library });
      expect(m.step({ op: 'propgroup', piece: group.id, at: [1, 3.2] })).toMatch(/^placed Sink row \(2 things\) at 1, 0, 3\.\d+ against the north wall$/);
      const [row] = m.doc.groups!;
      expect(row).toMatchObject({ name: 'Sink row' });
      expect(row!.members).toHaveLength(2);
      expect(m.history).toEqual(['Place Sink row']);
      expect(m.step({ op: 'propgroup', piece: group.id, at: [3, -3], turns: 1 })).toMatch(/in the south-east corner$/);
      expect(m.step({ op: 'propgroup', piece: group.id, at: [-2.11, -3.2], free: true })).toBe('placed Sink row (2 things) at -2.11, 0, -3.2');
      expect(() => m.step({ op: 'propgroup', piece: 'setpiece.nobody', at: [0, 0] })).toThrow('no prop group setpiece.nobody');
      expect(() => m.step({ op: 'propgroup', piece: 'setpiece.dorm_bay', at: [0, 0] })).toThrow(/Dorm Bay is a set piece/);
      expect(() => m.step({ op: 'propgroup', piece: group.id })).toThrow('needs `at`');
      expect(() => m.step({ op: 'piece', piece: group.id, x: 5, y: 5, rot: 0 })).toThrow(/Sink row is a prop group/);

      expect(m.step({ op: 'ungroup', id: row!.members[1]! })).toBe('1 group let go');
      expect(m.doc.groups).toHaveLength(2);
      expect(m.doc.entities.some((e) => e.id === row!.members[1])).toBe(true);
      expect(m.step({ op: 'group', ids: [...row!.members], name: 'By the window' })).toBe('grouped 2 as By the window');
      expect(m.doc.groups!.at(-1)).toMatchObject({ name: 'By the window', members: row!.members });
      expect(() => m.step({ op: 'group', ids: [row!.members[0]!, 'nobody'] })).toThrow('nothing to group: nobody');
      expect(() => m.step({ op: 'ungroup', id: m.doc.entities.find((e) => e.kind === 'spawn')!.id })).toThrow(/nothing selected is in a group/);
    });

    it('a prop group brings no piece of the old asset packs back', () => {
      const old = LEGACY_PACK_PROPS[0]!;
      const parts = [0, 1].map((x) => ({ kind: 'prop' as const, model: old, position: [x, 0, 0] as [number, number, number], yaw: 0 }));
      const def = SetPieceDefinition.parse({ id: 'local.old_things', displayName: 'Old things', family: 'groups', category: 'x', footprint: { cells: [[0, 0]], levels: [0, 0] }, parts });
      expect(placePropGroupCommand(newMapDocument('Room', new Date(0)), def, { position: [0, 0, 0], yaw: 0 })).toEqual({ error: expect.stringMatching(/old asset pack/) });
      const doc = newMapDocument('Room', new Date(0));
      const with2 = { ...doc, entities: [...doc.entities, ...['old1', 'old2'].map((id, x) => ({ id, kind: 'prop' as const, model: old, position: [x, 0, 0] as [number, number, number], yaw: 0, scale: 1, solid: true, tint: null }))] };
      expect(propGroupFromSelection(with2, { tiles: [], entities: ['old1', 'old2'] }, { displayName: 'Old things' })).toEqual({ error: expect.stringMatching(/old asset pack/) });
    });

    it('`repeat` makes a wall’s opening again along it, and copies what is named one way: as many as fit, and what is in the way', () => {
      const m = onGround();
      m.step({ op: 'room', rect: [22, 21, 27, 22] });
      m.step({ op: 'opening', edge: [22, 21, 'S'], style: 'window' });
      m.step({ op: 'opening', edge: [24, 21, 'S'], style: 'door' });
      expect(m.step({ op: 'repeat', edge: [22, 21, 'S'], how: 'every' })).toBe('4 more, 1 kept');
      expect(m.step({ op: 'repeat', edge: [22, 21, 'S'], how: 'opposite' })).toBe('5 more');
      expect(Object.values(m.doc.setPieceDefs![0]!.building!.storeys[0]!.edges!).filter((e) => e === 'window')).toHaveLength(10);
      expect(() => m.step({ op: 'repeat', edge: [22, 21, 'S'], how: 'every' })).toThrow("Can't repeat: no bay of this wall is free for it");
      expect(() => m.step({ op: 'repeat', edge: [22, 21, 'S'], how: 'above' })).toThrow("Can't repeat: no storey above has plain wall for it");
      expect(() => m.step({ op: 'repeat', edge: [22, 21, 'S'], how: 'below' })).toThrow('repeat has no "below" (every, second, opposite, above)');
      expect(() => m.step({ op: 'repeat', edge: [22, 21, 'S'] })).toThrow('needs `how`');

      const house = m.doc.setPieces![0]!;
      expect(m.step({ op: 'repeat', id: house.id, side: 'E', times: 2 })).toBe('2 more to the east');
      expect(m.doc.setPieces!.map((p) => [p.piece, p.x - house.x])).toEqual([0, 3, 6].map((x) => [house.piece, x]));
      m.step({ op: 'delete', id: m.doc.setPieces![1]!.id });
      expect(m.step({ op: 'repeat', find: { piece: house.piece, at: [house.x, house.y] }, side: 'E', times: 5 })).toMatch(/^1 more to the east, then no room: its footprint overlaps /);
      expect(() => m.step({ op: 'repeat', id: house.id, side: 'E', times: 1 })).toThrow(/^Can't repeat: there is no room for one more: /);
      expect(() => m.step({ op: 'repeat', id: house.id, side: 'up', times: 1 })).toThrow('repeat goes N, E, S or W, not "up"');
      expect(() => m.step({ op: 'repeat', id: 'nobody', side: 'E', times: 1 })).toThrow('nothing to repeat: nobody');
      expect(() => m.step({ op: 'repeat', id: house.id, side: 'E' })).toThrow('needs `times`');
    });

    it('`seat` gives a piece without a tile a height too, and says why it can\'t snap one or lift one with rooms', () => {
      const m = onGround();
      const put = (piece: string, x: number) => {
        m.step({ op: 'piece', piece, x, y: 3, z: 0 });
        return { piece, at: [x, 3, 0] as const };
      };
      const porch = put('setpiece.porch', 3);
      const bay = put('setpiece.dorm_bay', 6);
      expect(m.step({ op: 'seat', find: porch, at: 'free', y: -1.1 })).toContain('free at -1.1 m');
      const before = JSON.stringify(m.doc);
      expect(() => m.step({ op: 'seat', find: { piece: 'setpiece.porch', at: [3, 3, -1] }, at: 'average' })).toThrow('Only a building snaps to the ground: give it a height');
      expect(() => m.step({ op: 'seat', find: bay, at: 'free', y: 1 })).toThrow('Not a building');
      expect(JSON.stringify(m.doc)).toBe(before);
    });

    for (const c of inLists('building-card-refused.json').cases) {
      it(`refused, the map untouched: ${c.name}`, () => {
        const m = built();
        for (const s of c.steps ?? []) m.step(s);
        const before = JSON.stringify(m.doc);
        expect(() => m.step(c.step)).toThrow(c.refusal);
        expect(JSON.stringify(m.doc)).toBe(before);
      });
    }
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

describe('MapActions: a surface, a light, a block, a path, the hour', () => {
  const blank = (): MapDocument => newMapDocument('Steps', new Date(0));
  type BlockThing = Extract<MapDocument['entities'][number], { kind: 'block' }>;
  type LightThing = Extract<MapDocument['entities'][number], { kind: 'light' }>;
  const thing = <T>(m: MapActions, id: string): T => m.doc.entities.find((e) => e.id === id) as T;

  describe('paint', () => {
    /** A bunker: its part 0 is a room, part 2 the pillar in its middle. */
    const bunker = (): { m: MapActions; id: string; look: (part: number) => unknown } => {
      const m = new MapActions(blank());
      const id = m.placeSetPiece('setpiece.bunker', 6, 6, 0);
      const look = (part: number): unknown => {
        const v = m.viewDoc();
        const own = `sp_${id}_${part}`;
        const tile = v.classicStructure.tiles.find((t) => t.id === own);
        return tile ? tile.surfaces?.walls?.material : thing<BlockThing>({ doc: v } as MapActions, own)?.material;
      };
      return { m, id, look };
    };
    /** A click on the middle of a wall of the bunker's room, from a metre in front of it. */
    const wallClick = (m: MapActions, id: string): { from: [number, number, number]; at: [number, number, number] } => {
      const walls = buildMapGeometry(m.viewDoc(), coreCatalog).filter((b) => b.sourceId === `sp_${id}_0` && b.kind === 'wall' && b.max[1] - b.min[1] > 1.5);
      const w = walls.find((b) => b.max[0] - b.min[0] > b.max[2] - b.min[2])!;
      const mid = [(w.min[0] + w.max[0]) / 2, (w.min[1] + w.max[1]) / 2, 0] as const;
      return { from: [mid[0], mid[1], w.max[2] + 1], at: [mid[0], mid[1], w.max[2]] };
    };

    it('paints one part of a set piece, or its role across the piece, and takes the paint off again', () => {
      const { m, id, look } = bunker();
      const was = [look(0), look(2)];
      expect(m.step({ op: 'paint', id, part: 0, surface: 'walls', material: 'core.red_brick', scope: 'part' })).toMatch(/^Paint walls \(part of .+\): core\.red_brick/);
      expect(look(0)).toBe('core.red_brick');
      expect(look(2)).toBe(was[1]);
      m.step({ op: 'paint', find: { piece: 'setpiece.bunker', at: [6, 6, 0] }, part: 0, surface: 'walls', material: null, scope: 'part' });
      expect([look(0), look(2)]).toEqual(was);
      expect(m.doc.setPieces![0]!.overrides).toBeUndefined();
      // The pillar and the room's walls share the role `stone`: across the piece, both change.
      m.step({ op: 'paint', id, part: 0, surface: 'walls', material: 'core.red_brick', tint: '#aa8877', scope: 'piece' });
      expect([look(0), look(2)]).toEqual(['core.red_brick', 'core.red_brick']);
      // A block part has one surface: it needs no name.
      m.step({ op: 'paint', id, part: 2, material: 'core.oak_planks', scope: 'part' });
      expect([look(0), look(2)]).toEqual(['core.red_brick', 'core.oak_planks']);
    });

    it('paints what a click would: the surface a line from the eye meets, named so a list can say it without the click', () => {
      const { m, id, look } = bunker();
      const click = wallClick(m, id);
      const said = m.step({ op: 'probe', ...click });
      expect(said).toContain(`{"id":"${id}","part":0,"surface":"walls"}`);
      expect(m.history).toHaveLength(1);
      m.step({ op: 'paint', ...click, material: 'core.red_brick', scope: 'part' });
      const byClick = structuredClone(m.doc.setPieces);
      m.step({ op: 'paint', id, part: 0, surface: 'walls', material: null, scope: 'part' });
      m.step({ op: 'paint', id, part: 0, surface: 'walls', material: 'core.red_brick', scope: 'part' });
      expect(m.doc.setPieces).toEqual(byClick);
      expect(look(0)).toBe('core.red_brick');
      // The point is behind the wall: something stands before it.
      expect(() => m.step({ op: 'probe', from: click.from, at: [click.at[0], click.at[1], click.at[2] - 3] })).toThrow(/something 3 m before that point/);
      expect(() => m.step({ op: 'paint', from: [0, 50, 0], at: [0, 60, 0], material: 'core.red_brick' })).toThrow(/Can't paint: /);
    });

    it('paints a tile and a free block with MapMaker’s Apply to', () => {
      const m = new MapActions(blank());
      const a = m.placeTile('core.room', 2, 2);
      const b = m.placeTile('core.room', 5, 2);
      const block = m.placeObject('block:solid', 60, 60);
      const walls = (id: string) => m.doc.classicStructure.tiles.find((t) => t.id === id)!.surfaces?.walls?.material;
      m.step({ op: 'paint', id: a, surface: 'walls', material: 'core.red_brick' });
      expect([walls(a), walls(b)]).toEqual(['core.red_brick', undefined]);
      m.step({ op: 'paint', id: a, surface: 'walls', material: 'core.oak_planks', scope: 'sameType' });
      expect([walls(a), walls(b)]).toEqual(['core.oak_planks', 'core.oak_planks']);
      m.step({ op: 'paint', id: block, material: 'core.red_brick', tint: '#ffeedd' });
      expect(thing<BlockThing>(m, block)).toMatchObject({ material: 'core.red_brick', tint: '#ffeedd' });
      expect(m.step({ op: 'paint', id: block, material: 'core.red_brick', tint: '#ffeedd' })).toMatch(/nothing changed/);
    });

    it('refuses what Structure paint refuses, and says what a step leaves out', () => {
      const { m, id } = bunker();
      const undone = m.history.length;
      const paint = (o: object) => () => m.step({ op: 'paint', id, part: 0, surface: 'walls', material: 'core.red_brick', scope: 'part', ...o });
      expect(paint({ material: 'core.pbr_gravel' })).toThrow(/Can't paint: /);
      expect(paint({ scope: undefined })).toThrow(/needs `scope`/);
      expect(paint({ scope: 'level' })).toThrow(/`part` or across the `piece`/);
      expect(paint({ part: undefined })).toThrow('the step needs `part`');
      expect(paint({ part: 99 })).toThrow(/has no part 99 \(0 to 8\)/);
      expect(paint({ surface: 'windows' })).toThrow(/no surface windows/);
      expect(paint({ surface: undefined })).toThrow('the step needs `surface`');
      expect(paint({ material: undefined })).toThrow('the step needs `material`');
      m.showPart(id, 2, false);
      expect(paint({ part: 2, surface: undefined })).toThrow(/isn't shown/);
      const prop = m.placeProp('kit.monument.chain_posts', 90, 90);
      expect(() => m.step({ op: 'paint', id: prop, material: 'core.red_brick' })).toThrow(/its own model/);
      const pane = m.placeObject('block:solid', 80, 80);
      m.updateEntity(pane, 'Glass', { glass: 'clear' } as never);
      expect(() => m.step({ op: 'paint', id: pane, material: 'core.red_brick' })).toThrow(/glass stays glass/);
      expect(m.history).toHaveLength(undone + 4);
    });
  });

  describe('lights and blocks', () => {
    it('places a light from its card, then sets its rows as the inspector does, held to their ranges', () => {
      const m = new MapActions(blank());
      m.step({ op: 'level', value: 1 });
      const said = m.step({ op: 'place', pick: 'scenario:light:bulb', x: 10.3, z: 20.1, pos: [null, 7.25, null], facing: 90, fields: { Brightness: 9, Reach: 12, Colour: '#FFD9A0', 'Blinks per s': 0 }, selects: { Fixture: 'wall' } });
      const id = said.split(' ')[1]!;
      const e = thing<LightThing>(m, id);
      expect(e).toMatchObject({ kind: 'light', position: [10.5, 7.25, 20], intensity: 5, range: 12, color: '#ffd9a0', fixture: 'wall' });
      expect(e.yaw).toBeCloseTo(Math.PI / 2, 2);
      expect(e.blink).toBeUndefined();
      // Without `pos` it stands on the level being edited.
      const other = m.placeObject('light:ceiling', 30, 30);
      expect(thing<LightThing>(m, other).position).toEqual([30, m.doc.classicStructure.levelHeight, 30]);
      m.step({ op: 'set', id, selects: { Area: 'glow' }, fields: {} });
      m.step({ op: 'set', find: { kind: 'light', near: [10.5, 20] }, fields: { 'Area radius (m)': 3 } });
      expect(thing<LightThing>(m, id)).toMatchObject({ area: 'glow', areaSize: 3 });
    });

    it('places a block and resizes it, as thin as the map format has them', () => {
      const m = new MapActions(blank());
      const id = m.step({ op: 'place', pick: 'scenario:block:solid', x: 12, z: 12, fields: { 'Width (X)': 100, Thickness: 0.3, Depth: 0.01, Pitch: 60 }, selects: { Material: 'core.red_brick' } }).split(' ')[1]!;
      expect(thing<BlockThing>(m, id)).toMatchObject({ size: [64, 0.3, 0.05], material: 'core.red_brick' });
      expect(thing<BlockThing>(m, id).pitch).toBeCloseTo(Math.PI / 4, 5);
      // A partition of 6 cm, as the campus halls have them (glass went this thin before, a plain wall stopped at 20 cm).
      m.step({ op: 'set', id, fields: { Pitch: 0, Width: 4, Depth: 0.06 }, selects: { Material: '@solids' } });
      const e = thing<BlockThing>(m, id);
      expect([e.size, e.pitch, e.material, e.paint]).toEqual([[4, 0.3, 0.06], undefined, null, 'solids']);
      m.updateEntity(id, 'Glass', { glass: 'clear' } as never);
      m.step({ op: 'set', id, fields: { Depth: 0.01 } });
      expect(thing<BlockThing>(m, id).size[2]).toBe(0.05);
    });

    it('places a jump pad with its launch and push, held to their ranges', () => {
      const m = new MapActions(blank());
      const id = m.step({ op: 'place', pick: 'scenario:pad', pos: [12.3, 0.81, 7], facing: 90, fields: { 'Launch up (m/s)': 20, 'Push forward': 28.75 } }).split(' ')[1]!;
      const pad = m.doc.entities.find((e) => e.id === id);
      expect(pad).toMatchObject({ kind: 'pad', position: [12.3, 0.81, 7], power: 20, push: 28.75 });
      expect((pad as { yaw: number }).yaw).toBeCloseTo(Math.PI / 2, 3);
      m.step({ op: 'set', id, fields: { 'Launch up': 90, 'Push forward': -4 } });
      expect(m.doc.entities.find((e) => e.id === id)).toMatchObject({ power: 40, push: 0 });
    });

    it('refuses the other cards, a row the thing has not, and a value that is no choice', () => {
      const m = new MapActions(blank());
      expect(() => m.step({ op: 'place', pick: 'scenario:light:sun', x: 0, z: 0 })).toThrow('unknown object light:sun');
      expect(() => m.step({ op: 'place', pick: 'scenario:door:oak', x: 0, z: 0 })).toThrow(/no headless placing/);
      expect(() => m.step({ op: 'place', pick: 'scenario:light:bulb', x: 0 })).toThrow('the step needs `z`');
      expect(() => m.step({ op: 'level' })).toThrow('the step needs `value`');
      const id = m.placeObject('light:bulb', 10, 10);
      const set = (o: object) => () => m.step({ op: 'set', id, ...o });
      expect(set({ fields: { 'Width (X)': 2 } })).toThrow('field Width (X): no headless field');
      expect(set({ fields: { 'Area radius (m)': 2 } })).toThrow('no headless field');
      expect(set({ fields: { Brightness: 'bright' } })).toThrow('bright is not a number');
      expect(set({ fields: { Colour: 'red' } })).toThrow('is no colour');
      expect(set({ selects: { Fixture: 'neon' } })).toThrow(/no fixture neon/);
      expect(set({ selects: { Material: 'core.red_brick' } })).toThrow('is no block');
    });

    it('has one label per row, none the start of another (a list may shorten them)', () => {
      for (const rows of Object.values(ENTITY_ROWS)) {
        const labels = (rows as readonly { label: string }[]).map((r) => r.label.toLowerCase());
        for (const l of labels) expect(labels.filter((o) => o.startsWith(l.split(' ')[0]!)).length).toBeLessThanOrEqual(l.startsWith('area') ? 2 : 1);
      }
    });
  });

  describe('paths', () => {
    const PATH = { id: 'path_a', points: [[0, 0, 0], [20, 0, 0], [40, 0, 0]], uses: ['road'], style: 'brick', width: 3 };
    const withPath = (over: object = {}): MapActions => new MapActions({ ...blank(), paths: [MapPath.parse({ ...PATH, ...over }), MapPath.parse({ ...PATH, id: 'path_b', style: 'dirt', points: [[0, 0, 30], [40, 0, 30]] })] });
    const points = (m: MapActions, id = 'path_a') => m.doc.paths!.find((p) => p.id === id)!.points;

    it('draws a new path through points, each on the ground as shown', () => {
      const m = new MapActions({ ...withPath().doc, terrain: newTerrain(128, 2) });
      m.step({ op: 'raise', points: [[-30, 20]], radius: 8, hold: 1500 });
      const before = m.shownGround()!;
      const said = m.step({ op: 'path', style: 'cobble', width: 2, points: [[-30, 0], [-30, 20], [-20, 34.5]] });
      const p = m.doc.paths!.at(-1)!;
      expect(m.doc.paths!.slice(0, 2)).toEqual(withPath().doc.paths);
      expect(p).toEqual({ id: expect.stringMatching(/^path_\w{10}$/), points: [[-30, 0, 0], [-30, expect.any(Number), 20], [-20, expect.any(Number), 34.5]], closed: false, uses: ['road'], width: 2, style: 'cobble', lay: true });
      expect(p.points[1]![1]).toBeCloseTo(terrainHeightAt(before, -30, 20)!, 1);
      expect(p.points[1]![1]).toBeGreaterThan(0.5);
      expect(said).toBe(`${p.id}: cobble, 2 m wide, ${Math.round(pathGeometry(p).length * 100) / 100} m long, its start open, its end open`);
      // (As the tool's clicks: the first two make it, each one after is a step of its own.)
      expect(m.history).toEqual(['Terrain raise', 'Draw path', 'Add path point']);
      // A later step finds it by its style and place, and the pane's own width goes without saying.
      expect(m.step({ op: 'pathlength', find: { path: 'cobble', near: [-30, 10] }, length: 12 })).toContain(p.id);
      m.step({ op: 'path', style: 'dirt', points: [[-50, 0], [-50, 9]] });
      expect(m.doc.paths!.at(-1)).toMatchObject({ width: 3, style: 'dirt', points: [[-50, 0, 0], [-50, 0, 9]] });
    });

    it("`closed: true` joins a new path's ends as the pane's Join ends does: a round of soil under a tree", () => {
      const m = withPath();
      const ring = [[10, 60], [11.3, 60.9], [10.8, 62.5], [9.2, 62.5], [8.7, 60.9]] as [number, number][];
      const said = m.step({ op: 'path', style: 'dirt', width: 2.4, lay: false, closed: true, points: ring });
      const p = m.doc.paths!.at(-1)!;
      expect(p).toMatchObject({ closed: true, style: 'dirt', width: 2.4, lay: false });
      expect(p.points.map(([x, , z]) => [x, z])).toEqual(ring);
      expect(pathGeometry(p).length).toBeGreaterThan(8); // (once round, not four fifths of it)
      expect(said).toBe(`${p.id}: dirt, 2.4 m wide, ${Math.round(pathGeometry(p).length * 100) / 100} m round, its ends joined`);
      expect(m.history.at(-1)).toBe('Join path ends');
      const doc = m.doc;
      expect(() => m.step({ op: 'path', style: 'dirt', closed: true, points: [[0, 80], [9, 80]] })).toThrow('a loop needs 3 points or more');
      expect(() => m.step({ op: 'path', style: 'dirt', closed: 'yes', points: ring })).toThrow("a path's closed is true or false, not yes");
      expect(m.doc).toBe(doc);
    });

    it("draws each kind the Paths pane offers (`kind`): a route is the vehicles' guide line, not drawn and not laid; without one it is a road", () => {
      const m = withPath();
      const said = m.step({ op: 'path', kind: 'route', points: [[-30, 10], [-20, 14], [-5, 10]] });
      const route = m.doc.paths!.at(-1)!;
      expect(route).toEqual({ id: expect.stringMatching(/^route_\w{10}$/), points: [[-30, 0, 10], [-20, 0, 14], [-5, 0, 10]], closed: false, uses: ['route'], width: 3, style: 'dirt', lay: false });
      expect(said).toBe(`${route.id}: route, 3 m wide, ${Math.round(pathGeometry(route).length * 100) / 100} m long, its start open, its end open`);
      expect(vehicleGuides(m.doc.paths).map((g) => g.half)).toEqual([0]); // (path_a and path_b are walks of 3 m: too narrow for a car to follow)
      m.step({ op: 'path', kind: 'race', points: [[0, 60], [60, 60], [60, 100]] });
      const track = m.doc.paths!.at(-1)!;
      expect(track).toMatchObject({ uses: ['road', 'race'], closed: true, width: 12, style: 'asphalt', lay: true });
      m.step({ op: 'path', kind: 'river', width: 4, points: [[-60, -60], [-60, -90]] });
      expect(m.doc.paths!.at(-1)).toMatchObject({ uses: ['river'], width: 4, style: 'gravel' });
      const doc = m.doc;
      expect(() => m.step({ op: 'path', kind: 'race', points: [[0, 0], [9, 0]] })).toThrow(`the map has its track already (${track.id}): the Paths tool opens that one`);
      expect(() => m.step({ op: 'path', kind: 'canal', points: [[0, 0], [9, 0]] })).toThrow('no kind of path canal (road, race, route, river)');
      expect(m.doc).toBe(doc);
      m.step({ op: 'path', kind: 'road', points: [[-50, 0], [-50, 9]] });
      expect(m.doc.paths!.at(-1)).toMatchObject({ uses: ['road'], style: 'dirt', width: 3, lay: true });
    });

    it('draws a path without laying it into the ground (`lay: false`, the pane\'s box unticked): the ground stays as it is', () => {
      const m = new MapActions({ ...withPath().doc, terrain: newTerrain(128, 2) });
      m.step({ op: 'raise', points: [[-30, 20]], radius: 8, hold: 1500 });
      const before = m.shownGround()!;
      const points = [[-42, 20], [-30, 20], [-18, 20]];
      m.step({ op: 'path', style: 'dirt', width: 1.5, points, lay: false });
      expect(m.doc.paths!.at(-1)).toMatchObject({ uses: ['road'], style: 'dirt', width: 1.5, lay: false });
      expect(m.history).toEqual(['Terrain raise', 'Draw path', 'Add path point', 'Lay path on top']);
      expect(m.shownGround()!.heights).toEqual(before.heights);
      // Laid, the same path takes the top off the mound it crosses.
      m.step({ op: 'path', style: 'dirt', width: 1.5, points: points.map(([x, z]) => [x!, z! + 0.1]) });
      expect(terrainHeightAt(m.shownGround()!, -30, 20)!).toBeLessThan(terrainHeightAt(before, -30, 20)! - 0.05);
      expect(() => m.step({ op: 'path', style: 'dirt', points: [[-50, 0], [-50, 9]], lay: 'no' })).toThrow("a path's lay is true or false, not no");
    });

    it('draws a path to another one: its end stays where it is told, and the answer names the one it is joined to', () => {
      const m = withPath();
      // (40 cm short of the edge of path_b, 3 m wide, and 20 cm over it: both are drawn joined. A metre and a half off is a gap.)
      expect(m.step({ op: 'path', style: 'gravel', width: 2, points: [[10, 14], [10, 28.1]] })).toMatch(/its start open, its end joined to path_b$/);
      expect(m.step({ op: 'path', style: 'gravel', width: 2, points: [[20, 28.7], [20, 1.4]] })).toMatch(/its start joined to path_b, its end joined to path_a$/);
      expect(m.step({ op: 'path', style: 'gravel', width: 2, points: [[30, 14], [30, 27]] })).toMatch(/its start open, its end open$/);
      expect(m.doc.paths!.slice(2).map((p) => p.points)).toEqual([[[10, 0, 14], [10, 0, 28.1]], [[20, 0, 28.7], [20, 0, 1.4]], [[30, 0, 14], [30, 0, 27]]]);
    });

    it('refuses a path that no clicks draw, and leaves the map as it was', () => {
      const m = withPath();
      const doc = m.doc;
      const path = (o: object) => () => m.step({ op: 'path', style: 'brick', points: [[0, 50], [10, 50]], ...o });
      expect(path({ points: [[0, 50]] })).toThrow('a path needs 2 points or more');
      expect(path({ points: [[0, 50], [10, 50], [10.5, 50.5]] })).toThrow('the path has a point at 10.5, 50.5 already (its point 1): a click there takes hold of that one');
      expect(path({ style: 'marble' })).toThrow(/^no path style marble \(asphalt, .*, brick\)$/);
      expect(path({ width: 31 })).toThrow('a path is 0.5 to 30 m wide');
      expect(path({ width: 'wide' })).toThrow('a path is 0.5 to 30 m wide');
      expect(path({ points: undefined })).toThrow('the step needs `points`');
      expect(path({ style: undefined })).toThrow('the step needs `style`');
      expect(m.doc).toBe(doc);
      expect(m.history).toEqual([]);
    });

    it('bends a path at a point, by its number, its end or the place it is at', () => {
      const m = withPath();
      m.step({ op: 'pathmove', find: { path: 'brick', near: [30, 1] }, point: 1, to: [20, 6] });
      m.step({ op: 'pathmove', id: 'path_a', point: 'last', to: [44, 2] });
      m.step({ op: 'pathmove', find: { path: 'any', near: [1, 0] }, near: [1, 1], to: [-4, 0] });
      expect(points(m)).toEqual([[-4, 0, 0], [20, 0, 6], [44, 0, 2]]);
      expect(points(m, 'path_b')).toEqual([[0, 0, 30], [40, 0, 30]]);
      expect(m.history).toEqual(['Move path point', 'Move path point', 'Move path point']);
    });

    it('adds a point in the stretch it lies by, or lengthens the path to there, on the ground', () => {
      const m = new MapActions({ ...withPath().doc, terrain: newTerrain(128, 2) });
      m.step({ op: 'raise', points: [[30, 1]], radius: 8, hold: 1500 });
      const height = terrainHeightAt(m.shownGround()!, 30, 1.4)!;
      m.step({ op: 'pathadd', id: 'path_a', at: [30, 1.4] });
      expect(points(m).map((p) => [p[0], p[2]])).toEqual([[0, 0], [20, 0], [30, 1.4], [40, 0]]);
      expect(height).toBeGreaterThan(0.5);
      expect(points(m)[2]![1]).toBeCloseTo(height, 1);
      m.step({ op: 'pathadd', id: 'path_a', at: [50, 5], end: 'end' });
      m.step({ op: 'pathadd', id: 'path_a', at: [-6, 0], end: 'start' });
      expect(points(m).map((p) => p[0])).toEqual([-6, 0, 20, 30, 40, 50]);
      expect(() => m.step({ op: 'pathadd', id: 'path_a', at: [20, 25] })).toThrow(/doesn't pass near 20, 25/);
    });

    it('adds a point beside another path\'s point, never beside one of its own (a click there takes hold of it)', () => {
      const m = withPath();
      m.step({ op: 'pathadd', id: 'path_a', at: [40.5, 29.8], end: 'end' });
      expect(points(m).at(-1)).toEqual([40.5, 0, 29.8]);
      expect(points(m, 'path_b')).toEqual([[0, 0, 30], [40, 0, 30]]);
      expect(() => m.step({ op: 'pathadd', id: 'path_a', at: [20.6, 0.7] })).toThrow(/has a point there already \(its point 1, at 20, 0\): move that one with pathmove/);
      expect(points(m)).toHaveLength(4);
    });

    it('deletes a point, the path with its last two, and opens a loop of three', () => {
      const m = withPath({ closed: true, points: [[0, 0, 0], [20, 0, 0], [10, 0, 15]] });
      m.step({ op: 'pathdelete', id: 'path_a', point: 'last' });
      expect(m.doc.paths![0]).toMatchObject({ closed: false, points: [[0, 0, 0], [20, 0, 0]] });
      expect(m.step({ op: 'pathdelete', id: 'path_a', point: 0 })).toMatch(/removed/);
      expect(m.doc.paths!.map((p) => p.id)).toEqual(['path_b']);
      m.step({ op: 'pathdelete', id: 'path_b', point: 0 });
      expect(m.doc.paths).toBeUndefined();
    });

    it('sets a length as the Paths pane does, and refuses a point or path that is not there', () => {
      const m = withPath();
      expect(m.step({ op: 'pathlength', id: 'path_a', length: 25 })).toMatch(/^path_a: 25(\.0\d)? m long$/);
      expect(pathGeometry(m.doc.paths![0]!).length).toBeCloseTo(25, 1);
      expect(() => m.step({ op: 'pathlength', id: 'path_a', length: 1 })).toThrow(/at least 2 m/);
      // One-way and back, as the pane's tick; only on or off, and only of a path.
      const way = () => (m.doc.paths ?? []).find((p) => p.id === 'path_a')?.oneWay;
      expect(m.step({ op: 'pathoneway', id: 'path_a', on: true })).toBe('path_a: one-way');
      expect(way()).toBe(true);
      expect(m.step({ op: 'pathoneway', id: 'path_a', on: false })).toBe('path_a: two-way');
      expect(way()).toBeUndefined();
      expect(() => m.step({ op: 'pathoneway', id: 'path_a' })).toThrow(/on: true or on: false/);
      expect(() => m.step({ op: 'pathoneway', id: 'no_such_path', on: true })).toThrow(/no_such_path/);
      expect(() => m.step({ op: 'pathmove', id: 'path_a', point: 7, to: [0, 0] })).toThrow(/has no point 7/);
      expect(() => m.step({ op: 'pathmove', id: 'path_a', to: [0, 0] })).toThrow('the step needs `point`');
      expect(() => m.step({ op: 'pathmove', id: 'nope', point: 0, to: [0, 0] })).toThrow('no path nope');
      expect(() => m.step({ op: 'pathmove', find: { path: 'brick', near: [30, 20] }, point: 0, to: [0, 0] })).toThrow(/nothing matches/);
    });
  });

  it('sets the hour a match starts at and the day cycle, to the quarter hour as the slider is', () => {
    const m = new MapActions(blank());
    expect(m.step({ op: 'time', hour: 16.6, cycle: 'off' })).toContain('the hour stays');
    expect([m.doc.timeOfDay, m.doc.dayCycle]).toEqual([16.5, 0]);
    m.step({ op: 'time', hour: null, cycle: null });
    expect([m.doc.timeOfDay, m.doc.dayCycle]).toEqual([undefined, undefined]);
    expect(() => m.step({ op: 'time' })).toThrow('the step needs `hour` or `cycle`');
    expect(() => m.step({ op: 'time', hour: 'noon' })).toThrow(/number of hours/);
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

describe('MapActions: bot hints (the Bot hints tool, Y)', () => {
  /** Flat ground with a room of two storeys on it: a floor at 0 m, another at 4 m over it. */
  const m0 = (): MapActions => {
    const m = new MapActions({ ...newMapDocument('Steps', new Date(0)), terrain: newTerrain(64, 2) });
    m.step({ op: 'room', rect: [2, 2, 3, 3] });
    m.step({ op: 'room', rect: [2, 2, 3, 3], level: 1 });
    return m;
  };
  const hints = (m: MapActions) => (m.doc.botHints ?? []).map(({ id: _id, ...h }) => h);

  it('a hint lands on the floor clicked, with the facing, radius and side its inspector takes; saved and opened it is the same', () => {
    const m = m0();
    const before = structuredClone(m.doc);
    m.runSteps([
      { op: 'hint', kind: 'sniper', at: [10, 4.05, 10], facing: 30, team: 'tide', what: 'over the yard' },
      { op: 'hint', kind: 'camp', at: [10, 0.2, 10], facing: 180, radius: 2.5 },
      { op: 'hint', kind: 'staging', at: [-20, 0, -20] },
    ]);
    expect(hints(m)).toEqual([
      { kind: 'sniper', position: [10, 4, 10], yaw: 0.524, radius: 1.5, team: 'tide' },
      { kind: 'camp', position: [10, 0, 10], yaw: 3.142, radius: 2.5 },
      { kind: 'staging', position: [-20, 0, -20], yaw: 0, radius: 6 },
    ]);
    // (Nothing else in the map changes: advice for bots, no thing, no tile, no block.)
    const { botHints: _gone, ...rest } = m.doc;
    expect(rest).toEqual(before);
    const saved = m.exportJson(new Date(1));
    expect(open(saved).botHints).toEqual(m.doc.botHints);
  });

  it('a jump link has its landing in `to`; `gone` takes away the hint of that kind nearest the point', () => {
    const m = m0();
    const before = structuredClone(m.doc);
    m.runSteps([
      { op: 'hint', kind: 'jump', at: [-20, 0, 0], to: [-17, 0, 0] },
      { op: 'hint', kind: 'sniper', at: [10, 4, 10] },
      { op: 'hint', kind: 'sniper', at: [10, 0, 10] },
      { op: 'hint', kind: 'sniper', at: [10.5, 4, 10], gone: true },
    ]);
    expect(hints(m)).toEqual([
      { kind: 'jump', position: [-20, 0, 0], radius: 1, to: [-17, 0, 0] },
      { kind: 'sniper', position: [10, 0, 10], yaw: 0, radius: 1.5 },
    ]);
    m.step({ op: 'hint', kind: 'sniper', at: [10, 0, 10], gone: true });
    m.step({ op: 'hint', kind: 'jump', at: [-20, 0, 0], gone: true });
    // (The last one gone, the map holds no list at all: the same file as before.)
    expect(m.doc).toEqual(before);
  });

  const refused: [string, MapStep, string][] = [
    ['no kind', { op: 'hint', at: [0, 0, 0] }, '`kind`'],
    ['a kind there isn\'t', { op: 'hint', kind: 'nest', at: [0, 0, 0] }, 'no bot hint "nest" (choke, sniper, camp, staging, jump)'],
    ['no place', { op: 'hint', kind: 'sniper' }, '`at`'],
    ['a place without its height', { op: 'hint', kind: 'sniper', at: [10, 10] }, 'three numbers'],
    ['a place that is no number', { op: 'hint', kind: 'sniper', at: [10, '4', 10] }, 'three numbers'],
    ['in the air between two floors', { op: 'hint', kind: 'sniper', at: [10, 2, 10] }, 'nothing to stand on at 10, 2, 10'],
    ['a side the map hasn\'t got', { op: 'hint', kind: 'sniper', at: [10, 4, 10], team: 'red' }, 'no team "red" on this map (embers, tide)'],
    ['a facing in words', { op: 'hint', kind: 'sniper', at: [10, 4, 10], facing: 'north' }, '`facing` takes degrees'],
    ['a jump link with a facing', { op: 'hint', kind: 'jump', at: [0, 0, 0], to: [3, 0, 0], facing: 90 }, 'has no facing'],
    ['a jump link without its landing', { op: 'hint', kind: 'jump', at: [0, 0, 0] }, '`to`'],
    ['a landing for a sniper spot', { op: 'hint', kind: 'sniper', at: [10, 4, 10], to: [0, 0, 0] }, 'jump link\'s landing'],
    ['a radius out of bounds', { op: 'hint', kind: 'sniper', at: [10, 4, 10], radius: 0 }, 'Can\'t place a sniper spot'],
    ['taking away one that isn\'t there', { op: 'hint', kind: 'sniper', at: [10, 4, 10], gone: true }, 'no bot hint "sniper" within 1 m of 10, 4, 10'],
    ['`gone` with another word', { op: 'hint', kind: 'sniper', at: [10, 4, 10], gone: 'yes' }, '`gone` is true or left out'],
  ];
  for (const [name, step, refusal] of refused) {
    it(`refused, the map untouched: ${name}`, () => {
      const m = m0();
      const before = JSON.stringify(m.doc);
      expect(() => m.step(step)).toThrow(refusal);
      expect(JSON.stringify(m.doc)).toBe(before);
    });
  }

  it('breakwalls: every wall of a set piece or a tile breakable, and solid again', () => {
    const maker = new MapActions(open(readFileSync(join(__dirname, '../../../maps/test_coverage.json'), 'utf8')));
    const bay = { piece: 'setpiece.classroom_bay', at: [-1, -51, 0] as const };
    const now = () => maker.doc.setPieces!.find((p) => p.piece === bay.piece && p.x === -1)!.breakWalls;
    expect(maker.step({ op: 'breakwalls', find: bay, health: 400, shots: true })).toContain('walls breakable');
    expect(now()).toEqual({ health: 400, shots: true });
    expect(maker.step({ op: 'breakwalls', find: bay, off: true })).toContain('walls solid');
    expect(now()).toBeUndefined();
    maker.step({ op: 'breakwalls', find: bay, sides: ['0,0,0:S'] });
    expect(now()).toEqual({ sides: ['0,0,0:S'] });
    const tile = maker.doc.classicStructure.tiles[0]!.id;
    maker.step({ op: 'breakwalls', id: tile });
    expect(maker.doc.classicStructure.tiles[0]!.breakWalls).toEqual({});
    expect(() => maker.step({ op: 'breakwalls', id: maker.doc.entities[0]!.id })).toThrow('tiles and set pieces');
  });
});

describe('a step that names what doesn’t exist', () => {
  const house = () => {
    const m = new MapActions(newMapDocument('house', new Date(0)));
    m.step({ op: 'room', rect: [10, 10, 12, 11] });
    return m;
  };
  it('is refused, with the names there are, and changes nothing: the map could not be drawn or opened after it', () => {
    const m = house();
    m.step({ op: 'opening', edge: [10, 10, 'S'], style: 'door' });
    const before = serializeMap(m.doc);
    for (const [step, says] of [
      [{ op: 'opening', edge: [11, 10, 'S'], style: 'window_wide' }, /no opening "window_wide": .*\bwindow, windows\b/],
      [{ op: 'opening', edge: [11, 10, 'Q'], style: 'window' }, /no side "Q": N, E, S, W/],
      [{ op: 'wall', edges: [[11, 10, 'E']], style: 'thick' }, /no wall "thick": wall, none/],
      [{ op: 'stair', bay: [11, 10], kind: 'escalator' }, /no stair "escalator": straight, l, u/],
      [{ op: 'door', edge: [10, 10, 'S'], kind: 'trapdoor' }, /no door "trapdoor": sliding/],
    ] as const) {
      expect(() => m.step(step as never), JSON.stringify(step)).toThrow(says);
      expect(serializeMap(m.doc)).toBe(before);
    }
  });

  it('Save as my style and its Trim…, as steps: the building wears it, and what is misnamed is refused', () => {
    const m = house();
    const id = m.doc.setPieces![0]!.id;
    m.step({ op: 'dress', id, dress: { style: 'imperial' } });
    expect(() => m.step({ op: 'styletrim', style: 'my_hall', damp: 'light' })).toThrow('none saved yet');
    expect(m.step({ op: 'savestyle', id, name: 'Jade hall' })).toBe('saved my_jade_hall ("Jade hall")');
    expect(m.step({ op: 'styletrim', style: 'Jade hall', band: 'Jade Stepped Band', damp: 'medium', cornice: 'role:trim' })).toContain('frieze');
    const trim = m.doc.lookDefs![0]!.building!.trim!;
    expect([trim.frieze, trim.damp, trim.cornice, !!trim.sills]).toEqual([{ material: 'core.jade_band' }, { role: 'stone' }, { role: 'trim' }, true]);
    m.step({ op: 'styletrim', style: 'my_jade_hall', damp: null, drop: ['plinth'] });
    expect(m.doc.lookDefs![0]!.building!.trim).not.toHaveProperty('plinth');
    expect(() => m.step({ op: 'styletrim', style: 'my_jade_hall', drop: ['crown'] })).toThrow('no trim "crown": course');
    expect(m.doc.lookDefs![0]!.building!.trim).not.toHaveProperty('damp');
    for (const [step, says] of [[{ damp: 'soaked' }, 'no damp "soaked": light, medium, strong'], [{ band: 'gold leaf' }, 'no material gold leaf'], [{ cornice: 'role:glass' }, 'no role "glass"'], [{ damp: null }, 'has that trim already']] as const) expect(() => m.step({ op: 'styletrim', style: 'my_jade_hall', ...step })).toThrow(says);
    expect(loadMap(serializeMap(m.doc), undefined, { forEditing: true }).ok).toBe(true);
  });

  it('every opening there is still goes in, and the map opens again', () => {
    for (const style of OPENING_STYLES) {
      const m = house();
      // (A wide one stands at a bay corner, over two bays.)
      const put = (corner: boolean) => m.step({ op: 'opening', edge: [11, 10, 'S'], style, corner });
      try {
        put(false);
      } catch (e) {
        expect((e as Error).message, style).toContain('Too wide for one bay');
        put(true);
      }
      expect(loadMap(serializeMap(m.doc), undefined, { forEditing: true }).ok, style).toBe(true);
    }
  });
});
