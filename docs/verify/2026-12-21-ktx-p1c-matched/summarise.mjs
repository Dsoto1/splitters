// Summarise matched.mjs runs: textures created in play (after playAt), wait = ready - seen (s), held gun maps = gun
// textures of .medium/.high copies; unready = still not ready at the end.
import { readFileSync } from 'node:fs';
const med = (a) => (a.length ? +[...a].sort((x, y) => x - y)[a.length >> 1].toFixed(1) : null);
for (const f of process.argv.slice(2)) {
  const r = JSON.parse(readFileSync(f, 'utf8'));
  const inPlay = r.tex.filter((t) => t.seen >= r.playAt);
  const row = { file: f.split('/').pop(), cond: r.cond, playS: +((r.end - r.playAt) / 1000).toFixed(0) };
  for (const [k, pred] of [['char', (t) => t.kind === 'char'], ['heldGun', (t) => t.kind === 'gun' && /\.(medium|high)\.glb/.test(t.u)], ['otherGun', (t) => t.kind === 'gun' && !/\.(medium|high)\.glb/.test(t.u)]]) {
    const xs = inPlay.filter(pred);
    const waits = xs.filter((t) => t.ready !== null).map((t) => (t.ready - t.seen) / 1000);
    row[k] = { n: xs.length, ready: waits.length, median: med(waits), max: waits.length ? +Math.max(...waits).toFixed(1) : null, unready: xs.length - waits.length };
  }
  console.log(JSON.stringify(row));
}
