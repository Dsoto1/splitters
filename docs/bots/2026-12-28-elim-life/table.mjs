// node table.mjs <folder of rounds.mts' lines>: both arms side by side, by map and size, and the winning side with its chance.
import { readFileSync, readdirSync } from 'node:fs';
const dir = process.argv[2];
const all = readdirSync(dir).filter((f) => f.endsWith('.jsonl')).flatMap((f) => readFileSync(`${dir}/${f}`, 'utf8').trim().split('\n').map((l) => JSON.parse(l)));
const med = (a) => a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] : NaN;
const p90 = (a) => a.length ? [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.9)] : NaN;
const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
const row = (r) => { const w0 = r.filter((x) => x.won === 0).length, w1 = r.filter((x) => x.won === 1).length; const t = r.filter((x) => x.why === 'time').length;
  return { n: r.length, mid: med(r.map((x) => x.secs)), p90: p90(r.map((x) => x.secs)), clock: t, w0, w1, none: r.length - w0 - w1, left: mean(r.map((x) => Math.max(...x.left))), ms: mean(r.map((x) => x.ms)) }; };
// Two shares apart by more than chance? (two-sided, normal)
const z = (a, b) => { const na = a.w0 + a.w1, nb = b.w0 + b.w1, p = (a.w0 + b.w0) / (na + nb), s = Math.sqrt(p * (1 - p) * (1 / na + 1 / nb)); return s ? (b.w0 / nb - a.w0 / na) / s : 0; };
console.log('| Map, players | rounds each | middle s, without → with | 9 in 10 within s | on the clock | first side : second (nobody) | z | winner has left | ms a tick |\n|---|---|---|---|---|---|---|---|---|');
const line = (name, r) => { const a = row(r.filter((x) => x.life === '0')), b = row(r.filter((x) => x.life === '1'));
  console.log(`| ${name} | ${a.n}/${b.n} | ${a.mid} → ${b.mid} | ${a.p90} → ${b.p90} | ${a.clock} → ${b.clock} | ${a.w0}:${a.w1} (${a.none}) → ${b.w0}:${b.w1} (${b.none}) | ${z(a, b).toFixed(1)} | ${a.left.toFixed(1)} → ${b.left.toFixed(1)} | ${a.ms.toFixed(2)} → ${b.ms.toFixed(2)} |`); };
for (const k of [...new Set(all.map((x) => `${x.map} ${String(x.players).padStart(2)}`))].sort()) line(k, all.filter((x) => `${x.map} ${String(x.players).padStart(2)}` === k));
line('**all**', all);
