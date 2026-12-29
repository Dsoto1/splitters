/** King of the Hill on Express Lobby: the hill's seconds (one side's, contested, empty), why a side lost it, and what a bot wanted in the second before each fall. look.mts <seed> */
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const { map } = loadMap(readFileSync(`${root}maps/express_lobby.json`, 'utf8'));
const { rules, fill } = rulesFromSetup(normalizeSetup({ map: 'express_lobby', mode: 'core.koth', bots: 15, scoreAuto: true, timeAuto: true }, playableModes(map)), map);
const f = (n: number) => +n.toFixed(2), v3 = (p: any) => p && [f(p.x), f(p.y), f(p.z)];
const seed = Number(process.argv[2]);
const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
const dealer = new ProfileDealer(seed); for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
if (process.argv[3] === 'main') m.scenario.liftViews = function (tick = this.host?.tick ?? m.tick) { // main's rule: the first block
  return this.lifts.flatMap((l: any) => { const k = this.movers.of(this.index.get(l.mover)); if (k === undefined) return []; const def = this.movers.defs[k], b = def.blocks[0], pose = this.movers.pose(k, tick);
    return [{ start: l.start, end: l.end, top: { x: def.pivot.x + pose.offset.x + b.local.x, y: def.pivot.y + pose.offset.y + b.local.y + b.half.y, z: def.pivot.z + pose.offset.z + b.local.z }, half: Math.max(b.half.x, b.half.z) }]; }); };
const K = m.modeLogic ?? Object.values(m).find((x: any) => x && x.hills && 'holder' in x) as any;
const sec = { one: 0, contested: 0, empty: 0 }, on: number[] = [0, 0], lost = { died: 0, fell: 0, left: 0, moved: 0, other: 0 }; const lefts: any[] = [];
const isOn = (h: any, p: any) => Math.hypot(h.pos.x - p.x, h.pos.z - p.z) <= h.radius && p.y > h.pos.y - 1 && p.y < h.pos.y + 3.5;
// What falls cost: only what the match itself books as one (a bot shot in the air isn't).
const cost = { hurt: 0, dead: 0 }, hit = m.damage; m.damage = function (c: any, n: number, by: any, w: string, ...r: any[]) { const hp = c.health, o = hit.call(this, c, n, by, w, ...r); if (w === 'core.fall') { cost.hurt += hp - Math.max(0, c.health); if (!c.alive) cost.dead++; } return o; };
const S = new Map<number, any>(); let was: any = null, wasOn: any[] = [], act = -1, firstEmpty = 0, since = 0;
for (let t = 0; t < 300 * TICK_RATE; t++) {
  m.step();
  const h = K.hill, now = K.holder, C = m.combatants(); const here = C.filter((c: any) => c.alive && isOn(h, c.move.pos));
  if (now === 'contested') sec.contested++; else if (now) sec.one++; else { sec.empty++; if (since >= 0 && t - since < 1200) firstEmpty++; }
  on[0] += here.length; on[1] += C.filter((c: any) => c.alive).length;
  if (K.active !== act) { act = K.active; since = t; was = now; wasOn = here; continue; }
  if (was && was !== 'contested' && now === null) {
    const gone = wasOn[0]; if (!gone) lost.other++; else if (!gone.alive) lost.died++;
    else if (!gone.move.grounded && !gone.move.climb) lost.fell++;
    else { lost.left++; const b = gone.bot; lefts.push([f(t / 60), gone.slot, b.state, b.target != null, v3(b.path[b.pathIndex]), v3(b.goal)]); }
  }
  was = now; wasOn = here;
  for (const c of C) {
    const p = c.move.pos, b = c.bot; let s = S.get(c.slot); if (!s) S.set(c.slot, (s = { h: [], a: null }));
    if (!c.alive || c.move.grounded || c.move.climb) {
      if (s.a && s.a.y0 - p.y > 3 && s.a.y0 < 60) s.late = { a: s.a, y: p.y, t: t + 4, on: c.move.climb ? 'ladder' : 'floor' };
      s.a = null;
      if (s.late && (t >= s.late.t || !c.alive)) { const a = s.late.a; console.log(JSON.stringify({ k: 'fall', seed, at: f(t / 60), slot: c.slot, d: f(a.y0 - s.late.y), on: s.late.on, hp: [a.hp, f(c.health)], dead: !c.alive, vy: a.vy, h: a.h })); s.late = null; }
      if (!c.alive) { s.h = []; continue; }
      s.h.push({ p: v3(p), st: b.state, tg: b.target != null, doing: b.doing, esc: !!b.escape, side: !!b.sidestep, down: !!b.sidestep?.down, dodge: !!b.dodge, link: !!b.link, hop: !!b.headHop, mv: [f(b.moveX), f(b.moveZ)], yaw: f(b.yaw), next: v3(b.path[b.pathIndex]), prev: v3(b.path[b.pathIndex - 1]), kn: [f(c.move.knock?.x ?? c.move.velX ?? 0), f(c.move.knock?.z ?? c.move.velZ ?? 0)] }); if (s.h.length > 61) s.h.shift();
    } else if (!s.a) s.a = { y0: p.y, hp: f(c.health), vy: f(c.move.velY), h: [s.h.at(-1), s.h.at(-10), s.h.at(-30), s.h.at(-60)] };
    else { s.a.y0 = Math.max(s.a.y0, p.y); s.a.hp = f(c.health); }
  }
}
console.log(JSON.stringify({ k: 'hill', seed, one: f(sec.one / 60), contested: f(sec.contested / 60), empty: f(sec.empty / 60), emptyStart: f(firstEmpty / 60), onHill: f(on[0]! / on[1]!), fell: { hurt: f(cost.hurt), dead: cost.dead }, lost, lefts: lefts.slice(0, 6) }));
process.exit(0);
