// Which prop models cost draws of their own. The game merges the still copies of a model into its square's one mesh a material while
// vertices at full detail x copies stay within MERGE_MODEL_VERTICES (client game/propBatches.ts); past that they draw as batches:
// one a level of detail, square and material. Fewer than 8 copies that don't merge: one draw a material in view.
//   node --experimental-transform-types --no-warnings kinds.ts <map.json> [<other map.json>]     with two: what changed between them
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { gzipSync } from 'node:zlib';
const s: any = await import('../../../packages/shared/src/index.ts');
const root = new URL('../../../', import.meta.url);
const src = readFileSync(new URL('packages/client/src/game/propBatches.ts', root), 'utf8');
const LIMIT = Number(src.match(/MERGE_MODEL_VERTICES = ([\d_]+)/)![1]!.replaceAll('_', ''));
const files = new Map<string, { bytes: number; zipped: number; vertices: number; triangles: number[]; materials: number; opaque: boolean }>();
function read(file: string) {
  let f = files.get(file);
  if (f) return f;
  const b = readFileSync(new URL(`packages/client/public/${file}`, root));
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const levels = new Map<number, any[]>();
  for (const n of j.nodes ?? []) if (n.mesh !== undefined) levels.set(n.extras?.lod ?? 0, [...(levels.get(n.extras?.lod ?? 0) ?? []), ...j.meshes[n.mesh].primitives]);
  const full = levels.get(0) ?? [];
  const mats = [...new Set(full.map((p) => p.material))].map((m) => j.materials?.[m]);
  f = {
    bytes: b.length,
    zipped: gzipSync(b).length,
    vertices: full.reduce((n, p) => n + j.accessors[p.attributes.POSITION].count, 0),
    triangles: [...levels].sort((a, b) => a[0] - b[0]).map(([, ps]) => ps.reduce((n, p) => n + (p.indices === undefined ? j.accessors[p.attributes.POSITION].count : j.accessors[p.indices].count) / 3, 0)),
    materials: mats.length,
    opaque: mats.every((m) => !m || ((m.alphaMode ?? 'OPAQUE') === 'OPAQUE' && (m.pbrMetallicRoughness?.baseColorFactor?.[3] ?? 1) >= 0.99)),
  };
  files.set(file, f);
  return f;
}
function look(path: string) {
  const map = s.loadMap(readFileSync(path, 'utf8')).map;
  const by = new Map<string, any>();
  for (const e of map.entities) {
    if (e.kind !== 'prop' || e.model.startsWith('env.')) continue;
    const file = s.kitModelFile(e.model, e.variant) ?? s.getProp(e.model)?.file;
    if (!file) continue;
    const k = by.get(file) ?? { file, copies: 0, breakable: 0 };
    k.copies++;
    if (s.isBreakableProp(e, !!map.metadata.destruction)) k.breakable++;
    by.set(file, k);
  }
  for (const k of by.values()) {
    const f = read(k.file);
    Object.assign(k, f, { product: f.vertices * k.copies });
    k.how = k.breakable === k.copies ? (k.copies >= 8 ? 'batches (it breaks)' : 'one by one (it breaks)') : f.opaque && k.product <= LIMIT ? 'merged' : k.copies >= 8 ? 'batches' : 'one by one';
  }
  return by;
}
const maps = process.argv.slice(2).map((p) => [basename(p, '.json'), look(p)] as const);
for (const [name, by] of maps) {
  const all = [...by.values()], n = (how: string) => all.filter((k) => k.how.startsWith(how));
  const sum = (ks: any[], f: (k: any) => number) => ks.reduce((t, k) => t + f(k), 0);
  console.log(`${name}: ${sum(all, (k) => k.copies)} props of ${all.length} model files; merged ${n('merged').length} files (${sum(n('merged'), (k) => k.copies)} props), batches ${n('batches').length} (${sum(n('batches'), (k) => k.copies)}), one by one ${n('one by one').length} (${sum(n('one by one'), (k) => k.copies)}); the merge's limit is ${LIMIT} vertices x copies; the files hold ${(sum(all, (k) => k.bytes) / 1e6).toFixed(1)} MB, ${(sum(all, (k) => k.zipped) / 1e6).toFixed(1)} MB zipped`);
}
const line = (k: any) => `${k.copies} x ${k.vertices} = ${Math.round(k.product / 1000)}k, ${k.how}`;
if (maps.length === 1) for (const k of [...maps[0]![1].values()].filter((k) => k.how !== 'merged').sort((a, b) => b.product - a.product)) console.log(`  ${k.file}: ${line(k)}; triangles ${k.triangles.join('/')}${k.materials > 1 ? `; ${k.materials} materials` : ''}`);
else {
  const [[, a], [, b]] = maps as any;
  const files2 = [...new Set([...a.keys(), ...b.keys()])] as string[];
  const cost = (k: any) => (k && k.how !== 'merged' ? k.product : 0);
  for (const f of files2.filter((f) => (a.get(f)?.how ?? '-') !== (b.get(f)?.how ?? '-')).sort((x, y) => Math.max(cost(b.get(y)), cost(a.get(y))) - Math.max(cost(b.get(x)), cost(a.get(x))))) if (cost(a.get(f)) || cost(b.get(f))) console.log(`  ${f}: ${a.get(f) ? line(a.get(f)) : 'none'}  ->  ${b.get(f) ? line(b.get(f)) : 'none'}`);
}
