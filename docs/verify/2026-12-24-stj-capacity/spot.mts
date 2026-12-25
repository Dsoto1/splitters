// One spot where walks.ts calls a body caught, looked at closely: does a player get away from it, how, and what stands round it?
//   node --experimental-transform-types --no-warnings spot.mts <map.json> <small|standard|large> <x,y,z> [<x,y,z> …]
// Every way of moving in turn, 48 bodies in 48 directions for six seconds each: walking, running, jumping now and then, running and jumping, crouched,
// crouched and jumping, sideways along the wall; then 48 bodies at random for 20 s, as somebody does who is stuck and tries everything. It counts who
// gets 1.5 m away. A spot is a trap if nobody does by any of them.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [file, size, ...spots] = process.argv.slice(2) as [string, string, ...string[]];
const body = s.BODY_SIZES[size], map = s.loadMap(readFileSync(file, 'utf8')).map, HZ = s.TICK_RATE;
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
match.standsInPlay = () => true;
const [JUMP, SPRINT, CROUCH] = [1, 128, 256];
const crew: any[] = [];
for (let c; crew.length < 48 && (c = match.addHuman(`w${crew.length}`)); ) crew.push(c);
for (let i = 0; i < HZ && match.phase !== 'playing'; i++) match.step();
let seq = 1;
const go = (each: (i: number, k: number) => { yaw: number; f: number; r: number; b: number }, p: any, seconds: number) => {
  for (const c of crew) c.move = { pos: { ...p }, velY: 0, grounded: true };
  const far = crew.map(() => 0);
  for (let k = 0; k < seconds * HZ; k++) {
    crew.forEach((c, i) => { const m = each(i, k); c.size = body.scale; c.speedMul = body.speed; c.health = 100; match.queueInputs(c.slot, [{ ...s.emptyInput(seq), forward: m.f, right: m.r, yaw: m.yaw, buttons: m.b }]); });
    match.step(); seq++;
    crew.forEach((c, i) => (far[i] = Math.max(far[i]!, Math.hypot(c.move.pos.x - p.x, c.move.pos.z - p.z))));
  }
  return far;
};
const turn = (i: number) => (i / crew.length) * Math.PI * 2;
const boxes: any[] = [...s.buildMapGeometry(map), ...s.propBoxes(map, true), ...s.blockBoxes(map, true)];
const names = new Map(map.entities.map((e: any) => [e.id, e.model ?? e.kind]));
for (const spot of spots) {
  const [x, y, z] = spot.split(',').map(Number) as [number, number, number], p = { x, y: y + 0.03, z };
  const height = s.PLAYER.height * body.scale, r = s.PLAYER.radius * body.scale;
  console.log(`${basename(file)}, ${size} (${height.toFixed(2)} m tall, ${(2 * r).toFixed(2)} m wide) at (${x}, ${y}, ${z}): ${match.physics.headroom(p, height, r) ? 'has room there' : 'has no room to stand there'}`);
  const say = (name: string, far: number[]) => { const n = far.filter((d) => d >= 1.5).length; console.log(`  ${name}: ${n} of ${far.length} get away, the furthest ${Math.max(...far).toFixed(2)} m${n && name !== 'at random' ? `, first towards ${Math.round((turn(far.findIndex((d) => d >= 1.5)) * 180) / Math.PI)}°` : ''}`); return n; };
  let n = 0;
  n += say('walking', go((i) => ({ yaw: turn(i), f: 1, r: 0, b: 0 }), p, 6));
  n += say('running', go((i) => ({ yaw: turn(i), f: 1, r: 0, b: SPRINT }), p, 6));
  n += say('jumping', go((i, k) => ({ yaw: turn(i), f: 1, r: 0, b: k % 40 < 3 ? JUMP : 0 }), p, 6));
  n += say('running and jumping', go((i, k) => ({ yaw: turn(i), f: 1, r: 0, b: SPRINT | (k % 40 < 3 ? JUMP : 0) }), p, 6));
  n += say('crouched', go((i) => ({ yaw: turn(i), f: 1, r: 0, b: CROUCH }), p, 6));
  n += say('crouched, jumping', go((i, k) => ({ yaw: turn(i), f: 1, r: 0, b: CROUCH | (k % 40 < 3 ? JUMP : 0) }), p, 6));
  const rng = s.createRng(5), rnd: () => number = typeof rng === 'function' ? rng : () => rng.next(), how = crew.map(() => ({ yaw: rnd() * 6.28, f: 1, r: 0, b: 0, left: 0 }));
  n += say('at random', go((i) => { const w = how[i]!; if (w.left-- <= 0) Object.assign(w, { yaw: rnd() * 6.28, f: rnd() < 0.85 ? 1 : -1, r: [-1, 0, 0, 1][Math.floor(rnd() * 4)]!, b: rnd() < 0.4 ? SPRINT : rnd() < 0.3 ? CROUCH : 0, left: 10 + Math.floor(rnd() * 60) }); return { ...w, b: w.b | (rnd() < 0.08 ? JUMP : 0) }; }, p, 20));
  console.log(n ? `  => a player gets away` : `  => A TRAP: nobody gets away`);
  const near = boxes.filter((b) => b.min && b.max[1] > y + 0.05 && b.min[1] < y + height && b.min[0] < x + 1.3 && b.max[0] > x - 1.3 && b.min[2] < z + 1.3 && b.max[2] > z - 1.3).sort((a, b) => a.max[1] - b.max[1]);
  for (const b of near.slice(0, 18)) console.log(`    x ${b.min[0].toFixed(2)} to ${b.max[0].toFixed(2)}, y ${b.min[1].toFixed(2)} to ${b.max[1].toFixed(2)}, z ${b.min[2].toFixed(2)} to ${b.max[2].toFixed(2)}${b.yaw ? `, turned ${b.yaw}` : ''}: ${names.get(b.sourceId) ?? b.kind ?? ''} ${b.sourceId ?? ''}`);
}
