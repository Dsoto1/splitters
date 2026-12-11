// Height in goal choice (docs/bots/2026-12-11-review.md "Fix 6"): compares trace runs (tools/bots/trace.ts) by where
// bots stood in height, by role, and checks they still fight as much and as soon, at the same CPU.
// Usage: node tools/bots/height.mjs <dir> [<dir2>]   (every <map>-<mode>-<bots>*.json trace in each; with two dirs,
// "before" and "after" side by side for the runs both have)
import { readFileSync, readdirSync } from 'node:fs';

const BANDS = ['ground', 'ground (indoors)', 'floor 2', 'floor 3', 'floor 4+', 'roof / open high'];
// As analyse.mjs: height over the terrain (or y), open sky above.
function band(h, sky) {
  if (h === null || h < 2) return sky ? 'ground' : 'ground (indoors)';
  if (sky) return 'roof / open high';
  if (h < 6.5) return 'floor 2';
  if (h < 10.5) return 'floor 3';
  return 'floor 4+';
}
const r2 = (x) => Math.round(x * 100) / 100;
const mean = (xs) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
const pct = (xs, p) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
};

function measure(d) {
  const role = new Map(d.bots.map((b) => [b.slot, b.role ?? 'squad']));
  const tags = new Map(d.bots.map((b) => [b.slot, b.tags ?? []]));
  const count = Object.fromEntries(BANDS.map((b) => [b, 0]));
  const byRole = {};
  let n = 0;
  const lives = new Map();
  const starts = [];
  for (const [t, rows] of d.samples) {
    for (const r of rows) {
      const [slot, alive, , y, , h, sky, , , , , mount] = r;
      const was = lives.get(slot);
      if (alive && !was) {
        lives.set(slot, true);
        starts.push([slot, t]);
      } else if (!alive && was) lives.set(slot, false);
      if (!alive || mount) continue;
      const b = band(h === null ? (d.meta.terrain ? null : y) : h, sky);
      count[b]++;
      n++;
      const k = tags.get(slot).includes('TACTICAL') && role.get(slot) === 'squad' ? 'squad (tactical)' : role.get(slot);
      const rr = (byRole[k] ??= { n: 0, up: 0, high: 0 });
      rr.n++;
      if (b === 'floor 3' || b === 'floor 4+' || b === 'roof / open high') rr.high++;
      if (b !== 'ground' && b !== 'ground (indoors)') rr.up++;
    }
  }
  // Time to first engagement: from each life's first sample alive to its first tick with a target (fireAt).
  const fire = new Map();
  for (const [t, slot] of d.fireAt) (fire.get(slot) ?? fire.set(slot, []).get(slot)).push(t);
  const T = d.meta.tickRate;
  const waits = [];
  let none = 0;
  for (const [slot, t] of starts) {
    const f = fire.get(slot)?.find((x) => x >= t);
    if (f === undefined) none++;
    else waits.push((f - t) / T);
  }
  const ai = d.ticks.ai;
  return {
    share: Object.fromEntries(BANDS.map((b) => [b, r2((100 * count[b]) / Math.max(1, n))])),
    upper: r2((100 * (n - count.ground - count['ground (indoors)'])) / Math.max(1, n)),
    byRole: Object.fromEntries(Object.entries(byRole).map(([k, v]) => [k, { up: r2((100 * v.up) / v.n), high: r2((100 * v.high) / v.n) }])),
    killsPerMin: r2(d.kills.length / (d.meta.seconds / 60)),
    firstContact: d.fireAt.length ? r2(d.fireAt[0][0] / T) : null,
    engageMean: r2(mean(waits)),
    engageP50: r2(pct(waits, 0.5)),
    noEngage: r2((100 * none) / Math.max(1, starts.length)),
    cpu: { mean: r2(mean(ai)), p95: r2(pct(ai, 0.95)), worst: r2(Math.max(...ai)) },
  };
}

function load(dir) {
  const out = {};
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.json') && !f.includes('-nav') && !f.includes('summary') && !f.includes('ladders'))) {
    out[f.replace(/\.json$/, '')] = measure(JSON.parse(readFileSync(`${dir}/${f}`, 'utf8')));
  }
  return out;
}

const [a, b] = process.argv.slice(2);
const A = load(a);
const B = b ? load(b) : null;
const row = (cells) => `| ${cells.join(' | ')} |`;
const head = ['run', ...BANDS, 'floor 3 + 4+', 'kills /min', 'first contact s', 'life to first engagement s mean (median)', 'lives with none', 'bot ms/tick mean / p95 / worst'];
console.log(row(head));
console.log(row(head.map(() => '---')));
for (const k of Object.keys(A).sort()) {
  for (const [label, s] of B ? [['before', A[k]], ['after', B[k]]] : [['', A[k]]]) {
    if (!s) continue;
    console.log(row([`${k}${label ? ` ${label}` : ''}`, ...BANDS.map((x) => s.share[x]), r2(s.share['floor 3'] + s.share['floor 4+']), s.killsPerMin, s.firstContact, `${s.engageMean} (${s.engageP50})`, `${s.noEngage} %`, `${s.cpu.mean} / ${s.cpu.p95} / ${s.cpu.worst}`]));
  }
}
console.log('\nOff the ground (floor 2 and up, roofs) / floor 3 and up with roofs, % of each role\'s time:\n');
for (const k of Object.keys(A).sort()) {
  for (const [label, s] of B ? [['before', A[k]], ['after', B[k]]] : [['', A[k]]]) {
    if (!s) continue;
    console.log(`- ${k}${label ? ` ${label}` : ''}: ${Object.entries(s.byRole).map(([r, v]) => `${r} ${v.up} / ${v.high}`).join(', ')}`);
  }
}

// Per map, the mean over the seeds both dirs have (the runs are noisy one by one: a fight here or there).
const mapOf = (k) => k.replace(/-s\d+$/, '');
const groups = new Map();
for (const k of Object.keys(A)) if (!B || B[k]) (groups.get(mapOf(k)) ?? groups.set(mapOf(k), []).get(mapOf(k))).push(k);
const avg = (set, keys, f) => r2(mean(keys.map((k) => f(set[k]))));
console.log(`\nMean over seeds:\n`);
const head2 = ['run', 'seeds', 'floor 2', 'floor 3 + 4+', 'roof / open high', 'off the ground', 'kills /min', 'life to first engagement s', 'lives with none %', 'bot ms/tick mean / p95 / worst'];
console.log(row(head2));
console.log(row(head2.map(() => '---')));
for (const [m, keys] of [...groups].sort()) {
  for (const [label, set] of B ? [['before', A], ['after', B]] : [['', A]]) {
    console.log(row([`${m}${label ? ` ${label}` : ''}`, keys.length, avg(set, keys, (s) => s.share['floor 2']), avg(set, keys, (s) => s.share['floor 3'] + s.share['floor 4+']), avg(set, keys, (s) => s.share['roof / open high']), avg(set, keys, (s) => s.upper), avg(set, keys, (s) => s.killsPerMin), avg(set, keys, (s) => s.engageMean), avg(set, keys, (s) => s.noEngage), `${avg(set, keys, (s) => s.cpu.mean)} / ${avg(set, keys, (s) => s.cpu.p95)} / ${r2(Math.max(...keys.map((k) => set[k].cpu.worst)))}`]));
  }
}
console.log(`\nBy role, mean over seeds (off the ground / floor 3 and up with roofs, % of the role's time):\n`);
for (const [m, keys] of [...groups].sort()) {
  for (const [label, set] of B ? [['before', A], ['after', B]] : [['', A]]) {
    const roles = [...new Set(keys.flatMap((k) => Object.keys(set[k].byRole)))].sort();
    console.log(`- ${m}${label ? ` ${label}` : ''}: ${roles.map((r) => `${r} ${avg(set, keys.filter((k) => set[k].byRole[r]), (s) => s.byRole[r].up)} / ${avg(set, keys.filter((k) => set[k].byRole[r]), (s) => s.byRole[r].high)}`).join(', ')}`);
  }
}
