// MapMaker terrain T3 (docs/MAPMAKER_TERRAIN.md): auto-paint rules saved with the map (map format v71).
import { describe, expect, it } from 'vitest';
import { MAP_FORMAT_VERSION, MapActions, applyBrush, applyTerrainRules, cellFoliage, cellGround, cellSlope, groundBase, loadMap, migrateMapDocument, newMapDocument, newTerrain, serializeMap, starterTerrainRules, terrainCellAt, terrainRuleProblem, terrainRulesFollow, type MapDocument, type TerrainData, type TerrainRule } from '../src/index.ts';

const on = (t: TerrainData): MapDocument => ({ ...newMapDocument('Rules', new Date(0)), terrain: t });
const ROCK = 'core.pbr_rock';
const SNOW = 'core.pbr_snow';
const PAVING = 'core.pbr_hex_paving';
/** A mesa with sheer sides at (0, 0): flat top at 6 m, radius 10 m. */
const mesa = (t: TerrainData): TerrainData => applyBrush(t, { brush: 'flatten', x: 0, z: 0, radius: 10, strength: 1000, target: 6, falloff: 0 });
const at = (t: TerrainData, x: number, z: number): string => cellGround(t, terrainCellAt(t, x, z)!);

describe('auto-paint rules', () => {
  it('paint each cell by the first rule it fits: slope, height, plants', () => {
    const t = mesa(newTerrain(64, 2));
    const rules: TerrainRule[] = [
      { ground: ROCK, slope: [35, 90], plants: 0 },
      { ground: SNOW, height: [5, 100] },
    ];
    const r = applyTerrainRules(t, undefined, rules);
    expect(r.noRoom).toEqual([]);
    expect(r.changed).toBeGreaterThan(0);
    const p = r.terrain;
    // The top is snow (high, flat), the rim rock (steep, and first in the list although it is high too), the plain the base.
    expect(at(p, 1, 1)).toBe(SNOW);
    expect(at(p, 29, 29)).toBe(groundBase(p));
    let rock = 0;
    for (let row = 0; row < p.rows - 1; row++) {
      for (let c = 0; c < p.cols - 1; c++) {
        const i = row * (p.cols - 1) + c;
        const steep = cellSlope(p, c, row) >= 35;
        expect(cellGround(p, i) === ROCK).toBe(steep);
        if (steep) {
          rock++;
          expect(cellFoliage(p, i)).toBe(0);
        }
      }
    }
    expect(rock).toBeGreaterThan(8);
    // Running them again changes nothing, and gives the same terrain back.
    const again = applyTerrainRules(p, undefined, rules);
    expect(again.changed).toBe(0);
    expect(again.terrain).toBe(p);
  });

  it('leave a ground no rule paints alone, and give back to the base what no rule fits any more', () => {
    let t = mesa(newTerrain(64, 2));
    // A courtyard painted by hand across the rim, steep cells among it.
    t = applyBrush(t, { brush: 'paint', x: 10, z: 0, radius: 4, strength: 1, ground: PAVING, falloff: 0 });
    const paved = t.materials.filter((m) => m > 0).length;
    expect(paved).toBeGreaterThan(4);
    t = { ...t, paintRules: [{ ground: ROCK, slope: [35, 90] }] };
    const p = applyTerrainRules(t).terrain;
    expect(p.materials.filter((m, i) => m > 0 && cellGround(p, i) === PAVING).length).toBe(paved);
    expect(at(p, -10, 0)).toBe(ROCK);
    // The mesa levelled away: its rock goes back to the base; the courtyard stays.
    const flat = { ...p, heights: p.heights.map(() => 0) };
    const f = terrainRulesFollow(p, flat);
    expect(f.materials.filter((m, i) => m > 0 && cellGround(f, i) === ROCK).length).toBe(0);
    expect(f.materials.filter((m, i) => m > 0 && cellGround(f, i) === PAVING).length).toBe(paved);
  });

  it('follow a sculpt only where the ground moved', () => {
    let t = mesa(newTerrain(64, 2));
    t = { ...t, paintRules: [{ ground: ROCK, slope: [35, 90] }] };
    // Not repainted yet: the first mesa's rim is still the base. A second mesa far away is sculpted.
    const two = applyBrush(t, { brush: 'flatten', x: -22, z: -22, radius: 4, strength: 1000, target: 5, falloff: 0 });
    const f = terrainRulesFollow(t, two);
    expect(at(f, -22, -19)).toBe(ROCK);
    expect(at(f, -10, 0)).toBe(groundBase(f));
    expect(applyTerrainRules(f).terrain.materials.filter((m) => m > 0).length).toBeGreaterThan(f.materials.filter((m) => m > 0).length);
  });

  it('each Ground theme brings a starter set that is valid', () => {
    for (const theme of ['ground.meadow', 'ground.rocky', 'ground.snowfield', 'ground.urban', undefined]) {
      const rules = starterTerrainRules(theme);
      expect(rules.length).toBeGreaterThan(0);
      for (const r of rules) {
        expect(terrainRuleProblem(r)).toBeNull();
        expect(r.ground).not.toBe(groundBase({ groundTheme: theme }));
      }
    }
    expect(terrainRuleProblem({ ground: 'core.red_brick' })).toMatch(/not a ground/);
    expect(terrainRuleProblem({ ground: ROCK, slope: [50, 20] })).toMatch(/slope/);
  });

  it('are saved with the map, and a v70 map loads unchanged', () => {
    const t: TerrainData = { ...newTerrain(32, 2), paintRules: [{ ground: ROCK, slope: [35, 90], plants: 0 }, { ground: 'base', height: [-5, 0.5] }] };
    const load = (raw: unknown): MapDocument => {
      const r = loadMap(raw);
      if (!r.ok) throw new Error(r.issues.map((i) => i.message).join('; '));
      return r.map;
    };
    const back = load(JSON.parse(serializeMap(on(t))));
    expect(back.terrain!.paintRules).toEqual(t.paintRules);
    expect(MAP_FORMAT_VERSION).toBeGreaterThanOrEqual(70);
    const old = { ...JSON.parse(serializeMap(on(newTerrain(32, 2)))), formatVersion: 70 };
    const up = migrateMapDocument(old).doc as { formatVersion: number; terrain: Record<string, unknown> };
    expect(up.formatVersion).toBe(MAP_FORMAT_VERSION);
    expect(up.terrain).toEqual(old.terrain);
    expect(load(old).terrain!.paintRules).toBeUndefined();
    // A rule the format refuses.
    const bad = JSON.parse(serializeMap(on(t)));
    bad.terrain.paintRules[0].slope = [0, 120];
    expect(() => load(bad)).toThrow();
  });

  it('as actions without the browser: set, repaint, and a brush that paints as it sculpts, one undo step', () => {
    const a = new MapActions(on(newTerrain(64, 2)));
    expect(a.paintRules('starter')).toBe(0);
    expect(a.doc.terrain!.paintRules).toEqual(starterTerrainRules(a.doc.terrain!.groundTheme));
    const flat = a.doc;
    // A sculpt: the cliff is rock as the stroke ends, in the stroke's own undo step.
    a.brush('flatten', 0, 0, { radius: 8, y: 6, falloff: 0, holdMs: 3000, strength: 1 });
    const rock = a.doc.terrain!.materials.filter((m) => m > 0).length;
    expect(rock).toBeGreaterThan(8);
    expect(a.history).toEqual(['Auto-paint rules', 'Terrain flatten']);
    a.doc = flat;
    // With Auto-paint off the stroke paints nothing; Repaint the map does it.
    a.autoPaint = false;
    a.brush('flatten', 0, 0, { radius: 8, y: 6, falloff: 0, holdMs: 3000, strength: 1 });
    expect(a.doc.terrain!.materials.some((m) => m > 0)).toBe(false);
    expect(a.repaint()).toBe(rock);
    // Step lists.
    const log = a.runSteps([{ op: 'paintrules', rules: [{ ground: SNOW, height: [5, 50] }] }, { op: 'repaint' }]);
    expect(log.map((l) => l.ok)).toEqual([true, true]);
    expect(at(a.doc.terrain!, 0, 0)).toBe(SNOW);
    expect(() => a.paintRules([{ ground: 'core.red_brick' }])).toThrow(/rule 1/);
  });
});
