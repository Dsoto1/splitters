// R04-CALLBACK summary of cbrun.mjs outputs: callback intervals (entry to entry), the share skipped by the frame cap,
// whether a skip comes right before a long accepted interval (the pacer turning a late frame into a doubled one),
// the engine's own time per callback, and the unexplained remainder (interval minus the previous callback's own time:
// the browser's compositing, GC, other tasks, the GPU wait, all outside our callbacks). LoAF where Chromium gives it.
import { readFileSync } from 'node:fs';
const q = (a, p) => (a.length ? +a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(1) : null);
const stats = (xs) => { const a = [...xs].sort((x, y) => x - y); return { n: a.length, p50: q(a, 0.5), p90: q(a, 0.9), p99: q(a, 0.99), max: a.length ? +a.at(-1).toFixed(1) : null, mean: a.length ? +(a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : null }; };
for (const f of process.argv.slice(2)) {
  const r = JSON.parse(readFileSync(f, 'utf8'));
  const rows = r.rows;
  const iv = [], own = [], outside = [], work = [], acceptedIv = [];
  let skipped = 0, skipBeforeLong = 0, lastAcc = null, prevSkipped = false;
  const beat = Number(r.cap) ? 1000 / Number(r.cap) : null;
  for (let i = 0; i < rows.length; i++) {
    const x = rows[i];
    own.push(x.exit - x.entry);
    if (x.accepted) work.push(x.work);
    if (i > 0) {
      const p = rows[i - 1];
      iv.push(x.entry - p.entry);
      outside.push(Math.max(0, x.entry - p.exit));
    }
    if (!x.accepted) { skipped++; prevSkipped = true; continue; }
    if (lastAcc !== null) {
      const d = x.entry - lastAcc.entry;
      acceptedIv.push(d);
      if (beat && prevSkipped && d >= 1.5 * beat) skipBeforeLong++;
    }
    lastAcc = x; prevSkipped = false;
  }
  const span = rows.length > 1 ? (rows.at(-1).exit - rows[0].entry) : 0;
  const sum = (a) => a.reduce((s, x) => s + x, 0);
  const loafs = r.loaf ?? [];
  const bySrc = {};
  for (const l of loafs) for (const s of l.scripts) bySrc[`${s.invoker} ${s.source}`] = (bySrc[`${s.invoker} ${s.source}`] ?? 0) + s.duration;
  console.log(JSON.stringify({
    file: f.split('/').pop(), map: r.cfg.map, bots: r.cfg.bots, cap: r.cap, roster: r.roster, loadS: r.loadS, errors: r.errors?.length ?? 0,
    callbacks: rows.length, skippedPct: rows.length ? +(100 * skipped / rows.length).toFixed(1) : null, fps: span ? +(1000 * acceptedIv.length / span).toFixed(2) : null,
    interval: stats(iv), acceptedInterval: stats(acceptedIv), skipThenLong: skipBeforeLong,
    ownPerCallback: stats(own), workPerAccepted: stats(work), outsideGap: stats(outside),
    shareOwn: span ? +(sum(own) / span).toFixed(3) : null, shareOutside: span ? +(sum(outside) / span).toFixed(3) : null,
    loaf: { n: loafs.length, topScripts: Object.entries(bySrc).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [k, Math.round(v)]) },
  }));
}
