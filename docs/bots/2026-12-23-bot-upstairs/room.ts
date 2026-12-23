// BOT-UPSTAIRS trial (own probe): places no route leads home from where the bots' own rule names a way down and the waves' stricter one doesn't; a bot put on each: is it out within 40 s?
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, TICK_RATE, initPhysics, loadMap } from '../../packages/shared/src/index.ts';
import { Match, initNavigation } from '../../packages/shared/src/match.ts';
import { readPropMesh } from '../../packages/server/src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
for (const id of process.argv.slice(2)) {
  const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8'));
  if (!l.ok) throw new Error(id);
  const m = new Match(l.map, { ...DEFAULT_RULES['core.deathmatch'], scoreLimit: 0, timeLimitSeconds: 0 }, 1, { propMeshes: readPropMesh }) as any;
  const deal = new ProfileDealer();
  for (let i = 0; i < 6; i++) m.addBot(`b${i}`, deal.deal(null as any), BOT_DIFFICULTIES.normal, true);
  for (let i = 0; i < 60; i++) m.step();
  const nav = m.nav, goal = nav.mainPlaces()[0];
  const see = (a: any, b: any) => { const y = Math.max(a.y, b.y); return m.physics.lineOfSight({ x: a.x, y: y + 0.5, z: a.z }, { x: b.x, y: y + 0.5, z: b.z }) && m.physics.lineOfSight({ x: a.x, y: y + 1.6, z: a.z }, { x: b.x, y: y + 1.6, z: b.z }); };
  const spots: any[] = [];
  let cut = 0;
  for (const p of nav.places()) {
    if (!nav.stranded(p, true) || !m.insideBounds(p)) continue;
    cut++;
    if (m.inPlay(p, true) || !nav.escapes(p, goal, see).length) continue;
    if (spots.every((s) => Math.hypot(s.x - p.x, s.z - p.z) > 3 || Math.abs(s.y - p.y) > 2)) spots.push(p);
  }
  const rows: any[] = [];
  for (const p of spots.slice(0, 24)) {
    const c = m.combatants().find((x: any) => x.kind === 'bot');
    if (!c.alive) m.spawn(c);
    c.invulnerable = true;
    c.move = { pos: { ...p }, velY: 0, grounded: false };
    c.bot.escape = null; c.bot.path = []; c.bot.goal = null;
    let out: number | null = null, sill = 0, moved = 0, last = { ...p }, esc = 0;
    for (let t = 0; t < 40 * TICK_RATE; t++) {
      m.step();
      const q = c.move.pos;
      if (c.bot.escape) esc++; if (q.y > p.y + 0.8) sill++;
      if (t % 30 === 0) { moved += Math.hypot(q.x - last.x, q.z - last.z); last = { ...q }; if (c.alive && q.y < p.y - 2.5 && !nav.stranded(q)) { out = t / TICK_RATE; break; } }
    }
    rows.push({ at: [p.x, p.y, p.z].map((v: number) => Math.round(v * 10) / 10), out, moved: Math.round(moved), sill: Math.round(sill / 60), escaping: +(esc / TICK_RATE).toFixed(0), end: [last.x, last.y, last.z].map((v: number) => Math.round(v * 10) / 10) });
  }
  console.log(JSON.stringify({ id, places: nav.places().length, cut, spots: spots.length, out: rows.filter((r) => r.out !== null).length, rows }));
  m.destroy();
}
process.exit(0);
