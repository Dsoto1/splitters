// kit-by-map.mts: how many (square of 128 m, surface) pairs our own kit's still, merged furniture makes on every map: each pair is one draw where its square is in view.
// (A weathered piece's surface is a material of its own today: content/models.ts, atlasKind.) Run from a checkout: [OUT=rows.json] node --experimental-transform-types kit-by-map.mts [map files]. The maps of the campaign's third sector, and of a convergence that names it, stay unopened and unnamed.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const cwd = process.cwd(), s: any = await import(`${cwd}/packages/shared/src/index.ts`);
const LIMIT = Number(readFileSync(`${cwd}/packages/client/src/game/propBatches.ts`, 'utf8').match(/MERGE_MODEL_VERTICES = ([\d_]+)/)![1]!.replaceAll('_', ''));
const c = JSON.parse(readFileSync(`${cwd}/content/campaign.json`, 'utf8')), third = c.sectors[2], ids = (m: any[]) => m.map((x) => (typeof x === 'string' ? x : (x.map ?? x.id)));
const shut = new Set([...ids(third.maps), ...c.convergences.filter((v: any) => v.sectors.includes(third.id)).flatMap((v: any) => ids(v.maps))]);
const files = new Map<string, any>();
const read = (file: string) => {
  let f = files.get(file); if (f) return f;
  const b = readFileSync(`${cwd}/packages/client/public/${file}`), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const prims = (j.nodes ?? []).filter((n: any) => n.mesh !== undefined).flatMap((n: any) => j.meshes[n.mesh].primitives);
  f = { v: prims.reduce((n: number, p: any) => n + j.accessors[p.attributes.POSITION].count, 0), mats: [...new Set(prims.map((p: any) => { const m = j.materials[p.material]; return m && `${m.name} ${JSON.stringify(m.extras ?? {})}`; }))], see: (j.materials ?? []).some((m: any) => m.alphaMode === 'BLEND') };
  files.set(file, f); return f;
};
const given = process.argv.slice(2), all = given.length ? given : readdirSync(`${cwd}/maps`).filter((f) => f.endsWith('.json')), rows: any[] = []; let left = 0;
for (const f of all) {
  if (shut.has(f.slice(0, -5))) { left++; continue; }
  const r = s.loadMap(readFileSync(given.length ? f : `${cwd}/maps/${f}`, 'utf8')); if (!r.ok) { console.log(f, 'not loaded'); continue; }
  const props = r.map.entities.filter((e: any) => e.kind === 'prop' && !String(e.model).startsWith('env.')).map((e: any) => ({ e, file: s.kitModelFile(e.model, e.variant) ?? s.getProp(e.model)?.file })).filter((p: any) => p.file), n = new Map<string, number>();
  for (const p of props) n.set(p.file, (n.get(p.file) ?? 0) + 1);
  const pairs = new Set<string>(), squares = new Set<string>(); let merged = 0, kit = 0;
  for (const { e, file } of props) {
    const g = read(file), mine = g.mats.filter((m: any) => String(m).startsWith('kit_')); if (!mine.length) continue;
    kit++; if (g.see || g.v * n.get(file)! > LIMIT) continue;
    merged++; const q = `${Math.floor(e.position[0] / 128)}:${Math.floor(e.position[2] / 128)}`; squares.add(q); for (const m of mine) pairs.add(`${q} ${m}`);
  }
  rows.push([pairs.size, squares.size, f.split('/').at(-1)!.slice(0, -5), kit, merged]);
}
rows.sort((a, b) => b[0] - a[0]);
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(rows.map(([before, after, map, kit, merged]) => ({ map, kit, merged, before, after }))));
console.log(`${all.length} maps, ${left} left unopened; ${rows.filter((r) => r[0]).length} hold such furniture`);
for (const [p, q, name, n, m] of rows.slice(0, +(process.env.TOP ?? 26))) console.log(`${name}: ${p} draws at most, ${q} with one material; ${n} kit pieces, ${m} merged`);
process.exit(0);
