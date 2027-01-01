// Writes the fixtures of packages/shared/test/mapActions.test.ts from git history: for each step list below, the map as
// it stood before the commit that applied the list through the browser (brotli, as committed then) and what the
// browser's run changed (test/stepChanges.ts), with the list as it was at that commit when it has grown since.
//   node --experimental-transform-types --no-warnings tools/maps/step-fixtures.ts
// Needs the commits (a clone with history back to 2026-11-27).
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { brotliCompressSync, constants } from 'node:zlib';
import { loadMap, type MapDocument } from '../../packages/shared/src/index.ts';
import { stepChanges } from '../../packages/shared/test/stepChanges.ts';

/**
 * [step list, commit that applied it in MapMaker, map]: one case per kind of step, the lists whose run is clean. A
 * fourth entry is the list as git keeps it, for one whose file had another name at that commit.
 */
export const STEP_CASES: [string, string, string, string?][] = [
  ['steps-15-aldergrove-south.json', '017f6c79f', 'st_johns', '41528b0624674814b549348e621dbdb2af1fb731'],
  ['steps-9-chapel.json', 'c4bffb732', 'st_johns'],
  ['steps-14-gym-pool.json', '6c6a663cb', 'st_johns'],
  ['steps-13-chapel-aisles.json', '487c46f4e', 'st_johns'],
  ['steps-11-cairn.json', 'e90a99108', 'st_johns'],
  ['steps-14.json', '9bde13740', 'st_johns'],
  ['steps-15-coverage.json', '09bf9d0bc', 'test_coverage'],
  ['steps-14-coverage.json', '6c6a663cb', 'test_coverage'],
  ['steps-9-coverage.json', '6e425904d', 'test_coverage'],
];

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT = `${ROOT}packages/shared/test/fixtures/steps`;
const git = (s: string) => execSync(`git -C ${ROOT} show ${s}`, { maxBuffer: 1 << 28 }).toString();
const load = (t: string): MapDocument => {
  const r = loadMap(t, undefined, { forEditing: true, openWithErrors: true });
  if (!r.ok) throw new Error(r.issues[0]?.message);
  return r.map;
};
/** A list without its words for people (what a step is, why, notes): only these may have changed since. */
const WORDS = new Set(['$comment', 'about', 'what', 'why', 'note']);
const bare = (t: string) => JSON.stringify(JSON.parse(t), (k, v) => (WORDS.has(k) ? undefined : v));
for (const [list, commit, map, blob] of STEP_CASES) {
  const name = list.replace(/^steps-|\.json$/g, '');
  const baseText = git(`${commit}^:maps/${map}.json`);
  // The map before, shared by the cases that start from the same one (named by its hash).
  const base = `${createHash('sha256').update(baseText).digest('hex').slice(0, 10)}.json.br`;
  writeFileSync(`${OUT}/${base}`, brotliCompressSync(Buffer.from(baseText), { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } }));
  const then = bare(git(blob ?? `${commit}:docs/map-briefs/st_johns/${list}`));
  const now = bare(readFileSync(`${ROOT}docs/map-briefs/st_johns/${list}`, 'utf8'));
  const changes = stepChanges(load(baseText), load(git(`${commit}:maps/${map}.json`)));
  const fixture = { list, commit, map, base, ...(then !== now ? { steps: JSON.parse(then) } : {}), changes };
  writeFileSync(`${OUT}/${name}.expected.json`, `${JSON.stringify(fixture, null, 1)}\n`);
  console.log(name, `${(baseText.length / 1024) | 0} KB map`, then !== now ? '(list as it was then)' : '');
}
