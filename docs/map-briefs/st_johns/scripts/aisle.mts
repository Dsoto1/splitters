// aisle.mts <map> …: what the chapel's middle aisle lets people see. Along its axis (z 56): how far a level line of sight runs at a standing
// player's eye (1.65 m) from the altar's step westwards and from the doors eastwards. Then every place outdoors west of the front (a 2 m grid, x -190
// to -43, z 0 to 112, eyes 1.65 m over the ground) and every place in the hall and nave (1 m grid): how many of them see the start in the
// aisle (its head 1.5 m or hip 0.9 m up), from how far, and what share of the nave's floor the outdoor places see. Leaves hide nobody.
import { readFileSync } from 'node:fs';
const S: any = await import('../../../../packages/shared/src/index.ts'); await S.initPhysics();
for (const file of process.argv.slice(2)) {
  const map = S.loadMap(readFileSync(file, 'utf8')).map;
  const W = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
  const down = (x: number, z: number, from = 40) => { const t = W.raycastWorld({ x, y: from, z }, { x: 0, y: -1, z: 0 }, from + 20); return t === null ? null : from - t; };
  const reach = (o: any, d: any) => W.raycastWorld(o, d, 300) ?? 300;
  const E = 1.65; const say = (...a: any[]) => console.log(file.split('/').pop(), ...a);
  say('axis: from the altar step (x -2) west', reach({ x: -2, y: E, z: 56 }, { x: -1, y: 0, z: 0 }).toFixed(1), 'm; from the doors (x -41.6) east', reach({ x: -41.6, y: E, z: 56 }, { x: 1, y: 0, z: 0 }).toFixed(1), 'm; from the gallery (x -29, eye 5.65) down the aisle to the altar', W.lineOfSight({ x: -29, y: 5.65, z: 56 }, { x: -2, y: 1.2, z: 56 }));
  const starts = map.entities.filter((e: any) => e.kind === 'spawn').map((e: any) => ({ id: e.id, x: e.position[0], y: e.position[1], z: e.position[2] }));
  const out: any[] = []; for (let x = -190; x <= -43; x += 2) for (let z = 0; z <= 112; z += 2) { const y = down(x, z); if (y !== null && y < 1.5) out.push({ x, y: y + E, z }); }
  const inn: any[] = []; for (let x = -41; x <= 2; x += 1) for (let z = 45; z <= 67; z += 1) if (!W.raycastWorld({ x, y: 1.9, z }, { x: 0, y: -1, z: 0 }, 1.2)) inn.push({ x, y: E, z });
  const sees = (q: any, p: any) => W.lineOfSight(q, { x: p.x, y: p.y + 1.5, z: p.z }) || W.lineOfSight(q, { x: p.x, y: p.y + 0.9, z: p.z });
  const st = starts.find((s: any) => s.id === 'spawn_2919');
  const o = out.filter((q) => sees(q, st)); const i = inn.filter((q) => sees(q, st)); const far = (L: any[]) => (L.length ? Math.max(...L.map((q) => Math.hypot(q.x - st.x, q.z - st.z))).toFixed(0) : '-');
  say(`start spawn_2919: seen from ${o.length} of ${out.length} places outdoors (farthest ${far(o)} m; x ${o.length ? Math.min(...o.map((q) => q.x)) : '-'}, z ${o.length ? Math.min(...o.map((q) => q.z)) + ' to ' + Math.max(...o.map((q) => q.z)) : '-'}), from ${i.length} of ${inn.length} indoors`);
  const nave: any[] = inn.filter((q) => q.x > -28); let n = 0; const from = new Set<any>(); for (const q of out) { const k = nave.filter((p) => W.lineOfSight(q, p)).length; if (k) { n += k; from.add(q); } }
  say(`the nave from outdoors: ${from.size} of ${out.length} places see into it, on average ${from.size ? ((100 * n) / from.size / nave.length).toFixed(1) : 0}% of its floor; those places reach to`, from.size ? Math.min(...[...from].map((q: any) => q.x)) : '-');
  const others = starts.filter((s: any) => s.id !== 'spawn_2919').filter((s: any) => nave.some((q) => q.x % 2 === 0 && q.z % 2 === 0 && sees(q, s))); say('other starts seen from the nave:', others.map((s: any) => `${s.id} (${s.x}, ${s.z})`).join(', ') || 'none');
}
process.exit(0);
