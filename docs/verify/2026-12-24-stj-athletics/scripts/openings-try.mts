// openings-try.mts <tree> <map.json> <survey.json> <out.json>: does a body of the size that the survey names get into the place, by the game's own movement?
// From where it last stands free, along the survey's way, to the widest point inside: walking, running, jumping, crouching. In: its middle within 25 cm of that point.
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, list, out] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
await S.initPhysics();
const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const world = new S.PhysicsWorld([...S.buildMapGeometry(map), ...S.propBoxes(map, true), ...S.blockBoxes(map, true)], S.mapTerrainMesh(map), S.environmentShapes(map));
const body = world.createPlayerCollider(), ladders = S.mapLadders(map.entities), liquids = S.mapLiquids(map.entities), HZ = S.TICK_RATE;
const G: Record<string, number> = { walk: 0, run: S.BUTTON_SPRINT, jump: S.BUTTON_JUMP, crouch: S.BUTTON_CROUCH };
const [shard, shards] = (process.env.SHARD ?? '0/1').split('/').map(Number) as [number, number], rows = JSON.parse(readFileSync(list!, 'utf8')).filter((r: any, i: number) => r.area >= 0.06 && i % shards === shard), done: any[] = [];
for (const r of rows) {
  if (!r.from) { done.push({ ...r, gets: null }); continue; }
  const scale = S.BODY_SIZES[r.body].scale, env = { scale, ladders, liquids }, gets: Record<string, any> = {};
  const go = (s: any, way: number[][], gait: string, seconds: number) => { // walks along the way; how near it came to the last point, and where it was then
    let near = Infinity, end = s, i = 0; const goal = way.at(-1)!;
    for (let k = 0; k < seconds * HZ; k++) {
      const q = way[i]!; if (i < way.length - 1 && (Math.hypot(q[0]! - s.pos.x, q[1]! - s.pos.z) < 0.15 || k > HZ * (i + 1))) { i++; continue; } // (stuck at the opening: straight for the inside)
      s = S.stepMovement(world, body, s, { ...S.emptyInput(k + 1), forward: 1, right: 0, yaw: Math.atan2(q[0]! - s.pos.x, q[1]! - s.pos.z), buttons: gait === 'jump' ? (k % 30 < 6 ? G.jump! : 0) : G[gait]! }, 1, undefined, 1, env);
      const d = Math.hypot(goal[0]! - s.pos.x, goal[1]! - s.pos.z); if (d < near) { near = d; end = s; } if (near < 0.1) break;
    }
    return { near, end };
  };
  for (const gait of Object.keys(G)) {
    let best: any = { near: Infinity };
    // Straight at it, and from up to 40 cm to either side, as far as the body gets there on foot.
    for (const off of [0, 0.4, -0.4]) {
      const dx = r.at[0] - r.from[0], dz = r.at[1] - r.from[1], l = Math.hypot(dx, dz) || 1;
      let s: any = { pos: { x: r.from[0], y: r.floor + 0.03, z: r.from[1] }, velY: 0, grounded: true };
      if (off) s = go(s, [[r.from[0] - (dz / l) * off, r.from[1] + (dx / l) * off]], 'walk', 0.5).end;
      const g = go(s, [r.at, r.in], gait, 3); if (g.near < best.near) best = g; if (best.near < 0.1) break;
    }
    const back = best.near < 0.25 ? go(best.end, [r.at, r.from], gait, 3).near < 0.25 || go(best.end, [r.at, r.from], 'jump', 3).near < 0.25 : undefined;
    gets[gait] = { in: best.near < 0.25, near: +best.near.toFixed(2), y: +(best.end.pos.y - r.floor).toFixed(2), back };
  }
  done.push({ ...r, gets });
}
writeFileSync(out!, JSON.stringify(done, null, 1));
const c = (g: string) => done.filter((r) => r.gets?.[g]?.in).length;
console.log(`${done.length} places; in by walking ${c('walk')}, running ${c('run')}, jumping ${c('jump')}, crouching ${c('crouch')}; in and not back ${done.filter((r) => r.gets && Object.values<any>(r.gets).some((g) => g.in && !g.back)).length}; no way at all ${done.filter((r) => r.gets && !Object.values<any>(r.gets).some((g) => g.in)).length}`);
process.exit(0);
