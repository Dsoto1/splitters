// What differs between the two finished builds: compare-dists.mjs <today dist> <b1 dist>
// Chunk names carry a hash of what is in them (and of what they load), and the revision is written into the code, so one
// changed file renames many. Both are put aside here, and what is left is a real difference in the code.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const [A, B] = process.argv.slice(2);
const SHA = { [A]: '3dcd041de7', [B]: 'b29237fb81' };
const walk = (d, r = '') => fs.readdirSync(path.join(d, r), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(d, path.join(r, e.name)) : [path.join(r, e.name)]));
const sha = (b) => createHash('sha256').update(b).digest('hex');
const load = (d) => {
  const files = walk(d);
  const hashed = files.filter((f) => f.startsWith('assets/')).map((f) => path.basename(f));
  const plain = (n) => n.replace(/-[\w-]{8}(\.\w+)$/, '-#$1');
  const names = new Map(hashed.map((n) => [n, plain(n)]));
  const one = new RegExp(hashed.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((x, y) => y.length - x.length).join('|'), 'g');
  const out = new Map();
  for (const f of files) {
    const raw = fs.readFileSync(path.join(d, f));
    const text = /\.(js|css|html|json|webmanifest)$/.test(f);
    const body = text ? raw.toString('utf8').replace(one, (n) => names.get(n)).replaceAll(SHA[d], 'REVISION') : raw;
    const key = f.startsWith('assets/') ? `assets/${plain(path.basename(f))}` : f;
    if (!out.has(key)) out.set(key, []);
    out.get(key).push({ f, raw: sha(raw), same: sha(body), body: text ? body : null, size: raw.length });
  }
  return { files, out };
};
const a = load(A), b = load(B);
const rawB = new Map(b.files.map((f) => [f, null]));
let identical = 0;
const flat = (x) => new Map([...x.out.values()].flat().map((e) => [e.f, e]));
const fa = flat(a), fb = flat(b);
for (const [f, e] of fa) if (fb.get(f)?.raw === e.raw) identical++;
console.log(`today ${a.files.length} files, b1 ${b.files.length}; the same name and content in both: ${identical}; only in their own name or content: today ${a.files.length - identical}, b1 ${b.files.length - identical}`);
const differ = [];
for (const key of new Set([...a.out.keys(), ...b.out.keys()])) {
  const x = [...(a.out.get(key) ?? [])], y = [...(b.out.get(key) ?? [])];
  for (let i = x.length - 1; i >= 0; i--) { const j = y.findIndex((e) => e.same === x[i].same); if (j >= 0) { y.splice(j, 1); x.splice(i, 1); } }
  if (x.length || y.length) differ.push({ key, x, y });
}
console.log(`with chunk names and the revision put aside, ${differ.length} differ:`);
for (const d of differ) {
  console.log(`  ${d.key}: today ${d.x.map((e) => `${e.f} (${e.size} bytes)`).join(', ') || '-'}; b1 ${d.y.map((e) => `${e.f} (${e.size} bytes)`).join(', ') || '-'}`);
  const [p, q] = [d.x[0]?.body, d.y[0]?.body];
  if (!p || !q) continue;
  let i = 0;
  while (i < p.length && p[i] === q[i]) i++;
  let j = 0;
  while (j < p.length - i && j < q.length - i && p[p.length - 1 - j] === q[q.length - 1 - j]) j++;
  console.log(`    the first difference is at ${i} and the last ends ${j} from the end: ${p.length - i - j} characters of today's, ${q.length - i - j} of B1's`);
  for (const [n, s] of [['today', p], ['b1', q]]) for (const m of s.matchAll(/shownTick|lagb1|lagB1|stampTick/g)) console.log(`      ${n}: …${s.slice(Math.max(0, m.index - 60), m.index + 110).replace(/\s+/g, ' ')}…`);
}
