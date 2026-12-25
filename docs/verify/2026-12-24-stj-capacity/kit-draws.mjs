// What our own kit's furniture costs: a square of 128 m draws one mesh for each of the kit's surfaces (wood, fabric, metal …), nine in all. How many
// draws that is at each place, and how many would be left if the nine were one material: one a square and pass.
//   node kit-draws.mjs [--places <first n>] <name>=<out.json of squares.mjs NAMES=1> …
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2), first = args[0] === '--places' ? +args.splice(0, 2)[1] : Infinity;
const mean = (v) => v.reduce((a, n) => a + n, 0) / v.length, table = [];
for (const g of args) {
  const [name, file] = g.split('=');
  for (const { quality, rows } of JSON.parse(readFileSync(file, 'utf8'))) {
    const at = rows.slice(0, first).map((r) => {
      const kinds = {}, squares = new Set(); let kit = 0, merged = 0;
      for (const [k, [d]] of Object.entries(r.who)) {
        const [, pass, , material, cell] = /^(.+) static_merged_(\d+)_(.+)_(-?\d+:-?\d+|[^_]+)$/.exec(k) ?? [];
        if (!pass) continue;
        merged += d;
        if (!material.startsWith('kit_')) continue;
        kit += d;
        squares.add(`${pass} ${cell}`);
        kinds[material.slice(4)] = (kinds[material.slice(4)] ?? 0) + d;
      }
      return { name: r.name, draws: r.now.draws, merged, kit, squares: squares.size, saved: kit - squares.size, kinds };
    });
    const all = {};
    for (const r of at) for (const [k, n] of Object.entries(r.kinds)) all[k] = (all[k] ?? 0) + n / at.length;
    const best = at.reduce((a, r) => (r.saved > a.saved ? r : a)), dear = at.reduce((a, r) => (r.draws > a.draws ? r : a));
    table.push(`| ${name}, ${quality === 'low' ? 'Low' : 'High'}, ${at.length} places | ${mean(at.map((r) => r.draws)).toFixed(0)} | ${mean(at.map((r) => r.kit)).toFixed(0)} | ${mean(at.map((r) => r.squares)).toFixed(0)} | **${mean(at.map((r) => r.draws - r.saved)).toFixed(0)}** | ${dear.draws} → **${dear.draws - dear.saved}** (${dear.name}) | ${best.saved} (${best.name}) |`);
    console.error(`${name}, ${quality}: ${Object.entries(all).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')}`);
  }
}
console.log(`| | Draws now, mean | of them the kit's merged furniture | squares of it in view | With one kit material | The dearest place | Most saved |\n|---|---|---|---|---|---|---|\n${table.join('\n')}`);
