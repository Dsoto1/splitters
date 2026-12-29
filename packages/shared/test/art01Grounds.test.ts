/**
 * ART01 Natural Terrain, the first library grounds: Rippled Sand (`core.rippled_sand`, pattern `ripples`), then Red
 * Clay (`core.red_clay`, `clay`, plays as dirt) and River Silt (`core.river_silt`, `silt`, plays as sand). A new
 * ground is an addition only: it sits at the end of the library and of the Ground themes' lists that offer it first,
 * and nothing that was there before moves (old maps resolve grounds by id and through the Ground themes' bases and
 * order). Painting it in MapMaker is one undo step, survives export and reopening, and leaves the ground's shape
 * (what collision is built from) alone.
 */
import { describe, expect, it } from 'vitest';
import {
  CORE_MATERIALS,
  GROUND_MATERIALS,
  GROUND_THEMES,
  MAP_FORMAT_VERSION,
  MAX_GROUNDS,
  MapActions,
  PATTERN_IDS,
  applyCommand,
  cellGround,
  coreMaterials,
  groundStyle,
  invertCommand,
  isGroundMaterial,
  loadMap,
  newMapDocument,
  newTerrain,
  surfaceMaterial,
  terrainHeightAt,
  terrainMaterialFor,
  type EditCommand,
  type MapDocument,
} from '../src/index.ts';

const ID = 'core.rippled_sand';
const CLAY = 'core.red_clay';
const SILT = 'core.river_silt';
/** ART01's grounds in the order they were appended to the library. */
const ADDED = [ID, CLAY, SILT];
/** How many materials and patterns there were before them: nothing may be put in further up. */
const LIBRARY_BEFORE = 156;
const PATTERNS_BEFORE = 52;
/** What each Ground theme gained (appended in this order); the others gained nothing. */
const THEME_ADDED: Readonly<Record<string, readonly string[]>> = {
  'ground.desert': [ID, CLAY, SILT],
  'ground.moorland': [CLAY, SILT],
  'ground.woodland': [CLAY],
};

/** The Ground themes as they were before ART01 (origin/main 7c5162756): id, base, grounds, in order. */
const THEMES_BEFORE: readonly [string, string, readonly string[]][] = [
  ['ground.meadow', 'core.pbr_grass', ['core.pbr_grass', 'core.pbr_moss', 'core.pbr_forest', 'core.packed_dirt', 'core.pbr_dusty_road', 'core.pbr_gravel', 'core.root_cover']],
  ['ground.woodland', 'core.pbr_forest', ['core.pbr_forest', 'core.root_cover', 'core.pbr_moss', 'core.pbr_grass', 'core.packed_dirt', 'core.pbr_rock']],
  ['ground.rocky', 'core.pbr_rock', ['core.pbr_rock', 'core.pbr_gravel', 'core.shingle', 'core.pbr_grass', 'core.packed_dirt', 'core.pbr_dusty_road']],
  ['ground.desert', 'core.pbr_sand', ['core.pbr_sand', 'core.pbr_dusty_road', 'core.packed_dirt', 'core.pbr_gravel', 'core.pbr_rock', 'core.pbr_asphalt']],
  ['ground.quarry', 'core.pbr_gravel', ['core.pbr_gravel', 'core.pbr_rock', 'core.pbr_dusty_road', 'core.packed_dirt', 'core.shingle', 'core.pbr_sand']],
  ['ground.snowfield', 'core.pbr_snow', ['core.pbr_snow', 'core.packed_snow', 'core.drift_snow', 'core.lake_ice', 'core.pbr_ice', 'core.pbr_rock', 'core.pbr_gravel']],
  ['ground.moorland', 'core.pbr_moss', ['core.pbr_moss', 'core.pbr_grass', 'core.root_cover', 'core.pbr_forest', 'core.pbr_rock', 'core.pbr_hex_paving']],
  ['ground.urban', 'core.pbr_asphalt', ['core.pbr_asphalt', 'core.pbr_wet_asphalt', 'core.parking_bays', 'core.pbr_hex_paving', 'core.pbr_dusty_road', 'core.pbr_gravel', 'core.pbr_grass']],
  ['ground.volcanic', 'core.pbr_wet_asphalt', ['core.pbr_wet_asphalt', 'core.pbr_lava', 'core.pbr_rock', 'core.shingle', 'core.pbr_gravel', 'core.packed_dirt']],
  ['ground.coastal', 'core.shingle', ['core.shingle', 'core.pbr_sand', 'core.sea_bed', 'core.pbr_grass', 'core.pbr_gravel', 'core.pbr_rock']],
];
/** The 21 grounds before ART01, in the palette's order. */
const GROUNDS_BEFORE = ['core.packed_dirt', 'core.packed_snow', 'core.drift_snow', 'core.lake_ice', 'core.shingle', 'core.sea_bed', 'core.root_cover', 'core.pbr_grass', 'core.pbr_moss', 'core.pbr_forest', 'core.pbr_gravel', 'core.pbr_sand', 'core.pbr_snow', 'core.pbr_ice', 'core.pbr_asphalt', 'core.pbr_wet_asphalt', 'core.pbr_lava', 'core.pbr_dusty_road', 'core.parking_bays'];

describe('ART01: Rippled Sand in the library', () => {
  const def = coreMaterials.get(ID)!;

  it('is a Ground material painted by its own pattern, appended to the library and the pattern list', () => {
    expect(def).toMatchObject({ displayName: 'Rippled Sand', category: 'Ground', pattern: 'ripples', base: '#b98f56', accent: '#93703f', scale: 3 });
    expect(def.texture).toBeUndefined();
    // What came later stands behind them, in the order it came: ART02's Jade Stepped Band and Lapis Fan Tile first.
    expect(CORE_MATERIALS.slice(LIBRARY_BEFORE, LIBRARY_BEFORE + 5).map((m) => m.id)).toEqual([...ADDED, 'core.jade_band', 'core.lapis_fan']);
    expect(PATTERN_IDS.slice(PATTERNS_BEFORE, PATTERNS_BEFORE + 5)).toEqual(['ripples', 'clay', 'silt', 'stepped_band', 'fan_tile']);
    expect(isGroundMaterial(ID)).toBe(true);
    // (What came later stands behind them.)
    expect(GROUND_MATERIALS.slice(GROUND_MATERIALS.indexOf(ID)).slice(0, 3)).toEqual(ADDED);
  });

  it('plays as sand: the surface type and ballistic class of Desert Sand, and the sand behaviour kind', () => {
    const sand = coreMaterials.get('core.pbr_sand')!;
    expect(def.surface).toBe('sand');
    expect(def.surface).toBe(sand.surface);
    expect(def.ballistic).toBeUndefined();
    expect(surfaceMaterial(ID)).toBe(surfaceMaterial('core.pbr_sand'));
    expect(surfaceMaterial(ID)).toBe('soil');
    expect(terrainMaterialFor(ID)).toBe('sand');
    expect(terrainMaterialFor(ID)).toBe(terrainMaterialFor('core.pbr_sand'));
    // Draws as itself, with no tint of its own.
    expect(groundStyle(ID)).toEqual({ material: def, tint: null });
  });

  it('moves nothing that was there: every earlier ground keeps its place, every Ground theme its base and order', () => {
    const ground = CORE_MATERIALS.filter((m) => m.category === 'Ground').map((m) => m.id);
    // Later grounds and Ground themes come after these, never between them.
    expect(ground.slice(0, GROUNDS_BEFORE.length + ADDED.length)).toEqual([...GROUNDS_BEFORE, ...ADDED]);
    expect(GROUND_THEMES.slice(0, THEMES_BEFORE.length).map((g) => [g.id, g.base])).toEqual(THEMES_BEFORE.map(([id, base]) => [id, base]));
    for (const [id, , grounds] of THEMES_BEFORE) {
      const now = GROUND_THEMES.find((g) => g.id === id)!.grounds;
      expect(now.slice(0, grounds.length), id).toEqual(grounds);
      expect(now.slice(grounds.length), id).toEqual(THEME_ADDED[id] ?? []);
    }
    // The other sand-coloured grounds behave as they did.
    expect(terrainMaterialFor('core.pbr_sand')).toBe('sand');
    expect(terrainMaterialFor('core.pbr_dusty_road')).toBe('dirt');
    expect(terrainMaterialFor('core.packed_dirt')).toBe('dirt');
  });
});

describe('ART01: Red Clay and River Silt in the library', () => {
  const clay = coreMaterials.get(CLAY)!, silt = coreMaterials.get(SILT)!;

  it('are Ground materials painted by their own patterns (no texture, no tint of their own)', () => {
    expect(clay).toMatchObject({ displayName: 'Red Clay', category: 'Ground', pattern: 'clay', base: '#ad5738', accent: '#7d3a24', scale: 6, shine: 0.05 });
    expect(silt).toMatchObject({ displayName: 'River Silt', category: 'Ground', pattern: 'silt', base: '#7d5a50', accent: '#5e4138', scale: 4, shine: 0.12 });
    for (const def of [clay, silt]) {
      expect(def.texture).toBeUndefined();
      expect(isGroundMaterial(def.id)).toBe(true);
      expect(groundStyle(def.id)).toEqual({ material: def, tint: null });
    }
  });

  it('Red Clay plays as dirt: Packed Dirt\'s surface type, ballistic class and behaviour kind', () => {
    const dirt = coreMaterials.get('core.packed_dirt')!;
    expect(clay.surface).toBe('dirt');
    expect(clay.surface).toBe(dirt.surface);
    expect(clay.ballistic).toBeUndefined();
    expect(surfaceMaterial(CLAY)).toBe('soil');
    expect(surfaceMaterial(CLAY)).toBe(surfaceMaterial('core.packed_dirt'));
    expect(terrainMaterialFor(CLAY)).toBe('dirt');
    expect(terrainMaterialFor(CLAY)).toBe(terrainMaterialFor('core.packed_dirt'));
  });

  it('River Silt plays as sand: Desert Sand\'s surface type, ballistic class and behaviour kind', () => {
    const sand = coreMaterials.get('core.pbr_sand')!;
    expect(silt.surface).toBe('sand');
    expect(silt.surface).toBe(sand.surface);
    expect(silt.ballistic).toBeUndefined();
    expect(surfaceMaterial(SILT)).toBe('soil');
    expect(surfaceMaterial(SILT)).toBe(surfaceMaterial('core.pbr_sand'));
    // The behaviour kind (plants, the Environment brush, the ground past the border) is set by the pattern, not left
    // to the colour guess (its dark brown would guess otherwise).
    expect(terrainMaterialFor(SILT)).toBe('sand');
    expect(terrainMaterialFor(SILT)).toBe(terrainMaterialFor('core.pbr_sand'));
  });

  it('paint, save and reopen as themselves, beside Rippled Sand, in the current format', () => {
    const m = new MapActions({ ...newMapDocument('Art01b', new Date(0)), terrain: newTerrain(64, 2, [0, 0], 'ground.desert') });
    const before = m.doc.terrain!;
    m.brush('paint', -20, 0, { radius: 5, ground: CLAY });
    const one = m.doc.terrain!;
    expect(one.grounds).toEqual([CLAY]);
    expect(one.heights).toEqual(before.heights);
    const cmd: EditCommand = { kind: 'setTerrain', before, after: one };
    expect(applyCommand(applyCommand(m.doc, invertCommand(cmd)), cmd).terrain).toEqual(one);
    expect(applyCommand(m.doc, invertCommand(cmd)).terrain).toEqual(before);
    m.brush('paint', 0, 0, { radius: 5, ground: SILT });
    m.brush('paint', 20, 0, { radius: 5, ground: ID });
    const t = m.doc.terrain!;
    expect(t.grounds).toEqual([CLAY, SILT, ID]);
    for (const [k, id] of [[1, CLAY], [2, SILT], [3, ID]] as const) expect(cellGround(t, t.materials.indexOf(k))).toBe(id);
    const text = m.exportJson(new Date(0));
    expect(JSON.parse(text).formatVersion).toBe(MAP_FORMAT_VERSION);
    const r = loadMap(text, undefined, { forEditing: true, openWithErrors: true });
    if (!r.ok) throw new Error(r.issues[0]?.message);
    expect(r.map.terrain!.grounds).toEqual([CLAY, SILT, ID]);
    expect(r.map.terrain!.materials).toEqual(t.materials);
  });

  it('each takes one of the terrain\'s 16 ground slots like any other ground', () => {
    for (const [id, name] of [[CLAY, 'Red Clay'], [SILT, 'River Silt']] as const) {
      const m = new MapActions({ ...newMapDocument('Art01b', new Date(0)), terrain: newTerrain(64, 2, [0, 0], 'ground.desert') });
      const others = GROUND_MATERIALS.filter((g) => !ADDED.includes(g) && g !== 'core.pbr_sand').slice(0, MAX_GROUNDS);
      others.forEach((g, k) => m.brush('paint', -28 + (k % 8) * 8, k < 8 ? -16 : 16, { radius: 2, ground: g }));
      expect(m.doc.terrain!.grounds).toHaveLength(MAX_GROUNDS);
      expect(() => m.brush('paint', 0, 0, { radius: 2, ground: id })).toThrow(`This terrain already uses 16 grounds: no room for ${name}`);
    }
  });
});

describe('ART01: painting Rippled Sand in MapMaker', () => {
  const blank = (): MapDocument => ({ ...newMapDocument('Art01', new Date(0)), terrain: newTerrain(64, 2, [0, 0], 'ground.desert') });
  const open = (text: string): MapDocument => {
    const r = loadMap(text, undefined, { forEditing: true, openWithErrors: true });
    if (!r.ok) throw new Error(r.issues[0]?.message);
    return r.map;
  };

  it('paints as itself in one step; Undo and Redo restore the terrain exactly', () => {
    const m = new MapActions(blank());
    const before = m.doc.terrain!;
    m.brush('paint', 0, 0, { radius: 6, ground: ID });
    const after = m.doc.terrain!;
    expect(after.grounds).toEqual([ID]);
    const painted = after.materials.flatMap((v, i) => (v === 1 ? [i] : []));
    expect(painted.length).toBeGreaterThan(20);
    for (const i of painted) expect(cellGround(after, i)).toBe(ID);
    expect(cellGround(after, after.materials.indexOf(0))).toBe('core.pbr_sand');
    const cmd: EditCommand = { kind: 'setTerrain', before, after };
    const undone = applyCommand(m.doc, invertCommand(cmd));
    expect(undone.terrain).toEqual(before);
    expect(applyCommand(undone, cmd).terrain).toEqual(after);
  });

  it('leaves the shape of the ground alone (collision is built from heights, not from what is painted)', () => {
    const m = new MapActions(blank());
    m.brush('raise', 4, 4, { radius: 8 });
    const shaped = m.doc.terrain!;
    m.brush('paint', 0, 0, { radius: 10, ground: ID });
    const t = m.doc.terrain!;
    expect(t.heights).toEqual(shaped.heights);
    for (const [x, z] of [[0, 0], [4, 4], [-7.3, 2.1], [12, -9]] as const) expect(terrainHeightAt(t, x, z)).toBe(terrainHeightAt(shaped, x, z));
  });

  it('is saved and reopened as painted, in the current format (no new format number)', () => {
    const m = new MapActions(blank());
    m.brush('paint', 0, 0, { radius: 6, ground: ID });
    m.brush('paint', 20, 0, { radius: 4, ground: 'core.packed_dirt' });
    const text = m.exportJson(new Date(0));
    expect(JSON.parse(text).formatVersion).toBe(MAP_FORMAT_VERSION);
    const again = open(text);
    expect(again.terrain!.grounds).toEqual([ID, 'core.packed_dirt']);
    expect(again.terrain!.materials).toEqual(m.doc.terrain!.materials);
    expect(again.terrain!.groundTheme).toBe('ground.desert');
    // And once more through a second save: nothing drifts.
    expect(open(new MapActions(again).exportJson(new Date(0))).terrain).toEqual(again.terrain);
  });

  it('takes one of the terrain\'s 16 ground slots like any other ground', () => {
    const m = new MapActions(blank());
    const others = GROUND_MATERIALS.filter((g) => g !== ID && g !== 'core.pbr_sand').slice(0, MAX_GROUNDS);
    others.forEach((g, k) => m.brush('paint', -28 + (k % 8) * 8, k < 8 ? -16 : 16, { radius: 2, ground: g }));
    expect(m.doc.terrain!.grounds).toHaveLength(MAX_GROUNDS);
    expect(() => m.brush('paint', 0, 0, { radius: 2, ground: ID })).toThrow('This terrain already uses 16 grounds: no room for Rippled Sand');
  });
});
