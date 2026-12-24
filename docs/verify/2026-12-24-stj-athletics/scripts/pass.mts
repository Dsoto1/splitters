// Two bodies of a size meet on a strip of floor, inside a real match: on one line, and each keeping to its side. Do both arrive, and does
// either leave the strip? (In this game players pass through one another; this shows it for a place.)
//   node --experimental-transform-types --no-warnings pass.mts <tree> <map.json> <x0,x1> <z0,z1> <floor>
// The strip runs along z between x0 (a step down) and x1 (the water); floor is its height.
import { readFileSync } from 'node:fs';

const [tree, file, xs, zs, floor] = process.argv.slice(2) as string[];
const s: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
await s.initPhysics();
await M.initNavigation();
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
const [x0, x1] = xs!.split(',').map(Number) as [number, number];
const [z0, z1] = zs!.split(',').map(Number) as [number, number];
const y0 = Number(floor);
const two = [match.addHuman('a'), match.addHuman('b')];
for (let i = 0; i < s.TICK_RATE && match.phase !== 'playing'; i++) match.step();
let seq = 1;
for (const [size, b] of Object.entries<any>(s.BODY_SIZES)) {
  const r = s.PLAYER.radius * b.scale;
  const mid = (x0 + x1) / 2;
  for (const [how, xa, xb] of [['on one line', mid, mid], ['each to its side', x0 + r + 0.02, x1 - r - 0.02]] as [string, number, number][]) {
    for (const [gait, buttons] of [['walking', 0], ['running', s.BUTTON_SPRINT]] as [string, number][]) {
      const to = [[xa, z1], [xb, z0]] as [number, number][];
      [[xa, z0], [xb, z1]].forEach(([x, z], i) => { two[i].move = { pos: { x, y: y0 + 0.03, z }, velY: 0, grounded: true }; });
      const there = [false, false];
      let [low, near, side] = [9, 9, 0];
      for (let k = 0; k < 15 * s.TICK_RATE && !there.every(Boolean); k++) {
        two.forEach((c, i) => {
          c.size = b.scale; c.speedMul = b.speed; c.health = 100;
          const p = c.move.pos;
          if (Math.hypot(p.x - to[i]![0], p.z - to[i]![1]) < 0.3) there[i] = true;
          match.queueInputs(c.slot, [{ ...s.emptyInput(seq), forward: there[i] ? 0 : 1, right: 0, yaw: Math.atan2(to[i]![0] - p.x, to[i]![1] - p.z), buttons }]);
        });
        match.step();
        seq++;
        const [p, q] = [two[0].move.pos, two[1].move.pos];
        low = Math.min(low, p.y, q.y);
        near = Math.min(near, Math.hypot(p.x - q.x, p.z - q.z));
        side = Math.max(side, Math.abs(p.x - xa), Math.abs(q.x - xb));
      }
      console.log(`${size} (${(2 * r).toFixed(2)} m wide), ${how}, ${gait}: ${there.filter(Boolean).length} of 2 arrive; middles ${near.toFixed(2)} m apart at the nearest, pushed aside ${(side * 100).toFixed(0)} cm, never lower than ${low.toFixed(2)}`);
    }
  }
}
process.exit(0);
