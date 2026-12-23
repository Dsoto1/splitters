import { readFileSync } from 'node:fs';
import { BOT_DIFFICULTIES, DEFAULT_RULES, ProfileDealer, initPhysics, loadMap } from '../shared/src/index.ts';
import { Match, initNavigation } from '../shared/src/match.ts';
import { readPropMesh } from './src/propMeshes.ts';
await Promise.all([initPhysics(), initNavigation()]);
const l: any = loadMap(readFileSync('maps/express_lobby.json', 'utf8'));
for (const seed of [1, 2, 3, 4]) {
  const m = new Match(l.map, { ...DEFAULT_RULES['core.tdm'], scoreLimit: 0, timeLimitSeconds: 0 }, seed, { propMeshes: readPropMesh }) as any;
  const deal = new ProfileDealer(); for (let i = 0; i < 12; i++) m.addBot(`b${i}`, deal.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
  // Where each bot last stood on ground or rungs, and the ladder ledge near it.
  const last = new Map<number, any>(); let now: any = null;
  const kill = m.kill.bind(m);
  m.kill = (v: any, by: any, w: string, ...r: any[]) => { if (!by || by === v) console.log('OWN', seed, w, 'at', p3(v.move.pos), 'left', last.get(v.slot), 'doing', v.bot?.doing); return kill(v, by, w, ...r); };
  const p3 = (p: any) => [p.x, p.y, p.z].map((n: number) => n.toFixed(1)).join(',');
  for (let t = 0; t < 300 * 60; t++) { m.step(); for (const c of m.combatants()) if (c.alive && (c.move.grounded || c.move.climb)) last.set(c.slot, p3(c.move.pos) + (c.move.climb ? ' rungs' : '')); }
  m.destroy();
}
process.exit(0);
