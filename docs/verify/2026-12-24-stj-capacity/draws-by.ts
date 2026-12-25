// What makes the difference in draws between two copies: reads two logs of draws.sh taken with PERF_BREAKDOWN=1 PERF_BREAKDOWN_TOP=400
// and prints, over the places both hold, the mean draws of a frame by what draws them, the largest changes first.
//   node --experimental-transform-types --no-warnings draws-by.ts <a.log> <b.log> [rows] [view …]      (views: only these places)
import { readFileSync } from 'node:fs';
const [a, b, rows = '30', ...only] = process.argv.slice(2) as string[];
/** place → what draws → draws, of every pass (the shadow map's kept apart). The tool prints a place's breakdown first, then its row. */
function read(file: string): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  let at = new Map<string, number>();
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const row = line.match(/^\| [\w.-]+ \| \w+ \| ([^|]+) \| (\d+) \|/);
    if (row) {
      if (at.size) out.set(row[1]!.trim(), at);
      at = new Map();
      continue;
    }
    const part = line.match(/^ {2}([^:]+): (.+ \d+(?: \| .+)*)$/);
    if (!part || part[1] === 'passes' || part[1] === 'casters') continue;
    for (const cell of part[2]!.split(' | ')) {
      const m = cell.match(/^(.*) (\d+)$/);
      if (!m) continue;
      const name = `${part[1] === 'main' ? '' : `[${part[1]}] `}${m[1]}`;
      at.set(name, (at.get(name) ?? 0) + Number(m[2]));
    }
  }
  return out;
}
/** What kind of thing a mesh is, by the names the game gives them. */
const KINDS: [RegExp, string][] = [
  [/^static_merged/, 'props merged by square and material'],
  [/^static_batch/, 'props in batches of their own'],
  [/^static_/, 'props one by one, a draw a model file'],
  [/^(env_|foliage_)/, 'trees and plants'],
  [/^map_merged/, 'walls, floors and roofs'],
  [/^(path_|glass_)/, 'paths, roads and glass'],
  [/^(sc_|mount_|pickup)/, "doors, fixtures, vehicles and pickups"],
];
const kindOf = (name: string) => (name.startsWith('[') ? 'shadows' : (KINDS.find(([r]) => r.test(name))?.[1] ?? 'the rest'));
const [A, B] = [read(a!), read(b!)];
const places = [...A.keys()].filter((p) => B.has(p) && (!only.length || only.includes(p)) && !p.startsWith('**'));
if (!places.length) throw new Error('no place in both logs with a breakdown (PERF_BREAKDOWN=1?)');
const mean = (m: Map<string, Map<string, number>>) => {
  const s = new Map<string, number>();
  for (const p of places) for (const [k, n] of m.get(p)!) s.set(k, (s.get(k) ?? 0) + n / places.length);
  return s;
};
const [ma, mb] = [mean(A), mean(B)];
const sum = (m: Map<string, number>) => [...m.values()].reduce((x, y) => x + y, 0);
console.log(`${places.length} places: ${places.join(', ')}\nmean draws ${sum(ma).toFixed(1)} -> ${sum(mb).toFixed(1)}`);
const kinds = (m: Map<string, number>) => [...m].reduce((o, [k, n]) => o.set(kindOf(k), (o.get(kindOf(k)) ?? 0) + n), new Map<string, number>());
const [ka, kb] = [kinds(ma), kinds(mb)];
for (const k of [...new Set([...ka.keys(), ...kb.keys()])].sort((x, y) => (kb.get(y) ?? 0) - (ka.get(y) ?? 0) - ((kb.get(x) ?? 0) - (ka.get(x) ?? 0)))) console.log(`  ${((kb.get(k) ?? 0) - (ka.get(k) ?? 0) >= 0 ? '+' : '') + ((kb.get(k) ?? 0) - (ka.get(k) ?? 0)).toFixed(1)}`.padEnd(9), `${(ka.get(k) ?? 0).toFixed(1)} -> ${(kb.get(k) ?? 0).toFixed(1)}`.padEnd(16), k);
console.log('by mesh:');
const all = [...new Set([...ma.keys(), ...mb.keys()])].map((k) => [k, ma.get(k) ?? 0, mb.get(k) ?? 0] as const).sort((x, y) => Math.abs(y[2] - y[1]) - Math.abs(x[2] - x[1]));
for (const [k, x, y] of all.slice(0, Number(rows))) if (x !== y) console.log(`  ${(y - x >= 0 ? '+' : '') + (y - x).toFixed(1)}`.padEnd(9), `${x.toFixed(1)} -> ${y.toFixed(1)}`.padEnd(16), k);
