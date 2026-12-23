import { readFileSync } from 'node:fs';
import { Match, initNavigation } from '../shared/src/match.ts';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../shared/src/index.ts';
import { readPropMesh } from './src/propMeshes.ts';
await initPhysics(); await initNavigation();
const l: any = loadMap(readFileSync('maps/express_lobby.json', 'utf8'));
for (const seed of [1, 2, 3, 4]) {
  const m: any = new Match(l.map, { ...(DEFAULT_RULES as any)['core.zombies'] }, seed, { propMeshes: readPropMesh });
  const deal = new ProfileDealer(); for (let i = 0; i < 4; i++) m.addBot(`b${i}`, deal.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  const st = new Map<any, any>(); let hopB = 0, hopZ = 0, t = 0;
  for (; t < 480 * 60; t++) { m.step(); if (m.phase === 'ended' || m.matchPhase === 'ended') break; if (t % 6) continue;
    for (const c of m.combatants()) { const p = c.move.pos; if (!c.alive) { st.delete(c.slot); continue; } let s = st.get(c.slot);
      if (!s || Math.hypot(s.x - p.x, s.z - p.z) > 1.2 || Math.abs(s.y - p.y) > 2) st.set(c.slot, (s = { ...p, t, air: 0 }));
      if (!c.move.grounded) s.air++; const n = (t - s.t) / 60; if (n > 10 && s.air > n * 2.5) { if (/^b\d/.test(c.name ?? '')) hopB += 0.1; else hopZ += 0.1; } } }
  const sn: any = m.snapshot?.() ?? {}; console.log('seed', seed, 't', (t / 60).toFixed(0), 'hop bots', hopB.toFixed(0), 'zombies', hopZ.toFixed(0), 'kills', m.combatants().reduce((a: number, c: any) => a + (c.kills ?? 0), 0), 'wave', m.wave ?? m.waves?.wave ?? sn.wave ?? JSON.stringify(sn.mode ?? sn.zombies ?? null)?.slice(0, 100)); m.destroy();
}
process.exit(0);
