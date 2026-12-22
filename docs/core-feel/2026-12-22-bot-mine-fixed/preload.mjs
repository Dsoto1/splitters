// Fixed layouts for bot-report (proto/bot-mine-fixed): LAYOUT=<file> [SWAP=1: the two sides' mines change over] [OUT=<counters file>]
import { readFileSync, writeFileSync } from 'node:fs';
if (process.env.LAYOUT) {
  const l = JSON.parse(readFileSync(process.env.LAYOUT, 'utf8'));
  globalThis.__mineLayout = l.map((m) => ({ pos: m.pos, side: process.env.SWAP === '1' ? 1 - m.side : m.side }));
  globalThis.__mineMatches = [];
  process.on('exit', () => process.env.OUT && globalThis.__mineMatches.length && writeFileSync(process.env.OUT, JSON.stringify(globalThis.__mineMatches.map((m) => {
    const f = m.protoFixed, b = m.combatants().map((c) => c.bot).filter(Boolean), sum = (k) => b.reduce((a, x) => a + (x[k] ?? 0), 0);
    const why = {}; for (const x of b) for (const [k, v] of Object.entries(x.proxWhy ?? {})) why[k] = (why[k] ?? 0) + v;
    return { alive: f.alive, inBlast: f.inBlast, stopsBySpot: f.stopsBySpot, why, standing: f.standing / f.ticks, gone: f.gone, rounds: sum('proxRounds'), vias: sum('proxVias'), pops: sum('proxPops') };
  }))));
}
