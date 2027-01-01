/** Falls of over 3 m and the health lost in them, two ways: what the match books as a fall, and everything lost between leaving the floor and landing. lift.mts <root> <seed> [map] [seconds] [bots] */
import { readFileSync } from 'node:fs';
const root = process.argv[2]!.replace(/\/?$/, '/');
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const seed = Number(process.argv[3]), id = process.argv[4] ?? 'express_lobby', secs = Number(process.argv[5] ?? 180), bots = Number(process.argv[6] ?? 16), mode = 'core.koth';
const { map } = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
const { rules, fill } = rulesFromSetup(normalizeSetup({ map: id, mode, bots, scoreAuto: true, timeAuto: true }, playableModes(map)), map);
const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
const dealer = new ProfileDealer(seed); for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const lifts = (map.objects ?? map.entities ?? []).length;
let booked = 0, bookedDead = 0, hurtFalls = 0, falls = 0, loose = 0, chute = 0, kills = 0; const S = new Map<number, any>();
const hit = m.damage; m.damage = function (c: any, n: number, by: any, w: string, ...r: any[]) { const hp = c.health; const o = hit.call(this, c, n, by, w, ...r); if (w === 'core.fall') { booked += hp - Math.max(0, c.health); hurtFalls++; if (!c.alive) bookedDead++; } return o; };
const land = (s: any, c: any) => { if (s.top - c.move.pos.y > 3) { falls++; if (s.chute) chute++; loose += Math.max(0, s.hp - (c.alive ? c.health : 0)); } };
for (let t = 0; t < secs * TICK_RATE; t++) {
  for (const e of m.step()) if (e.e === 'kill' && e.killer != null && e.killer !== e.victim) kills++;
  for (const c of m.combatants()) {
    const p = c.move.pos, s = S.get(c.slot);
    if (!c.alive || c.riding != null) { if (s && !c.alive) land(s, c); S.delete(c.slot); continue; }
    if (!s || c.move.grounded || c.move.climb || c.move.swim) { if (s) land(s, c); S.set(c.slot, { top: p.y, hp: c.health, chute: false }); }
    else { s.top = Math.max(s.top, p.y); if (c.move.chute) s.chute = true; }
  }
}
console.log(JSON.stringify({ rev: root.split('/').at(-2), seed, bots, fallDamage: m.phys.fallDamage, fill, falls, chute, booked: Math.round(booked), hurtFalls, bookedDead, loose: Math.round(loose), kills }));
process.exit(0);
