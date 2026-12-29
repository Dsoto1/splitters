/** What a tick allocates, by function: reads what tick.mts wrote with HEAP=1. node heap.mjs <file> */
import { readFileSync } from 'node:fs';
const { rows, profile } = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const own = new Map(), inc = new Map(); let all = 0;
const walk = (n, chain) => {
  const f = n.callFrame, k = `${f.functionName || '(anon)'}:${f.lineNumber + 1}`, c = chain.includes(k) ? chain : [...chain, k];
  if (n.selfSize) { all += n.selfSize; own.set(k, (own.get(k) ?? 0) + n.selfSize); for (const x of c) inc.set(x, (inc.get(x) ?? 0) + n.selfSize); }
  for (const x of n.children) walk(x, c);
};
walk(profile.head, []);
const kb = (v) => (v / 1024 / rows.length).toFixed(1);
console.log('KB a tick', kb(all), ' MB a second', ((all / 1048576 / rows.length) * 60).toFixed(1));
for (const [t, m] of [['own', own], ['with all they call', inc]]) { console.log('##', t); for (const [k, v] of [...m].sort((a, b) => b[1] - a[1]).slice(0, 40)) console.log(kb(v), `${((100 * v) / all).toFixed(1)} %`, k); }
