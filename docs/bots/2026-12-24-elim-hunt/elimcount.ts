/** Elimination, whole matches of bots dealt per side: ARM= (main) or P (the hunt's goal is one to keep to). node elimcount.ts <worktree> <map> <seed> */
import { readFileSync } from 'node:fs';
const [, , W, id, seed] = process.argv; const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode } = await import(`${W}/packages/shared/src/index.ts`);
const { Match, initNavigation } = await import(`${W}/packages/shared/src/match.ts`); await initPhysics(); await initNavigation();
const map = (loadMap(readFileSync(`${W}/maps/${id}.json`, 'utf8')) as any).map; const rules = rulesForMode(map, 'core.elim'); const m = new Match(map, rules, +seed!) as any; const n = rules.teamSizes.reduce((a: number, b: number) => a + b, 0);
const dealer = new ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const md = m.mode; if (process.env.ARM === 'P') { const g = md.botGoal.bind(md); md.botGoal = (c: any, h: any) => { const x = g(c, h); return x ? { ...x, push: true } : x; }; }
const out: any = { id, seed: +seed!, bots: n, rounds: 0, why: {}, lens: [], hunt: 0, st: {}, pace: 0, secs: 0, kills: 0 }; const prev = new Map();
for (let t = 0; t < 2400 * TICK_RATE && m.phase !== 'intermission'; t++) { for (const e of m.step()) { if (e.e === 'kill') out.kills++; if (e.e === 'elim' && e.a === 'win') { out.rounds++; const k = e.team ? e.why ?? 'won' : 'draw'; out.why[k] = (out.why[k] ?? 0) + 1; out.lens.push(+((m.tick - md.roundStart) / TICK_RATE).toFixed(1)); } }
  if (m.tick - md.roundStart > 30 * TICK_RATE && md.restartAt === null) for (const c of m.combatants()) { if (!c.alive || c.mount) { prev.delete(c.slot); continue; } const q = prev.get(c.slot), p = c.move.pos; if (q) { out.pace += Math.hypot(p.x - q.x, p.z - q.z); out.secs += 1 / TICK_RATE; } prev.set(c.slot, { ...p }); out.st[c.bot.state] = (out.st[c.bot.state] ?? 0) + 1; } else prev.clear(); }
console.log(JSON.stringify(out)); m.destroy();
