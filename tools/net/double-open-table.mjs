// The table of double-open.mjs's records: node tools/net/double-open-table.mjs <records.jsonl>
import { readFileSync } from 'node:fs';
const rows = readFileSync(process.argv[2], 'utf8').trim().split('\n').map((l) => JSON.parse(l)).filter((r) => r.i);
const by = new Map();
for (const r of rows) { const k = [r.label, r.wrap, r.mode, r.cut ?? ''].join('|'); by.set(k, [...(by.get(k) ?? []), r]); }
const set = (list) => [...new Set(list.map(String))].join(', ');
const who = { today: "today's", laneA: "lane A's" }, where = { none: 'no', host: "host's page", friend: "friend's page", both: 'both pages' };
console.log('| Client | "Open" twice | Joins | In play after 20 s | Hellos a friend sent | Times in the host\'s match | What the friend was told |\n|---|---|---|---|---|---|---|');
for (const [k, g] of by) { const [l, w, m] = k.split('|'); if (m !== 'join') continue;
  console.log(`| ${who[l]} | ${where[w]} | ${g.length} | ${g.filter((r) => r.still).length} | ${set(g.map((r) => r.hellos))} | ${set(g.map((r) => r.inMatch))} | ${set(g.map((r) => r.why).filter(Boolean)) || 'nothing'} |`); }
console.log('\n| Client | "Open" twice | What happened | Runs | Back in play | New links | Same seat | Same body | Score kept | Most bodies at once | What the friend read |\n|---|---|---|---|---|---|---|---|---|---|---|');
for (const [k, g] of by) { const [l, w, m, c] = k.split('|'); if (m === 'join') continue;
  // (Rows from before the seat was recorded have no `after`.)
  const n = (f) => g.filter((r) => { try { return f(r.before[0], r.after[0], r); } catch { return false; } }).length;
  console.log(`| ${who[l]} | ${where[w]} | ${{ reload: 'page reloaded', tab: 'second tab', offline: `browser offline ${c} s`, cut: `network cut ${c} s` }[m]} | ${g.length} | ${g.filter((r) => r.in && r.inMatch === 1).length} | ${set(g.map((r) => r.links))} | ${n((a, b) => a.slot === b.slot)} | ${n((a, b) => b.sameBody)} | ${n((a, b) => b.kills >= a.kills && b.deaths >= a.deaths)} | ${set(g.map((r) => r.mostAtOnce))} | ${set(g.flatMap((r) => [...(r.read ?? []).map((x) => x[1]), ...(r.oldTab ? [`old tab: ${r.oldTab.status}`] : [])])) || 'not seen'} |`); }
