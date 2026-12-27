// `pnpm test:changed`: vitest on what changed since the merge base with origin/main (vitest --changed), plus the
// unit tests that read a changed map file (maps/**/*.json), a changed file of content/ or the client's public/, or any
// other changed file as text (a style sheet, e2e/run.mjs, a workflow, a source file it searches).
// vitest follows imports, not files a test reads, so a map or a weapon's file alone would otherwise run none of them.
// CI's plan runs every unit test for such a change anyway.
//
//   node tools/ci/testChanged.mjs [--base <ref>] [extra vitest args]
//
// A test reads a map when its source (or a test helper it imports) names `maps/<id>.json`, reads the maps/ folder
// (`maps/` then a quote, or `maps/${…}`), names the maps/rotations or maps/botsets folder, or uses the arena
// helpers (ARENA_PATH, loadArena: maps/phase0_arena.json). It reads a content or public file when its source (or such a
// helper) names the file, or a folder above it (`content/weapons/`, `public/models/${…}`). It reads any other file as text
// when its source (or such a helper) names it, or a folder above it, anywhere but in an import. Tested in
// tools/ci/test/testChanged.test.mjs.
import { execFileSync, spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, posix, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** Where unit tests live (vitest.config.ts's include). */
export const TEST_DIRS = ['packages/client/test', 'packages/server/test', 'packages/shared/test', 'packages/host/test', 'tools/ci/test', 'tools/content/test'];

function walk(dir, out = []) {
  let names;
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.(ts|mjs|js)$/.test(n)) out.push(p);
  }
  return out;
}

/** Repo-relative path → source, for every file in the test folders (tests and their helpers). */
export function readTestSources(root = ROOT) {
  const out = {};
  for (const d of TEST_DIRS) for (const f of walk(join(root, d))) out[relative(root, f).split('\\').join('/')] = readFileSync(f, 'utf8');
  return out;
}

/** What a source reads from maps/: { any: reads the folder or a computed map, ids: maps it names, dirs: sub-folders }. */
export function mapReads(src) {
  const ids = new Set([...src.matchAll(/maps\/([A-Za-z0-9_-]+)\.json/g)].map((m) => m[1]));
  if (/\b(ARENA_PATH|loadArena)\b/.test(src)) ids.add('phase0_arena');
  const dirs = new Set([...src.matchAll(/maps\/(rotations|botsets|playlists)\b/g)].map((m) => m[1]));
  // Also `new URL('rotations/', mapsDir)`: a sub-folder of a maps/ folder variable.
  for (const m of src.matchAll(/['"`](rotations|botsets|playlists)\/['"`]/g)) dirs.add(m[1]);
  return { any: /maps\/(['"`]|\$\{)/.test(src), ids, dirs };
}

/**
 * What a source names of content/ and the client's public/: { files: whole files, dirs: folders it goes through }. A
 * folder is a path without an ending at the end of a string (`'content/weapons/'`) or before `${` (`content/tiles/${f}`).
 */
export function fileReads(src) {
  const files = new Set();
  const dirs = new Set();
  for (const [, path, slash] of src.matchAll(/\b((?:content|public)(?:\/[A-Za-z0-9_.-]+)*)(\/?)(?=['"`]|\$\{)/g)) (!slash && /\.[a-z0-9]+$/i.test(path) ? files : dirs).add(path);
  return { files, dirs };
}

/** Folders that say nothing about what is read: the repository, a package, a whole branch of it. They are where paths begin. */
const WHOLE = /^(\.|packages|packages\/[^/]+|tools|docs|e2e|infra|\.github|maps|content)$/;

/**
 * What the source of `file` (repo-relative) names beside its imports: { files, dirs }, repo-relative. A quoted path that
 * starts with a dot is taken from the source's own folder; any other from the repository, from its package and from every
 * folder the source names (`const SRC = new URL('../src/', …)`, then `new URL('style.css', SRC)`). A name without an
 * ending counts as both a file and a folder, a path cut off by `${` as its folder.
 */
export function textReads(src, file) {
  const plain = src.replace(/\b(?:from|import)\s*\(?\s*(['"`])[^'"`\n]+\1|\bvi\.mock\(\s*(['"`])[^'"`\n]+\2/g, '');
  const here = posix.dirname(file);
  const dotted = [];
  const others = [];
  for (const [, path, end] of plain.matchAll(/['"`]([\w@.][\w@./-]*)(['"`]|\$\{)/g)) {
    const whole = end === '${' ? path.slice(0, path.lastIndexOf('/') + 1) : path;
    if (!whole || (!whole.includes('/') && !/\.[a-z]+$/.test(whole))) continue;
    (/^\.\.?(\/|$)/.test(whole) ? dotted : others).push(whole);
  }
  const files = new Set();
  const dirs = new Set();
  const add = (path) => {
    const at = path.replace(/\/$/, '');
    if (at.startsWith('..')) return;
    if (!/\/$/.test(path)) files.add(at);
    if (!/\.[a-z]+$/.test(at) && !WHOLE.test(at)) dirs.add(at);
  };
  const bases = new Set(['.', here.split('/').slice(0, 2).join('/')]);
  for (const p of dotted) {
    const at = posix.join(here, p);
    add(at);
    if (/\/$/.test(p) || !/[^./]\.[a-z]+$/.test(p)) bases.add(at.replace(/\/$/, ''));
  }
  for (const p of others) for (const b of bases) add(posix.join(b, p));
  return { files, dirs };
}

/** The test files (sorted) for which `needs` says yes to what they read, or what a helper they import (`./name`) reads. */
function testsReading(sources, read, needs) {
  const reads = Object.fromEntries(Object.entries(sources).map(([f, src]) => [f, read(src, f)]));
  const helperOf = (file, name) => Object.keys(sources).find((f) => f !== file && f.startsWith(file.slice(0, file.lastIndexOf('/') + 1)) && f.slice(f.lastIndexOf('/') + 1).replace(/\.(ts|mjs|js)$/, '') === name);
  const hits = [];
  for (const [file, src] of Object.entries(sources)) {
    if (!/\.test\.(ts|mjs|js)$/.test(file)) continue;
    const r = [reads[file]];
    for (const m of src.matchAll(/from ['"]\.\/([A-Za-z0-9_-]+)(?:\.(?:ts|mjs|js))?['"]/g)) {
      const h = helperOf(file, m[1]);
      if (h && !/\.test\./.test(h)) r.push(reads[h]);
    }
    if (needs(r)) hits.push(file);
  }
  return hits.sort();
}

/** The test files a set of changed paths needs because they read changed files of content/ or packages/client/public/. */
export function fileTestsFor(changed, sources) {
  const paths = changed.map((p) => p.replace(/^packages\/client\/public\//, 'public/')).filter((p) => /^(content|public)\//.test(p));
  if (!paths.length) return [];
  return testsReading(sources, fileReads, (r) => r.some((x) => paths.some((p) => x.files.has(p) || [...x.dirs].some((d) => p.startsWith(`${d}/`)))));
}

/** The notes, which change with every landing: the tests that name them write their own in a trial repository. */
const NOTES = /^(HANDOFF|CHANGELOG)\.md$|^docs\/QUEUE\.md$/;

/** The test files a set of changed paths needs because they read one of them as text (maps/, content/ and public/ have rules of their own, above and below). */
export function textTestsFor(changed, sources) {
  const paths = changed.filter((p) => !/^(maps|content|packages\/client\/public)\//.test(p) && !NOTES.test(p));
  if (!paths.length) return [];
  return testsReading(sources, textReads, (r) => r.some((x) => paths.some((p) => x.files.has(p) || [...x.dirs].some((d) => p.startsWith(`${d}/`)))));
}

/**
 * The test files (repo-relative, sorted) a set of changed paths needs because they read changed map files.
 * `sources`: readTestSources(). A test inherits what the helper files it imports (`./name`) read.
 */
export function mapTestsFor(changed, sources) {
  const maps = changed.map((p) => /^maps\/(?:(rotations|botsets|playlists)\/)?([^/]+)\.json$/.exec(p)).filter(Boolean);
  const other = changed.some((p) => /^maps\//.test(p) && !/^maps\/(?:(rotations|botsets|playlists)\/)?[^/]+\.json$/.test(p));
  if (!maps.length && !other) return [];
  return testsReading(sources, mapReads, (r) => other || r.some((x) => x.any) || maps.some(([, dir, id]) => r.some((x) => (dir ? x.dirs.has(dir) : x.ids.has(id)))));
}

function changedFiles(base) {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
  let mergeBase;
  try {
    mergeBase = git('merge-base', 'HEAD', base);
  } catch {
    return null;
  }
  const files = new Set();
  for (const out of [git('diff', '--name-only', mergeBase, 'HEAD'), git('diff', '--name-only', 'HEAD'), git('ls-files', '--others', '--exclude-standard')]) for (const f of out.split('\n')) if (f) files.add(f);
  return [...files];
}

/** The test files vitest itself picks for `--changed <base>`, by what they import; null when it can't say. */
function chosenByImports(base) {
  const r = spawnSync('pnpm', ['exec', 'vitest', 'list', '--filesOnly', '--changed', base], { cwd: ROOT, encoding: 'utf8' });
  return r.status === 0 ? new Set(r.stdout.split('\n').map((l) => l.trim()).filter((l) => /\.test\.(ts|mjs|js)$/.test(l))) : null;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const argv = process.argv.slice(2);
  const i = argv.indexOf('--base');
  const base = i >= 0 ? argv.splice(i, 2)[1] : 'origin/main';
  const run = (args) => spawnSync('pnpm', ['exec', 'vitest', 'run', ...args], { cwd: ROOT, stdio: 'inherit' }).status ?? 1;
  const changed = changedFiles(base);
  const chosen = changed && chosenByImports(base);
  if (!chosen) process.exit(run(['--changed', base, ...argv]));
  const sources = readTestSources();
  const reading = [...new Set([...mapTestsFor(changed, sources), ...fileTestsFor(changed, sources), ...textTestsFor(changed, sources)])].filter((f) => !chosen.has(f)).sort();
  if (reading.length) console.log(`${chosen.size} unit test files import what changed. Also the ${reading.length} that read a changed file:\n  ${reading.join('\n  ')}\n`);
  if (!chosen.size && !reading.length) {
    console.log('No unit test touches what changed.');
    process.exit(0);
  }
  // By name, in one run: vitest without a name would run them all.
  process.exit(run([...chosen, ...reading, ...argv]));
}
