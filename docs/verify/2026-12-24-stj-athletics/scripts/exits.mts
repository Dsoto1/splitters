// From one place to others by named ways: metres and running seconds for a small, a usual and a large body, walked with the game's movement.
//   node --experimental-transform-types --no-warnings exits.mts <tree> <exits.json> <map.json> [<map.json> …]
// exits.json: {"from": [x, y, z], "ways": {"name": [[x, y, z], …], …}}: a way leads over its points in order; the last one is outside.
// "none" where the bots' map has no way over those points, "stops at …" where a body doesn't get through.
import { readFileSync } from 'node:fs';

const [tree, file, ...maps] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
await S.initPhysics();
await M.initNavigation();
const C = JSON.parse(readFileSync(file!, 'utf8'));
const V = ([x, y, z]: number[]) => ({ x, y, z }) as any;
for (const m of maps) {
  const map = S.loadMap(readFileSync(m, 'utf8')).map;
  const boxes = [...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)];
  const world = new S.PhysicsWorld(boxes, S.mapTerrainMesh(map), S.environmentShapes(map));
  const { nav } = new M.Match(map, { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1); // the bots' floor as a match has it
  const body = world.createPlayerCollider();
  const [ladders, liquids] = [S.mapLadders(map.entities), S.mapLiquids(map.entities)];
  console.log(`== ${m.split('/').pop()}`);
  for (const [name, points] of Object.entries<number[][]>(C.ways)) {
    const said: string[] = [];
    for (const [size, b] of Object.entries<any>(S.BODY_SIZES)) {
      const way: any[] = [];
      let from = V(C.from);
      let ok = true;
      for (const p of points) {
        const leg = nav.findPath(from, V(p), 0, false, 0, false, b.scale > 1.1);
        const end = leg?.at(-1);
        if (!end || Math.hypot(end.x - p[0]!, end.z - p[2]!) > 1.3 || Math.abs(end.y - p[1]!) > 1.5) { ok = false; break; }
        way.push(...leg.slice(way.length ? 1 : 0));
        from = end;
      }
      if (!ok) { said.push(`${size} none`); continue; }
      const metres = way.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - way[i].x, q.y - way[i].y, q.z - way[i].z), 0);
      const env = { scale: b.scale, ladders, liquids };
      let s: any = { pos: { x: way[0].x, y: way[0].y + 0.05, z: way[0].z }, velY: 0, grounded: true };
      let [next, nearest, since, k] = [1, 1e9, 0, 0];
      for (; next < way.length && k - since < 3 * S.TICK_RATE; k++) {
        const t = way[next];
        const far = Math.hypot(t.x - s.pos.x, t.z - s.pos.z);
        if (far < 0.35 && Math.abs(t.y - s.pos.y) < 1.6) { next++; nearest = 1e9; since = k; continue; }
        const left = far + Math.abs(t.y - s.pos.y);
        if (left < nearest - 0.05) { nearest = left; since = k; }
        const ladder = t.y - s.pos.y > 1.6 && ladders.find((l: any) => Math.hypot(l.pos.x - s.pos.x, l.pos.z - s.pos.z) < 1.6);
        const yaw = ladder ? ladder.yaw + Math.PI : Math.atan2(t.x - s.pos.x, t.z - s.pos.z);
        s = S.stepMovement(world, body, s, { ...S.emptyInput(k + 1), forward: 1, right: 0, yaw, buttons: ladder ? 0 : S.BUTTON_SPRINT }, b.speed ?? 1, undefined, 1, env);
      }
      said.push(`${size} ${metres.toFixed(1)} m, ${next >= way.length ? `${(k / S.TICK_RATE).toFixed(1)} s` : `stops at ${[s.pos.x, s.pos.y, s.pos.z].map((v: number) => v.toFixed(1)).join(', ')}`}`);
    }
    console.log(`${name}: ${said.join(' | ')}`);
  }
}
process.exit(0);
