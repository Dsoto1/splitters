// onwalls.mts <tree> <map> [least cm]: our pieces that stand or hang with their back to a wall: how far the back lies in it, and which door's leaf meets them
// (a working door's leaf through its whole swing, a placed open door where it stands). A row: how deep at most, how much of the back lies in the wall.
import { readFileSync } from 'node:fs'; const [tree, f, least = '1'] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`); const L = Number(least) / 100;
const m = S.loadMap(readFileSync(f!, 'utf8')).map; const deg = Math.PI / 180;
const FLAT = /^kit\.(sign\.(honours|crest_wall|clock_face)|board\.(chalk|screen|pennants|flags)|school\.(pictures|wall|cabinet)|cabinet\.|bookcase\.|wall\.(fireplace|panel_window)|shelf\.end|appliance\.|shop\.(drink_station|serving_line))|^prop\.(dg_banner|hh_basin|hh_cupboard_sink|hh_toilet)$/;
// A box's own frame: its centre, half sizes and turn; a world point into it.
type B = { c: number[]; h: number[]; yaw: number; id: string; what: string };
const into = (b: B, x: number, y: number, z: number): number[] => { const dx = x - b.c[0]!, dz = z - b.c[2]!, s = Math.sin(b.yaw), c = Math.cos(b.yaw); return [dx * c - dz * s, y - b.c[1]!, dx * s + dz * c]; };
const ent = new Map<string, any>(m.entities.map((e: any) => [e.id, e])); const box = (b: any) => ({ c: [0, 1, 2].map((i) => (b.min[i] + b.max[i]) / 2), h: [0, 1, 2].map((i) => (b.max[i] - b.min[i]) / 2), yaw: b.yaw ?? 0, id: b.sourceId });
const walls: B[] = S.buildMapGeometry(m).filter((b: any) => b.kind !== 'prop' && Math.abs(b.pitch ?? 0) + Math.abs(b.roll ?? 0) < 0.01).map((b: any) => ({ ...box(b), what: ent.get(b.sourceId)?.name ?? b.kind }));
const leaves: (B & { door: string })[] = [];
for (const e of m.entities) {
  if (e.kind === 'door' && e.style === 'oak') for (let a = 0; a <= 99; a += 3) { // hinged at +x, 3 m wide, 12 cm thick (15 with its straps), swinging to 99° towards +z
    const y = (e.yaw ?? 0), t = y + a * deg, hx = e.position[0] + 1.5 * Math.cos(y), hz = e.position[2] - 1.5 * Math.sin(y);
    leaves.push({ c: [hx - 1.5 * Math.cos(t), e.position[1] + 1.5, hz + 1.5 * Math.sin(t)], h: [1.5, 1.5, 0.075], yaw: t, id: e.id, what: `${a}°`, door: `door ${e.position.map((n: number) => n.toFixed(1)).join(',')}` });
  }
  if (e.kind === 'door' && e.style === 'arched') for (const side of [-1, 1]) for (let a = 0; a <= 90; a += 3) { // two leaves of 1.5 m, swinging to 90° towards -z
    const y = (e.yaw ?? 0), t = y - side * a * deg, hx = e.position[0] + side * 1.5 * Math.cos(y), hz = e.position[2] - side * 1.5 * Math.sin(y);
    leaves.push({ c: [hx - side * 0.75 * Math.cos(t), e.position[1] + 1.7, hz + side * 0.75 * Math.sin(t)], h: [0.75, 1.7, 0.075], yaw: t, id: e.id, what: `${a}°`, door: `arched door ${e.position.map((n: number) => n.toFixed(1)).join(',')}` });
  }
}
for (const b of S.propBoxes(m, true)) { const e = ent.get(b.sourceId); if (e && /^kit\.door\./.test(e.model)) leaves.push({ ...box(b), what: 'stands open', door: `${e.model} ${e.position.map((n: number) => n.toFixed(1)).join(',')}` }); }
const out: string[] = []; const hit: string[] = []; let n = 0;
for (const e of m.entities) {
  if (e.kind !== 'prop' || !FLAT.test(e.model)) continue; const p = S.getProp(e.model); if (!p) continue; n++;
  const k = e.scale ?? 1, [w, h, d] = p.size.map((v: number) => v * k) as number[], s = Math.sin(e.yaw ?? 0), c = Math.cos(e.yaw ?? 0);
  const at = (x: number, y: number, z: number): number[] => [e.position[0] + x * c + z * s, e.position[1] + y, e.position[2] - x * s + z * c];
  const near = walls.filter((b) => Math.hypot(b.c[0]! - e.position[0], b.c[2]! - e.position[2]) < Math.hypot(b.h[0]!, b.h[2]!) + w!);
  const inside = (q: number[]): B | undefined => near.find((b) => { const r = into(b, q[0]!, q[1]!, q[2]!); return Math.abs(r[0]!) < b.h[0]! - 1e-4 && Math.abs(r[1]!) < b.h[1]! - 1e-4 && Math.abs(r[2]!) < b.h[2]! - 1e-4; });
  let deep = 0, many = 0, all = 0, by = '';
  for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) { all++; const x = (w! - 0.06) * (i / 8 - 0.5), y = 0.05 + (h! - 0.1) * (j / 8); let t = 0; let b: B | undefined; while (t < d! && (b = inside(at(x, y, -d! / 2 + t + 0.002)))) { t += 0.005; by = `${b.what} ${b.id}`; } if (t > L) many++; deep = Math.max(deep, t); }
  const name = `${e.id} ${e.model} v${e.variant ?? 0} ${e.position.map((q: number) => +q.toFixed(2)).join(',')} yaw ${Math.round((e.yaw ?? 0) / deg)}`;
  if (deep > L) out.push(`${(deep * 100).toFixed(1).padStart(5)} cm, ${String(Math.round((100 * many) / all)).padStart(3)} % of the back  ${name}  in ${by}`);
  const met = new Map<string, Set<string>>();
  for (const b of leaves) { if (Math.hypot(b.c[0]! - e.position[0], b.c[2]! - e.position[2]) > 4) continue; let on = 0; for (let i = 0; i < 25; i++) for (let j = 0; j < 9; j++) for (const z of [0.004, d! / 2, d! - 0.004]) { const q = at((w! - 0.02) * (i / 24 - 0.5), 0.02 + (h! - 0.04) * (j / 8), -d! / 2 + z); const r = into(b, q[0]!, q[1]!, q[2]!); if (Math.abs(r[0]!) < b.h[0]! && Math.abs(r[1]!) < b.h[1]! && Math.abs(r[2]!) < b.h[2]!) on++; } if (on) { if (!met.has(b.door)) met.set(b.door, new Set()); met.get(b.door)!.add(b.what); } }
  for (const [k2, v] of met) hit.push(`${name}  meets ${k2} (${[...v].slice(0, 1)}${v.size > 1 ? ' to ' + [...v].at(-1) : ''})`);
}
console.log(`${n} pieces with a wall at their back`); console.log(`\nback more than ${least} cm in a wall: ${out.length}`); for (const r of out.sort((a, b) => parseFloat(b) - parseFloat(a))) console.log(r); console.log(`\nmet by a door's leaf: ${hit.length}`); for (const r of hit) console.log(r); process.exit(0);
