// Which widths of a gap hold a body fast? Twelve pens of 3 x 3 m high over a small map, each with a slot like the one behind an open door, along the pen's side wall (so that a body slides in): 1.7 m deep,
// 3 m high, shut at its end, from 3 cm narrower than the body to 8 cm wider. 48 bodies move about in each pen for 25 seconds, running, crouching and jumping at random.
// Held: it hasn't come 10 cm away from one spot in the last five seconds, though it kept trying.
//   node --experimental-transform-types --no-warnings gap-widths.mts <a small map.json> <small|standard|large>      (half a minute to a minute)
import { readFileSync } from 'node:fs';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const size = process.argv[3]!, body = s.BODY_SIZES[size], wide = 2 * s.PLAYER.radius * body.scale;
const d = JSON.parse(readFileSync(process.argv[2]!, 'utf8')), Y = 60, W = 0.3, PEN = 3, DEEP = 1.7;
let n = 0;
const block = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) => d.entities.push({ kind: 'block', material: 'core.concrete', id: `block_gap${n++}`, position: [(x0 + x1) / 2, y0, (z0 + z1) / 2], size: [x1 - x0, y1 - y0, z1 - z0], yaw: 0, behaviour: 'solid', trigger: 'step', delaySeconds: 0.8, respawnSeconds: 8, health: 120 });
const widths = Array.from({ length: 12 }, (_, i) => wide - 0.03 + i * 0.01), left = (i: number) => (i - 6) * 5;
widths.forEach((w, i) => {
  const x = left(i);
  block(x - 1, x + PEN + 1, Y - 0.5, Y, -DEEP - 1, PEN + 1);
  block(x - W, x, Y, Y + 3, -DEEP, PEN); block(x + PEN, x + PEN + W, Y, Y + 3, -DEEP, PEN); block(x - W, x + PEN + W, Y, Y + 3, PEN, PEN + W); block(x - W, x + PEN + W, Y, Y + 3, -DEEP - W, -DEEP);
  block(x + PEN - w - 0.07, x + PEN - w, Y, Y + 3, -DEEP, 0); block(x, x + PEN - w - 0.07, Y, Y + 3, -DEEP, -DEEP + 0.4); // (the leaf, and nothing behind it)
});
const got = s.loadMap(JSON.stringify(d)), map = got.map, HZ = s.TICK_RATE;
if (!map) { console.error(JSON.stringify(got).slice(0, 900)); process.exit(1); }
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, 1);
match.standsInPlay = () => true;
const crew: any[] = [];
for (let c; crew.length < 48 && (c = match.addHuman(`w${crew.length}`)); ) crew.push(c);
for (let i = 0; i < HZ && match.phase !== 'playing'; i++) match.step();
const rng = s.createRng(11), rnd: () => number = typeof rng === 'function' ? rng : () => rng.next();
let seq = 1;
console.log(`${size}, ${wide.toFixed(3)} m wide\n| Width of the gap, m | wider than the body, cm | bodies that came in | held at the end | the first of them, x from the middle, y, z |\n|---|---|---|---|---|`);
for (const [i, w] of widths.entries()) {
  {
    const x = left(i) + PEN - w / 2, came = crew.map(() => false), last: any[] = [], far = crew.map(() => 0);
    for (const c of crew) c.move = { pos: { x: x - rnd() * 1.6, y: Y + 0.03, z: 0.7 + rnd() * 1.4 }, velY: 0, grounded: true };
    const how = crew.map(() => ({ yaw: 0, f: 1, r: 0, b: 0, left: 0 }));
    for (let k = 0; k < 25 * HZ; k++) {
      crew.forEach((c, q) => {
        const h = how[q]!;
        // (Half of the time towards the slot's mouth, so that everybody gets in there often.)
        if (h.left-- <= 0) Object.assign(h, { yaw: rnd() < 0.5 ? Math.atan2(c.move.pos.x - x, c.move.pos.z + 0.5) + (rnd() - 0.5) * 0.6 : rnd() * 6.283, f: rnd() < 0.85 ? 1 : -1, r: [-1, 0, 0, 1][Math.floor(rnd() * 4)]!, b: rnd() < 0.4 ? 128 : rnd() < 0.3 ? 256 : 0, left: 10 + Math.floor(rnd() * 40) });
        c.size = body.scale; c.speedMul = body.speed; c.health = 100;
        match.queueInputs(c.slot, [{ ...s.emptyInput(seq), forward: h.f, right: h.r, yaw: h.yaw, buttons: h.b | (rnd() < 0.05 ? 1 : 0) }]);
      });
      match.step(); seq++;
      crew.forEach((c, q) => { const p = c.move.pos; if (p.z < -0.3 && p.x > x - 0.2) came[q] = true; if (k === 20 * HZ) last[q] = { ...p }; if (k > 20 * HZ) far[q] = Math.max(far[q]!, Math.hypot(p.x - last[q].x, p.z - last[q].z)); });
    }
    const held = far.flatMap((v, q) => (v < 0.1 ? [crew[q].move.pos] : []));
    console.log(`| ${w.toFixed(3)} | ${((w - wide) * 100).toFixed(0)} | ${came.filter(Boolean).length} of 48 | ${held.length} | ${held.slice(0, 2).map((p) => `${(p.x - x).toFixed(3)}, ${(p.y - Y).toFixed(2)}, ${p.z.toFixed(2)}`).join('; ')} |`);
  }
}
process.exit(0);
