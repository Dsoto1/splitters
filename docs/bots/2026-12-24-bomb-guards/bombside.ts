/** Main's rule: rounds by whether the defenders' one site was the one attacked: node bombside.ts <worktree> <map> <seed> */
import { readFileSync } from 'node:fs';
const [, , W, id, seed] = process.argv; const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode } = await import(`${W}/packages/shared/src/index.ts`);
const { Match, initNavigation } = await import(`${W}/packages/shared/src/match.ts`); await initPhysics(); await initNavigation();
const map = (loadMap(readFileSync(`${W}/maps/${id}.json`, 'utf8')) as any).map; const rules = rulesForMode(map, 'core.bomb'); const m = new Match(map, rules, +seed!) as any; const n = rules.teamSizes.reduce((a: number, b: number) => a + b, 0);
const dealer = new ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const md = m.mode, out: any[] = []; let at = 0, share = 0, k = 0, dAtt = 0, dDef = 0;
for (let t = 0; t < 1800 * TICK_RATE && m.phase !== 'intermission'; t++) {
  if (md.state === 0 && md.carrier !== null && m.tick - md.roundStart > 60 && m.tick % 30 === 0) { const c = m.slots[md.carrier], g = c?.alive && md.botGoal(c); if (g) { const near = (p: any) => md.sites().map(([, s]: any) => Math.hypot(s.position[0] - p.x, s.position[2] - p.z)).reduce((b: number, v: number, i: number, a: number[]) => (v < a[b]! ? i : b), 0); at = near(g.pos); const ds = m.combatants().filter((x: any) => x.faction === md.defenders); share += ds.filter((x: any) => near(md.botGoal(x)?.pos ?? x.move.pos) === at).length / ds.length; k++; } }
  for (const e of m.step()) { if (e.e === 'kill') { const v = m.slots[e.v ?? e.t ?? e.s]; } if (e.e === 'elim' && e.a === 'win') { out.push({ site: at, guards: k ? +(share / k).toFixed(2) : null, att: e.team === md.attackers, len: Math.round((m.tick - md.roundStart) / TICK_RATE) }); share = 0; k = 0; } }
}
console.log(JSON.stringify({ id, seed, out })); m.destroy();
