// What a trace asked for that a packed kit has not got: node beyond.mjs <trace.json> <kit>
import fs from 'node:fs';
import path from 'node:path';
const [trace, kit] = process.argv.slice(2);
const t = JSON.parse(fs.readFileSync(trace, 'utf8'));
const lacking = new Set(t.missing.map((l) => l.split(' ').slice(2).join(' ')));
const out = new Set();
for (const b of ['today', 'b1']) for (const p of t.netlog[b]) {
  const f = decodeURIComponent(p).slice(1);
  if (f && f !== 'drill.js' && !lacking.has(p) && ![b, 'common'].some((d) => fs.existsSync(path.join(kit, d, f)))) out.add(f);
}
console.log(`beyond the kit: ${out.size} files the full match asked for${out.size ? `: ${[...out].sort().join(' ')}` : ''}`);
