/** A match's score sheet and a print of every tick: play.mts <seed> <map> <mode> <seconds> */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const [seed, id, mode, secs] = [Number(process.argv[2]), process.argv[3]!, process.argv[4]!, Number(process.argv[5])];
const { map } = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
const { rules, fill } = rulesFromSetup(normalizeSetup({ map: id, mode, bots: 15, scoreAuto: true, timeAuto: true }, playableModes(map)), map);
const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
const dealer = new ProfileDealer(seed); for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const h = createHash('sha256'); let kills = 0, own = 0, falls = 0, rides = 0, alive = 0, climbs = 0, ledge = 0; const by: Record<string, number> = {};
const heads = map.entities.filter((e: any) => e.kind === 'ladder').map((e: any) => ({ x: e.position[0], y: e.position[1] + e.height, z: e.position[2] }));
const last = new Map<number, any>();
for (let t = 0; t < secs * TICK_RATE; t++) {
  const ev = m.step();
  for (const e of ev) if (e.e === 'kill') { const w = String(e.weapon ?? '?'); if (e.killer === e.victim || e.killer == null) { own++; by[w] = (by[w] ?? 0) + 1; } else kills++; }
  const L = m.scenario.liftViews();
  for (const c of m.combatants()) {
    const p = c.move.pos; h.update(`${p.x},${p.y},${p.z},${c.health};`);
    const s = last.get(c.slot) ?? { top: p.y, on: null }; last.set(c.slot, s);
    if (!c.alive) { s.top = -1e9; s.on = null; continue; }
    alive++;
    if (c.move.grounded || c.move.climb) { if (s.top - p.y > 3 && !s.on) { falls++; if (heads.some((q: any) => Math.hypot(q.x - s.x, q.z - s.z) < 3.5 && Math.abs(q.y - s.y) < 1.2)) ledge++; } if (c.move.climb) s.cl = t; else if (t - (s.cl ?? -99) < 90 && heads.some((q: any) => Math.hypot(q.x - p.x, q.z - p.z) < 1.5 && Math.abs(q.y - p.y) < 0.6)) { climbs++; s.cl = -99; } s.top = p.y; s.x = p.x; s.y = p.y; s.z = p.z; } else s.top = Math.max(s.top, p.y);
    const on = L.find((l: any) => Math.hypot(p.x - (l.start.x), p.z - l.start.z) < 3.2 && Math.abs(p.y - l.top.y) < 0.3 && c.move.grounded);
    if (on) { s.on ??= { y: p.y }; if (Math.abs(p.y - s.on.y) > 3 && !s.on.done) { s.on.done = true; rides++; } } else s.on = null;
  }
}
console.log(JSON.stringify({ seed, id, mode, kills, own, by, falls, ledge, climbs, rides, points: Object.fromEntries(m.teamScores()), hash: h.digest('hex').slice(0, 12) }));
process.exit(0);
