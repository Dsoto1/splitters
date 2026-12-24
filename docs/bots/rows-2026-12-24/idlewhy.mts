/**
 * Idle time by reason, a mode a line, from the scorecard's rows (bot-report --json): guards at their posts told apart from bots
 * that are stuck. node --experimental-transform-types idlewhy.mts a.json[+b.json…] [the other side, compared match by match].
 * Idle: moved under 0.5 m in the last second (idle out of a fight: with no target, too). Its reasons (row.bots[].why):
 * `station`: keeping watch at the place its mode's goal gave it (a guard's post, a hill, the nearest it can get to a goal out of
 * reach) and not wanting to move. `post`: the same at a lookout. `stuck(x)`: wants to move for x and doesn't get on.
 * `frozen` is no reason but a cut across them: idle out of a fight and the view turned under 0.1 rad in that second. So a guard
 * who looks one way counts as frozen too; the reasons tell it apart from a stuck one.
 * All as a share of the time alive, a mode's bots taken together.
 */
import { readFileSync } from 'node:fs';
const [, , A, B] = process.argv;
const load = (l: string): any[] => l.split('+').flatMap((f) => JSON.parse(readFileSync(f, 'utf8')));
const id = (r: any) => [r.mode, r.map, r.seed, r.set ?? ''].join(' ');
const sums = (rows: any[]) => {
  const o: Record<string, number> = { alive: 0, idle: 0, frozen: 0, stuck: 0 };
  for (const q of rows.flatMap((r) => r.bots)) {
    o.alive += q.alive; o.idle += q.idleCalm; o.frozen += q.frozen;
    for (const [k, v] of Object.entries(q.why as Record<string, number>)) { o[k] = (o[k] ?? 0) + v; if (k.startsWith('stuck')) o.stuck += v; }
  }
  return (k: string) => (100 * (o[k] ?? 0)) / o.alive;
};
const pct = (x: number) => x.toFixed(2);
const a = load(A!); const b = B ? load(B) : []; const other = new Map(b.map((r) => [id(r), r]));
const sides: [string, any[]][] = B ? [['first', a.filter((r) => other.has(id(r)))], ['second', b.filter((r) => a.some((x) => id(x) === id(r)))]] : [['', a]];
console.log('| mode | side | matches | idle out of a fight | frozen | at a post (`station`) | lookout (`post`) | stuck, all kinds | cover | fight |\n|---|---|---|---|---|---|---|---|---|---|');
for (const mode of ['all', ...new Set(a.map((r) => r.mode))])
  for (const [name, rows] of sides) {
    const R = rows.filter((r) => mode === 'all' || r.mode === mode); if (!R.length) continue; const s = sums(R);
    console.log(`| ${mode} | ${name} | ${R.length} | ${['idle', 'frozen', 'station', 'post', 'stuck', 'cover', 'fight'].map((k) => pct(s(k))).join(' | ')} |`);
  }
