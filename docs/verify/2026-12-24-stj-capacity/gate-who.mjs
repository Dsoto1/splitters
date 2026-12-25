// What draws at the starts of gate-starts.mjs: draws a picture by pass and by what drew them, the maps beside each other, over all starts and over the
// dearest ones of the last map given; then the names that grow most from the first map to the last.
//   node gate-who.mjs <how many of the dearest starts> <name>=<out.json>.<build>.json …      (gate-starts.mjs leaves those)
import { readFileSync } from 'node:fs';
const [count, ...given] = process.argv.slice(2);
const maps = given.map((g) => { const [name, file] = g.split('='); const row = JSON.parse(readFileSync(file, 'utf8'))[0]; return { name, at: Object.keys(row).filter((k) => /^start\d+$/.test(k)).map((k) => row[k].scene) }; });
const KINDS = [
  [/\|(characters|held guns)\|/, 'characters and what they hold'],
  [/\|[^|]*\|static_merged/, 'props merged by square and material'],
  [/\|[^|]*\|static_batch/, 'props in batches of their own'],
  [/\|[^|]*\|(static_|prop_)/, 'props one by one'],
  [/\|[^|]*\|(env_|foliage)/, 'trees, plants, flowers, pebbles'],
  [/\|[^|]*\|map_merged/, 'walls, floors, roofs'],
  [/\|[^|]*\|(path_|glass_|road)/, 'paths, roads, glass'],
  [/\|[^|]*\|(sc_|mount_|pickup)/, 'doors, fixtures, vehicles, pickups'],
];
const kind = (k) => `${k.startsWith('main|') ? '' : 'shadows and other passes: '}${KINDS.find(([r]) => r.test(k))?.[1] ?? 'the rest'}`;
const sum = (scenes, f) => { const m = new Map(); for (const s of scenes) for (const [k, v] of s.breakdown ?? []) m.set(f(k), (m.get(f(k)) ?? 0) + v / scenes.length); return m; };
const n = Math.min(...maps.map((m) => m.at.length)), last = maps.at(-1);
const dearest = [...Array(n).keys()].sort((x, y) => last.at[y].draws - last.at[x].draws).slice(0, +count);
for (const [title, list] of [[`all ${n} starts`, [...Array(n).keys()]], [`the ${dearest.length} dearest of ${last.name} (starts ${dearest.join(', ')})`, dearest]]) {
  const by = maps.map((m) => sum(list.map((i) => m.at[i]), kind)), all = maps.map((m) => list.reduce((t, i) => t + m.at[i].draws, 0) / list.length);
  console.log(`\n| Draws a picture, ${title} | ${maps.map((m) => m.name).join(' | ')} |\n|---|${maps.map(() => '---|').join('')}`);
  console.log(`| **All** | ${all.map((v) => `**${v.toFixed(0)}**`).join(' | ')} |`);
  for (const k of [...new Set(by.flatMap((m) => [...m.keys()]))].sort((x, y) => (by.at(-1).get(y) ?? 0) - (by.at(-1).get(x) ?? 0))) console.log(`| ${k} | ${by.map((m) => (m.get(k) ?? 0).toFixed(0)).join(' | ')} |`);
}
const names = maps.map((m) => sum(dearest.map((i) => m.at[i]), (k) => k)), more = (k) => (names.at(-1).get(k) ?? 0) - (names[0].get(k) ?? 0);
console.log(`\nMost of all at those ${dearest.length} in ${last.name}: ${[...names.at(-1)].sort((x, y) => y[1] - x[1]).slice(0, 14).map(([k, v]) => `${k} ${v.toFixed(0)}`).join('; ')}`);
if (maps.length > 1) console.log(`More than in ${maps[0].name}: ${[...names.at(-1).keys()].sort((x, y) => more(y) - more(x)).slice(0, 14).map((k) => `${k} +${more(k).toFixed(0)}`).join('; ')}`);
