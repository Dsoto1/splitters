/** Hostage Rescue, whole matches of bots dealt per side: node hostcount.ts <worktree> <map> <seed>. */
import { readFileSync } from 'node:fs';
const [, , W, id, seed] = process.argv; const { BOT_DIFFICULTIES, ProfileDealer, TICK_RATE, initPhysics, loadMap, rulesForMode } = await import(`${W}/packages/shared/src/index.ts`);
const { Match, initNavigation } = await import(`${W}/packages/shared/src/match.ts`); await initPhysics(); await initNavigation();
const map = (loadMap(readFileSync(`${W}/maps/${id}.json`, 'utf8')) as any).map; const rules = rulesForMode(map, 'core.hostage'); const m = new Match(map, rules, +seed!) as any; const n = rules.teamSizes.reduce((a: number, b: number) => a + b, 0);
const dealer = new ProfileDealer(); for (let i = 0; i < n; i++) m.addBot(`bot${i}`, dealer.deal(m.nextBotTeam()), BOT_DIFFICULTIES.normal, true);
const md = m.mode; const out: any = { id, seed: +seed!, bots: n, ends: {}, lens: [], follow: 0, rescue: 0, stop: 0, kills: 0 };
for (let t = 0; t < 2400 * TICK_RATE && m.phase !== 'intermission'; t++) for (const e of m.step()) { if (e.e === 'kill') out.kills++; if (e.e === 'hostage') out[e.a]++; if (e.e === 'elim' && e.a === 'win') { const k = `${md.attackIndex}${e.team === md.rescuers ? 'att' : 'def'}${e.why ? '-time' : ''}`; out.ends[k] = (out.ends[k] ?? 0) + 1; out.lens.push(+((m.tick - md.roundStart) / TICK_RATE).toFixed(0)); } }
out.score = [...md.wins]; console.log(JSON.stringify(out)); m.destroy();
