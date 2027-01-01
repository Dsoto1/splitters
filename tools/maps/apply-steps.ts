// Runs a map's step list headless, through MapMaker's own actions (packages/shared/src/editor/mapActions.ts), and
// writes the map as MapMaker's Export would:
//   node --experimental-transform-types --no-warnings tools/maps/apply-steps.ts <map in> <map out | -> <steps.json> [more steps.json…]
// The steps are the lists in docs/map-briefs/<map>/steps-*.json (their ops: docs/MAPMAKER_BUILD_TOOL.md section 10).
// Seconds on St. Jasper's, where the browser replay (tools/maps/replay-steps.mjs, kept to check a list against the real
// MapMaker) took minutes. Each step prints what it did; a step MapMaker would refuse stops the run with its reason and
// writes nothing. SEED=<n> gives new pieces repeatable ids (as MapMaker under ?test=1).
import { readFileSync, writeFileSync } from 'node:fs';
import { MapActions, createRng, loadMap, replacePropsCommand, setIdRandom, type MapStep, type ReplaceSize } from '../../packages/shared/src/index.ts';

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

/**
 * `replace`: the prop inspector's Replace all (`from`, `to` as `<id>` or `<id>#<variant>`, `size` as its Size row, height if not said, `turn` in
 * quarter turns). Each piece keeps its id, place and name. `count`, if said, is how many it must find: the step stops otherwise.
 */
function replaceAll(s: MapStep): string {
  const { from, to, size = 'height', turn = 0, count } = s as unknown as { from: string; to: string; size?: ReplaceSize; turn?: number; count?: number };
  const cmd = replacePropsCommand(maker.doc, from, to, size, turn, maker.viewDoc());
  const n = cmd.kind === 'updateEntities' ? cmd.after.length : 0;
  if (!n || (count !== undefined && n !== count)) throw new Error(`${n} of ${from} replaced with ${to}, ${count ?? 'one or more'} expected`);
  maker.run('Replace all', cmd);
  return `${n} of ${from} now ${to}${turn ? `, turned by ${turn * 90}°` : ''}`;
}

/** `carry`: blocks ticked in a mover's inspector, under Carries (`mover` its id; the block by `id` or `find`). One that another mover carries isn't offered there. */
function carry(s: MapStep): string {
  const { mover, id, find } = s as unknown as { mover: string; id?: string; find?: Parameters<MapActions['find']>[0] };
  const m = maker.doc.entities.find((e) => e.id === mover);
  const b = maker.doc.entities.find((e) => e.id === (find ? maker.find(find) : id));
  if (m?.kind !== 'mover' || b?.kind !== 'block') throw new Error(`no mover ${mover}, or no such block`);
  if (maker.doc.entities.some((e) => e.kind === 'mover' && e.blocks.includes(b.id))) throw new Error(`${b.id} rides on a mover already`);
  maker.updateEntity(m.id, 'Carry blocks', { blocks: [...m.blocks, b.id] });
  return `${mover} carries ${b.id}`;
}

const t0 = performance.now();
for (const file of stepFiles) {
  const raw = JSON.parse(readFileSync(file, 'utf8')) as MapStep[] | { steps: MapStep[] };
  const steps = Array.isArray(raw) ? raw : raw.steps;
  console.log(`${file}: ${steps.length} steps`);
  steps.forEach((s, i) => {
    try {
      const log = s.skip ? 'skipped (marked skip)' : s.op === 'replace' ? replaceAll(s) : s.op === 'carry' ? carry(s) : maker.step(s);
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
