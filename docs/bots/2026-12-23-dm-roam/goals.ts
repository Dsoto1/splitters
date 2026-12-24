import { readFileSync, appendFileSync } from 'node:fs';
import { beforeAll, it } from 'vitest';
import { BOT_DIFFICULTIES, initPhysics, loadMap, ProfileDealer, rulesFromSetup } from '../src/index.ts';
import { Match, initNavigation } from '../src/match.ts';
import { quickSetup } from '../../client/src/frontend/quickPlay.ts';
beforeAll(() => Promise.all([initPhysics(), initNavigation()]));
it('why', () => {
  for (const id of ['bunker_cross', 'crossroads', 'halcyon_station', 'st_johns', 'sandsweep', 'ironworks']) {
    const r: any = loadMap(readFileSync(new URL(`../../../maps/${id}.json`, import.meta.url), 'utf8'));
    const setup: any = quickSetup('core.deathmatch' as any, r.map, id, 64); if (id === 'sandsweep' || id === 'ironworks') setup.bots = 5;
    const { rules, fill }: any = rulesFromSetup(setup, r.map);
    const m: any = new Match(r.map, { ...rules, scoreLimit: 0, timeLimitSeconds: 0 }, 1); const d = new ProfileDealer();
    for (let i = 0; i < fill; i++) m.addBot(`b${i}`, d.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
    const picks: Record<string, number> = {}, time: Record<string, number> = {}, doing: Record<string, number> = {}, last = new Map(), kind = new Map();
    for (let t = 0; t < 60 * 180; t++) { m.step();
      for (const c of m.combatants()) { if (!c.alive || !c.bot) continue; const b = c.bot, g = b.roamGoal;
        if (g !== last.get(c.slot)) { last.set(c.slot, g); const k = !g ? 'none' : g === b.pickupAt ? 'pickup' : m.spawnPoints.some((s: any) => s.pos.x === g.x && s.pos.z === g.z) ? 'start' : 'place'; kind.set(c.slot, k); if (g) picks[k] = (picks[k] ?? 0) + 1; }
        const k = kind.get(c.slot); time[k] = (time[k] ?? 0) + 1; const s = b.state; doing[s] = (doing[s] ?? 0) + 1; } }
    const tot = Object.values(time).reduce((a, b) => a + b, 0), pc = (o: any) => JSON.stringify(Object.fromEntries(Object.entries(o).map(([k, v]: any) => [k, Math.round(1000 * v / tot) / 10])));
    appendFileSync('/tmp/claude-0/s/635851531484/scratchpad/why.txt', `${id} bots ${fill} set ${rules.weaponSet ?? '-'} spawns ${m.spawnPoints.length} | goals picked ${JSON.stringify(picks)} | % of time with goal ${pc(time)} | state % ${pc(doing)}\n`);
    m.destroy();
  }
}, 600000);
