// The night gate at every start of the map, one row a start, one column a stage, dearest first; in brackets what is left without the pool's mirror
// (the pass "waterMirror", drawn wherever the pool lies in the view within 132 m, walls or not). Below it, for every start that is over the limit even
// without the mirror, the kinds of thing that draw most there, their shadows with them. The row "What stands still" is the one to compare stages by: the
// picture's own pass without players, effects, blood, smoke, pickups and wheels, and without shadows, mirror and light shafts, which come and go with the fight.
//   node gate-table.mjs <map.json, for the starts' sides> <stage>=<out.json>[,<out.json> …] <stage>=…      (what gate-starts.mjs leaves; of two counts of a start the later file's stands)
import { readFileSync } from 'node:fs';
const LIMIT = 650;
const [mapFile, ...given] = process.argv.slice(2);
const side = new Map(JSON.parse(readFileSync(mapFile, 'utf8')).entities.filter((e) => e.kind === 'spawn').map((e) => [e.id, e.faction ?? 'none']));
const KINDS = [
  [/\|(characters|held guns)\||\|tag_/, 'players'],
  [/\|(environment|foliage)\|/, 'plants'],
  [/\|props\|/, 'furniture and other props'],
  [/\|glass_/, 'windows'],
  [/\|(path_|road)/, 'paths and roads'],
  [/\|mount_/, 'vehicles'],
  [/\|(pickup|sc_prize)/, 'weapons and pickups on the ground'],
  [/\|sc_/, 'doors, lamps and other fixtures'],
  [/\|map\|/, 'walls, floors, roofs, land'],
];
const MOVES = /\|(characters|held guns|effects)\||splat_|zone_|_wheel|avatar|meshy_|\|pickup|gv_/;
const kind = (k) => KINDS.find(([r]) => r.test(k))?.[1] ?? 'effects and the rest';
const stages = given.map((g) => {
  const [name, files] = g.split('='), at = new Map();
  for (const file of files.split(',')) {
    for (const [build, rows] of Object.entries(JSON.parse(readFileSync(file, 'utf8')))) {
      const seen = JSON.parse(readFileSync(`${file}.${build}.json`, 'utf8'))[0];
      rows.forEach((r, i) => {
        if (!r.draws) return;
        const by = new Map(); let mirror = 0, still = 0;
        for (const [k, v] of seen[`start${i}`].scene.breakdown ?? []) {
          if (k.startsWith('waterMirror|')) mirror += v; else by.set(kind(k), (by.get(kind(k)) ?? 0) + v);
          if (k.startsWith('main|') && !MOVES.test(k)) still += v;
        }
        at.set(r.id, { draws: r.draws, mirror: Math.round(mirror), still, people: r.people, where: r.at.slice(0, 3).map((v) => Math.round(v)).join(', '), by });
      });
    }
  }
  return { name, at };
});
const ids = [...new Set(stages.flatMap((s) => [...s.at.keys()]))], top = (id) => Math.max(...stages.map((s) => s.at.get(id)?.draws ?? 0));
const cell = (r) => (!r ? '' : `${r.draws > LIMIT ? `**${r.draws}**` : r.draws}${r.mirror ? ` (${r.draws - r.mirror})` : ''}`);
console.log(`| Start | Side | Where | ${stages.map((s) => s.name).join(' | ')} |\n|---|---|---|${stages.map(() => '---|').join('')}`);
for (const id of ids.sort((a, b) => top(b) - top(a))) {
  const places = [...new Set(stages.map((s) => s.at.get(id)?.where).filter(Boolean))];
  console.log(`| ${id} | ${side.get(id) ?? ''} | ${places.join(' → ')} | ${stages.map((s) => cell(s.at.get(id))).join(' | ')} |`);
}
const over = (s, f) => [...s.at.values()].filter((r) => f(r) > LIMIT).length;
console.log(`| **Starts counted** | | | ${stages.map((s) => s.at.size).join(' | ')} |`);
console.log(`| **Over ${LIMIT}** | | | ${stages.map((s) => over(s, (r) => r.draws)).join(' | ')} |`);
console.log(`| **Over ${LIMIT} without the mirror** | | | ${stages.map((s) => over(s, (r) => r.draws - r.mirror)).join(' | ')} |`);
console.log(`| **Mean** | | | ${stages.map((s) => ([...s.at.values()].reduce((n, r) => n + r.draws, 0) / s.at.size).toFixed(0)).join(' | ')} |`);
console.log(`| **What stands still, mean** | | | ${stages.map((s) => `**${([...s.at.values()].reduce((n, r) => n + r.still, 0) / s.at.size).toFixed(0)}**`).join(' | ')} |`);
console.log(`\n| Over ${LIMIT} even without the mirror | Left | What draws most there |\n|---|---|---|`);
for (const s of stages) for (const [id, r] of [...s.at].filter(([, r]) => r.draws - r.mirror > LIMIT).sort((a, b) => b[1].draws - a[1].draws)) console.log(`| ${id}, ${s.name} | ${r.draws - r.mirror} | ${[...r.by].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')} |`);
