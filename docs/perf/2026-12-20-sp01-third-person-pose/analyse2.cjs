const file = process.argv[2];
const o = JSON.parse(require('fs').readFileSync(file));
const H = new Map(o.hist);
const med = (xs) => { const s = [...xs].sort((a, b) => a - b); return s.length ? +s[s.length >> 1].toFixed(3) : null; };
const mx = (xs) => (xs.length ? +Math.max(...xs).toFixed(3) : null);
const lead = [];
for (const f of o.frames) {
  if (f.i < Math.round(700 / o.FT)) continue; // up to speed
  const j = H.get(Math.round(f.vt)); const a = H.get(Math.round(f.vt) - 6), b = H.get(Math.round(f.vt) + 6);
  if (!j || !a || !b) continue;
  const v = Math.hypot(b[0] - a[0], b[2] - a[2]) / (12 / 60);
  if (v < 1) continue;
  const d = Math.hypot(f.drawn[0] - j[0], f.drawn[2] - j[2]);
  lead.push({ d, v, ms: (d / v) * 1000, pd: Math.hypot(f.drawn[0] - f.pred[0], f.drawn[2] - f.pred[2]) });
}
const rows = [];
for (const s of o.shots ?? []) {
  if (!s.judged) { rows.push({ judged: null }); continue; }
  const e = s.eye, u = s.aim; const J = [s.judged[0], s.judged[1] + 1.15, s.judged[2]];
  const w = J.map((v, i) => v - e[i]); const k = w[0] * u[0] + w[1] * u[1] + w[2] * u[2];
  const p = e.map((v, i) => v + u[i] * k);
  const miss = Math.hypot(p[0] - J[0], p[2] - J[2]);
  const N = [s.now[0], s.now[1] + 1.15, s.now[2]]; const w2 = N.map((v, i) => v - e[i]); const k2 = w2[0] * u[0] + w2[1] * u[1] + w2[2] * u[2]; const p2 = e.map((v, i) => v + u[i] * k2);
  rows.push({ missJudged: +miss.toFixed(2), r: s.radius, judgedBehindNow: +Math.hypot(s.now[0] - s.judged[0], s.now[2] - s.judged[2]).toFixed(2), missNow: +Math.hypot(p2[0] - N[0], p2[2] - N[2]).toFixed(2), rewind: s.tick - s.viewTick });
}
console.log(JSON.stringify({ file: file.split('/').pop(), tp: o.thirdPerson, settled: o.settled, frames: lead.length, speed: med(lead.map((x) => x.v)), drawnVsJudged_m: { med: med(lead.map((x) => x.d)), max: mx(lead.map((x) => x.d)) }, as_ms: { med: med(lead.map((x) => x.ms)), max: mx(lead.map((x) => x.ms)) }, drawnVsPrediction_m: med(lead.map((x) => x.pd)), shots: rows, hitsJudged: rows.filter((r) => r.missJudged !== undefined && r.missJudged <= r.r).length }));
