/** Every spell of 6 s or more that a living bot stays within 0.6 m: where, what it does, whether it pushes, who is near. */
import { readFileSync } from 'node:fs';
const root = new URL('../../../', import.meta.url).pathname;
const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, normalizeSetup, playableModes, rulesFromSetup }: any = await import(`${root}packages/shared/src/index.ts`);
const { Match, initNavigation }: any = await import(`${root}packages/shared/src/match.ts`);
const { readPropMesh }: any = await import(`${root}packages/server/src/propMeshes.ts`);
await Promise.all([initPhysics(), initNavigation()]);
const [seeds, id = 'express_lobby', mode = 'core.koth', secs = '300'] = process.argv.slice(2);
const { map } = loadMap(readFileSync(`${root}maps/${id}.json`, 'utf8'));
const r1 = (p: any) => p && [+p.x.toFixed(1), +p.y.toFixed(1), +p.z.toFixed(1)];
for (const seed of seeds!.split(',').map(Number)) {
  const setup = normalizeSetup({ map: id, mode, bots: 15, scoreAuto: true, timeAuto: true }, playableModes(map));
  const { rules, fill } = rulesFromSetup(setup, map);
  const m: any = new Match(map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh });
  const dealer = new ProfileDealer(seed);
  for (let i = 0; i < fill; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const S = new Map<number, any>();
  const say = new Map<number, any>();
  for (const c of m.combatants()) { const b = c.bot; const th = b.think.bind(b); b.think = (v: any) => { const i = th(v); say.set(c.slot, i); return i; }; }
  const end = (s: any, c: any) => { const t = (m.tick - s.t0) / TICK_RATE; if (t >= 6) console.log(JSON.stringify({ seed, at: Math.round(s.t0 / TICK_RATE), slot: c.slot, s: +t.toFixed(1), p: r1(s.p), push: +(s.push / s.n).toFixed(2), stuck: c.bot.stuckCount - s.sc, doing: Object.entries(s.do).sort((a: any, b: any) => b[1] - a[1]).slice(0, 4).map(([k, v]: any) => `${k}:${(v / s.n).toFixed(2)}`), state: Object.entries(s.st).sort((a: any, b: any) => b[1] - a[1]).slice(0, 3).map(([k, v]: any) => `${k}:${(v / s.n).toFixed(2)}`), goal: s.goal, path: s.path, mates: s.near, target: +(s.tg / s.n).toFixed(2), team: c.faction })); };
  let n = 0;
  for (let t = 0; t < Number(secs) * TICK_RATE; t++) {
    m.step();
    for (const c of m.combatants()) {
      let s = S.get(c.slot); const p = c.move.pos, b = c.bot;
      if (s && (!c.alive || Math.hypot(p.x - s.p.x, p.z - s.p.z) > 0.6 || Math.abs(p.y - s.p.y) > 1)) { end(s, c); S.delete(c.slot); s = null; }
      if (!c.alive || m.phase === 'countdown') continue;
      if (!s) S.set(c.slot, (s = { p: { ...p }, t0: m.tick, n: 0, push: 0, sc: b.stuckCount, do: {}, st: {}, tg: 0 }));
      const i = say.get(c.slot) ?? {};
      s.n++; if (Math.hypot(i.forward ?? 0, i.right ?? 0) > 0.1) s.push++;
      const d = i.doing ?? b.lastDoing ?? '?'; s.do[d] = (s.do[d] ?? 0) + 1; s.st[b.state] = (s.st[b.state] ?? 0) + 1; if (b.target != null) s.tg++;
      if (s.n === 180) { s.goal = r1(b.goal); s.path = (b.path ?? []).slice(b.pathIndex, b.pathIndex + 3).map(r1); s.near = m.combatants().filter((o: any) => o !== c && o.alive && Math.hypot(o.move.pos.x - p.x, o.move.pos.z - p.z) < 1.5 && Math.abs(o.move.pos.y - p.y) < 1.5).length; }
    }
  }
  const h = m.mode?.hill ?? m.mode?.active; console.error('seed', seed, 'bots', m.combatants().length, 'hill', JSON.stringify(h?.id ?? h ?? null)?.slice(0, 80));
  m.destroy();
}
process.exit(0);
