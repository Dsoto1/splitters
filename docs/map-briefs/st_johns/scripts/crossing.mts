// crossing.mts <map> <vehicle> [seeds]: a bot at the wheel between the north road and the west road south of the junction, both ways, one match a seed:
// does it set off, which way does it take, how long, where does it stop. Then the walkers' route it is given (a bot has no other): its corners, how far
// along the vehicle still fits (the bots' own check), the free width across it and what stands there; and the same check for two ways a car could take:
// round by the junction and through the middle of the course's gap.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
const S: any = await import('../../../../packages/shared/src/index.ts'); const M: any = await import('../../../../packages/shared/src/match.ts'); const V: any = await import('../../../../packages/shared/src/bots/vehicles.ts');
await S.initPhysics(); await M.initNavigation();
const [file, kind, seeds = '1,2,3,4'] = process.argv.slice(2) as string[]; const map = S.loadMap(readFileSync(file!, 'utf8')).map;
const EAST: [number, number] = [-75, 88.8], SOUTH: [number, number] = [-193.5, 58], JUNCTION: [number, number] = [-193.5, 91.5], COURSE_Z = 78.7;
const flat = (a: any, b: any) => Math.hypot(a.x - b.x, a.z - b.z); const n1 = (v: number) => Math.round(v * 10) / 10; const at = (p: any) => `(${n1(p.x)}, ${n1(p.z)})`;
const solid = map.entities.filter((e: any) => e.kind === 'prop' || e.kind === 'block');
const what = (p: any) => { const e = solid.map((q: any) => [Math.hypot(q.position[0] - p.x, q.position[2] - p.z) - (q.kind === 'block' ? Math.min(q.size[0], q.size[2]) / 2 : 0), q]).sort((a: any, b: any) => a[0] - b[0])[0]; return `${String(e[1].model ?? e[1].material).split('.').slice(-1)[0]} at (${n1(e[1].position[0])}, ${n1(e[1].position[2])})`; };
const setUp = (seed: number, a: [number, number], b: [number, number]) => {
  const match = new M.Match(map, { ...S.rulesForMode(map, 'core.tdm'), scoreLimit: 0, timeLimitSeconds: 0, warmupSeconds: 0, respawnDelayTicks: 100000 }, seed);
  const bot = match.addBot('bot', { ...S.CORE_BOT_PROFILES[3], exploration: 0, itemGreed: 0, tags: [] }, S.BOT_DIFFICULTIES.normal); match.step();
  const m = match.mounts.find((x: any) => x.def.id === kind); if (!m) { console.log(`no ${kind} on this map`); process.exit(1); }
  const ground = (x: number, z: number) => 20 - (match.physics.raycastWorld({ x, y: 20, z }, { x: 0, y: -1, z: 0 }, 40) ?? 20);
  const yaw = Math.atan2(JUNCTION[0] - a[0], JUNCTION[1] - a[1]); const y = ground(...a) + 0.05; m.pos = { x: a[0], y, z: a[1] }; m.yaw = yaw; match.physics.setBoxPose(m.body, { x: a[0], y: y + m.def.half[1], z: a[1] }, yaw);
  bot.move = { pos: { x: a[0] + Math.cos(yaw) * (m.def.half[0] + 0.7), y, z: a[1] - Math.sin(yaw) * (m.def.half[0] + 0.7) }, velY: 0, grounded: true }; bot.bot?.onSpawn(0);
  return { match, bot, m, ground, goal: { x: b[0], y: ground(...b), z: b[1] } };
};
console.log(`${basename(file!)}, ${kind}`);
for (const [name, a, b] of [['north road -> south-west', EAST, SOUTH], ['south-west -> north road', SOUTH, EAST]] as [string, [number, number], [number, number]][]) {
  for (const seed of seeds!.split(',').map(Number)) {
    const { match, bot, m, goal } = setUp(seed, a, b); const from = { ...m.pos };
    if (!match.enterMount(bot)) { console.log(`  ${name}, seed ${seed}: did not get in`); continue; }
    let done = -1, far = 0, way = 0, junction = Infinity, left = -1; let was = { ...m.pos }; const over: string[] = [];
    for (let k = 0; k < 60 * S.TICK_RATE; k++) {
      bot.bot.roamGoal = goal; match.step(); way += flat(m.pos, was); far = Math.max(far, flat(m.pos, from)); junction = Math.min(junction, Math.hypot(m.pos.x - JUNCTION[0], m.pos.z - JUNCTION[1]));
      if ((was.z - COURSE_Z) * (m.pos.z - COURSE_Z) < 0) over.push(`x ${n1(m.pos.x)}`); was = { ...m.pos };
      if (left < 0 && k > 1 && !bot.mount) left = k / S.TICK_RATE;
      if (flat(m.pos, goal) < 13) { done = k / S.TICK_RATE; break; }
    }
    console.log(`  ${name}, seed ${seed}: ${done >= 0 ? `arrives after ${n1(done)} s` : far < 10 ? `doesn't set off, stands at ${at(m.pos)}` : `stops at ${at(m.pos)}, ${Math.round(flat(m.pos, goal))} m short`}; ${Math.round(way)} m driven${left >= 0 ? `, gets out after ${n1(left)} s` : ''}; over the course's line at ${over.join(', ') || '-'}; ${junction < 12 ? 'round by the junction' : `nearest to the junction ${Math.round(junction)} m`}`);
    match.dispose?.();
  }
  // The route, as the bot asks for it (brain.ts, at the wheel): the walkers' way from the vehicle to the goal, checked 80 m ahead.
  const { match, m, ground, goal } = setUp(1, a, b); const ph = match.physics; const mv = { half: m.def.half, routeHalfWidth: Math.min(m.def.half[0], m.def.half[2]) * (m.def.vehicle.routeFit ?? 0.95) };
  const len = (p: any[]) => p.slice(1).reduce((s, q, i) => s + flat(q, p[i]), 0);
  const fitsTo = (p: any[]) => { if (V.vehicleRouteFits(ph, mv, p, Infinity)) return Infinity; for (let d = 2; d < len(p) + 2; d += 1) if (!V.vehicleRouteFits(ph, mv, p, d)) return d; return -1; };
  const spot = (p: any[], d: number) => { for (let i = 1; i < p.length; i++) { const l = flat(p[i], p[i - 1]); if (d <= l || i === p.length - 1) { const t = l ? Math.min(1, d / l) : 0; return { x: p[i - 1].x + (p[i].x - p[i - 1].x) * t, z: p[i - 1].z + (p[i].z - p[i - 1].z) * t, sx: l ? (p[i].z - p[i - 1].z) / l : 0, sz: l ? -(p[i].x - p[i - 1].x) / l : 0 }; } d -= l; } return null; };
  const width = (q: any) => { const g = ground(q.x, q.z); const side = (k: number) => { let best = { d: 30, h: 0 }; for (const h of [0.95, 1.2, 1.45, 1.7, 1.9]) { const r = ph.raycastHit({ x: q.x, y: g + h, z: q.z }, { x: q.sx * k, y: 0, z: q.sz * k }, 30); if (r && r.dist < best.d) best = { d: r.dist, h }; } return best; }; const r = side(1), l = side(-1); return { w: r.d + l.d, r, l, ro: { x: q.x + q.sx * r.d, z: q.z + q.sz * r.d }, lo: { x: q.x - q.sx * l.d, z: q.z - q.sz * l.d } }; };
  const tell = (label: string, p: any[], corners: boolean) => {
    const total = len(p), to = fitsTo(p); let least: any = null; for (let d = 6; d < total - 6; d += 0.25) { const q = spot(p, d)!; const w = width(q); if (!least || w.w < least.w) least = { ...w, d, q }; }
    console.log(`  ${label}: ${Math.round(total)} m${corners ? `, corners ${p.map(at).join(' ')}` : ''}`);
    console.log(`    ${to === Infinity ? 'the vehicle fits all along' : `the vehicle fits for ${to - 1} m, no longer at ${to} m, ${at(spot(p, to))}`}; free width at the narrowest ${least.w.toFixed(2)} m, ${n1(least.d)} m along at ${at(least.q)}: ${what(least.ro)} to ${what(least.lo)}`);
    if (to !== Infinity) { const long = Math.max(mv.half[0], mv.half[2]), skip = long + Math.min(mv.half[0], mv.half[2]) + 0.5; const box = V.routeFits(ph, p, mv.routeHalfWidth, skip, to, { height: mv.half[1] * 2, reach: long }); console.log(`    what fails there: ${box ? `the sweep of its whole hull along the way (its nose is ${n1(long)} m ahead of its middle)` : 'the square box as wide as the vehicle, moved up to 2.5 m to either side'}`); }
  };
  if (name.startsWith('north')) console.log(`  the vehicle: ${(m.def.half[0] * 2).toFixed(2)} m wide, ${(m.def.half[2] * 2).toFixed(2)} m long; its check wants ${(mv.routeHalfWidth * 2).toFixed(2)} m clear`);
  const route = match.nav.findPath(m.pos, goal) ?? []; if (route.length < 2) { console.log('  no route'); continue; } tell('its route', route, true);
  const P = (x: number, z: number) => ({ x, y: ground(x, z), z }); const via = (...pts: any[]) => { const all: any[] = []; const stops = [{ ...m.pos }, ...pts, goal]; for (let i = 1; i < stops.length; i++) { const leg = match.nav.findPath(stops[i - 1], stops[i]) ?? [stops[i - 1], stops[i]]; all.push(...(i > 1 ? leg.slice(1) : leg)); } return all; };
  const order = (pts: any[]) => (name.startsWith('north') ? pts : [...pts].reverse());
  tell('round by the junction', via(...order([P(-139, 90.8), P(-180, 91.5), P(-193, 88), P(-193.5, 74)])), false);
  tell("through the middle of the course's gap", via(...order([P(-139, 90.8), P(-139.5, 84), P(-138.5, 73)])), false);
}
process.exit(0);
