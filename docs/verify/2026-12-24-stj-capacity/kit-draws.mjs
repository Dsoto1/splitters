// What our own kit's furniture costs: a square of 128 m draws one mesh for each of the kit's surfaces (wood, fabric, metal …), nine in all. How many
// draws that is at each place, and how many would be left if the nine were one material: one a square and pass. The triangles beside it: a square's
// one mesh is drawn whole, so a surface that is out of view by itself today would come along (each taken at the most triangles it was seen with).
//   node kit-draws.mjs [--places <first n>] <name>=<out.json of squares.mjs NAMES=1> …
import { readFileSync } from 'node:fs';
const args = process.argv.slice(2), first = args[0] === '--places' ? +args.splice(0, 2)[1] : Infinity;
const mean = (v) => v.reduce((a, n) => a + n, 0) / v.length, table = [];
for (const g of args) {
  const [name, file] = g.split('=');
  for (const { quality, rows } of JSON.parse(readFileSync(file, 'utf8'))) {
    const parts = new Map(), NAME = /^(.+) static_merged_(\d+)_(.+)_(-?\d+:-?\d+|[^_]+)$/;
    for (const r of rows) for (const [k, [, t]] of Object.entries(r.who)) { const [, , , material, cell] = NAME.exec(k) ?? []; if (material?.startsWith('kit_')) { const m = parts.get(cell) ?? parts.set(cell, new Map()).get(cell); m.set(material, Math.max(m.get(material) ?? 0, t)); } }
    const at = rows.slice(0, first).map((r) => {
      const kinds = {}, squares = new Map(); let kit = 0, merged = 0, more = 0;
      for (const [k, [d]] of Object.entries(r.who)) {
        const [, pass, , material, cell] = NAME.exec(k) ?? [];
        if (!pass) continue;
        merged += d;
        if (!material.startsWith('kit_')) continue;
        kit += d;
        const q = `${pass} ${cell}`;
        squares.set(q, [...(squares.get(q) ?? []), material]);
        kinds[material.slice(4)] = (kinds[material.slice(4)] ?? 0) + d;
      }
      for (const [q, seen] of squares) for (const [m, t] of parts.get(q.split(' ').at(-1))) if (!seen.includes(m)) more += t;
      return { name: r.name, more, tris: r.now.tris, draws: r.now.draws, merged, kit, squares: squares.size, saved: kit - squares.size, kinds };
    });
    const all = {};
    for (const r of at) for (const [k, n] of Object.entries(r.kinds)) all[k] = (all[k] ?? 0) + n / at.length;
    const best = at.reduce((a, r) => (r.saved > a.saved ? r : a)), dear = at.reduce((a, r) => (r.draws > a.draws ? r : a));
    table.push(`| ${name}, ${quality === 'low' ? 'Low' : 'High'}, ${at.length} places | ${mean(at.map((r) => r.draws)).toFixed(0)} | ${mean(at.map((r) => r.kit)).toFixed(0)} | ${mean(at.map((r) => r.squares)).toFixed(0)} | **${mean(at.map((r) => r.draws - r.saved)).toFixed(0)}** | ${dear.draws} → **${dear.draws - dear.saved}** (${dear.name}) | ${best.saved} (${best.name}) | ${(mean(at.map((r) => r.tris)) / 1000).toFixed(0)}k, at most ${(mean(at.map((r) => r.more)) / 1000).toFixed(1)}k more |`);
    console.error(`${name}, ${quality}: ${Object.entries(all).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${n.toFixed(1)}`).join(', ')}`);
  }
}
console.log(`| | Draws now, mean | of them the kit's merged furniture | squares of it in view | With one kit material | The dearest place | Most saved | Triangles |\n|---|---|---|---|---|---|---|---|\n${table.join('\n')}`);
