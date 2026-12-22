// The built client CI's jobs share (the artifact `client-dist`), checked after each download: actions/download-artifact
// can stop partway through it without failing the step, and a job then tests half a build ("timed out waiting for
// http://127.0.0.1:4173", "Unexpected magic": lane B's train run 49156194806, four e2e shards and four perf gates).
//   node tools/ci/clientDist.mjs list <dist>    after the build: writes <dist>/ci-files.json, every file and its size
//   node tools/ci/clientDist.mjs check <dist>   after a download: exit 1, naming what is missing or short
// .github/actions/client-dist downloads, checks and downloads once more when the check fails.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** The list's name in the build; it doesn't list itself. */
export const LIST = 'ci-files.json';

/** Every file under `dir` with its size, by its path with forward slashes. Hidden ones are left out: upload-artifact doesn't take them. */
export function filesIn(dir) {
  const out = {};
  for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!e.isFile()) continue;
    const path = join(e.parentPath ?? e.path, e.name);
    const name = relative(dir, path).split(sep).join('/');
    if (name !== LIST && !name.split('/').some((part) => part.startsWith('.'))) out[name] = statSync(path).size;
  }
  return out;
}

export function writeList(dir) {
  const files = filesIn(dir);
  if (!Object.keys(files).length) throw new Error(`no files in ${dir}`);
  writeFileSync(join(dir, LIST), JSON.stringify(files));
  return files;
}

/** What is wrong with a downloaded build: '' when every listed file is there at its size. */
export function whatIsMissing(dir) {
  const list = join(dir, LIST);
  if (!existsSync(list)) return `no ${LIST} in ${dir}: the download stopped before it, or nothing was downloaded`;
  let want;
  try {
    want = JSON.parse(readFileSync(list, 'utf8'));
  } catch {
    return `${LIST} is cut off`;
  }
  const have = filesIn(dir);
  const bad = Object.entries(want)
    .filter(([name, size]) => have[name] !== size)
    .sort(([a], [b]) => (a < b ? -1 : 1));
  if (!bad.length) return '';
  const say = bad.slice(0, 5).map(([name, size]) => `${name} (${have[name] === undefined ? 'missing' : `${have[name]} of ${size} bytes`})`);
  return `${bad.length} of ${Object.keys(want).length} files missing or short: ${say.join(', ')}${bad.length > 5 ? ', …' : ''}`;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, dir] = process.argv.slice(2);
  if (cmd === 'list' && dir) console.log(`${Object.keys(writeList(dir)).length} files listed in ${join(dir, LIST)}`);
  else if (cmd === 'check' && dir) {
    const wrong = whatIsMissing(dir);
    console.log(wrong ? `::warning title=client-dist download::${wrong}` : `the whole build is here (${Object.keys(filesIn(dir)).length} files)`);
    process.exit(wrong ? 1 : 0);
  } else {
    console.error('usage: node tools/ci/clientDist.mjs list|check <dist>');
    process.exit(2);
  }
}
