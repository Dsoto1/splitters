// Does a body of each size walk from the room into an open stall and out again, on foot, in a match, first walking, then running?
//   node --experimental-transform-types --no-warnings walkin.mts <tree> <map.json> <stalls.json>
// stalls.json: {"name": {"way": [[x, y, z], …], "in": [x0, x1, z0, z1]}, …}: the points to walk along, the last one inside, and the box
// that counts as inside. It ends with code 1 when a body doesn't get in or doesn't come back.
import { readFileSync } from 'node:fs';

const [tree, file, stalls] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`);
const M: any = await import(`${tree}/packages/shared/src/match.ts`);
await S.initPhysics();
await M.initNavigation();
const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const list = JSON.parse(readFileSync(stalls!, 'utf8'));
const names = Object.keys(list);
const rules = { ...S.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 };
const match = new M.Match(map, rules, 1);
match.standsInPlay = () => true;
const crew: any[] = [];
for (let c; crew.length < 48 && (c = match.addHuman(`w${crew.length}`)); ) crew.push(c);
for (let i = 0; i < S.TICK_RATE && match.phase !== 'playing'; i++) match.step();
let seq = 1, bad = 0;

const go = (body: any, runs: boolean) => {
  const jobs = names.map((n) => ({ n, way: [...list[n].way, ...list[n].way.slice(0, -1).reverse()], i: 1, inside: false, back: false }));
  crew.forEach((c, k) => {
    const p = jobs[k]?.way[0] ?? [0, 30, 0];
    c.move = { pos: { x: p[0], y: p[1] + 0.03, z: p[2] }, velY: 0, grounded: true };
  });
  for (let t = 0; t < 14 * S.TICK_RATE; t++) {
    crew.forEach((c, k) => {
      c.size = body.scale; c.speedMul = body.speed; c.health = 100;
      const j = jobs[k];
      if (!j || j.i >= j.way.length) { match.queueInputs(c.slot, [{ ...S.emptyInput(seq) }]); return; }
      const p = c.move.pos, q = j.way[j.i], [x0, x1, z0, z1] = list[j.n].in;
      if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) j.inside = true;
      if (Math.hypot(q[0] - p.x, q[2] - p.z) < 0.2) { if (j.i === list[j.n].way.length - 1) j.inside = true; if (++j.i >= j.way.length) j.back = true; }
      const to = j.way[Math.min(j.i, j.way.length - 1)];
      match.queueInputs(c.slot, [{ ...S.emptyInput(seq), forward: 1, right: 0, yaw: Math.atan2(to[0] - p.x, to[2] - p.z), buttons: runs ? 128 : 0 }]);
    });
    match.step(); seq++;
  }
  return jobs;
};
for (const size of ['small', 'standard', 'large']) {
  const walk = go(S.BODY_SIZES[size], false), run = go(S.BODY_SIZES[size], true);
  console.log(size.padEnd(9), names.map((n, k) => {
    const a = walk[k]!, b = run[k]!, ok = a.inside && a.back && b.inside && b.back;
    if (!ok) bad++;
    return `${n}: ${ok ? 'in and out' : `walking ${a.inside ? 'in' : 'NOT IN'}, ${a.back ? 'back' : 'NOT BACK'}; running ${b.inside ? 'in' : 'NOT IN'}, ${b.back ? 'back' : 'NOT BACK'}`}`;
  }).join(' | '));
}
process.exit(bad ? 1 : 0);
