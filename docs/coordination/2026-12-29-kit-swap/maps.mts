/**
 * Every map with the old pieces and with ours: the ways between its things, what one sees and what a shot reaches, and what there is to draw.
 *   node … maps.mts <tree> <out.json> [points.json]     one tree's numbers; the points of the first run are used again by the second
 *   node … maps.mts --compare <before.json> <after.json>
 * Looks and shots: up to 400 pairs of places on each map's ground, 4 to 45 m apart, at eye height, taken from the first tree, half of them near a swapped piece.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
const V = (p: any) => (Array.isArray(p) ? { x: p[0], y: p[1], z: p[2] } : p);
if (process.argv[2] === '--compare') {
  const [a, b] = [3, 4].map((i) => JSON.parse(readFileSync(process.argv[i]!, 'utf8'))); const rows: any[] = [];
  const T: any = { ways: 0, lost: 0, won: 0, longer: 0, shorter: 0, looks: 0, seen: 0, hid: 0, open: 0, shut: 0, tri: [0, 0, 0, 0, 0, 0], kinds: [0, 0], draws: [0, 0] };
  for (const m of Object.keys(a)) { const [x, y] = [a[m], b[m]]; if (!x.swapped) continue; const r: any = { m, n: x.swapped, ways: 0, lost: 0, won: 0, longer: 0, shorter: 0, worst: 0, looks: x.sight.length, seen: 0, hid: 0, open: 0, shut: 0, tri: [x.tri, y.tri], prims: [x.prims, y.prims] };
    for (const k of Object.keys(x.ways)) { const [p, q] = [x.ways[k], y.ways[k]]; r.ways++; if (p !== null && q === null) r.lost++; else if (p === null && q !== null) r.won++; else if (p !== null) { if (q - p > Math.max(1, p * .03)) r.longer++; if (p - q > Math.max(1, p * .03)) r.shorter++; if (Math.abs(q - p) > Math.abs(r.worst)) r.worst = Math.round((q - p) * 10) / 10; } }
    x.sight.forEach((s: number, i: number) => { if (s && !y.sight[i]) r.hid++; if (!s && y.sight[i]) r.seen++; if (x.shot[i] && !y.shot[i]) r.shut++; if (!x.shot[i] && y.shot[i]) r.open++; });
    for (const k of ['ways', 'lost', 'won', 'longer', 'shorter', 'looks', 'seen', 'hid', 'open', 'shut']) T[k] += r[k]; r.tri.forEach((t: number[], i: number) => t.forEach((v, l) => (T.tri[i * 3 + l] += v))); T.draws[0] += x.prims; T.draws[1] += y.prims; rows.push(r); }
  rows.sort((p, q) => q.n - p.n); console.log('| Map | Swapped | Ways | Lost / new | Longer / shorter | Furthest | Looks | Seen now / hidden now | Shots open / shut now | Triangles near | Middle | Far | Meshes |\n|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  const k = (v: number) => (v / 1000).toFixed(1); for (const r of rows) console.log(`| ${r.m} | ${r.n} | ${r.ways} | ${r.lost} / ${r.won} | ${r.longer} / ${r.shorter} | ${r.worst > 0 ? '+' : ''}${r.worst} | ${r.looks} | ${r.seen} / ${r.hid} | ${r.open} / ${r.shut} | ${k(r.tri[0][0])} → ${k(r.tri[1][0])} | ${k(r.tri[0][1])} → ${k(r.tri[1][1])} | ${k(r.tri[0][2])} → ${k(r.tri[1][2])} | ${r.prims[0]} → ${r.prims[1]} |`);
  console.log(JSON.stringify({ maps: rows.length, ...T })); process.exit(0);
}
const [tree, out, points, only] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`); await S.initPhysics(); await M.initNavigation?.();
const { readFileSync: rf } = await import('node:fs'); const HERE = new URL('.', import.meta.url).pathname; const swapped = new Set(JSON.parse(rf(HERE + 'pairs.json', 'utf8')).map((p: any) => p.from));
const before = points && existsSync(points) ? JSON.parse(rf(points, 'utf8')) : null, P: any = before ?? {}, R: any = existsSync(out) ? JSON.parse(rf(out, 'utf8')) : {};
const lock: any = {}; for (const f of ['props', 'kitprops']) for (const x of JSON.parse(rf(`${tree}/content/${f}.lock.json`, 'utf8').replace(/^\s*\/\/.*$/gm, '')).files) lock[x.file] = x;
const prims: any = {}; const primsOf = (f: string) => (prims[f] ??= (() => { const b = rf(`${tree}/packages/client/public/${f}`); const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()); return j.scenes[0].nodes.length && j.meshes[0].primitives.length; })());
const len = (q: any[]) => q.slice(1).reduce((s, p, i) => s + Math.hypot(p.x - q[i].x, p.y - q[i].y, p.z - q[i].z), 0);
for (const f of readdirSync(`${tree}/maps`).filter((x: string) => x.endsWith('.json')).sort()) {
  const m = f.slice(0, -5); if (R[m] || (only && !only.split(',').includes(m))) continue; const t0 = Date.now(); const map = S.loadMap(rf(`${tree}/maps/${f}`, 'utf8')).map; if (!map) { console.log(m, 'not read'); continue; }
  const props = map.entities.filter((e: any) => e.kind === 'prop'); const mine = before ? before[m].at : props.filter((e: any) => swapped.has(e.model)).map((e: any) => e.position); const n = mine.length; if (!n) { R[m] = { swapped: 0 }; P[m] = { at: [], pairs: [] }; continue; }
  const has = (k: string) => map.entities.some((e: any) => e.kind === k); const match = new M.Match(map, { ...S.rulesForMode(map, has('flag') ? 'core.ctf' : 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, teamSizes: [2, 2] }, 1, { propMeshes: (g: string) => new Uint8Array(rf(`${tree}/packages/client/public/${g}`)) }); match.step();
  const nav = match.nav, phys = match.physics;
  const goals = map.entities.filter((e: any) => ['spawn', 'flag', 'hill', 'bombsite', 'pickup', 'objective', 'mount'].includes(e.kind)); const ends = goals.length > 60 ? goals.filter((_: any, i: number) => i % Math.ceil(goals.length / 60) === 0) : goals; const starts = ends.filter((_: any, i: number) => i % Math.max(1, Math.ceil(ends.length / 20)) === 0);
  const ways: any = {}; for (const a of starts) for (const b of ends) if (a !== b) { const p = nav.findPath(V(a.position), V(b.position)); ways[`${a.id} -> ${b.id}`] = p ? Math.round(len(p) * 100) / 100 : null; }
  if (!before) { let s = 7; const rnd = () => ((s = (s * 48271) % 2147483647) / 2147483647); const near = (p: any, r: number) => nav.closestPoint(p, { x: r, y: 2, z: r }); const pairs: any[] = []; let tries = 0;
    while (pairs.length < 400 && tries++ < 6000) { const half = pairs.length % 2 === 0; const c = half ? V(mine[Math.floor(rnd() * n)]) : V(goals[Math.floor(rnd() * goals.length)]?.position ?? mine[0]); const go = (r0: number, r1: number) => { const w = rnd() * 6.2832, d = r0 + rnd() * (r1 - r0); return { x: c.x + Math.cos(w) * d, y: c.y, z: c.z + Math.sin(w) * d }; }; const [a, b] = [near(go(1, half ? 6 : 20), 2), near(go(2, half ? 16 : 25), 2)]; if (!a || !b) continue; const D = Math.hypot(a.x - b.x, a.z - b.z); if (D < 4 || D > 45) continue; pairs.push([[a.x, a.y + 1.6, a.z], [b.x, b.y + (pairs.length % 4 < 2 ? 1.6 : 0.9), b.z]].map((q) => q.map((v) => Math.round(v * 1000) / 1000))); }
    P[m] = { at: mine, pairs }; }
  const sight = P[m].pairs.map(([a, b]: any) => (phys.lineOfSight(V(a), V(b)) ? 1 : 0)), shot = P[m].pairs.map(([a, b]: any) => (phys.shotLine(V(a), V(b)) ? 1 : 0));
  const key = new Set(mine.map((p: any) => p.map((v: number) => v.toFixed(1)).join())); const tri = [0, 0, 0], files = new Set<string>(); for (const e of props) { if (!before ? !swapped.has(e.model) : !key.has(e.position.map((v: number) => v.toFixed(1)).join())) continue; const file = S.isKitModel(e.model) ? S.kitModelFile(e.model, e.variant) : S.getProp(e.model)?.file; const L = lock[file]; if (!L) continue; const t = L.lodTriangles ?? [L.triangles]; [0, 1, 2].forEach((l) => (tri[l]! += t[Math.min(l, t.length - 1)])); files.add(file); }
  R[m] = { swapped: n, ways, sight, shot, tri, prims: [...files].reduce((s, g) => s + primsOf(g), 0), missing: match.propShots?.missing.length ?? -1 }; console.log(m, n, Object.keys(ways).length, 'ways', P[m].pairs.length, 'looks', Date.now() - t0, 'ms'); match.destroy();
  writeFileSync(out, JSON.stringify(R)); if (!before) writeFileSync(points!, JSON.stringify(P));
}
process.exit(0);
