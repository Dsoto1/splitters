// How far a road heaves or sinks where another path joins or crosses it (PATH-JUNCTIONS).
//   node --experimental-transform-types --no-warnings road-humps.mts <map.json>
// For every drawn road (asphalt, or the style named second) and every place where another path runs into it: the most its middle departs
// from a straight line over 16 m, as the map lays its paths now, and with this road laid alone. Metres on the map, centimetres of height.
import { readFileSync } from 'node:fs';
const S: any = await import('../../../../packages/shared/src/index.ts');
const [file, style = 'asphalt'] = process.argv.slice(2) as string[];
const raw = JSON.parse(readFileSync(file!, 'utf8')); const load = (paths: any[]) => S.loadMap(JSON.stringify({ ...raw, paths })).map; const all = load(raw.paths);
const REACH = 8, height = (m: any, q: any) => S.terrainHeightAt(m.terrain, q.x, q.z) as number;
/** The road's height at sample i less the straight line between the samples 8 m before and after; null near its ends. */
const departs = (m: any, g: any[], i: number) => {
  let a = i, b = i; while (a > 0 && g[i].s - g[a].s < REACH) a--; while (b < g.length - 1 && g[b].s - g[i].s < REACH) b++;
  if (g[i].s - g[a].s < REACH - 0.6 || g[b].s - g[i].s < REACH - 0.6) return null;
  const from = height(m, g[a]), to = height(m, g[b]); return height(m, g[i]) - (from + ((to - from) * (g[i].s - g[a].s)) / (g[b].s - g[a].s));
};
const drawn = all.paths.filter((p: any) => p.points.length > 1 && S.pathDrawn(p)); let n = 0;
for (const road of drawn.filter((p: any) => p.style === style)) {
  const g = S.pathGeometry(road).samples, alone = load(raw.paths.filter((p: any) => p.id === road.id)); const joins: any[] = [];
  for (const other of drawn) if (other !== road) for (const q of S.pathGeometry(other).samples) {
    if (!g.some((r: any) => Math.hypot(r.x - q.x, r.z - q.z) < road.width / 2)) continue;
    const near = joins.find((j) => j.other === other && Math.hypot(j.x - q.x, j.z - q.z) < road.width); if (near) { near.k++; near.x += (q.x - near.x) / near.k; near.z += (q.z - near.z) / near.k; } else joins.push({ other, x: q.x, z: q.z, k: 1 });
  }
  const most = (m: any, j: any) => g.reduce((w: number, r: any, i: number) => { if (Math.hypot(r.x - j.x, r.z - j.z) > 6) return w; const d = departs(m, g, i); return d !== null && Math.abs(d) > Math.abs(w) ? d : w; }, 0);
  for (const j of joins) { n++; const now = most(all, j) * 100, by = most(alone, j) * 100; console.log(`(${j.x.toFixed(1)}, ${j.z.toFixed(1)}) ${j.other.style} ${j.other.width} m into ${road.id}: ${now.toFixed(0)} cm, alone ${by.toFixed(0)}${Math.abs(now) - Math.abs(by) > 5 ? '   <- the join' : ''}`); }
}
console.log(`${n} joins`); process.exit(0);
