// node table.mjs <rounds.jsonl …>: lengths of rounds by number of players, and the maps whose rounds end on the clock
import { readFileSync } from 'node:fs';
const all = process.argv.slice(2).flatMap((f) => readFileSync(f, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)));
const q = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
console.log('| players | maps | rounds | middle | 9 in 10 under | longest | on the clock | nobody won | the last two, middle | left at 30 s | at 60 s | at 90 s |\n|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const n of [...new Set(all.map((r) => r.players))].sort((a, b) => a - b)) {
  const r = all.filter((x) => x.players === n), s = r.map((x) => x.secs), left = (i) => q(r.map((x) => x.stood[i] ?? 1), 0.5);
  const clock = r.filter((x) => x.why === 'time').length;
  console.log(`| ${n} | ${new Set(r.map((x) => x.map)).size} | ${r.length} | ${q(s, 0.5)} s | ${q(s, 0.9)} s | ${q(s, 0.999)} s | ${clock} (${((100 * clock) / r.length).toFixed(0)} %) | ${r.filter((x) => !x.won).length} | ${q(r.filter((x) => x.two !== null).map((x) => x.two), 0.5)} s | ${left(2)} | ${left(4)} | ${left(6)} |`);
}
const slow = {};
for (const r of all) if (r.why === 'time') (slow[`${r.players} ${r.map}`] ??= []).push(r.left);
console.log('\nOn the clock (how many were left):', Object.entries(slow).map(([k, v]) => `${k} ×${v.length} (${v.join(', ')})`).join('; '));
const by = {};
for (const r of all) if (r.by) by[r.by] = (by[r.by] ?? 0) + 1;
console.log('\nWon by:', Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
