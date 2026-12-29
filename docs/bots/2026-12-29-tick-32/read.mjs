/**
 * Reads what tick.mts wrote: ms a tick by kind of work (each sample counts once: the nearest function up its stack that a
 * kind names), by function (own time and with all it calls), by line, and the slowest hundredth of the ticks against the rest.
 *   node read.mjs <profile.json> <bundle: packages/shared/src/zz-tick.mjs> [functions to show by line, by comma]
 */
import { readFileSync } from 'node:fs';
const [, , file, bundle, show = ''] = process.argv;
const { rows, profile } = JSON.parse(readFileSync(file, 'utf8'));
const src = readFileSync(bundle, 'utf8').split('\n');
const fileAt = []; // bundle line → source file (esbuild's comments)
let cur = '';
for (const [i, l] of src.entries()) { const m = /^\/\/ (.*\.(?:ts|mts|js|mjs))$/.exec(l); if (m) cur = m[1].replace(/^.*packages\/shared\//, '').replace(/^src\//, ''); fileAt[i] = cur; }
const by = new Map(profile.nodes.map((n) => [n.id, n]));
const up = new Map(); for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
const fn = (n) => n.callFrame.functionName || (n.callFrame.url.includes('zz-tick') ? `(anon ${n.callFrame.lineNumber + 1})` : '(anon)');
const where = (n) => (n.callFrame.url.includes('zz-tick') ? fileAt[n.callFrame.lineNumber] ?? '' : n.callFrame.url.includes('rapier') ? 'rapier' : n.callFrame.url.split('/').pop());
// Kinds, by function (and file); the nearest up the stack wins.
const KINDS = [
  ['collector of garbage', (f) => f === '(garbage collector)'],
  ['physics step (Rapier)', (f, w) => (f === 'step' && w === 'rapier') || (f === 'commit' && w === 'sim/physics.ts')],
  ['snapshots', (f, w) => ['snapshot', 'privateState'].includes(f) && w === 'sim/match.ts'],
  ['glass in the way of shots', (f) => f === 'shootGlass'],
  ['projectiles and bullets', (f) => ['stepProjectiles', 'stepBullets', 'fireNow', 'recordHistory', 'explode', 'stepBeams'].includes(f)],
  ['bots: sight rays', (f, w) => w === 'bots/sight.ts' || ['lineOfSight', 'lineOfSightNow', 'botShotHit', 'botShotLine'].includes(f)],
  ['bots: routes', (f, w) => w.startsWith('nav/') || w.includes('recast') || w.includes('navigator') || f === 'vehicleRouteFitsSteps'],
  ['bots: aiming', (f, w) => w === 'bots/aim.ts' || w === 'bots/turn.ts' || ['aimAtTarget', 'aimContext', 'aimAt', 'steerAim', 'clearShot'].includes(f)],
  ['bots: seeing and hearing', (f, w) => ['perceive', 'perceiveNow', 'notice', 'noticeNow'].includes(f) || w === 'bots/notice.ts'],
  ['bots: deciding (guns, cover, goals)', (f, w) => ['decide', 'decideNow', 'chooseWeapon', 'weighWeapons', 'findCover'].includes(f) || ['bots/cover.ts', 'bots/director.ts', 'bots/teamBrain.ts', 'bots/vantage.ts'].includes(w)],
  ['bots: moving along (act, steer, route following)', (f, w) => ['act', 'steer', 'followPathTo', 'followPathNow', 'think'].includes(f) && w === 'bots/brain.ts'],
  ['bots: what each is told (runBots itself)', (f) => ['runBots', 'botGoal', 'coastBot'].includes(f)],
  ['vehicles and guns on mounts', (f) => ['stepMounts', 'stepMount', 'driveAmbient'].includes(f)],
  ['walking: bodies against the world', (f) => ['moveCharacter', 'moveCharacterNow', 'stepMovement', 'headroom'].includes(f)],
  ['players: the rest of their inputs', (f) => f === 'applyInputs'],
  ['map logic, doors, movers', (f, w) => w === 'sim/scenario.ts' || w === 'sim/scenarioDefs.ts'],
  ['the rest of the match', (f, w) => f === 'step' && w === 'sim/match.ts'],
];
const kindOf = new Map();
const kind = (id) => {
  if (kindOf.has(id)) return kindOf.get(id);
  const n = by.get(id); const f = fn(n), w = where(n) ?? '';
  let k = KINDS.find(([, t]) => t(f, w))?.[0];
  if (!k) k = up.has(id) ? kind(up.get(id)) : 'outside the tick';
  kindOf.set(id, k); return k;
};
// Each sample's time to its tick.
const slowAt = [...rows].map((r, i) => [r[2] - r[0], i]).sort((a, b) => b[0] - a[0]).slice(0, Math.ceil(rows.length / 100));
const slow = new Set(slowAt.map((x) => x[1]));
const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
const all = new Map(), top = new Map(), own = new Map(), inc = new Map(), incSlow = new Map(), lines = new Map();
const first = new Map(); // per slow tick: the kind that is furthest over its own mean
let t = profile.startTime, r = 0; const perTick = rows.map(() => new Map());
const nameOf = new Map(profile.nodes.map((n) => [n.id, `${fn(n)} · ${where(n)}`]));
const chain = new Map();
const names = (id) => { let c = chain.get(id); if (!c) { c = new Set(); for (let x = id; x !== undefined; x = up.get(x)) c.add(nameOf.get(x)); chain.set(id, c); } return c; };
for (let i = 0; i < profile.samples.length; i++) {
  t += profile.timeDeltas[i];
  const w = Math.max(0, profile.timeDeltas[i + 1] ?? 0), id = profile.samples[i];
  while (r < rows.length && rows[r][2] < t) r++;
  if (r >= rows.length || t < rows[r][0]) continue;
  const k = kind(id);
  add(all, k, w); add(perTick[r], k, w); add(own, nameOf.get(id), w);
  if (slow.has(r)) add(top, k, w);
  for (const n of names(id)) { add(inc, n, w); if (slow.has(r)) add(incSlow, n, w); }
}
const T = rows.length, ms = (v, n) => (v / 1000 / n).toFixed(3);
const total = [...all.values()].reduce((a, b) => a + b, 0), slowSum = [...top.values()].reduce((a, b) => a + b, 0);
console.log(`## kinds: ms a tick, share; in the slowest ${slow.size} ticks, times as much   (total ${ms(total, T)}, slow ${ms(slowSum, slow.size)})`);
for (const [k, v] of [...all].sort((a, b) => b[1] - a[1])) console.log(`${ms(v, T)}\t${((100 * v) / total).toFixed(1)} %\t${ms(top.get(k) ?? 0, slow.size)}\t×${((top.get(k) ?? 0) / slow.size / (v / T)).toFixed(1)}\t${k}`);
console.log('## what lifts a slow tick most above the mean, and how many');
for (const i of slow) { let b = ['', 0]; for (const [k, v] of perTick[i]) { const d = v - (all.get(k) ?? 0) / T; if (d > b[1]) b = [k, d]; } add(first, b[0], 1); }
for (const [k, v] of [...first].sort((a, b) => b[1] - a[1])) console.log(v, k);
console.log('## functions: own ms');
for (const [k, v] of [...own].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(ms(v, T), k);
console.log('## functions with all they call: ms, in slow ticks');
for (const [k, v] of [...inc].filter(([k]) => !k.startsWith('wasm') && !k.startsWith('js-to')).sort((a, b) => b[1] - a[1]).slice(0, 130)) console.log(ms(v, T), ms(incSlow.get(k) ?? 0, slow.size), k);
for (const s of show.split(',').filter(Boolean)) {
  const c = new Map(); let n = 0;
  for (const x of profile.nodes) if (fn(x) === s && x.callFrame.url.includes('zz-tick')) for (const p of x.positionTicks ?? []) { add(c, p.line, p.ticks); n += p.ticks; }
  console.log(`## ${s}: ${n} samples of its own, by line`);
  for (const [l, v] of [...c].sort((a, b) => b[1] - a[1]).slice(0, 9)) console.log(`${((100 * v) / n).toFixed(0)} %\t${l}\t${src[l - 1].trim().slice(0, 170)}`);
}
