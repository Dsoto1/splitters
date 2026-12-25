// landing-outdoors.mjs own <map before> <map after> : what a list changes on a map, as a number, and how many changes that is
// landing-outdoors.mjs limits <checkout> <map>      : the map's counts against its limits; ends with 1 if it is over one, or has an error
//
// The number is made of the changes alone: every thing that comes, whole; every thing that goes, what it was and where; and of a thing that
// stays each field that differs, before and after. Of a path that is the stretch between the points that stay, of a list of parts the parts
// that come or go. Left out is the height of a plant and of a path's points: MapMaker takes it from the ground, which may lie some centimetres
// higher or lower after another landing. So the number is the same on every map the list does the same to, whatever else has landed there, and
// in every choice of the lists. It says nothing about what stands beside those things.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const text = (v) => JSON.stringify(v, (_, x) => (isObject(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const things = (v) => Array.isArray(v) && v.every((e) => isObject(e) && typeof e.id === 'string');
const plain = (v) => Array.isArray(v) && v.every((e) => typeof e !== 'object');
const WHAT_AND_WHERE = ['kind', 'model', 'piece', 'position', 'x', 'y', 'z', 'points'];

function* changes(a, b, at = '') {
  if (text(a) === text(b)) return;
  if (isObject(a ?? {}) && isObject(b ?? {})) for (const k of new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])) yield* changes(a?.[k], b?.[k], `${at}/${k}`); // (no settings yet: empty ones)
  else if (a?.length && things(a) && things(b)) yield* fromThings(a, b, at);
  else if (at === '/terrain/heights' || at === '/terrain/materials') for (const i of a.keys()) { if (a[i] !== b[i]) yield [`${at}/${i}`, a[i], b[i]]; }
  else if (plain(a) && plain(b)) yield [at, a.filter((e) => !b.includes(e)), b.filter((e) => !a.includes(e))];
  else if (Array.isArray(a) && Array.isArray(b)) {
    let from = 0, till = 0;
    while (from < Math.min(a.length, b.length) && text(a[from]) === text(b[from])) from++;
    while (till < Math.min(a.length, b.length) - from && text(a.at(-1 - till)) === text(b.at(-1 - till))) till++;
    yield [at, a.slice(from, a.length - till), b.slice(from, b.length - till)];
  } else yield [at, a, b];
}
function* fromThings(a, b, at) {
  const was = new Map(a.map((e) => [e.id, e])), is = new Map(b.map((e) => [e.id, e]));
  for (const id of new Set([...was.keys(), ...is.keys()])) {
    if (was.has(id) && is.has(id)) yield* changes(was.get(id), is.get(id), `${at}/${id}`);
    else if (is.has(id)) yield [`${at}/${id}`, 'comes', is.get(id)];
    else yield [`${at}/${id}`, 'goes', Object.fromEntries(WHAT_AND_WHERE.map((k) => [k, was.get(id)[k]]))];
  }
}

const noHeight = ([x, , z]) => [x, z];
// A map without its date and version, and without the heights that come from the ground.
const read = (file) => {
  const { metadata, ...map } = JSON.parse(readFileSync(file, 'utf8'));
  map.paths = map.paths.map((p) => ({ ...p, points: p.points.map(noHeight) }));
  map.entities = map.entities.map((e) => (e.model?.startsWith('env.') ? { ...e, position: noHeight(e.position) } : e));
  return map;
};

const [what, one, two] = process.argv.slice(2);
if (what === 'own') {
  const [before, after] = [one, two].map(read);
  const lines = [...changes(before, after)].map(text).sort();
  if (process.env.SHOW) console.error(lines.join('\n'));
  console.log(`${createHash('sha256').update(lines.join('\n')).digest('hex').slice(0, 12)} ${lines.length}`);
} else if (what === 'limits') {
  const shared = await import(`${one}/packages/shared/src/index.ts`), file = readFileSync(two, 'utf8'), { ok, map, issues } = shared.loadMap(file);
  const errors = issues.filter((i) => i.severity === 'error');
  if (!ok || errors.length) { console.log(`The map check finds ${errors.length} errors, the first: ${errors[0]?.message}`); process.exit(1); }
  const of = (kind) => map.entities.filter((e) => e.kind === kind), moving = shared.dynamicBlockIds(map), props = of('prop').filter((e) => !shared.isEnvModel(e.model));
  const counts = [['solid blocks', of('block').filter((e) => !moving.has(e.id)).length, 3000], ['props', props.length, 1500], ['kinds of prop', new Set(props.map((e) => e.model)).size, 120],
    ['lights', of('light').length, 256], ['draws, the estimate', shared.countBudgets(JSON.parse(file)).draws, 136]];
  const over = counts.filter(([, n, most]) => !(n <= most));
  console.log(`Against the limits: ${counts.map(([name, n, most]) => `${n} of ${most} ${name}`).join(', ')}${over.length ? `. OVER: ${over.map(([name]) => name).join(', ')}` : ''}`);
  process.exit(over.length ? 1 : 0);
} else { console.error('own <map before> <map after>, or limits <checkout> <map>'); process.exit(2); }
