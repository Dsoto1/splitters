/** Every fall of over 3 m: from where, what the bot was at half a second before, where the cab was. */
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const { map } = loadMap(readFileSync(`${root}maps/express_lobby.json`, 'utf8'));
const { rules, fill } = rulesFromSetup(normalizeSetup({ map: 'express_lobby', mode: 'core.koth', bots: 15, scoreAuto: true, timeAuto: true }, playableModes(map)), map);
const f = (n: number) => +n.toFixed(1), v3 = (p: any) => p && [f(p.x), f(p.y), f(p.z)];
for (const seed of process.argv[2]!.split(',').map(Number)) {
  const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer(seed); for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const H = new Map<number, any[]>(), air = new Map<number, any>();
  for (let t = 0; t < 300 * TICK_RATE; t++) {
    m.step(); const L = m.scenario.liftViews();
    for (const c of m.combatants()) {
      const p = c.move.pos, b = c.bot; let h = H.get(c.slot); if (!h) H.set(c.slot, (h = []));
      let a = air.get(c.slot);
      if (c.move.grounded || c.move.climb || !c.alive) {
        if (a && a.y0 - p.y > 3 && a.y0 < 60) console.log(JSON.stringify({ seed, at: f(t / 60), slot: c.slot, ...a.info, d: f(a.y0 - p.y), dead: !c.alive }));
        a = null; air.delete(c.slot);
        const l = L.reduce((q: any, w: any) => (Math.hypot(p.x - w.top.x, p.z - w.top.z) < Math.hypot(p.x - q.top.x, p.z - q.top.z) ? w : q), L[0]);
        h.push({ p: v3(p), hold: b.holdStill, st: b.state, tg: b.target != null, next: v3(b.path[b.pathIndex]), then: v3(b.path[b.pathIndex + 1]), cab: v3(l.top), wait: b.liftWaitSince >= 0, off: b.offLiftsUntil > m.tick }); if (h.length > 40) h.shift();
      } else if (!a) air.set(c.slot, { y0: p.y, info: { last: h[h.length - 1], before: h[Math.max(0, h.length - 31)], vy: f(c.move.velY) } });
      else a.y0 = Math.max(a.y0, p.y);
    }
  }
  m.destroy();
}
process.exit(0);
