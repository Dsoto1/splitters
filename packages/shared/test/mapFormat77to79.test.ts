// Map formats v77 to v79 (the 2026-12-15 numbering collision, settled): v77 a passage under seats (a flight's `seats`
// passage_left|passage_right), v78 a map's `matchDefaults`, v79 a river's `current` (waterfalls). Every step is an
// identity migration, so a map saved by any of those builds, including a waterfalls build from before the renumbering
// (which saved its `current` at formatVersion 77), loads here with nothing dropped. Through the real path: JSON ->
// loadMap (migrate, schema, validate) -> an edit -> serializeMap -> loadMap.
import { describe, expect, it } from 'vitest';
import {
  MAP_FORMAT_VERSION,
  MapActions,
  MapPath,
  applyCommand,
  loadMap,
  newMapDocument,
  newTerrain,
  serializeMap,
  stepsCommand,
  type EditCommand,
  type MapDocument,
  type TerrainData,
} from '../src/index.ts';

const ok = <T,>(r: T | { error: string }): T => {
  if (r && typeof r === 'object' && 'error' in r) throw new Error(r.error);
  return r as T;
};
/** A slope falling 6 m from x = -40 to x = 40 (rivers.test.ts). */
const slope = (): TerrainData => {
  const t = newTerrain(96, 2);
  return { ...t, heights: t.heights.map((_, i) => Math.round(300 - ((t.origin[0] + (i % t.cols) * t.spacing + 48) / 96) * 600)) };
};
const river = (current?: number) =>
  MapPath.parse({ id: 'river1', points: [[-36, 0, 0], [36, 0, 0]], uses: ['river'], width: 6, style: 'gravel', lay: true, river: { depth: 1, ...(current === undefined ? {} : { current }) } });
const MATCH = { mode: 'core.tdm', teamNames: ['Tide', 'Ember'], teamColors: ['#00b7ff', '#ff5a36'], skill: 'hard' as const, scoreLimit: 50 };

/** A blank map with a flight of seats, a passage on its left (the passages build's feature). */
const withPassage = (): MapDocument => {
  const d = newMapDocument('Formats', new Date(0));
  const start: MapDocument = { ...d, classicStructure: { ...d.classicStructure, tiles: [] }, terrain: null };
  return applyCommand(start, ok(stepsCommand(start, 2, 2, 0, 'N', 2, 0, undefined, { seats: 'passage_left' })).command as EditCommand);
};
/** The file as a build of format `v` saved it: the JSON with its formatVersion. */
const savedAt = (doc: MapDocument, v: number): unknown => ({ ...JSON.parse(serializeMap(doc)), formatVersion: v });
const open = (raw: unknown): MapDocument => {
  const r = loadMap(raw, undefined, { forEditing: true });
  if (!r.ok) throw new Error(r.issues.map((i) => `${i.code}: ${i.message}`).join('; '));
  return r.map;
};
const passages = (doc: MapDocument) => serializeMap(doc).split('"seats": "passage_left"').length - 1;

describe('map formats v77 (passages), v78 (match defaults), v79 (a river current)', () => {
  it('a v76 map loads at this build’s format unchanged', () => {
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(79);
    const doc = newMapDocument('Old', new Date(0));
    const raw = savedAt(doc, 76);
    const map = open(raw);
    expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect({ ...map, formatVersion: 76 }).toEqual(raw);
  });

  it('a map saved by the passages build (v77) keeps its passage', () => {
    const doc = withPassage();
    expect(passages(doc)).toBe(1);
    const map = open(savedAt(doc, 77));
    expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(passages(map)).toBe(1);
    // Nothing else changed either (key order aside: the schema writes its own order).
    expect(JSON.parse(serializeMap(map))).toEqual({ ...JSON.parse(serializeMap(doc)), formatVersion: MAP_FORMAT_VERSION });
  });

  it('a map saved by the match-defaults build (v78) keeps its match defaults', () => {
    const doc: MapDocument = { ...newMapDocument('Teams', new Date(0)), matchDefaults: MATCH };
    const map = open(savedAt(doc, 78));
    expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(map.matchDefaults).toEqual(MATCH);
  });

  it('a map saved by a waterfalls build from before the renumbering (v77, a current, no passage) keeps its current', () => {
    const doc: MapDocument = { ...newMapDocument('Falls', new Date(0)), terrain: slope(), paths: [river(1.5)] };
    const raw = savedAt(doc, 77);
    const map = open(raw);
    expect(map.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(map.paths![0]!.river).toEqual({ depth: 1, current: 1.5 });
    // Nothing dropped: the map as loaded is the file, field for field.
    expect({ ...map, formatVersion: 77 }).toEqual(raw);
  });

  it('all three: load, edit, save, reopen; every field survives', () => {
    const doc: MapDocument = { ...withPassage(), terrain: slope(), paths: [river(1.5)], matchDefaults: MATCH };
    // Opened from a v78 file (the last format before the current): migrated, checked.
    const opened = open(savedAt(doc, 78));
    // One edit through MapMaker's operations: a second river, with a current of its own.
    const a = new MapActions(opened);
    a.runSteps([{ op: 'river', points: [[-30, 20], [30, 20]], current: 0.5 }]);
    const edited = a.doc;
    expect(edited.paths).toHaveLength(2);
    const text = serializeMap(edited);
    expect(JSON.parse(text).formatVersion).toBe(MAP_FORMAT_VERSION);
    const reopened = open(JSON.parse(text));
    expect(reopened.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(passages(reopened)).toBe(1);
    expect(reopened.matchDefaults).toEqual(MATCH);
    expect(reopened.paths![0]!.river).toEqual({ depth: 1, current: 1.5 });
    expect(reopened.paths![1]!.river?.current).toBe(0.5);
    // Saved again, the same map.
    expect(JSON.parse(serializeMap(reopened))).toEqual(JSON.parse(text));
  });

  it('a map of the next format is refused as newer than this game', () => {
    const r = loadMap(savedAt(newMapDocument('Future', new Date(0)), MAP_FORMAT_VERSION + 1));
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.issues[0]!.code).toBe('format.version');
      expect(r.issues[0]!.message).toContain(`v${MAP_FORMAT_VERSION + 1} is newer than this game supports (v${MAP_FORMAT_VERSION})`);
    }
  });

  it('the schema strips a field it does not know (why an older build must refuse a newer map rather than read it)', () => {
    // A v79 map with a field no format has: it loads, and the field is gone. This is the silent loss each format bump
    // prevents: a v77 or v78 build reading a waterfalls map it took for its own v77 would have dropped `current`.
    const raw = { ...(savedAt({ ...newMapDocument('Unknown', new Date(0)), terrain: slope(), paths: [river(1.5)] }, 79) as Record<string, unknown>) };
    const withExtra = { ...raw, paths: [{ ...(raw.paths as Record<string, unknown>[])[0]!, river: { depth: 1, current: 1.5, spray: 2 } }] };
    const map = open(withExtra);
    expect(map.paths![0]!.river).toEqual({ depth: 1, current: 1.5 });
  });
});
