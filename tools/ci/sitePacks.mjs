// The built site cut into packs, so an update downloads only what changed (docs/design/2026-12-29-site-packs.md).
//
//   node tools/ci/sitePacks.mjs pack <dist> <out> <build.json>
//       <out>/packs/tiletrigger-pack-<sha256>.tar.gz   the packs, named after their content
//       <out>/tiletrigger-client-<sha>.manifest.json.gz   the commit, every pack and every file: what CI signs
//   node tools/ci/sitePacks.mjs upload <manifest> <packs dir> <release's assets.json>
//       the packs (paths, one a line) that release doesn't hold yet, whole
//   node tools/ci/sitePacks.mjs stale <release's assets.json> <manifest>…
//       the packs in that release none of these manifests names
//
// The box side is infra/tiletrigger-update.sh (packs_py).
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';

export const TABLE = JSON.parse(readFileSync(new URL('./site-packs.json', import.meta.url), 'utf8')).groups;
/** A pack this large asks for a higher number in the table. */
export const LARGE_PACK = 24e6;

/** A file's name without its folder, level of detail, map kind or ending: a model's files stay in one pack. */
const stem = (path) => basename(path).replace(/(_(lod\d*|clips|far|low|n|orm|d|e))?\.[^.]+$/, '');

/** The pack a file of the site goes in: from its folder and base name alone, so a new file changes one pack. */
export function packOf(path, table = TABLE) {
  const parts = path.split('/');
  if (parts.length === 1 || parts[0] === 'assets') return 'code';
  const two = parts.slice(0, 2).join('/');
  const group = parts.length > 2 && table[two] ? two : parts[0];
  const n = table[group];
  if (!n) return 'small';
  return `${group.replace('/', '-')}.${Number.parseInt(createHash('sha256').update(stem(path)).digest('hex').slice(0, 8), 16) % n}`;
}

const byName = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

function filesOf(dir, at = '') {
  return readdirSync(join(dir, at), { withFileTypes: true }).flatMap((e) => {
    const path = at ? `${at}/${e.name}` : e.name;
    if (e.isDirectory()) return filesOf(dir, path);
    if (!e.isFile()) throw new Error(`${path} is not a plain file`);
    return [path];
  });
}

const hashOf = (file) =>
  new Promise((done, fail) => {
    const h = createHash('sha256');
    createReadStream(file)
      .on('data', (d) => h.update(d))
      .on('error', fail)
      .on('end', () => done(h.digest('hex')));
  });

/** Same files, same bytes: names in order, owner root, one mode, no times (the commit's would rename every pack). */
const tarball = (dist, list, out) =>
  new Promise((done, fail) => {
    const p = spawn('bash', ['-c', 'set -o pipefail; tar --format=gnu --owner=0 --group=0 --numeric-owner --mode=0644 --mtime=@0 --no-recursion --verbatim-files-from -C "$0" -cf - -T - | gzip -9 -n > "$1"', dist, out], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('error', fail).on('close', (code) => (code ? fail(new Error(`packing ${out} failed`)) : done()));
    p.stdin.end(`${list.join('\n')}\n`);
  });

async function pool(items, n, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await work(queue.shift()); }));
}

export async function pack(dist, out, build, table = TABLE) {
  const paths = filesOf(dist).sort(byName);
  const lists = new Map();
  for (const p of paths) {
    if (/[\n\r\\]/.test(p)) throw new Error(`a file name the box refuses: ${JSON.stringify(p)}`);
    const key = packOf(p, table);
    lists.set(key, [...(lists.get(key) ?? []), p]);
  }
  const dir = join(out, 'packs');
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const names = [...lists.keys()].sort(byName);
  const packs = new Map();
  await pool(names, availableParallelism(), async (key) => {
    const tmp = join(dir, `${key}.part`);
    await tarball(dist, lists.get(key), tmp);
    const sha256 = await hashOf(tmp);
    renameSync(tmp, join(dir, `tiletrigger-pack-${sha256}.tar.gz`));
    packs.set(key, { name: key, sha256, size: statSync(join(dir, `tiletrigger-pack-${sha256}.tar.gz`)).size });
  });
  const files = {};
  for (const p of paths) files[p] = [await hashOf(join(dist, p)), statSync(join(dist, p)).size, names.indexOf(packOf(p, table))];
  const { sha, version, commitTime, builtAt, hub, run } = build;
  const manifest = { format: 1, name: 'tiletrigger-client', sha, version, commitTime, builtAt, hub, run, packs: names.map((k) => packs.get(k)), files };
  const file = join(out, `tiletrigger-client-${sha}.manifest.json.gz`);
  writeFileSync(file, gzipSync(JSON.stringify(manifest), { level: 9 }));
  return { manifest, file };
}

export const readManifest = (file) => JSON.parse(gunzipSync(readFileSync(file)).toString());
const packFile = (p) => `tiletrigger-pack-${p.sha256}.tar.gz`;

/** The packs of a manifest a release lacks. One there with another size, or not fully uploaded, goes up again. */
export function toUpload(manifest, assets) {
  const whole = new Map(assets.filter((a) => (a.state ?? 'uploaded') === 'uploaded').map((a) => [a.name, a.size]));
  return manifest.packs.filter((p) => whole.get(packFile(p)) !== p.size).map(packFile);
}

/** The packs in a release no manifest names. */
export function stale(assets, manifests) {
  const named = new Set(manifests.flatMap((m) => m.packs.map(packFile)));
  return assets.map((a) => a.name).filter((n) => /^tiletrigger-pack-[0-9a-f]{64}\.tar\.gz$/.test(n) && !named.has(n));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [cmd, ...a] = process.argv.slice(2);
  const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
  if (cmd === 'pack') {
    const { manifest, file } = await pack(a[0], a[1], json(a[2]));
    const total = manifest.packs.reduce((n, p) => n + p.size, 0);
    console.log(`packed ${Object.keys(manifest.files).length} files in ${manifest.packs.length} packs (${total} bytes), ${basename(file)} ${statSync(file).size} bytes`);
    for (const p of manifest.packs) if (p.size > LARGE_PACK) console.log(`::warning title=A large site pack::${p.name} is ${p.size} bytes: raise its folder's number in tools/ci/site-packs.json`);
  } else if (cmd === 'upload') {
    for (const n of toUpload(readManifest(a[0]), json(a[2]).assets)) console.log(join(a[1], n));
  } else if (cmd === 'stale') {
    for (const n of stale(json(a[0]).assets, a.slice(1).map(readManifest))) console.log(n);
  } else {
    console.error(`usage: ${basename(dirname(fileURLToPath(import.meta.url)))}/sitePacks.mjs pack|upload|stale …`);
    process.exit(2);
  }
}
