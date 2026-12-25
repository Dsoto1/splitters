// ground-under.mts <tree of today> <tree with other ground> <map>…: a map's ground can come out differently in two states of the code (the ground under
// paths is laid when a map loads). Which things hang or sink by more than 5 cm on the second state's ground that didn't on the first's? Props by their own
// lowest boxes, blocks, tiles, starts, pickups, flags and mounts; what a floor carries doesn't count. And: which floors does the ground cover now?
//   node --experimental-transform-types --no-warnings ground-under.mts <today> <new> <map>… (4 s a map; LEAST=0.05, ALL=1 lists everything whose ground moves by 2 cm)
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const [ta, tb, ...maps] = process.argv.slice(2), LEAST = +(process.env.LEAST ?? 0.05), ALL = !!process.env.ALL;
const A: any = await import(`${ta}/packages/shared/src/index.ts`), B: any = await import(`${tb}/packages/shared/src/index.ts`);
const load = (S: any, f: string) => { const r = S.loadMap(readFileSync(f, 'utf8')); if (!r.map) throw new Error(f + ' ' + JSON.stringify(r.issues).slice(0, 400)); return r.map; };
type Box = { min: number[]; max: number[]; yaw?: number; pitch?: number; sourceId?: string; kind?: string };
const xyz = (v: any): number[] => Array.isArray(v) ? v : [v.x, v.y, v.z];
const r2 = (v: number) => (v >= 0 ? '+' : '') + v.toFixed(2), at = (p: number[]) => p.map((v) => +v.toFixed(2)).join(', ');
/** Nine points of a box's foot, turned by its yaw. */
const foot = (b: Box): [number, number][] => { const cx = (b.min[0] + b.max[0]) / 2, cz = (b.min[2] + b.max[2]) / 2, w = (b.max[0] - b.min[0]) / 2 * 0.98, d = (b.max[2] - b.min[2]) / 2 * 0.98, c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0), o: [number, number][] = [];
  const nx = Math.max(2, Math.min(24, Math.ceil(w * 2 / 1.25))), nz = Math.max(2, Math.min(24, Math.ceil(d * 2 / 1.25))); // a point at least every 1.25 m along a long wall
  for (let i = 0; i <= nx; i++) for (let k = 0; k <= nz; k++) { if (i % nx && k % nz) continue; const lx = (i / nx * 2 - 1) * w, lz = (k / nz * 2 - 1) * d; o.push([cx + lx * c + lz * s, cz - lx * s + lz * c]); } o.push([cx, cz]); return o; };
const covers = (b: Box, x: number, z: number) => { const c = Math.cos(b.yaw ?? 0), s = Math.sin(b.yaw ?? 0), dx = x - (b.min[0] + b.max[0]) / 2, dz = z - (b.min[2] + b.max[2]) / 2; return Math.abs(dx * c - dz * s) <= (b.max[0] - b.min[0]) / 2 && Math.abs(dx * s + dz * c) <= (b.max[2] - b.min[2]) / 2; };
for (const f of maps) {
  const a = load(A, f), b = load(B, f), t = a.terrain, u = b.terrain, W = t.width ?? t.cols ?? 161;
  const ga = (x: number, z: number) => A.terrainHeightAt(t, x, z), gb = (x: number, z: number) => B.terrainHeightAt(u, x, z);
  const moved = new Set<string>(); let n = 0, top = 0; // squares of 2.5 m whose ground moves
  for (let i = 0; i < t.heights.length; i++) { if (u.heights[i] === t.heights[i]) continue; const x = i % W, z = Math.floor(i / W), wx = t.origin[0] + x * t.spacing, wz = t.origin[1] + z * t.spacing, d = Math.abs(gb(wx, wz) - ga(wx, wz)); { n++; top = Math.max(top, d); for (const [p, q] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) moved.add(`${x + p},${z + q}`); } }
  const near = (x: number, z: number) => moved.has(`${Math.floor((x - t.origin[0]) / t.spacing)},${Math.floor((z - t.origin[1]) / t.spacing)}`);
  const boxes = (S: any, m: any): { tiles: Box[]; props: Box[]; blocks: Box[] } => { const norm = (l: any[]) => l.map((q) => ({ ...q, min: xyz(q.min), max: xyz(q.max) })); return { tiles: norm(S.buildMapGeometry(m)), props: norm(S.propBoxes(m, true)), blocks: norm(S.blockBoxes(m, true)) }; };
  const ba = boxes(A, a), bb = boxes(B, b), all = [...bb.tiles, ...bb.blocks, ...bb.props], allA = [...ba.tiles, ...ba.blocks, ...ba.props];
  const by = (l: Box[]) => { const m = new Map<string, Box[]>(); for (const q of l) { const k = q.sourceId ?? ''; (m.get(k) ?? m.set(k, []).get(k)!).push(q); } return m; };
  const pa = by(ba.props), pb = by(bb.props), ka = by(ba.tiles), kb = by(bb.tiles), eb = new Map(b.entities.map((e: any) => [e.id, e]));
  /** From the foot down to what carries it: the ground, or a floor at most 3 cm over the foot. */
  const gaps = (feet: Box[], g: (x: number, z: number) => number, others: Box[], own: string) => { const o: number[] = []; for (const q of feet) { const y = q.min[1], cand = others.filter((w) => w.sourceId !== own && w.max[1] <= y + 0.03 && w.max[1] > y - 0.6 && !(w.pitch)); for (const [x, z] of foot(q)) { let s = g(x, z); for (const w of cand) if (w.max[1] > s && covers(w, x, z)) s = w.max[1]; o.push(y - s); } } return o; };
  const rows: { id: string; what: string; at: number[]; ga: number[]; gb: number[]; dy: number }[] = [];
  const look = (id: string, what: string, p: number[], fa: Box[], fb: Box[], dy: number) => { if (!fa.some((q) => foot(q).some(([x, z]) => near(x, z) && Math.abs(gb(x, z) - ga(x, z)) > 0.02))) return; rows.push({ id, what, at: p, ga: gaps(fa, ga, allA, id), gb: gaps(fb, gb, all, id), dy }); };
  const lowest = (l: Box[]) => { const y = Math.min(...l.map((q) => q.min[1])); return l.filter((q) => q.min[1] < y + 0.03); };
  const small = (p: number[], w = 0.25): Box[] => [{ min: [p[0] - w, p[1], p[2] - w], max: [p[0] + w, p[1] + 0.1, p[2] + w] }];
  for (const e of a.entities) { const g: any = eb.get(e.id), p = e.position ?? e.center, q = g?.position ?? g?.center; if (!p || !q) continue; const dy = q[1] - p[1];
    if (e.kind === 'light') continue; // a wall's lamp; a lamp post is a prop
    if (e.kind === 'prop') { const l = pa.get(e.id), m = pb.get(e.id); look(e.id, `prop ${e.model}`, p, l?.length ? lowest(l) : small(p), m?.length ? lowest(m) : small(q), dy); }
    else if (e.size && Array.isArray(e.size)) look(e.id, `block ${e.name ?? ''} ${e.size.map((v: number) => +v.toFixed(2)).join('x')}`, p, [{ min: [p[0] - e.size[0] / 2, p[1], p[2] - e.size[2] / 2], max: [p[0] + e.size[0] / 2, p[1] + e.size[1], p[2] + e.size[2] / 2], yaw: e.yaw }], [{ min: [q[0] - e.size[0] / 2, q[1], q[2] - e.size[2] / 2], max: [q[0] + e.size[0] / 2, q[1] + e.size[1], q[2] + e.size[2] / 2], yaw: g.yaw }], dy);
    else look(e.id, `${e.kind} ${e.pickup ?? e.model ?? e.faction ?? e.item ?? ''}`, p, small(p, 0.4), small(q, 0.4), dy); }
  for (const [id, l] of ka) { const m = kb.get(id); if (m && !a.entities.some((e: any) => e.id === id)) look(id, 'tile', [(l[0].min[0] + l[0].max[0]) / 2, l[0].min[1], (l[0].min[2] + l[0].max[2]) / 2], lowest(l), lowest(m), 0); }
  const min = (v: number[]) => Math.min(...v), max = (v: number[]) => Math.max(...v), out: string[] = [];
  for (const x of rows) { const [ha, hb, sa, sb] = [min(x.ga), min(x.gb), max(x.ga), max(x.gb)], solid = /^block|^tile/.test(x.what), w: string[] = [];
    if (Math.abs(ha) > 1.5 && Math.abs(sa) > 1.5) continue; // upstairs
    if (hb > LEAST && hb > ha + 0.02) w.push(`HANGS ${hb.toFixed(2)} (before ${r2(ha)})`); else if (sb > LEAST && sb > sa + 0.02) w.push(`one side open ${sb.toFixed(2)} (before ${r2(sa)})`);
    if (!solid) { if (-sb > LEAST && -sb > -sa + 0.02) w.push(`SUNK ${(-sb).toFixed(2)} (before ${r2(sa)})`); else if (-hb > LEAST && -hb > -ha + 0.02) w.push(`one side covered ${(-hb).toFixed(2)} (before ${r2(ha)})`); }
    if (w.length) out.push(`  ${x.id} ${x.what} at ${at(x.at)}: ${w.join('; ')}`); else if (ALL) out.push(`  (${x.id} ${x.what} at ${at(x.at)}: from the ground ${r2(ha)}…${r2(sa)} before, ${r2(hb)}…${r2(sb)} now)`); }
  // Floors the ground comes through now: tops of tiles and blocks between the two grounds.
  const cover = new Map<string, [number, number, number, number, number]>(), flat = [...bb.tiles, ...bb.blocks].filter((q) => !q.pitch);
  for (const k of moved) { const [i, j] = k.split(',').map(Number), x0 = t.origin[0] + i * t.spacing, z0 = t.origin[1] + j * t.spacing, here = flat.filter((q) => q.max[0] > x0 - 3 && q.min[0] < x0 + t.spacing + 3 && q.max[2] > z0 - 3 && q.min[2] < z0 + t.spacing + 3);
    for (let x = x0 + 0.125; x < x0 + t.spacing; x += 0.25) for (let z = z0 + 0.125; z < z0 + t.spacing; z += 0.25) { const p = ga(x, z), q = gb(x, z); if (q - p < 0.005) continue; let best = -1e9, own = ''; for (const w of here) if (w.max[1] > best && w.max[1] < q + 1.2 && covers(w, x, z)) { best = w.max[1]; own = w.sourceId ?? ''; } if (best > p + 0.002 && best < q - 0.002) { const c = cover.get(own) ?? [0, 0, 0, 0, 0]; c[0] += 0.0625; if (q - best > c[1]) { c[1] = q - best; c[2] = x; c[3] = best; c[4] = z; } cover.set(own, c); } } }
  for (const [id, c] of cover) if (c[1] > 0.01 || ALL) out.push(`  floor of ${id} under the ground now: ${c[0].toFixed(2)} m², by ${c[1].toFixed(2)} m at most, at ${at([c[2], c[3], c[4]])}`);
  console.log(`== ${basename(f)}: ${n} ground points move, by at most ${top.toFixed(2)} m; ${rows.length} things stand there; ${out.filter((l) => !l.startsWith('  (')).length} to look at`); for (const l of out.sort()) console.log(l);
}
