#!/usr/bin/env node
/**
 * What the private page kept, as a results.json that ../compare.py reads, and the phone's pictures as files.
 *   node results.mjs <kit.json of that page> <out folder> <saved list of documents> [more …]
 * The lists: the documents of the page's store in the collections runs, steps and pictures, as the artifact tools save them (one JSON
 * object with "id" and "data" on a line; other lines are passed over). Only the runs of the part whose kit.json it is (its folder's name).
 */
import fs from 'node:fs';
import path from 'node:path';

const [kitFile, out, ...lists] = process.argv.slice(2);
if (!lists.length) { console.error('node results.mjs <kit.json> <out folder> <saved list> …'); process.exit(1); }
const kit = JSON.parse(fs.readFileSync(kitFile, 'utf8'));
const PART = path.basename(path.dirname(path.resolve(kitFile)));
const docs = new Map();
for (const line of lists.flatMap((f) => fs.readFileSync(f, 'utf8').split('\n'))) {
  if (!line.trim().startsWith('{')) continue;
  let d;
  try { d = JSON.parse(line); } catch { continue; }
  if (d.id && d.data) docs.set(d.id, d.data);
}
fs.mkdirSync(out, { recursive: true });
const runs = [...docs].filter(([, d]) => Array.isArray(d.steps) && (d.part ?? 'map') === PART).sort(([a], [b]) => (a < b ? -1 : 1)).map(([id, r]) => ({
  // (A step whose own document never came: its numbers are lost, its state is known.)
  ...r, steps: r.steps.map((s, i) => { const own = docs.get(`${id}-${i}`); return { ...s, ...own, places: own?.places ?? [] }; }),
}));
fs.writeFileSync(path.join(out, 'results.json'), JSON.stringify({ kit: { commit: kit.commit, from: { build: kit.commit }, made: kit.made, places: kit.places, rows: kit.rows, ...(kit.alike ? { alike: true } : {}) }, runs }, null, 1));
let pictures = 0;
for (const [id, d] of docs) if (typeof d.jpeg === 'string' && runs.some((r) => r.id === d.run)) { fs.writeFileSync(path.join(out, `${id}.jpg`), Buffer.from(d.jpeg.split(',')[1], 'base64')); pictures++; }
for (const r of runs) console.log(`${r.id}: ${r.ended ? 'ended' : 'not ended'}, ${r.steps.map((s) => `${s.row} ${s.places.length}/${r.of}`).join(', ')}${r.phone?.saving ? `, power saving ${r.phone.saving}` : ''}${r.kit === kit.made ? '' : ' (another version of the page)'}`);
console.log(`${runs.length} runs, ${pictures} pictures in ${out}`);
