// By hand: from how much of the ground somebody can be seen who has just come in at each start (MapMaker's own test, from every place on the bots' navmesh, not a sample).
//   tsx sight.ts <repo> <map.json> [ids to look at closely]
import { readFileSync } from 'node:fs';
const [repo, file, close = ''] = process.argv.slice(2);
const sh = await import(`${repo}/packages/shared/src/index.ts`), nm = await import(`${repo}/packages/shared/src/match.ts`), mt = await import(`${repo}/packages/shared/src/editor/mapTest.ts`), se = await import(`${repo}/packages/shared/src/editor/spawnExposure.ts`), mn = await import(`${repo}/packages/shared/src/sim/mapNav.ts`);
await Promise.all([sh.initPhysics(), nm.initNavigation()]);
const map = sh.loadMap(readFileSync(file!, 'utf8')).map, built = mn.mapNavigation(map);
const places: any[] = mt.densePlaces(built.nav);
const sees = (a: any, b: any) => built.physics.lineOfSight(a, b);
const spawns = map.entities.filter((e: any) => e.kind === 'spawn').map((e: any) => ({ id: e.id, pos: { x: e.position[0], y: e.position[1], z: e.position[2] }, team: e.faction ?? null }));
console.log(`${places.length} places, ${spawns.length} starts`);
const all = se.spawnExposure(spawns, places, sees, { range: 200, lines: 100000 });
for (const s of all) {
  const b = [0, 0, 0, 0], w = { north: 0, east: 0, south: 0, west: 0 } as any;
  for (const [eye] of s.lines) { const d = Math.hypot(eye.x - s.pos.x, eye.z - s.pos.z); b[d < 20 ? 0 : d < 40 ? 1 : d < 80 ? 2 : 3]!++; const a = Math.atan2(eye.x - s.pos.x, eye.z - s.pos.z) * 180 / Math.PI; w[a > -45 && a <= 45 ? 'north' : a > 45 && a <= 135 ? 'east' : a > -135 && a <= -45 ? 'west' : 'south']++; }
  console.log(`START ${s.id} ${s.team} (${s.pos.x.toFixed(0)}, ${s.pos.z.toFixed(0)}) seen from ${s.seenFrom} places (${(100 * s.share).toFixed(1)} %), nearest ${s.nearest.toFixed(0)}, middle ${s.median.toFixed(0)}, farthest ${s.farthest.toFixed(0)} m; within 20 m ${b[0]}, to 40 ${b[1]}, to 80 ${b[2]}, beyond ${b[3]}; north ${w.north}, east ${w.east}, south ${w.south}, west ${w.west}`);
  if (close.split(',').includes(s.id)) for (const [eye] of s.lines) console.log(`  AT ${s.id} ${eye.x.toFixed(1)} ${(eye.y - 1.5).toFixed(1)} ${eye.z.toFixed(1)} ${Math.hypot(eye.x - s.pos.x, eye.z - s.pos.z).toFixed(1)}`);
}
