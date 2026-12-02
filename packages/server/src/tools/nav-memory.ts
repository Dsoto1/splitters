import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cachedWallSections, initPhysics, loadMap, mapAsPlayed, type MapDocument } from '@tiletrigger/shared';
import { initNavigation, lastSoloReport, recastWasmBytes, validateMapNavigation } from '@tiletrigger/shared/match';

/**
 * MapMaker's navigation check, headless, with what its build costs (docs/perf/2026-11-29-mapmaker-stjasper.md, fix 1b):
 * the navmesh input's bounds and triangles, Recast's grid and spans, Recast's WebAssembly memory before and after each
 * big step, and the process's peak memory.
 *
 *   pnpm --filter @tiletrigger/server exec tsx src/tools/nav-memory.ts [map id or file] [--walls]
 *   --walls marks every set piece's and tile's walls breakable first (the owner's remix of St. Jasper's marked the campus's).
 */
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const walls = process.argv.includes('--walls');
const id = args[0] ?? 'st_johns';
const mapsDir = fileURLToPath(new URL('../../../../maps/', import.meta.url));
const path = id.endsWith('.json') ? resolve(process.env.INIT_CWD ?? process.cwd(), id) : `${mapsDir}${id}.json`;
await Promise.all([initPhysics(), initNavigation()]);
const mb = (n: number) => `${Math.round(n / 1048576)} MB`;
const loaded = loadMap(readFileSync(path, 'utf8'), undefined, { forEditing: true });
if (!loaded.ok) throw new Error(`${id} does not load`);
let doc: MapDocument = loaded.map;
if (walls)
  doc = {
    ...doc,
    classicStructure: { ...doc.classicStructure, tiles: doc.classicStructure.tiles.map((t) => ({ ...t, breakWalls: {} })) },
    setPieces: (doc.setPieces ?? []).map((p) => ({ ...p, breakWalls: {} })),
  };
const played = mapAsPlayed(doc);
const rss0 = process.memoryUsage().rss;
const t0 = performance.now();
const r = validateMapNavigation(played, false, { computed: true, prebuilt: true });
const ms = performance.now() - t0;
const b = lastSoloReport()!;
const m = process.memoryUsage();
console.log(`${doc.metadata.name}: ${cachedWallSections(played).length} breakable wall sections · check ${Math.round(ms)} ms, ${r.issues.length} issues, navmesh ${mb(r.prebuilt?.nav.mesh.byteLength ?? 0)}`);
console.log(`  input: ${b.triangles.toLocaleString('en-GB')} triangles, bounds x ${b.bbMin[0].toFixed(0)}..${b.bbMax[0].toFixed(0)}, y ${b.bbMin[1].toFixed(1)}..${b.bbMax[1].toFixed(1)}, z ${b.bbMin[2].toFixed(0)}..${b.bbMax[2].toFixed(0)}`);
console.log(`  grid ${b.grid.width} × ${b.grid.height} = ${(b.grid.width * b.grid.height / 1e6).toFixed(2)} M cells, ${(b.spans / 1e6).toFixed(2)} M spans`);
console.log(`  Recast memory: ${mb(b.wasm.before)} before, ${mb(b.wasm.heightfield)} heightfield, ${mb(b.wasm.compact)} compact, ${mb(b.wasm.done)} done, ${mb(recastWasmBytes())} now`);
console.log(`  process: rss ${mb(rss0)} → ${mb(m.rss)}, script heap ${mb(m.heapUsed)}`);
