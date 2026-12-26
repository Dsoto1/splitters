// Hairlines: edges of one box that lie within a few millimetres of another box's face, and overlapping faces in one plane, where the two look different.
// argv: tree map x0 x1 y0 y1 z0 z1 [id pattern]; prints box ids, how far the edge stands out (+) or in (-), in mm, and where.
import { readFileSync } from 'node:fs';
const [tree, file, ...n] = process.argv.slice(2) as string[]; const [x0, x1, y0, y1, z0, z1] = n.slice(0, 6).map(Number) as number[]; const pat = new RegExp(n[6] ?? '.');
const S: any = await import(`${tree}/packages/shared/src/index.ts`); const map = S.loadMap(readFileSync(file!, 'utf8')).map; const names = new Map(map.entities.map((e: any) => [e.id, e.name ?? '']));
const NEAR = Number(process.env.NEAR ?? 6) / 1000;
type V = [number, number, number]; const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a: V) => Math.hypot(...a);
const B = S.buildMapGeometry(map).map((b: any) => { const c: V[] = S.boxCorners(b); const lo: V = [0, 1, 2].map((k) => Math.min(...c.map((p) => p[k]!))) as V, hi: V = [0, 1, 2].map((k) => Math.max(...c.map((p) => p[k]!))) as V;
  const ax = [1, 2, 4].map((i) => { const d = sub(c[i]!, c[0]!); const L = len(d); return { u: d.map((v) => v / L) as V, h: L / 2 }; }); const mid = [0, 1, 2].map((k) => (c[0]![k]! + c[7]![k]!) / 2) as V;
  return { b, c, lo, hi, ax, mid, look: JSON.stringify([b.material ?? b.surface ?? b.mat ?? null, b.tint ?? b.color ?? null]) }; }).filter((q: any) => q.hi[0] > x0! && q.lo[0] < x1! && q.hi[1] > y0! && q.lo[1] < y1! && q.hi[2] > z0! && q.lo[2] < z1!);
if (process.env.KEYS) console.log(Object.keys(B[0].b), B[0].look);
const tilted = (b: any) => !!(b.pitch || b.roll); // two upright boxes that touch lie in one plane by rights: ALL=1 shows those too
const seen = new Map<string, [number, number, string]>();
for (const A of B) for (const Q of B) { if (A === Q || !(pat.test(A.b.sourceId) || pat.test(Q.b.sourceId))) continue; if (A.look === Q.look) continue; if (!process.env.ALL && !tilted(A.b) && !tilted(Q.b)) continue; let far = false; for (let k = 0; k < 3; k++) if (A.lo[k]! - NEAR > Q.hi[k]! || Q.lo[k]! - NEAR > A.hi[k]!) far = true; if (far) continue;
  for (let f = 0; f < 3; f++) for (const s of [1, -1]) { const o = [0, 1, 2].filter((k) => k !== f);
    for (let i = 0; i < 8; i++) for (const e of [1, 2, 4]) { if (i & e) continue; const p = sub(Q.c[i]!, A.mid), q = sub(Q.c[i | e]!, A.mid);
      const L = (v: V) => [dot(v, A.ax[f]!.u) * s - A.ax[f]!.h, dot(v, A.ax[o[0]!]!.u), dot(v, A.ax[o[1]!]!.u)]; const a = L(p), b = L(q); let t0 = 0, t1 = 1;
      for (const [k, h] of [[1, A.ax[o[0]!]!.h - 0.004], [2, A.ax[o[1]!]!.h - 0.004]] as const) { const d = b[k]! - a[k]!; for (const w of [-h, h]) { if (Math.abs(d) < 1e-9) { if (Math.abs(a[k]!) > h) t1 = -1; continue; } const t = (w - a[k]!) / d; if ((w < 0) === (d > 0)) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); } }
      const E = len(sub(q, p)); if ((t1 - t0) * E < 0.05) continue; const d0 = a[0]! + (b[0]! - a[0]!) * t0, d1 = a[0]! + (b[0]! - a[0]!) * t1; if (Math.max(Math.abs(d0), Math.abs(d1)) > NEAR) continue;
      const m = [0, 1, 2].map((k) => Q.c[i]![k]! + (Q.c[i | e]![k]! - Q.c[i]![k]!) * (t0 + t1) / 2) as V; const key = `${A.b.sourceId} (${names.get(A.b.sourceId)}) face <- ${Q.b.sourceId} (${names.get(Q.b.sourceId)})`;
      const d = (Math.abs(d0) > Math.abs(d1) ? d0 : d1) * 1000; const old = seen.get(key); if (!old || (t1 - t0) * E > old[0]) seen.set(key, [(t1 - t0) * E, d, m.map((v) => v.toFixed(2)).join(',')]); } } }
console.log(B.length, 'boxes,', seen.size, 'pairs'); for (const [k, [L, d, at]] of [...seen].sort((a, b) => b[1][0] - a[1][0]).slice(0, Number(process.env.TOP ?? 60))) console.log(`${d >= 0 ? '+' : ''}${d.toFixed(1)} mm over ${L.toFixed(2)} m at ${at}: ${k}`);
