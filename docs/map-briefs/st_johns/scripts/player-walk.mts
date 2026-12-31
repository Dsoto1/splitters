// A player walks from every start to the places one should get to, by the game's own movement, every door shut at the start of each way.
// argv: tree map part parts out.json. The route is the bots' (nav), the body and the keys a person's: forward, a new look at the route when held up half a
// second, Use at a shut door ahead, Jump only after a whole second held up. Listed: any 2 s with less than 3 m gained, every jump that was needed, ways not finished.
import { readFileSync, writeFileSync } from 'node:fs';
const [tree, file, part, parts, out] = process.argv.slice(2) as string[]; const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`); await S.initPhysics(); await M.initNavigation();
const map = S.loadMap(readFileSync(file!, 'utf8')).map; const m: any = new M.Match(map, { ...S.DEFAULT_ELIM_RULES, startingWeapons: ['core.knife'], startingGrenades: 0, timeLimitSeconds: 0 }, 3);
const TO: [string, number, number, number][] = [
  ['Aldergrove flat, front', 42.5, 4, 31], ['Pryce flat, middle floor', -102, 4, -63.5], ['Pryce flat, top floor', -102, 8, -63.5],
  ['class west, ground', -34, 0, -79.5], ['class east, ground', -10, 0, -79.5], ['class west, middle', -34, 4, -72.5], ['class east, middle', -10, 4, -79.5], ['class west, top', -26, 8, -79.5], ['class east, top', -10, 8, -72.5],
  ['Pryce hall, ground', -104, 0, -72], ['Pryce hall, middle', -104, 4, -72], ['Pryce hall, top', -104, 8, -72], ['kitchen', 64, -0.5, -84],
  ['roof, Brennock', -20, 12, -76], ['roof, Wexcombe', 45, 12, -88], ['roof, DeVarne', 44, 12, -55], ['Aldergrove, top floor', 41, 8, 32], ['roof, Aldergrove front', 53, 9.8, 2]];
// (A person takes the stairs: the bots' hops over rails and up walls cost so much here that a route has one only where there is no other way.)
const P: any = await import(`${tree}/packages/shared/src/nav/parkour.ts`), filterFor = m.nav.filterFor.bind(m.nav); m.nav.filterFor = (...a: any[]) => { const f = filterFor(...a); f.setAreaCost(P.PARKOUR_AREA, 500); return f; };
const h = m.addHuman('walker'); for (let t = 0; t < 30 && !h.alive; t++) m.step();
const doors = [...m.scenario.doors.entries()] as [number, any][]; const starts = map.entities.filter((e: any) => e.kind === 'spawn'); let seq = h.lastSeq ?? 0; const hz = S.TICK_RATE, V = (x: number, y: number, z: number) => ({ x, y, z }); const near = (i: number) => map.entities[i];
const press = (yaw: number, buttons: number, forward = 1) => { m.queueInputs(h.slot, [{ ...S.emptyInput(++seq), forward, yaw, buttons }]); m.step(); };
const rows: any[] = []; let done = 0, metres = 0, ticks = 0; const t0 = Date.now();
for (let si = 0; si < starts.length; si++) { if (si % +parts! !== +part!) continue; for (const [name, x, y, z] of TO) {
  const s = starts[si], goal = V(x, y + 0.05, z); for (const [, d] of doors) { d.open = 0; d.target = 0; } h.health = 100; h.alive = true;
  Object.assign(h.move.pos, V(s.position[0], s.position[1] + 0.05, s.position[2])); if (h.move.vel) Object.assign(h.move.vel, V(0, 0, 0)); h.move.velY = 0; for (let i = 0; i < 6; i++) press(s.yaw ?? 0, 0, 0);
  let way = m.nav.findPath({ ...h.move.pos }, goal); if (!way) { rows.push({ from: s.id, to: name, what: 'no way' }); continue; } const hops = way.slice(1).map((q: any, i: number) => [way[i], q]).filter(([a, b]: any) => m.nav.parkourAt(a, b)); if (hops.length) rows.push({ from: s.id, to: name, what: 'only by a hop', at: [hops[0][0].x, hops[0][0].y, hops[0][0].z].map((v: number) => +v.toFixed(2)), then: [hops[0][1].x, hops[0][1].y, hops[0][1].z].map((v: number) => +v.toFixed(2)) }); let k = 1, held = 0, last = { ...h.move.pos }, used = 0, jumps = 0, ok = false; const trail: any[] = []; let quiet = 0;
  for (let t = 0; t < 150 * hz; t++) { const p = h.move.pos; if (!h.alive) { rows.push({ from: s.id, to: name, what: 'died', at: [p.x, p.y, p.z] }); break; }
    while (k < way.length - 1 && Math.hypot(way[k].x - p.x, way[k].z - p.z) < 0.4 && Math.abs(way[k].y - p.y) < 1.6) k++;
    if (Math.hypot(goal.x - p.x, goal.z - p.z) < 0.8 && Math.abs(goal.y - p.y) < 1.2) { ok = true; break; }
    const c = way[Math.min(k, way.length - 1)], yaw = Math.atan2(c.x - p.x, c.z - p.z); let b = S.BUTTON_SPRINT ?? 128;
    if (used <= t) for (const [i, d] of doors) { const e = near(i); const dx = e.position[0] - p.x, dz = e.position[2] - p.z; if (d.target < 1 && Math.abs(e.position[1] - p.y) < 1.5 && Math.hypot(dx, dz) < 2.2 && (dx * Math.sin(yaw) + dz * Math.cos(yaw)) > 0.2 && way.slice(k - 1).some((q: any, n: number, a: any[]) => n && cross(a[n - 1], q, e))) { press(Math.atan2(dx, dz), b | 16, 1); used = t + Math.round(0.35 * hz); break; } }
    if (held > hz && t % 20 < 3) { b |= 1; if (t % 20 === 0) jumps++; } press(yaw, b);
    const q = h.move.pos; if (t % 15 === 0) { const g = Math.hypot(q.x - last.x, q.y - last.y, q.z - last.z); if (g < 0.3) held += 15; else { if (held > hz && jumps) rows.push({ from: s.id, to: name, what: 'jumped', at: [last.x, last.y, last.z].map((v) => +v.toFixed(2)), then: [q.x, q.y, q.z].map((v) => +v.toFixed(2)) }); held = 0; jumps = 0; } metres += g; last = { ...q }; if (held === 30 || held === 90) { const again = m.nav.findPath({ ...q }, goal); if (again) { way = again; k = 1; } } }
    trail.push({ ...q }); if (trail.length > 2 * hz && t >= quiet) { const a = trail[trail.length - 1 - 2 * hz]; if (Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z) < 3) { rows.push({ from: s.id, to: name, what: 'slow', at: [q.x, q.y, q.z].map((v) => +v.toFixed(2)), gained: +Math.hypot(q.x - a.x, q.y - a.y, q.z - a.z).toFixed(2) }); quiet = t + 3 * hz; } } ticks++; }
  if (ok) done++; else rows.push({ from: s.id, to: name, what: 'not there', at: [h.move.pos.x, h.move.pos.y, h.move.pos.z].map((v: number) => +v.toFixed(2)) }); } }
/** Does the stretch a → b go through the doorway of `e`? */
function cross(a: any, b: any, e: any): boolean { const [sx, cx] = [Math.sin(e.yaw), Math.cos(e.yaw)], f = (p: any) => [(p.x - e.position[0]) * sx + (p.z - e.position[2]) * cx, (p.x - e.position[0]) * cx - (p.z - e.position[2]) * sx]; const [p, q] = [f(a), f(b)]; if (p[0]! * q[0]! > 0) return false; const u = p[0]! / (p[0]! - q[0]! || 1e-9); return Math.abs(p[1]! + (q[1]! - p[1]!) * u) < 1.6; }
writeFileSync(out!, JSON.stringify({ done, metres: Math.round(metres), seconds: Math.round(ticks / hz), rows })); console.log('part', part, 'there', done, 'metres', Math.round(metres), 'speed', (metres / (ticks / hz)).toFixed(2), 'events', rows.length, `${((Date.now() - t0) / 1000).toFixed(0)} s`); process.exit(0);
