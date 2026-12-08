/**
 * MapMaker's actions without the browser (editor/mapActions.ts): each step list run headless makes the map the browser
 * made when it was replayed through the real MapMaker (the commits that applied them: tools/maps/step-fixtures.ts
 * wrote the map before and what the browser's run changed), and the actions behave as MapMaker's buttons do.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { coreCatalog, isCoveredTile, loadMap, MapActions, newMapDocument, presetTiles, terrainHeightAt, type MapDocument, type MapStep } from '../src/index.ts';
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
