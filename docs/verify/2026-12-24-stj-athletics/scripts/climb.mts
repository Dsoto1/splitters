// Out of the water: inside a real match, a small, a usual and a large body on the pool's floor at the foot of every place where the bots'
// map says one climbs out, going at the wall and jumping. Does it get over the edge, onto the deck?
//   node --experimental-transform-types --no-warnings climb.mts <tree> <map.json> <x0,x1,z0,z1>
// (walks.ts of the capacity session never jumps, so a way that leads through the pool ends for it at the wall.)
import { readFileSync } from 'node:fs';

const [tree, file, box] = process.argv.slice(2) as string[];
const s: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
await s.initPhysics();
await M.initNavigation();
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
const [x0, x1, z0, z1] = box!.split(',').map(Number) as [number, number, number, number];
const links = match.nav.parkour.filter((l: any) => l.kind === 'up' && l.start.x >= x0 && l.start.x <= x1 && l.start.z >= z0 && l.start.z <= z1);
const crew: any[] = [];
for (let c; crew.length < links.length && (c = match.addHuman(`c${crew.length}`)); ) crew.push(c);
for (let i = 0; i < s.TICK_RATE && match.phase !== 'playing'; i++) match.step();
const JUMP = 1;
let seq = 1;
for (const [size, body] of Object.entries<any>(s.BODY_SIZES)) {
  const out = new Map<number, number>();
  crew.forEach((c, i) => { c.move = { pos: { x: links[i].start.x, y: links[i].start.y, z: links[i].start.z }, velY: 0, grounded: true }; });
  for (let k = 0; k < 8 * s.TICK_RATE; k++) {
    crew.forEach((c, i) => {
      c.size = body.scale; c.speedMul = body.speed; c.health = 100;
      const l = links[i];
      // (Out: its middle over a metre and a quarter on, so past the water's edge, and as high as the deck; it may still be in the jump.)
      const on = Math.hypot(c.move.pos.x - l.start.x, c.move.pos.z - l.start.z);
      if (!out.has(i) && on > 1.25 && c.move.pos.y > l.end.y - 0.15) out.set(i, k / s.TICK_RATE);
      const there = out.has(i);
      match.queueInputs(c.slot, [{ ...s.emptyInput(seq), forward: there ? 0 : 1, right: 0, yaw: Math.atan2(l.end.x - l.start.x, l.end.z - l.start.z), buttons: !there && k % 20 < 6 ? JUMP : 0 }]);
    });
    match.step();
    seq++;
  }
  const slow = Math.max(...out.values());
  console.log(`${size}: ${out.size} of ${links.length} climb out, the slowest after ${slow.toFixed(1)} s`);
  links.forEach((l: any, i: number) => { if (!out.has(i)) console.log(`  not at (${l.start.x.toFixed(1)}, ${l.start.z.toFixed(1)}): stands at (${[crew[i].move.pos.x, crew[i].move.pos.y, crew[i].move.pos.z].map((v: number) => v.toFixed(2)).join(', ')})`); });
}
process.exit(0);
