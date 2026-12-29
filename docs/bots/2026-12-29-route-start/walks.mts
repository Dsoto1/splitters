/** Falls, health lost in them, long stands and kills of a match, with the route's start as it is now or (`was`) as before, or (`a`) without the way past the rungs: walks.mts <seed> <map> <mode> <seconds> <bots> now|a|was */
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const [seed, id, mode, secs, bots, was] = [Number(process.argv[2]), process.argv[3]!, process.argv[4]!, Number(process.argv[5]), Number(process.argv[6]), process.argv[7] === 'was'];
const { map } = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
const { rules, fill } = rulesFromSetup(normalizeSetup({ map: id, mode, bots, scoreAuto: true, timeAuto: true }, playableModes(map)), map);
const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
const dealer = new ProfileDealer(seed); for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const f = (n: number) => +n.toFixed(2);
let asked = 0, no = 0, ms = 0;
const proto = Object.getPrototypeOf(m.combatants().find((c: any) => c.bot).bot), old = proto.straightOn;
proto.straightOn = function (...a: any[]) { const t = performance.now(); const r = old.apply(this, a); ms += performance.now() - t; asked++; if (!r) no++; return was ? true : r; };
if (process.argv[7] !== 'now') proto.pastRungs = () => null; // `a`: the start of the route alone
// (Only what the match itself books as a fall: a bot shot in the air or as it lands isn't one.)
const hit = m.damage; m.damage = function (c: any, n: number, by: any, w: string, ...r: any[]) { const hp = c.health; const o = hit.call(this, c, n, by, w, ...r); if (w === 'core.fall') { hurt += hp - Math.max(0, c.health); if (!c.alive) dead++; } return o; };
const h = createHash('sha256'), S = new Map<number, any>(); let kills = 0, falls = 0, canopy = 0, hurt = 0, dead = 0, stands = 0, stood = 0, longest = 0, ticks = 0; const where: Record<string, number> = {}, held: Record<string, number> = {};
const key = (p: any) => [p.x, p.y, p.z].map((v) => Math.round(v / 3) * 3).join(',');
const end = (s: any, t: number) => { const d = (t - s.t0) / TICK_RATE; if (d >= 10) { stands++; stood += d; longest = Math.max(longest, d); held[key(s.p0)] = f((held[key(s.p0)] ?? 0) + d); } };
for (let t = 0; t < secs * TICK_RATE; t++) {
  const t0 = performance.now(); const ev = m.step(); ticks += performance.now() - t0; const shot = new Set(ev.filter((e: any) => e.e === 'kill' && e.killer != null && e.killer !== e.victim).map((e: any) => e.victim)); for (const e of ev) if (e.e === 'kill' && e.killer != null && e.killer !== e.victim) kills++;
  for (const c of m.combatants()) {
    const p = c.move.pos; h.update(`${p.x},${p.y},${p.z},${c.health};`);
    let s = S.get(c.slot); if (s) s.shot = shot.has(c.slot);
    if (!c.alive || c.riding != null) { if (s) { if (!c.alive && s.top - p.y > 3 && !s.shot) { falls++; if (s.chute) canopy++; where[key(s.from)] = (where[key(s.from)] ?? 0) + 1; } end(s, t); S.delete(c.slot); } continue; }
    if (!s) S.set(c.slot, (s = { p0: { ...p }, t0: t, top: p.y, from: { ...p } }));
    if (Math.hypot(p.x - s.p0.x, p.z - s.p0.z) > 0.6 || Math.abs(p.y - s.p0.y) > 1) { end(s, t); s.p0 = { ...p }; s.t0 = t; }
    if (c.move.grounded || c.move.climb || c.move.swim) { if (s.top - p.y > 3) { falls++; if (s.chute) canopy++; where[key(s.from)] = (where[key(s.from)] ?? 0) + 1; } s.top = p.y; s.from = { ...p }; s.chute = false; }
    else { s.top = Math.max(s.top, p.y); if (c.move.chute) s.chute = true; }
  }
}
for (const s of S.values()) end(s, secs * TICK_RATE);
const top = (o: Record<string, number>) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 6);
console.log(JSON.stringify({ fallDamage: m.phys.fallDamage, seed, id, mode, was: process.argv[7], kills, falls, canopy, hurt: f(hurt), dead, stands, stood: f(stood), longest: f(longest), points: Object.fromEntries(m.teamScores()), searches: m.combatants().reduce((a: number, c: any) => a + (c.bot?.pathSearches ?? 0), 0), asked, no, askMs: f(ms), tickMs: f(ticks), where: top(where), held: top(held), hash: h.digest('hex').slice(0, 12) }));
process.exit(0);
