// Runs a map's step list headless, through MapMaker's own actions (packages/shared/src/editor/mapActions.ts), and
// writes the map as MapMaker's Export would:
//   node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map in> <map out | -> <steps.json> [more steps.json…]
// The steps are the lists in docs/map-briefs/<map>/steps-*.json (their ops: docs/MAPMAKER_BUILD_TOOL.md section 10).
// Seconds on St. Jasper's, where the browser replay (tools/maps/replay-steps.mjs, kept to check a list against the real
// MapMaker) took minutes. Each step prints what it did; a step MapMaker would refuse stops the run with its reason and
// writes nothing. SEED=<n> gives new pieces repeatable ids (as MapMaker under ?test=1).
import { readFileSync, writeFileSync } from 'node:fs';
import { MapActions, createRng, loadMap, setIdRandom, type MapStep } from '../../packages/shared/src/index.ts';

const [mapIn, mapOut, ...stepFiles] = process.argv.slice(2);
if (!mapIn || !mapOut || !stepFiles.length) {
  console.error('usage: apply-steps.ts <map in> <map out | -> <steps.json> [more…]');
  process.exit(2);
}
if (process.env.SEED) setIdRandom(createRng(Number(process.env.SEED)));
const loaded = loadMap(readFileSync(mapIn, 'utf8'), undefined, { forEditing: true, openWithErrors: true });
if (!loaded.ok) {
  console.error(`can't open ${mapIn}: ${loaded.issues[0]?.message}`);
  process.exit(1);
}
const maker = new MapActions(loaded.map);
const t0 = performance.now();
for (const file of stepFiles) {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as MapStep[] | { steps: MapStep[] };
  const steps = Array.isArray(raw) ? raw : raw.steps;
  console.log(`${file}: ${steps.length} steps`);
  steps.forEach((s, i) => {
    try {
      const log = s.skip ? 'skipped (marked skip)' : maker.step(s);
      console.log(`  ${i + 1}. ${s.op}: ${log}`);
    } catch (e) {
      console.error(`  ${i + 1}. ${s.op}: ${(e as Error).message}${s.what ? ` (${String(s.what)})` : ''}`);
      process.exit(1);
    }
  });
}
const out = maker.exportJson();
if (mapOut !== '-') writeFileSync(mapOut, out);
console.log(`done in ${Math.round(performance.now() - t0)} ms${mapOut !== '-' ? `: ${mapOut}` : ''}`);
