import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_NAV_CELLS, NavWorld, initNavigation, lastSoloReport, recastWasmBytes } from '../src/nav/index.ts';
import { buildMapGeometry, cachedWallSections, initPhysics, loadMap, mapAsPlayed, type MapDocument, type WorldBox } from '../src/index.ts';
import { validateMapNavigation } from '../src/sim/mapNav.ts';
import { loadArena } from './helpers.ts';

/**
 * The navigation check's memory (docs/perf/2026-11-29-mapmaker-stjasper.md, fix 1): what a build is given and costs
 * is reported (nav/solo.ts lastSoloReport), a grid past MAX_NAV_CELLS stops with an error instead of asking Recast for
 * gigabytes, and a breakable wall section's placeholder bounds (y = -10,000 for a section with no boxes) never reach
 * the navmesh's input.
 */
beforeAll(() => Promise.all([initNavigation(), initPhysics()]));

describe('navmesh build memory', () => {
  it('reports the build: its bounds, grid, spans and Recast memory', () => {
    const nav = NavWorld.build(buildMapGeometry(loadArena()));
    const r = lastSoloReport()!;
    expect(r.triangles).toBeGreaterThan(0);
    expect(r.grid.width * r.grid.height).toBeGreaterThan(0);
    expect(r.grid.width).toBe(Math.ceil((r.bbMax[0] - r.bbMin[0]) / 0.2));
    expect(r.spans).toBeGreaterThan(0);
    expect(r.wasm.done).toBeGreaterThan(0);
    expect(recastWasmBytes()).toBeGreaterThanOrEqual(r.wasm.done);
    nav.destroy();
  });

  it('stops a build past MAX_NAV_CELLS with an error, without allocating it', () => {
    // A floor 4 km away from the arena: a grid of hundreds of millions of cells.
    const far: WorldBox = { min: [4000, -0.5, 4000], max: [4004, 0, 4004], kind: 'floor', sourceId: 'far' };
    const before = recastWasmBytes();
    expect(() => NavWorld.build([...buildMapGeometry(loadArena()), far])).toThrow(/past the 16 M cells/);
    expect(lastSoloReport()!.grid.width * lastSoloReport()!.grid.height).toBeGreaterThan(MAX_NAV_CELLS);
    // (Nothing grew for it: the heightfield was never made.)
    expect(recastWasmBytes()).toBe(before);
  });

  it("keeps breakable walls' placeholder bounds out of St. Jasper's navmesh input", { timeout: 120_000 }, () => {
    const loaded = loadMap(readFileSync(new URL('../../../maps/st_johns.json', import.meta.url), 'utf8'), undefined, { forEditing: true });
    if (!loaded.ok) throw new Error('st_johns does not load');
    // Every set piece's walls breakable (as the owner's remix marked the campus's).
    const doc: MapDocument = { ...loaded.map, setPieces: (loaded.map.setPieces ?? []).map((p) => ({ ...p, breakWalls: {} })) };
    const played = mapAsPlayed(doc);
    expect(cachedWallSections(played).length).toBeGreaterThan(0);
    const r = validateMapNavigation(played, false);
    expect(r.audit).toBeTruthy();
    const b = lastSoloReport()!;
    // The 400 × 300 m map and its ground, nothing at y = -10,000 or far outside.
    expect(b.bbMin[1]).toBeGreaterThan(-100);
    expect(b.bbMax[0] - b.bbMin[0]).toBeLessThan(410);
    expect(b.bbMax[2] - b.bbMin[2]).toBeLessThan(310);
    expect(b.grid.width * b.grid.height).toBeLessThan(3_100_000);
  });
});
