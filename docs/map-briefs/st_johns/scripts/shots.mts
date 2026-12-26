// Does a shot meet the same things in both maps? shots.mts <tree> <before> <after> <shots> x0 x1 y0 y1 z0 z1
// Shots from random places in and round the region at random points in it; each is followed through up to five
// things: where it strikes, what that is made of, where it comes out. Both maps are built as a match builds them.
import { readFileSync } from 'node:fs';
const [tree, fa, fb, nn, ...box] = process.argv.slice(2) as string[]; const [x0, x1, y0, y1, z0, z1] = box.map(Number) as number[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/sim/match.ts`), P: any = await import(`${tree}/packages/shared/src/sim/propShotShapes.ts`);
await S.initPhysics(); const NV: any = await import(`${tree}/packages/shared/src/nav/index.ts`); for (const k of Object.keys(NV)) if (/^initNav/.test(k)) await NV[k](); if (S.initNavigation) await S.initNavigation();
const pub = `${tree}/packages/client/public/`; const reader = (f: string) => { try { return new Uint8Array(readFileSync(pub + f)); } catch (e) { return null; } };
const load = (f: string) => { const text = readFileSync(f, 'utf8'); const map = S.loadMap(text).map; const rules = { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0 }; const m: any = new M.Match(map, rules, 7, { propMeshes: reader }); return { m, doc: JSON.parse(text), map }; };
const A = load(fa!), B = load(fb!); console.log('shot colliders', A.m.physics.propShotColliders, B.m.physics.propShotColliders);
let seed = 12345; const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const in3 = (g: number) => ({ x: x0! - g + rnd() * (x1! - x0! + 2 * g), y: y0! + rnd() * (y1! - y0!), z: z0! - g + rnd() * (z1! - z0! + 2 * g) });
const follow = (m: any, a: any, u: any) => { const out: any[] = []; let o = a, left = 40; for (let k = 0; k < 5; k++) { const w = m.physics.raycastNormal(o, u, left); if (!w) { out.push('open'); break; } const at = { x: o.x + u.x * w.dist, y: o.y + u.y * w.dist, z: o.z + u.z * w.dist }; const mat = m.materialAt(w.handle, at); const e = m.exitPoint(at, u); const th = e ? Math.hypot(e.x - at.x, e.y - at.y, e.z - at.z) : -1; out.push([w.dist, mat, th, w.normal.x, w.normal.y, w.normal.z]); if (!e) break; left -= w.dist + th; o = { x: e.x + u.x * 0.01, y: e.y + u.y * 0.01, z: e.z + u.z * 0.01 }; if (left <= 0) break; } return out; };
let same = 0, diff = 0, things = 0, worst = 0; const mats: any = {}; const show: string[] = []; const n = Number(nn ?? 50000); const t0 = Date.now();
for (let i = 0; i < n; i++) {
  const at = in3(0), from = in3(6);
  const d = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z }; const l = Math.hypot(d.x, d.y, d.z); if (l < 0.3) continue; const u = { x: d.x / l, y: d.y / l, z: d.z / l };
  const a = follow(A.m, from, u), b = follow(B.m, from, u); let ok = a.length === b.length; let w = 0;
  for (let k = 0; ok && k < a.length; k++) { if (a[k] === 'open' || b[k] === 'open') { ok = a[k] === b[k]; continue; } things++; mats[a[k][1]] = (mats[a[k][1]] ?? 0) + 1; ok = a[k][1] === b[k][1]; for (const q of [0, 2, 3, 4, 5]) w = Math.max(w, Math.abs(a[k][q] - b[k][q])); }
  if (ok && w < 0.003) { same++; worst = Math.max(worst, w); } else { diff++; if (show.length < 10) show.push(JSON.stringify({ from, u, a, b })); }
}
console.log(`${n} shots, ${things} things struck (${JSON.stringify(mats)}): the same ${same}, different ${diff}; largest difference ${(worst * 1000).toFixed(2)} mm; ${((Date.now() - t0) / 1000).toFixed(0)} s`); for (const s of show) console.log(s.slice(0, 900)); process.exit(0);
