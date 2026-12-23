// where bots hop on the spot: whole TDM and DM matches, time a bot is off the ground or jumping within 1.2 m of one place for 10 s and more
import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../shared/src/index.ts';
import { Match, initNavigation } from '../shared/src/match.ts';
import { readPropMesh } from './src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const [id, seeds] = [process.argv[2]!, process.argv[3]!.split(',').map(Number)];
const l = loadMap(readFileSync(new URL(`../../maps/${id}.json`, import.meta.url), 'utf8')); if (!l.ok) throw 0;
for (const mode of ['core.tdm', 'core.deathmatch'] as const) for (const seed of seeds) {
  const m = new Match(l.map, { ...DEFAULT_RULES[mode], scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh }) as any;
  const deal = new ProfileDealer(); for (let i = 0; i < 12; i++) m.addBot(`b${i}`, deal.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const st = new Map<number, any>(); let hop = 0, spells = 0; const at: Record<string, number> = {}; const fl: Record<string, number> = {}; let kills = 0;
  for (let t = 0; t < 300 * 60; t++) {
    m.step(); if (t % 6) continue;
    for (const c of m.combatants()) { const p = c.move.pos; if (!c.alive) { st.delete(c.slot); continue; }
      const f = Math.round(p.y / 8) * 8; fl[f] = (fl[f] ?? 0) + 1;
      let s = st.get(c.slot); if (!s || Math.hypot(s.p.x - p.x, s.p.z - p.z) > 1.2 || Math.abs(s.p.y - p.y) > 2) st.set(c.slot, (s = { p: { ...p }, t, air: 0, done: false }));
      if (!c.move.grounded) s.air++;
      const n = (t - s.t) / 60; if (n > 10 && s.air / (n * 10) > 0.25) { hop += 0.1; if (!s.done) { spells++; s.done = true; hop += 10; const k = [p.x, p.y, p.z].map(Math.round).join(','); at[k] = (at[k] ?? 0) + 1; } }
    }
  }
  const all = Object.values(fl).reduce((a, b) => a + b, 0);
  console.log(id, mode, seed, `hopping ${hop.toFixed(0)} s in ${spells} spells`, 'deaths-by-self', m.combatants().reduce((a: number, c: any) => a + c.deaths - c.kills, 0), 'kills', m.combatants().reduce((a: number, c: any) => a + c.kills, 0), 'floors %', JSON.stringify(Object.fromEntries(Object.entries(fl).map(([k, v]) => [k, Math.round((100 * v) / all)]))), JSON.stringify(at).slice(0, 160));
  m.destroy();
}
process.exit(0);
