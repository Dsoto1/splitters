// Do bodies of every size get where a way leads, and out again? Walked inside a real match: its doors open, what can break
// stands where it does, and every body moves by the inputs a player sends (players pass through each other, so dozens walk at once).
//   node --experimental-transform-types --no-warnings walks.ts <map.json> <places.json> <small|standard|large> [walks|loose] [seed]
// places.json: { "places": { "name": [x, y, z], … }, "pairs": [["a", "b"], …]?, "box": { x0, x1, y0, y1, z0, z1 }?, "home": "name"? }
//   walks: from every place to every other (or the pairs, both ways), walking and running, along the bots' own way there. A body arrives
//          if it stands within 0.5 m of the way's end. Also says the least room over the ways and which places have no floor.
//   loose: bodies set down at random on the floors inside `box`, moving at random (running, jumping, crouching) for 20 s, then each
//          has to walk to `home`. One that doesn't arrive is tried in 16 directions, on foot and jumping: if none takes it 1.5 m away it is
//          caught; if it gets that far but there is no way home from any place it reaches, it is shut in. They start only where a way home
//          begins, so where one is caught it got by itself. Floors without a way home (a room whose door is shut) are named, and are no fault.
// Where a body is caught spot.mts looks closer: this test only walks and jumps straight ahead, a player also crouches and squeezes.
// controls.ts makes a map on which each of these must fail.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const s: any = await import('../../../packages/shared/src/index.ts');
const M: any = await import('../../../packages/shared/src/match.ts');
await s.initPhysics();
await M.initNavigation();
const [file, placesFile, size = 'standard', mode = 'walks', seed = '1'] = process.argv.slice(2) as string[];
const body = s.BODY_SIZES[size!];
const map = s.loadMap(readFileSync(file!, 'utf8')).map;
const P = JSON.parse(readFileSync(placesFile!, 'utf8'));
const match = new M.Match(map, { ...s.rulesForMode(map, 'core.deathmatch'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0 }, Number(seed));
const nav = match.nav, physics = match.physics, HZ = s.TICK_RATE;
// (The game puts a player who stands outside the play area for 6 s back into it. Here nobody is: whoever sits in a hole stays in it. Where
// it would have done so is said at the end: a place a body gets to by itself and is taken away from.)
const inPlay = match.standsInPlay.bind(match);
match.standsInPlay = () => true;
const [JUMP, SPRINT, CROUCH] = [1, 128, 256];
const v = (p: number[]) => ({ x: p[0]!, y: p[1]!, z: p[2]! });
const flat = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z);
const say = (p: any) => `(${p.x.toFixed(1)}, ${p.y.toFixed(1)}, ${p.z.toFixed(1)})`;
const exact = (p: any) => `(${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)})`; // (for spot.mts: a wedge is smaller than 10 cm)
const crew: any[] = [];
for (let c; crew.length < 48 && (c = match.addHuman(`w${crew.length}`)); ) crew.push(c);
for (let i = 0; i < HZ && match.phase !== 'playing'; i++) match.step();
let seq = 1;
const hold = (c: any) => { c.size = body.scale; c.speedMul = body.speed; c.health = 100; };
const put = (c: any, p: any) => { c.move = { pos: { x: p.x, y: p.y + 0.03, z: p.z }, velY: 0, grounded: true }; };
const send = (c: any, yaw: number, forward: number, right: number, buttons: number) => match.queueInputs(c.slot, [{ ...s.emptyInput(seq), forward, right, yaw, buttons }]);
const tick = () => { for (const c of crew) hold(c); match.step(); seq++; };
const route = (a: any, b: any) => nav.findPath(a, b, 0, false, 0, false, body.scale > 1.1) as any[] | null;
/** Walks each job's body along its way, all at once; calls back with where it ended. */
function walk(jobs: { from: any; path: any[]; run: boolean; low?: boolean; done: (ok: boolean, at: any, point: number) => void }[]): void {
  const queue = [...jobs];
  const on = new Map<any, any>();
  while (queue.length || on.size) {
    for (const c of crew) {
      if (!on.has(c) && queue.length) {
        const job = queue.shift()!;
        const length = job.path.slice(1).reduce((n, q, i) => n + flat(q, job.path[i]), 0);
        put(c, job.from);
        on.set(c, { job, i: 1, left: Math.ceil((length / (job.low ? 1.2 : 2) + 6) * HZ) });
      }
      const w = on.get(c);
      if (!w) { send(c, 0, 0, 0, 0); continue; }
      const { path } = w.job, at = c.move.pos;
      while (w.i < path.length && flat(path[w.i], at) < (w.i === path.length - 1 ? 0.45 : 0.3) && Math.abs(path[w.i].y - at.y) < 1.6) w.i++;
      if (w.i >= path.length || w.left-- <= 0 || !c.alive) {
        on.delete(c);
        w.job.done(w.i >= path.length, { ...at }, w.i);
        send(c, 0, 0, 0, 0);
        continue;
      }
      send(c, Math.atan2(path[w.i].x - at.x, path[w.i].z - at.z), 1, 0, w.job.low ? CROUCH : w.job.run ? SPRINT : 0);
    }
    tick();
  }
}
const t0 = performance.now();
if (!crew.length) throw new Error('nobody could join the match');
if (mode === 'walks') {
  const names = Object.keys(P.places);
  const floor: Record<string, any> = Object.fromEntries(names.map((n) => [n, nav.closestPoint(v(P.places[n]), { x: 0.8, y: 0.9, z: 0.8 })]));
  const pairs: string[][] = P.pairs ? P.pairs.flatMap(([a, b]: string[]) => [[a, b], [b, a]]) : names.flatMap((a) => names.filter((b) => b !== a).map((b) => [a, b]));
  const jobs: any[] = [], bad: string[] = [];
  // (The bots' floor knows no parked vehicle: a walk that stops at one says nothing about the building. Counted by itself, and no fault.)
  const cars = map.entities.filter((e: any) => e.kind === 'mount'), held = new Map<string, number>();
  const carAt = (p: any) => cars.find((e: any) => Math.hypot(e.position[0] - p.x, e.position[2] - p.z) < 3 && Math.abs(e.position[1] - p.y) < 2);
  // (Nor does the walker climb: where the way goes up or down a ladder or out of the water, over a metre in one place, it stops. Counted by itself too; whether bots take
  // ladders and leave the water is asked by the game's own tests, and ways.ts finds their ways.)
  const ladders = map.entities.filter((e: any) => e.kind === 'ladder'), waters = map.entities.filter((e: any) => e.kind === 'water' && e.size);
  const climbs = (p: any, to: any) => !!to && Math.abs(to.y - p.y) > 1 && flat(p, to) < 2.5 && (ladders.some((e: any) => Math.hypot(e.position[0] - p.x, e.position[2] - p.z) < 3)
    || waters.some((e: any) => Math.abs(p.x - e.position[0]) < e.size[0] / 2 + 1 && Math.abs(p.z - e.position[2]) < e.size[2] / 2 + 1 && p.y < e.position[1] + e.size[1]));
  let climbed = 0;
  const again: any[] = [];
  let ok = 0, none = 0, low = 0, least = 99, leastAt = '';
  for (const [a, b] of pairs as [string, string][]) {
    if (!floor[a] || !floor[b]) continue;
    const path = route(floor[a], floor[b]);
    if (!path || path.length < 2 || flat(path.at(-1), floor[b]) > 0.6 || Math.abs(path.at(-1).y - floor[b].y) > 0.9) { none++; bad.push(`no way: ${a} to ${b}`); continue; }
    for (let i = 1; i < path.length; i++) {
      const [q, r] = [path[i - 1], path[i]], n = Math.max(1, Math.ceil(flat(q, r) / 0.3));
      for (let k = 0; k <= n; k++) {
        const p = { x: q.x + ((r.x - q.x) * k) / n, y: q.y + ((r.y - q.y) * k) / n + 1, z: q.z + ((r.z - q.z) * k) / n };
        // (On a stair a way's straight line can cut into a step: a ray that begins inside something says nothing.)
        const down = physics.raycastWorld(p, { x: 0, y: -1, z: 0 }, 2);
        const up = physics.raycastWorld(p, { x: 0, y: 1, z: 0 }, 8);
        if (down && up && down + up < least) { least = down + up; leastAt = `${say(p)}, ${a} to ${b}`; }
      }
    }
    for (const run of [false, true]) jobs.push({ from: path[0], path, run, done: (there: boolean, at: any, i: number) => { if (there) ok++; else again.push({ from: path[0], path, run: false, low: true, done: (crouched: boolean) => { if (crouched) low++; const car = carAt(at); if (car) held.set(car.id, (held.get(car.id) ?? 0) + 1); else if (climbs(at, path[i])) climbed++; else bad.push(`${run ? 'running' : 'walking'}: ${a} to ${b} stops at ${say(at)}, on the way to ${say(path[i] ?? path.at(-1))}; crouched it ${crouched ? 'gets there' : "doesn't get there either"}`); } }); } });
  }
  walk(jobs);
  walk(again);
  const off = names.filter((n) => !floor[n]);
  console.log(`${basename(file!)}, ${size}: ${jobs.length} walks between ${names.length} places, ${ok} arrive, ${jobs.length - ok} don't (${low} of them do crouched)${climbed ? `, ${climbed} stop at a ladder or in the water, where the way climbs and this walker doesn't` : ''}${held.size ? `, stopped by a parked vehicle: ${[...held].map(([id, n]) => `${n} at ${id}`).join(', ')}` : ''}; ${none} pairs without a way; places off the bots' floor: ${off.join(', ') || 'none'}; least room over a way ${least.toFixed(2)} m at ${leastAt} (this body stands ${(s.PLAYER.height * body.scale).toFixed(2)} m); ${((performance.now() - t0) / 1000).toFixed(0)} s`);
  for (const b of bad.slice(0, 25)) console.log(`  ${b}`);
  process.exit(bad.length || off.length ? 1 : 0);
}
const rng = s.createRng(Number(seed) * 97 + 5);
const rnd: () => number = typeof rng === 'function' ? rng : () => rng.next();
const B = P.box, home = nav.closestPoint(v(P.places[P.home ?? Object.keys(P.places)[0]!]), { x: 0.8, y: 0.9, z: 0.8 });
const fits = (p: any) => physics.headroom(p, s.PLAYER.height * body.scale, s.PLAYER.radius * body.scale);
let asked = 0, home1 = 0, away = 0;
const caught: string[] = [], shut: string[] = [], slow: string[] = [];
const closed = new Map<string, string>(); // floors in the box from which no way leads home, one spot for every 3 m
const back = new Map<string, string>(); // where the game would send a player back from, one spot for every 3 m
let looks = 0, backs = 0;
for (let round = 0; round < 3; round++) {
  const from = new Map<any, any>();
  for (const c of crew) for (let n = 0; n < 400 && !from.has(c); n++) {
    const p = { x: B.x0 + rnd() * (B.x1 - B.x0), y: B.y0 + rnd() * (B.y1 - B.y0) + 0.4, z: B.z0 + rnd() * (B.z1 - B.z0) };
    const d = physics.raycastWorld(p, { x: 0, y: -1, z: 0 }, 4);
    if (d === null) continue;
    const f = { x: p.x, y: p.y - d, z: p.z };
    // (Somewhere a body can really stand: room for it, and floor the bots know half a step from it. Within a whole metre a spot inside a
    // hollow tower counted as the lawn outside.)
    const floor = f.y < B.y0 - 0.3 || !fits(f) ? null : nav.closestPoint(f, { x: 0.5, y: 0.6, z: 0.5 });
    if (!floor) continue;
    const way = route(floor, home);
    if (!way || flat(way.at(-1), home) > 1) { closed.set([f.x, f.y, f.z].map((q) => Math.round(q / 3)).join(), say(f)); continue; }
    from.set(c, f);
    put(c, f);
  }
  const how = new Map(crew.map((c) => [c, { yaw: rnd() * 6.28, f: 1, r: 0, b: 0, left: 0 }]));
  for (let k = 0; k < 20 * HZ; k++) {
    for (const [c, w] of how) {
      if (w.left-- <= 0) Object.assign(w, { yaw: w.yaw + (rnd() - 0.5) * 3, f: rnd() < 0.85 ? 1 : -1, r: [-1, 0, 0, 1][Math.floor(rnd() * 4)]!, b: rnd() < 0.5 ? SPRINT : rnd() < 0.15 ? CROUCH : 0, left: 10 + Math.floor(rnd() * 60) });
      send(c, w.yaw, w.f, w.r, w.b | (rnd() < 0.05 ? JUMP : 0));
    }
    tick();
    if (k % HZ === 0) for (const c of from.keys()) {
      if (!c.move.grounded || !c.alive) continue;
      looks++;
      if (inPlay(c.move.pos) !== false) continue;
      backs++;
      back.set([c.move.pos.x, c.move.pos.y, c.move.pos.z].map((q) => Math.round(q / 3)).join(), say(c.move.pos));
    }
  }
  for (let k = 0; k < HZ; k++) { for (const c of crew) send(c, 0, 0, 0, 0); tick(); }
  const stands = crew.filter((c) => from.has(c) && c.alive).map((c) => ({ ...c.move.pos }));
  const missed: any[] = [];
  walk(stands.flatMap((p) => {
    asked++;
    if (p.x < B.x0 - 1 || p.x > B.x1 + 1 || p.z < B.z0 - 1 || p.z > B.z1 + 1) { away++; return []; } // (out in the open: it left by itself)
    const path = route(p, home);
    if (!path || path.length < 2) { missed.push(p); return []; }
    return [{ from: p, path, run: false, done: (there: boolean, at: any) => { if (there) home1++; else missed.push(at); } }];
  }));
  // (All 32 tries at once, a body each; every spot of half a metre once, and it stands for all that ended there.)
  const spots = new Map<string, any[]>();
  for (const p of missed) { const k = [p.x, p.y, p.z].map((n) => Math.round(n * 2)).join(); spots.set(k, [...(spots.get(k) ?? []), p]); }
  for (const [p, ...others] of spots.values()) {
    const far = crew.slice(0, 32).map(() => 0);
    for (const c of crew.slice(0, 32)) put(c, p);
    for (let k = 0; k < 4 * HZ; k++) {
      crew.slice(0, 32).forEach((c, i) => send(c, ((i % 16) / 16) * Math.PI * 2, 1, 0, i >= 16 && k % 40 < 3 ? JUMP : 0));
      tick();
      crew.slice(0, 32).forEach((c, i) => (far[i] = Math.max(far[i]!, flat(c.move.pos, p))));
    }
    const out = crew.slice(0, 32).some((c) => { const way = route(c.move.pos, home); return !!way && flat(way.at(-1), home) < 1; });
    (Math.max(...far) < 1.5 ? caught : out ? slow : shut).push(...[p, ...others].map(Math.max(...far) < 1.5 ? exact : say));
  }
}
console.log(`${basename(file!)}, ${size}, loose: ${asked} bodies after 20 s at random: ${home1} walked home, ${away} had left the box, ${slow.length} didn't find home but can get out, ${shut.length} shut in, ${caught.length} caught; ${((performance.now() - t0) / 1000).toFixed(0)} s`);
if (!asked) console.log('  nobody could be set down: no floor in the box has a way home');
if (closed.size) console.log(`  floors without a way home, nobody was set down there: ${[...closed.values()].slice(0, 8).join(', ')}${closed.size > 8 ? ` and ${closed.size - 8} more` : ''}`);
if (backs) console.log(`  the game would send a player back from ${backs} of ${looks} places looked at, among them ${[...back.values()].slice(0, 8).join(', ')}`);
for (const c of [...new Set(caught)].slice(0, 20)) console.log(`  caught at ${c}`);
for (const c of [...new Set(shut)].slice(0, 20)) console.log(`  shut in at ${c}`);
for (const c of [...new Set(slow)].slice(0, 10)) console.log(`  not home from ${c}`);
process.exit(caught.length || shut.length || !asked ? 1 : 0);
