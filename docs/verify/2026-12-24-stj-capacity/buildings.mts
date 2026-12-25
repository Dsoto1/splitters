// A places file for walks.ts … loose for every building of the map: the box its bodies start in, and a home outside its door.
//   node --experimental-transform-types --no-warnings buildings.mts <map.json> <folder>          writes <folder>/<building>.json
// Then for each of them and each size: walks.ts <map.json> <folder>/<building>.json <small|standard|large> loose 1
// (25 boxes by three sizes take about 20 minutes, three at a time.) The boxes are the finished copy's; a hall is cut by floors.
import { readFileSync, writeFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [file, out] = process.argv.slice(2) as string[];
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
const start = match.nav.closestPoint(match.spawnPoints[0].pos, { x: 1, y: 1, z: 1 });
type B = [number, number, number, number, number, number]; // x from, to, y from, to, z from, to
const BOXES: Record<string, B> = {
  'pryce-0': [-148, -74, -0.2, 2, -86, -58], 'pryce-1': [-148, -74, 3.8, 6, -86, -58], 'pryce-2': [-148, -74, 7.8, 10, -86, -58],
  hall: [-98, -70, -0.9, 6, -146, -110], health: [-62, -30, 0, 6, -150, -126], lantern: [-52, -34, -0.2, 8, -60, -28],
  // (Three halls stand in one block here: Brennock, Wexcombe with the clock tower and its dining hall along z -88, DeVarne from z -64 north.)
  'brennock-0': [-44, 0, -4.2, 2, -94, -24], 'brennock-1': [-44, 0, 3.6, 12, -94, -24],
  'wexcombe-devarne-west-0': [0, 40, -4.2, 2, -94, -24], 'wexcombe-devarne-west-1': [0, 40, 3.6, 12, -94, -24],
  'wexcombe-devarne-east-0': [40, 78, -4.2, 2, -94, -24], 'wexcombe-devarne-east-1': [40, 78, 3.6, 12, -94, -24],
  chapel: [-38, 14, -4.2, 7, 34, 78], 'aldergrove-0': [34, 62, -0.2, 2, -6, 46], 'aldergrove-1': [34, 62, 3.6, 8, -6, 46],
  farmhouse: [-154, -136, -0.6, 5, 114, 138], 'brick-house': [-38, -14, 0.4, 8, 120, 134], cottage: [50, 70, 0.7, 6, 120, 134],
  'gable-house': [98, 112, 0.1, 8, 102, 122], 'long-house': [146, 174, 2.1, 7, 116, 130], church: [98, 134, 2.2, 6, -70, -50],
  gym: [106, 146, -0.2, 6, 2, 36], pool: [146, 182, -2.2, 6, 2, 36], 'hollow-north': [126, 170, -7.7, 0.2, -140, -120], 'hollow-east': [170, 198, -7.1, 0.4, -88, -74],
};
const long = (w: any[]) => w.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - w[i].x, q.z - w[i].z), 0);
const ends = (w: any[] | null, p: any) => !!w && Math.hypot(w.at(-1).x - p.x, w.at(-1).z - p.z) < 1;
const way = (a: any, b: any) => match.nav.findPath(a, b, 0, false, 0, false, true);
const homes: Record<string, any> = {};
for (const [name, [x0, x1, y0, y1, z0, z1]] of Object.entries(BOXES)) {
  // Home: on the ground round the building, with a way from its middle and one to the first start; the nearest by the way.
  let home: any = null, best = Infinity;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, mid = match.nav.closestPoint({ x: cx, y: Math.max(y0, 0) + 0.5, z: cz }, { x: 8, y: 3, z: 8 });
  for (let r = 2; mid && r < 16; r += 3) for (let a = 0; a < 32; a++) {
    const x = cx + Math.cos((a * Math.PI) / 16) * ((x1 - x0) / 2 + r), z = cz + Math.sin((a * Math.PI) / 16) * ((z1 - z0) / 2 + r);
    const d = match.physics.raycastWorld({ x, y: 14, z }, { x: 0, y: -1, z: 0 }, 26);
    const p = d === null ? null : match.nav.closestPoint({ x, y: 14 - d, z }, { x: 1, y: 1, z: 1 });
    if (!p || p.y > 3 || !match.inPlay(p)) continue;
    const w = way(mid, p);
    if (!ends(w, p) || !ends(way(p, start), start)) continue;
    const l = long(w!);
    if (l < best) { best = l; home = p; }
  }
  // An upper floor of which the middle has no way down takes the home of the floor below.
  home ??= homes[name.replace(/-\d$/, '')] ?? start;
  homes[name.replace(/-\d$/, '')] ??= home;
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ places: { outside: [home.x, home.y, home.z] }, home: 'outside', box: { x0, x1, y0, y1, z0, z1 } }));
  console.log(`${name}: home ${[home.x, home.y, home.z].map((n: number) => n.toFixed(1)).join(', ')}${best < Infinity ? `, ${best.toFixed(0)} m from the middle` : ', the floor below has it'}`);
}
process.exit(0);
