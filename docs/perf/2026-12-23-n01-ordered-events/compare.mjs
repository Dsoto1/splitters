// Compares the ordered command events of both seats, one file a run.  node n01ord.mjs <run.json> [...]
import { readFileSync } from 'node:fs';
const dup = (a) => a.length - new Set(a).size;
const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const firstDiff = (a, b) => { const n = Math.max(a.length, b.length); for (let i = 0; i < n; i++) if (a[i] !== b[i]) return `at ${i}: ${a[i]} / ${b[i]}`; return null; };
const back = (a) => a.filter((v, i) => i && v <= a[i - 1]).length;
for (const f of process.argv.slice(2)) {
  const r = JSON.parse(readFileSync(f, 'utf8'));
  console.log(`\n## ${f.split('/').pop()} · ${r.map}, order ${r.order}, slots ${r.slots}, ${r.secs} s`);
  const range = [];
  for (const k of [0, 1]) {
    const page = (e) => r.page.filter((x) => x[0] === e && x[1] === k).map((x) => x[2]);
    const host = (...e) => r.host.filter((x) => e.includes(x[0]) && x[1] === k).map((x) => x[2]);
    // One cut for both sides: numbers sent, offered to the match and settled there while both logs ran.
    const settledAt = new Set(host('applied', 'cap', 'ended'));
    const offered = host('arrived', 'refused');
    const lo = Math.max(page('sent')[0], host('arrived')[0], Math.min(...host('applied')));
    const hi = Math.min(page('sent').at(-1), Math.max(...offered), Math.max(...settledAt));
    range[k] = [lo, hi];
    const cut = (a) => a.filter((s) => s >= lo && s <= hi);
    const sent = cut(page('sent')), arr = cut(host('arrived')), ref = cut(host('refused')), cap = cut(host('cap')), end = cut(host('ended')), app = cut(host('applied'));
    const gone = new Set([...cap, ...end]);
    const want = arr.filter((s) => !gone.has(s));
    const acks = page('ack'); const inRange = acks.filter((s) => s >= lo && s <= hi); const never = [...new Set(inRange)].filter((s) => !settledAt.has(s));
    let gaps = 0; for (let i = 1; i < sent.length; i++) if (sent[i] !== sent[i - 1] + 1) gaps++;
    console.log(`seat ${k + 1}: ${lo}..${hi} (${hi - lo + 1} numbers) | sent ${sent.length} (twice ${dup(sent)}, gaps ${gaps}, back ${back(sent)}) | arrived ${arr.length} (twice ${dup(arr)}), refused ${ref.length} | dropped by the cap ${cap.length}, at the match's end ${end.length} | applied ${app.length} (twice ${dup(app)}, back ${back(app)})`);
    console.log(`   sent (a repeat once) = arrived, same order: ${same([...new Set(sent)], arr) || firstDiff([...new Set(sent)], arr)} | refused = repeats sent: ${ref.length === dup(sent)} | arrived less dropped = applied, same order: ${same(want, app) || firstDiff(want, app)} | both applied and dropped: ${app.filter((s) => gone.has(s)).length} | acks read ${inRange.length}, back ${acks.filter((v, i) => i && v < acks[i - 1]).length}, for a number never settled ${never.length}`);
  }
  const both = (log, e) => log.filter((x) => x[0] === e && x[2] >= range[x[1]][0] && x[2] <= range[x[1]][1]).map((x) => `${x[1]}:${x[2]}`);
  const [s, a] = [[...new Set(both(r.page, 'sent'))], both(r.host, 'arrived')];
  console.log(`both seats together, sent = arrived in one order: ${same(s, a) || firstDiff(s, a)} (${s.length})`);
}
