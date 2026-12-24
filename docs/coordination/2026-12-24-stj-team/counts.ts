// What a copy of a map holds against its limits, as the game counts it (set pieces laid out):
//   node --experimental-transform-types --no-warnings counts.ts <map.json> [more copies…]
// Solid blocks, props, kinds of prop and lights as packages/shared/src/map/validate.ts counts them; the draw estimate as
// MapMaker's budget bar. The last column names the copy's content, so that two people can see they stand on the same map: every
// export stamps a new version id and date, so those two are left out of it.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const root = new URL('../../../', import.meta.url).href;
const s = await import(`${root}packages/shared/src/index.ts`);
const over = [3000, 1500, 120, 256, 136];
const content = (text: string) =>
  createHash('sha256')
    .update(JSON.stringify(JSON.parse(text), (k, v) => (k === 'versionId' || k === 'releasedAt' ? undefined : v)))
    .digest('hex')
    .slice(0, 12);
console.log('solid blocks / 3000 | props / 1500 | kinds / 120 | lights / 256 | draws / 136 | tiles | file | copy | content');
for (const file of process.argv.slice(2)) {
  const text = readFileSync(file, 'utf8');
  const r = s.loadMap(text);
  if (!r.ok) {
    console.log(`${basename(file)}: can't be loaded: ${r.issues[0]?.message}`);
    process.exitCode = 1;
    continue;
  }
  const e = r.map.entities;
  const dynamic = s.dynamicBlockIds(r.map);
  const props = e.filter((x: { kind: string; model?: string }) => x.kind === 'prop' && !s.isEnvModel(x.model));
  const n = [
    e.filter((x: { kind: string; id: string }) => x.kind === 'block' && !dynamic.has(x.id)).length,
    props.length,
    new Set(props.map((x: { model: string }) => x.model)).size,
    e.filter((x: { kind: string }) => x.kind === 'light').length,
    s.countBudgets(JSON.parse(text)).draws,
  ];
  console.log([...n.map((v, i) => `${v}${v > over[i]! ? ' OVER' : ''}`), r.map.classicStructure.tiles.length, `${Math.round(text.length / 1024)} KB`, basename(file), content(text)].join(' | '));
}
