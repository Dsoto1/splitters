import { test } from 'vitest'; import { readFileSync, appendFileSync } from 'node:fs';
import { buildMapDecor, buildMapGeometry, loadMap, visibleFaces } from '../../packages/shared/src/index.ts';
const src = readFileSync('maps/asb5_g2.json', 'utf8');
const L = Math.hypot(0.4, 1, 0.3), d = [-0.4 / L, -1 / L, 0.3 / L];
test('leak', () => { for (const h of ['j', 'k', 'p']) for (const v of ['c', 'w', 'f', 'b', 'e']) for (const bias of [0, 0.014]) {
  const r = loadMap(JSON.parse(src.replaceAll(/proto_g2x_(\w)_b/g, `proto_g2x_$1_${v}`))); if (!r.ok) throw 1;
  const c = { p: 0, s: 1, u: 2, j: 3, k: 4 }[h]! * 40; const wide = h === 'p' ? 16 : 12;
  const boxes = [...buildMapGeometry(r.map), ...buildMapDecor(r.map)].filter((b) => b.kind !== 'barrier' && b.max[0] > c - 6 && b.min[0] < c + wide + 6 && b.min[2] < 14 && b.max[2] > -20);
  const faces = visibleFaces(boxes).map((f) => { const n = f.normal, nl = -(n[0] * d[0]! + n[1] * d[1]! + n[2] * d[2]!); const k = bias * Math.sqrt(Math.max(0, 1 - nl * nl)); return { nl, n, q: f.corners.map((p) => [p[0] - n[0] * k, p[1] - n[1] * k, p[2] - n[2] * k]) }; }).filter((f) => f.nl > 1e-4);
  const axis = faces.map((f) => ({ a: f.n.findIndex((x) => Math.abs(x) > 0.99), lo: [0, 1, 2].map((i) => Math.min(...f.q.map((p) => p[i]!))), hi: [0, 1, 2].map((i) => Math.max(...f.q.map((p) => p[i]!))) })).filter((f) => f.a >= 0);
  // The plane 5 cm inside the south wall's inner face: every ray that reaches it from outside, by its height there.
  const zin = -4 + 0.35; const lit = new Map<string, number>(); let n = 0;
  for (let x = c + 0.3 - 2 + 2; x < c + 3.9; x += 0.05) for (let y = 0.02; y < 3.49; y += 0.002) { let hit = false; for (const f of axis) { const o = [x, y, zin]; const t = (f.lo[f.a]! - o[f.a]!) / -d[f.a]!; if (t < 1e-4) continue; let ok = true; for (let i = 0; i < 3 && ok; i++) { if (i === f.a) continue; const q = o[i]! - d[i]! * t; if (q < f.lo[i]! || q > f.hi[i]!) ok = false; } if (ok) { hit = true; break; } } if (!hit) { n++; const k = x > c + 0.9 && x < c + 3.1 && y > 0.7 && y < 2.4 ? 'window' : `y ${y.toFixed(2)}`; lit.set(k, (lit.get(k) ?? 0) + 1); } }
  appendFileSync(process.env.ZZ_OUT!, `${h} ${v} pull ${bias}: ${n} lit; ${[...lit].filter(([k]) => k !== 'window').map(([k, q]) => `${k}:${q}`).slice(0, 14).join(' ')}\n`); } }, 300000);
