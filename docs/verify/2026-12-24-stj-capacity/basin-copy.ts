// A copy to measure on, not to land: every cadet room whose furniture set (kit.room.cadet) and wash basin stand 1.61 m and
// 1.405 m apart takes the set with the basin in it (kit.room.cadet_basin). The room's two parts are hidden in their set
// piece and the new prop stands free in the set's place; to land, the Dorm Bays would get a choice for it instead.
//   node --experimental-transform-types --no-warnings basin-copy.ts <map.json> <out.json>
import { readFileSync, writeFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const [from, to] = process.argv.slice(2) as [string, string];
const doc = JSON.parse(readFileSync(from, 'utf8'));
const e = s.loadMap(readFileSync(from, 'utf8')).map.entities;
const sinks = e.filter((x: any) => x.model === 'kit.cabinet.sink_mirror');
const partOf = (id: string) => {
  const p = doc.setPieces.find((q: any) => id.startsWith(`sp_${q.id}_`));
  return { p, n: Number(id.slice(`sp_${p.id}_`.length)) };
};
let n = 0;
for (const r of e.filter((x: any) => x.model === 'kit.room.cadet' && !x.variant)) {
  const [c, k] = [Math.cos(r.yaw), Math.sin(r.yaw)];
  const at = [r.position[0] - 1.61 * c - 1.405 * k, r.position[1], r.position[2] + 1.61 * k - 1.405 * c];
  const sink = sinks.find((x: any) => !x.variant && x.position.every((v: number, i: number) => Math.abs(v - at[i]!) < 0.0015) && Math.abs(Math.cos(x.yaw - r.yaw - Math.PI / 2) - 1) < 1e-6);
  if (!sink) continue;
  for (const id of [r.id, sink.id]) {
    const { p, n: part } = partOf(id);
    const o = (p.overrides ??= {});
    o.hide = [...new Set([...(o.hide ?? []), part])].sort((a: number, b: number) => a - b);
  }
  doc.entities.push({ id: `basin_${n++}`, kind: 'prop', position: r.position, model: 'kit.room.cadet_basin', yaw: r.yaw, scale: 1, solid: true, unbreakable: true });
}
writeFileSync(to, JSON.stringify(doc, null, 2));
console.log(`${n} rooms`);
