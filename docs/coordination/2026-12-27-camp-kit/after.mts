// after.mts: the 23 pairs of pairs.json (an old piece, the new one made to take over from it) in triangles, level by level, and what every map with one of
// them would draw before and after. Reads only. From the repository's root:
//   node --experimental-transform-types --no-warnings docs/coordination/2026-12-27-camp-kit/after.mts
import { readFileSync, readdirSync } from 'node:fs';
const S: any = await import('../../../packages/shared/src/index.ts');
const { propLodEdges } = await import('../../../packages/client/src/game/propLod.ts');
const pairs: { from: string; model: string; variant: number }[] = JSON.parse(readFileSync(new URL('pairs.json', import.meta.url), 'utf8'));
/** A file's triangles, level by level (a node without a level is level 0). */
const levels = (file: string): number[] => {
  const b = readFileSync(`packages/client/public/${file}`);
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString('utf8'));
  const out: number[] = [];
  for (const n of j.nodes ?? []) if (n.mesh !== undefined) { const l = n.extras?.lod ?? j.meshes[n.mesh].extras?.lod ?? 0; out[l] = (out[l] ?? 0) + j.meshes[n.mesh].primitives.reduce((s: number, p: any) => s + j.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0); }
  return out;
};
const T = pairs.map((p) => ({ ...p, old: levels(S.getProp(p.from).file), now: levels(S.kitModelFile(p.model, p.variant) ?? S.getProp(p.model).file) }));
const kb = (f: string) => Math.round(readFileSync(`packages/client/public/${f}`).length / 1024);
const at = (l: number[], i: number) => l[Math.min(i, l.length - 1)]!;
console.log('| Old piece | New piece | Old, level by level | New, level by level | Files, old and new (kB) |\n|---|---|---|---|---|');
for (const t of T) console.log(`| \`${t.from.slice(5)}\` | \`${t.model}\` | ${t.old.map((n) => n.toLocaleString('en-US')).join(' / ')} | ${t.now.map((n) => n.toLocaleString('en-US')).join(' / ')} | ${kb(S.getProp(t.from).file)} → ${kb(S.kitModelFile(t.model, t.variant) ?? S.getProp(t.model).file)} |`);
const by = new Map(T.map((t) => [t.from, t]));
const rows: { map: string; n: number; near: [number, number]; mid: [number, number]; worst: number }[] = [];
/** From how far off the game draws each level of a copy at this scale: by its size on screen, never under 20 m (packages/client/src/game/propLod.ts). */
const edges = (model: string, scale: number): number[] => { const f = S.getKitFamily(model); return propLodEdges(f.lods, (Math.hypot(...(S.getProp(model).size as number[])) / 2) * scale); };
for (const f of readdirSync('maps').filter((x) => x.endsWith('.json')).sort()) {
  const d = JSON.parse(readFileSync(`maps/${f}`, 'utf8'));
  const r = { map: f.slice(0, -5), n: 0, near: [0, 0] as [number, number], mid: [0, 0] as [number, number], worst: 0 };
  for (const e of d.entities ?? []) { const t = e.kind === 'prop' ? by.get(e.model) : undefined; if (!t) continue; r.n++; r.near[0] += at(t.old, 0); r.near[1] += at(t.now, 0); r.mid[0] += at(t.old, 1); r.mid[1] += at(t.now, 1); }
  // As drawn: every piece at the level its distance asks for, seen from beside any one of them (the worst such place).
  const all = (d.entities ?? []).filter((e: any) => e.kind === 'prop' && by.has(e.model));
  for (const eye of all) r.worst = Math.max(r.worst, all.reduce((s: number, e: any) => { const far = Math.max(0, Math.hypot(e.position[0] - eye.position[0], e.position[1] - eye.position[1], e.position[2] - eye.position[2]) - 2); return s + at(by.get(e.model)!.now, edges(by.get(e.model)!.model, e.scale ?? 1).filter((q) => q <= far).length - 1); }, 0));
  if (r.n) rows.push(r);
}
const sum = (k: 'near' | 'mid', i: 0 | 1) => rows.reduce((s, r) => s + r[k][i], 0);
console.log(`\n${rows.length} maps hold ${rows.reduce((s, r) => s + r.n, 0)} of them. All near (level 0): ${sum('near', 0).toLocaleString('en-US')} → ${sum('near', 1).toLocaleString('en-US')} triangles; all one level further: ${sum('mid', 0).toLocaleString('en-US')} → ${sum('mid', 1).toLocaleString('en-US')}.`);
const more = rows.filter((r) => r.worst > r.near[0]);
console.log(`The old pieces have one level, so a map draws all of them whole wherever one stands. Seen from the worst place beside any one of them, ours are fewer on ${rows.length - more.length} maps and more on ${more.length}, at most ${Math.max(...rows.map((r) => r.worst - r.near[0])).toLocaleString('en-US')} more.\n\n| Map | Pieces | Before (always whole) | After, from the worst place | After, if all were near |\n|---|---:|---:|---:|---:|`);
for (const r of [...rows].sort((a, b) => b.worst - b.near[0] - (a.worst - a.near[0]))) console.log(`| ${r.map} | ${r.n} | ${r.near[0].toLocaleString('en-US')} | ${r.worst.toLocaleString('en-US')} | ${r.near[1].toLocaleString('en-US')} |`);
