// Run at the top of the checkout: node docs/verify/2026-12-24-stj-architecture/patches/arched-top-window.mjs
// Adds one choice to the Stair End Bay (3 floors, roof stair), option "End front": "Windows, the top one arched". It is
// "Windows on every floor" with a wide arched window on the top floor over the door instead of the sash window.
// Adds no block. Existing placements keep their look. The test that builds and walks every front learns the new one.
// Afterwards: pnpm content:rebuild (the table, the palette pictures)
import { readFileSync, writeFileSync } from 'node:fs';
const file = 'content/setpieces/academy.json';
const test = 'packages/shared/test/setPiecesAcademy.test.ts';
const lines = readFileSync(file, 'utf8').split('\n');
const start = lines.findIndex((l) => l.includes('"id": "setpiece.stair_end_bay_roof"'));
const end = lines.findIndex((l, i) => i > start && l.trim().startsWith('"notes"'));
if (start < 0 || end < 0) throw new Error('The Stair End Bay (3 floors, roof stair) is not in this file.');
if (lines.slice(start, end).some((l) => l.includes('"arched"'))) throw new Error('The choice is there already.');
const at = lines.findIndex((l, i) => i > start && i < end && l.trim().startsWith('"options"'));
const marker = '{"value":"solid","label":"Solid"';
if (at < 0 || lines[at].split(marker).length !== 2) throw new Error('The option "End front" has changed.');
lines[at] = lines[at].replace(marker, `{"value":"arched","label":"Windows, the top one arched","blurb":"As Windows on every floor, with a wide arched window on the top floor over the door."},${marker}`);
const own = [];
let last = -1;
for (let i = at + 1; i < end; i++) {
  if (lines[i].trim().startsWith('{"kind"')) last = i;
  if (!lines[i].includes('"front":"windows"')) continue;
  const top = '"0,0,1:N":"window_sash"';
  if (lines[i].includes(top)) own.push(lines[i].replace(top, '"0,0,1:N":"window_arched"').replace('"front":"windows"', '"front":"arched"').replace(/,\s*$/, ''));
  else lines[i] = lines[i].replace('"front":"windows"', '"front":["windows","arched"]');
}
if (own.length !== 2) throw new Error(`Expected two top-floor tiles, found ${own.length}.`);
lines[last] = lines[last].replace(/,?\s*$/, ',');
lines.splice(last + 1, 0, ...own.map((l, i) => (i < own.length - 1 ? `${l},` : l)));
JSON.parse(lines.join('\n'));
const checks = readFileSync(test, 'utf8');
const fronts = "[ROOF, ['solid', 'paired'], ['none', 'end']]";
if (checks.split(fronts).length !== 2) throw new Error('The test\'s list of fronts has changed.');
writeFileSync(file, lines.join('\n'));
writeFileSync(test, checks.replace(fronts, "[ROOF, ['arched', 'solid', 'paired'], ['none', 'end']]"));
console.log('Added: End front, "Windows, the top one arched". Now run: pnpm content:rebuild');
