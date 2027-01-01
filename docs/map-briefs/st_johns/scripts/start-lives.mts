// how dangerous is a start in real matches: plays bot matches as a server would (the map's own team sizes, every bot its character) and writes one line per life
// that began on one of the map's own starts: when and from where the first enemy hit came, when and from where the death. Reads only: the damage call is watched, not changed.
// argv: tree map mode seed seconds [points]; "points": nobody respawns beside a teammate, so that more lives begin on the starts (a host can switch that off too).
// Out: JSON lines { map, mode, seed, start, t, first, hurt, hurtAt: [dx, dz], died, diedAt: [dx, dz], how }, times in seconds after the start, places from the start (x east, z north).
import { readFileSync } from 'node:fs';
const [tree, path, mode, seed, seconds, points] = process.argv.slice(2) as string[];
const S: any = await import(`${tree}/packages/shared/src/index.ts`), M: any = await import(`${tree}/packages/shared/src/match.ts`), P: any = await import(`${tree}/packages/server/src/propMeshes.ts`);
await Promise.all([S.initPhysics(), M.initNavigation()]);
const map = S.loadMap(readFileSync(path!, 'utf8')).map; const rules = { ...S.rulesForMode(map, mode), scoreLimit: 0, timeLimitSeconds: 0, ...(points ? { squadSpawn: false } : {}) };
const bots = Number(process.env.BOTS ?? (rules.teamSizes ?? [12, 12]).reduce((a: number, b: number) => a + b, 0)); if (process.env.BOTS && rules.teamSizes?.length === 2) rules.teamSizes = [Math.ceil(bots / 2), Math.floor(bots / 2)];
const match = new M.Match(map, rules, Number(seed), { propMeshes: P.readPropMesh }), m = match as any; const dealer = new S.ProfileDealer(Number(seed));
for (let i = 0; i < bots; i++) match.addBot(`bot${i}`, dealer.deal(match.nextBotTeam()), S.BOT_DIFFICULTIES.normal, true);
const starts = map.entities.filter((e: any) => e.kind === 'spawn').map((e: any) => ({ id: e.id, x: e.position[0], z: e.position[2] })); const T = S.TICK_RATE; const live = new Map<number, any>(); let lives = 0;
const end = (l: any) => { if (l?.start) console.log(JSON.stringify({ map: path!.split('/').pop(), mode, seed: Number(seed), start: l.start, t: +(l.t / T).toFixed(1), first: l.first, hurt: l.hurt, hurtAt: l.hurtAt, died: l.died, diedAt: l.diedAt, how: l.how, kept: l.kept })); };
const from = (l: any, a: any) => [+(a.move.pos.x - l.x).toFixed(1), +(a.move.pos.z - l.z).toFixed(1)];
const damage = m.damage; m.damage = function (victim: any, amount: number, attacker: any, ...rest: any[]) { const h = victim.health; const r = damage.call(this, victim, amount, attacker, ...rest); const l = live.get(victim.slot); if (l && l.hurt === null && attacker && attacker !== victim && attacker.faction !== victim.faction && victim.health < h) { l.hurt = +((match.tick - l.t) / T).toFixed(2); l.hurtAt = from(l, attacker); } return r; };
for (let i = 0; i < Number(seconds) * T; i++) for (const e of match.step()) {
  if (e.e === 'spawn') { const c = match.combatants().find((q: any) => q.slot === e.s); if (!c) continue; end(live.get(c.slot)); lives++; const p = c.move.pos; const near = starts.map((s: any) => [Math.hypot(s.x - p.x, s.z - p.z), s] as const).sort((a: any, b: any) => a[0] - b[0])[0]!; live.set(c.slot, { start: near[0] < 1.6 ? near[1].id : null, x: p.x, z: p.z, t: match.tick, first: (c.spawns ?? 1) <= 1, hurt: null, hurtAt: null, died: null, diedAt: null, how: null, kept: null }); }
  if (e.e === 'kill') { const l = live.get(e.victim); if (!l || l.died !== null) continue; l.died = +((match.tick - l.t) / T).toFixed(2); const k = match.combatants().find((q: any) => q.slot === e.killer); if (k && k.slot !== e.victim) l.diedAt = from(l, k); l.how = e.weapon; }
}
for (const l of live.values()) end(l);
console.error(`${path!.split('/').pop()} ${mode} seed ${seed}: ${lives} lives in ${seconds} s, ${bots} bots`);
process.exit(0);
