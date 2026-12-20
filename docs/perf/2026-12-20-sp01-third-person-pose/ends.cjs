for (const f of process.argv.slice(2)) {
  const o = JSON.parse(require('fs').readFileSync(f));
  const e = o.ends ?? [];
  // one verdict per round (born tick): HIT if any segment hit the runner
  const by = new Map();
  for (const x of e) { const v = x.victim === o.runner ? `HIT${x.zone}` : x.victim !== null ? 'other' : x.gone ? 'gone' : 'wall'; const k = x.born; if (!by.has(k) || String(v).startsWith("HIT")) by.set(k, v); }
  const v = [...by.values()];
  console.log(f, 'rounds', v.length, 'hit', v.filter((x) => String(x).startsWith("HIT")).length, v.join(' '));
}
