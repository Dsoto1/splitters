// Do the doubled partitions still stand? For any copy of a map, against the map they are taken from:
//   node --experimental-transform-types --no-warnings pairs.ts [--list] <map with all of them> <held list.json> <copy.json> …
// A pair is two solid "End partition" blocks, 6 cm thick, back to back (faces within 5 mm, sharing at least half their
// area), found from where the blocks stand once the set pieces are laid out, not from anybody's list. The held list
// (draft-single-walls.json, never applied) names one of each pair: applied in memory only, to say which pairs it means.
// A pair stands on a copy if both its blocks are there: same middle, size, turn and material, still solid, to 1 mm. With --list, a wall
// that isn't is named with what stands nearest to its place instead (thin the same way, within 1 m): how far off, its size, its material.
//
// Three of the 96 need not stand once Harlan Pryce has its new middle: the wall at x -108, one pair a floor, between two cadets' rooms of today
// that are one wide office there (the owner's choice for this hall alone, 24 December 2026). 93 is right from then on, 96 before it; any other
// pair that is missing is a fault, and so are these three on a copy without that middle.
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';

const s: any = await import('../../../packages/shared/src/index.ts');
const args = process.argv.slice(2);
const list = args[0] === '--list' ? !!args.shift() : false;
const [fromFile, heldFile, ...copies] = args as [string, string, ...string[]];
type Wall = { id: string; at: number[]; size: number[]; lo: number[]; hi: number[]; key: string; material: string; where: string };
const OFFICES = { piece: 'setpiece.barracks_centre', cell: [-13, -9], at: [-107.97, -80.71], floors: [0, 4, 8] }; // (the cell the middle stands in; the pairs' own place)
const mm = (v: number) => Math.round(v * 1000) || 0;

function walls(map: any, any = false): Wall[] {
  const moving = s.dynamicBlockIds(map);
  const placed = map.setPieces ?? [];
  return map.entities
    .filter((e: any) => e.kind === 'block' && !moving.has(e.id) && (any || (e.name === 'End partition' && Math.min(e.size[0], e.size[2]) < 0.07)))
    .map((e: any) => {
      const turned = Math.abs(Math.sin(e.yaw ?? 0)) > 0.5;
      const [sx, sz] = turned ? [e.size[2], e.size[0]] : [e.size[0], e.size[2]];
      const [x, y, z] = e.position;
      const owner = placed.find((p: any) => e.id.startsWith(`sp_${p.id}_`));
      return { id: e.id, at: e.position, size: [sx, e.size[1], sz], lo: [x - sx / 2, y, z - sz / 2], hi: [x + sx / 2, y + e.size[1], z + sz / 2], key: [x, y, z, sx, e.size[1], sz].map(mm).join() + e.material + (e.behaviour ?? 'solid'), material: `${e.material}${e.behaviour && e.behaviour !== 'solid' ? `, ${e.behaviour}` : ''}`, where: owner?.piece ?? '' };
    });
}
/** Back to back across x (0) or z (2): thin that way, faces touching, sharing at least half of the smaller one's area. */
function backToBack(a: Wall, b: Wall): boolean {
  for (const [n, o] of [[0, 2], [2, 0]] as const) {
    if (a.size[n]! > 0.07 || b.size[n]! > 0.07) continue;
    if (Math.min(Math.abs(a.hi[n]! - b.lo[n]!), Math.abs(b.hi[n]! - a.lo[n]!)) > 0.005) continue;
    const share = (k: number) => Math.min(a.hi[k]!, b.hi[k]!) - Math.max(a.lo[k]!, b.lo[k]!);
    if (share(1) > 0 && share(o) > 0 && share(1) * share(o) >= 0.5 * Math.min(a.size[1]! * a.size[o]!, b.size[1]! * b.size[o]!)) return true;
  }
  return false;
}
function pairsOf(w: Wall[]): [Wall, Wall][] {
  const out: [Wall, Wall][] = [];
  for (let i = 0; i < w.length; i++) for (let j = i + 1; j < w.length; j++) if (backToBack(w[i]!, w[j]!)) out.push([w[i]!, w[j]!]);
  return out;
}
const read = (f: string) => {
  const text = readFileSync(f, 'utf8');
  const r = s.loadMap(text);
  if (!r.ok) throw new Error(`${f}: ${r.issues[0]?.message}`);
  return { ...r.map, setPieces: JSON.parse(text).setPieces }; // (a loaded map has them laid out; the file names them)
};

const from = read(fromFile);
const all = pairsOf(walls(from));
const editable = s.loadMap(readFileSync(fromFile, 'utf8'), undefined, { forEditing: true, openWithErrors: true }).map;
const maker = new s.MapActions(editable);
for (const step of JSON.parse(readFileSync(heldFile, 'utf8')).steps) maker.step(step);
const left = new Set(walls(s.loadMap(maker.exportJson()).map).map((w) => w.id));
const named = all.filter(([a, b]) => !left.has(a.id) || !left.has(b.id));
const hidden = walls(from).filter((w) => !left.has(w.id));
console.log(`${basename(fromFile)}: ${walls(from).length} end partitions, ${all.length} pairs back to back; the held list hides ${hidden.length} blocks, each one half of ${named.length} different pairs; not named: ${all.filter((p) => !named.includes(p)).map(([a]) => a.at.map((v) => +v.toFixed(2)).join(', ')).join(' | ') || 'none'}`);

let bad = 0;
for (const file of copies) {
  const map = read(file);
  const there = walls(map, true);
  const here = new Set(there.map((w) => w.key));
  const instead = (w: Wall) => {
    if (here.has(w.key)) return '';
    const thin = w.size[0]! < w.size[2]! ? 0 : 2;
    const off = (o: Wall) => Math.hypot(...[0, 1, 2].map((k) => o.at[k]! - w.at[k]!));
    const near = there.filter((o) => o.size[thin]! < 0.15 && o.size[thin]! < o.size[2 - thin]! && off(o) < 1 && !named.some((p) => p.some((q) => q.key === o.key))).sort((a, b) => off(a) - off(b))[0];
    const size = (o: Wall) => o.size.map((v) => v.toFixed(2)).join(' x ');
    return near ? `; for ${w.id} (${size(w)}, ${w.material}): ${near.id} ${(off(near) * 100).toFixed(1)} cm off, ${size(near)}, ${near.material}` : `; for ${w.id}: nothing thin within 1 m`;
  };
  const state = named.map(([a, b]) => Number(here.has(a.key)) + Number(here.has(b.key)));
  const n = (k: number) => state.filter((x) => x === k).length;
  const offices = (JSON.parse(readFileSync(file, 'utf8')).setPieces ?? []).some((p: any) => p.piece === OFFICES.piece && p.x === OFFICES.cell[0] && p.y === OFFICES.cell[1]);
  const free = named.map(([a]) => offices && OFFICES.floors.some((y) => Math.hypot(a.at[0]! - OFFICES.at[0]!, a.at[1]! - y, a.at[2]! - OFFICES.at[1]!) < 0.1));
  const missing = state.filter((x, i) => x !== 2 && !free[i]).length;
  console.log(`${basename(file)}: ${n(2)} of ${named.length} pairs stand${offices ? `, ${named.length - OFFICES.floors.length} are asked for (Harlan Pryce's wide offices)` : ''}; ${missing ? `${missing} MISSING; ` : ''}${n(1)} have one half, ${n(0)} neither; pairs back to back on this copy, old and new: ${pairsOf(walls(map)).length}`);
  if (missing) bad++;
  if (list) named.forEach(([a, b], i) => { if (state[i] !== 2) console.log(`  ${free[i] ? 'the wide office, right so:' : state[i] === 1 ? 'one half' : 'neither '}  (${a.at.map((v) => v.toFixed(2)).join(', ')})  ${a.where.replace('setpiece.', '')} | ${b.where.replace('setpiece.', '')}${instead(a)}${instead(b)}`); });
}
process.exitCode = bad ? 1 : 0;
