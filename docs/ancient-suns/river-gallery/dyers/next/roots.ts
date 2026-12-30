// roots.ts <arena|walk>: ways round the roots and sight lines on the bank, without against with. Reads r-<map>-none.json and r-<map>-with.json from the folder it runs in.
import { readFileSync } from 'node:fs'; import * as X from '../../../../../packages/shared/src/index.ts'; import * as M from '../../../../../packages/shared/src/match.ts'; const C: any = X, N: any = M;
await C.initPhysics(); await N.initNavigation(); const K = process.argv[2]!;
const load = (f: string) => { const l = C.loadMap(readFileSync(f, 'utf8')); const run: any = new N.BotTestRun(l.map, { mode: 'core.tdm', teamSize: 6, bots: 2, seconds: 5, seed: 1 }); run.advance(2); return { l, map: l.map, m: run.match, ph: run.match.physics }; };
const A = load(`r-${K}-none.json`), B = load(`r-${K}-with.json`);
for (const [n, w] of [['none', A], ['with', B]] as any) console.log(n, 'opens', w.l.ok, 'checks', C.validateMap(w.map).filter((i: any) => i.severity !== 'suggestion').length, 'nav', (N.validateMapNavigation(w.map, false, { computed: true }).issues ?? []).length);
const roots = B.map.entities.filter((e: any) => String(e.model).includes('buttress_root')).map((e: any) => ({ x: e.position[0], z: e.position[2], r: 4 * (e.scale ?? 1) }));
const g = (w: any, x: number, z: number) => { const h = w.ph.raycastHit({ x, y: 2.6, z }, { x: 0, y: -1, z: 0 }, 14); return h ? h.point?.y ?? 2.6 - (h.toi ?? h.distance ?? h.dist) : -9; };
const G = (x: number, z: number) => { let y = -9; for (const top of [1.2, 0.4, -0.1]) { const h = A.ph.raycastHit({ x, y: top, z }, { x: 0, y: -1, z: 0 }, 6); if (h) { const d = h.toi ?? h.distance ?? h.dist ?? top - h.point.y; if (d > 0.01) { y = top - d; break; } } } return Math.max(y, C.terrainHeightAt(B.map.terrain, x, z)); };
const S = B.map.entities.filter((e: any) => e.kind === 'spawn');
for (const [i, r] of roots.entries()) { const d = S.map((s: any) => [Math.hypot(s.position[0] - r.x, s.position[2] - r.z) - r.r, s.faction, s.position[0], s.position[2]]).sort((a: any, b: any) => a[0] - b[0])[0]; console.log('root', i, r.x, r.z, 'radius', r.r, 'nearest start', +d[0].toFixed(1), 'm from its edge', d.slice(1).join(' ')); }
const see = (w: any, a: any, b: any) => w.ph.lineOfSight(a, b);
const at = (x: number, z: number, h: number) => ({ x, y: Math.max(G(x, z), -0.9) + h, z });
// Starts: what each sees of the other side's starts.
let v = [0, 0], tot = 0; for (const a of S) for (const b of S) if (a.faction && b.faction && a.faction !== b.faction) { tot++; [A, B].forEach((w, i) => { if (see(w, at(a.position[0], a.position[2], 1.6), at(b.position[0], b.position[2], 1.2))) v[i]++; }); } console.log('start to start seen: none', v[0], 'with', v[1], 'of', tot);
// The bank: eye to chest between points 2 m apart.
const pts: any[] = []; for (let x = -44; x <= 40; x += 2) for (let z = -42; z <= -16; z += 2) { const t = G(x, z); if (t < -1.7 || t > 1.5) continue; if (roots.some((r: any) => Math.hypot(r.x - x, r.z - z) < 1.2 * r.r / 4)) continue; pts.push([x, z]); }
let n0 = 0, n1 = 0; const per = roots.map(() => 0), ln: any = { none: [], with: [] };
for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) { const [a, b] = [pts[i], pts[j]]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (d < 6) continue; const s0 = see(A, at(a[0], a[1], 1.6), at(b[0], b[1], 1.2)); if (!s0) continue; n0++; ln.none.push(d); if (see(B, at(a[0], a[1], 1.6), at(b[0], b[1], 1.2))) { n1++; ln.with.push(d); } }
const q = (l: number[]) => { l.sort((a, b) => b - a); return `longest ${l[0]?.toFixed(0)} over 40 m: ${l.filter((x) => x > 40).length}`; };
console.log('bank points', pts.length, 'open pairs none', n0, 'with', n1, 'closed', ((1 - n1 / n0) * 100).toFixed(1) + '%', '|', q(ln.none), '|', q(ln.with));
// Between the roots: where a player stands, whether they get out.
for (const [i, r] of roots.entries()) { let stand = 0, out = 0, top = 0; const bad: string[] = []; const home = S.map((s: any) => s.position).sort((a: any, b: any) => Math.hypot(a[0] - r.x, a[2] - r.z) - Math.hypot(b[0] - r.x, b[2] - r.z))[0]; let hi = -9;
  for (let x = r.x - r.r; x <= r.x + r.r; x += 0.4) for (let z = r.z - r.r; z <= r.z + r.r; z += 0.4) { if (Math.hypot(x - r.x, z - r.z) > r.r) continue; const t = G(x, z), y = g(B, x, z); hi = Math.max(hi, y - t); if (y - t > 0.3) { top++; continue; }
    if ([0, 1, 2, 3, 4, 5, 6, 7].some((k) => [0.5, 1.2].some((h) => B.ph.raycastHit({ x, y: t + h, z }, { x: Math.cos(k * 0.785), y: 0, z: Math.sin(k * 0.785) }, 0.4)))) continue; stand++; const p = B.m.nav.findPath({ x, y: t, z }, { x: home[0], y: home[1], z: home[2] }); if (p?.length) out++; else bad.push(x.toFixed(1) + ',' + z.toFixed(1)); }
  const ring = Array.from({ length: 8 }, (_, k) => [r.x + Math.cos(k * 0.785) * (r.r + 1.2), r.z + Math.sin(k * 0.785) * (r.r + 1.2)]); const len = (w: any, a: number[], b: number[]) => { const p = w.m.nav.findPath(at(a[0]!, a[1]!, 0), at(b[0]!, b[1]!, 0)); return p?.length ? +p.reduce((s: number, q: any, i: number) => i ? s + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0, 0).toFixed(1) : null; };
  console.log('root', i, 'standing places', stand, 'way out', out, bad.slice(0, 5).join(' '), 'highest above ground', hi.toFixed(2), 'ground', G(r.x + r.r * 0.8, r.z).toFixed(2), 'across none>with', [0, 1, 2, 3].map((k) => len(A, ring[k]!, ring[k + 4]!) + '>' + len(B, ring[k]!, ring[k + 4]!)).join(' ')); }
process.exit(0);
