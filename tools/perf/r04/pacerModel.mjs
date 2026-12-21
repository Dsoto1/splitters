// R04-CALLBACK model: FramePacer.tick (copied exactly from packages/client/src/game/framePacer.ts, main 6a977924c)
// fed with display-callback streams: a display at H Hz, callbacks arriving at vsync + entry delay (main-thread latency),
// frame work W ms on accepted callbacks; a callback can only come at the first vsync after the previous callback ended.
// Counts: accepted intervals, skipped callbacks, and "pacer-made doubles": an accepted interval >= 1.5 beats where the
// skipped callback before it would have drawn on time (it arrived within 1 beat + 4 ms of the last accepted frame).
class FramePacer {
  due = null;
  tick(now, cap) {
    if (!cap) { this.due = null; return true; }
    const interval = 1000 / cap;
    const slack = Math.min(4, interval * 0.4);
    if (this.due !== null && now < this.due - slack) return false;
    this.due = this.due === null ? now + interval : Math.max(this.due + interval, now + interval - slack);
    return true;
  }
}
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
function run({ hz, cap, delay, work, n = 20000, useRaf = false }) {
  const vs = 1000 / hz; const p = new FramePacer(); seed = 7;
  let t = 0, lastAcc = null, lastEnd = 0; const acc = [], skipThenLong = [], cb = [];
  let skipped = 0, total = 0, lastSkip = null;
  for (let k = 1; total < n; k++) {
    const v = k * vs; if (v < lastEnd) continue;           // the browser offers the next vsync after the last callback ended
    const entry = v + delay();                              // main-thread latency before our callback starts
    total++;
    const go = p.tick(useRaf ? v : entry, cap);
    if (!go) { skipped++; lastSkip = entry; lastEnd = entry + 0.3; continue; }
    if (lastAcc !== null) {
      const d = entry - lastAcc; acc.push(d);
      if (cap && d >= 1.5 * (1000 / cap) && lastSkip !== null && lastSkip > lastAcc && lastSkip - lastAcc <= 1000 / cap + 4) skipThenLong.push(d);
    }
    lastAcc = entry; lastSkip = null; lastEnd = entry + work();
  }
  acc.sort((a, b) => a - b); const q = (x) => acc[Math.floor(x * (acc.length - 1))].toFixed(1);
  const fps = 1000 / (acc.reduce((a, b) => a + b, 0) / acc.length);
  return { hz, cap, callbacks: total, skippedPct: +(100 * skipped / total).toFixed(1), fps: +fps.toFixed(1), p50: q(0.5), p90: q(0.9), p99: q(0.99), max: acc.at(-1).toFixed(1), pacerDoubles: skipThenLong.length, pacerDoublesPct: +(100 * skipThenLong.length / acc.length).toFixed(2) };
}
const D = {
  tight: () => Math.abs(gauss()) * 1,                       // 0–3 ms latency
  jittery: () => Math.abs(gauss()) * 3,                     // up to ~9 ms
  heavy: () => Math.abs(gauss()) * 3 + (rnd() < 0.05 ? 20 + rnd() * 60 : 0), // 5 % of callbacks delayed 20–80 ms (GC, tasks)
};
const W = {
  light: () => 6 + rnd() * 4,                               // fits a 60 Hz beat
  near: () => 13 + rnd() * 6,                               // around one 60 Hz beat
  safari: () => 40 + Math.abs(gauss()) * 15,                // 16–19 FPS territory
};
const rows = [];
const USE=process.argv[2]==='raf';
for (const hz of [60, 120]) for (const cap of [60, 0]) for (const [dn, d] of Object.entries(D)) for (const [wn, w] of Object.entries(W)) rows.push({ display: hz, cap: cap || 'none', delay: dn, work: wn, ...run({ hz, cap, delay: d, work: w, useRaf: USE }) });
console.log(['display', 'cap', 'delay', 'work', 'skipped%', 'fps', 'p50', 'p90', 'p99', 'max', 'pacerDoubles%'].join('\t'));
for (const r of rows) console.log([r.display, r.cap, r.delay, r.work, r.skippedPct, r.fps, r.p50, r.p90, r.p99, r.max, r.pacerDoublesPct].join('\t'));
