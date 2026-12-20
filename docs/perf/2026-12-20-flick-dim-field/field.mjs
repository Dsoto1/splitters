// FLICK-dim (docs/perf/2026-12-20-flick-dim-field.md): what the 10° field figure of e2e/flicker.mjs sees, window by window,
// on frames the flashing flows dumped (E2E_FLASH_DUMP on wip/flick-dim-field). Read-only use of flicker.mjs: the same
// windows, the same area, delta and darkMax as its fieldPerSecond, with what that function only counts written out.
// Usage: node field.mjs <dump dir> [tag filter]  → one JSON line per recorded run.
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { FLICKER_LIMITS as LIM, analyseFrames, areaChange, frameStats, mostInWindow, transitionsOf } from '../../../e2e/flicker.mjs';

const dir = process.argv[2];
const filter = process.argv[3] ?? '';
const r3 = (x) => +x.toFixed(3);

function windowsOf(w, h) {
  const fw = Math.max(1, Math.round(w / 3));
  const fh = Math.max(1, Math.round(h / 3));
  const out = [];
  for (let y0 = 0; y0 + fh <= h; y0 += Math.max(1, Math.round(fh / 2))) for (let x0 = 0; x0 + fw <= w; x0 += Math.max(1, Math.round(fw / 2))) out.push({ x0, y0, fw, fh });
  return out;
}

function take(arr, w, win) {
  const out = new Float32Array(win.fw * win.fh);
  for (let y = 0; y < win.fh; y++) out.set(arr.subarray((win.y0 + y) * w + win.x0, (win.y0 + y) * w + win.x0 + win.fw), y * win.fw);
  return out;
}

function detail(stats, fps, win, w) {
  const L = stats.map((s) => take(s.L, w, win));
  const R = stats.map((s) => take(s.red, w, win));
  const change = [];
  const redChange = [];
  for (let i = 1; i < L.length; i++) {
    const a = L[i - 1], b = L[i];
    change.push(areaChange(a, b, LIM.area, 1, (k) => Math.min(a[k], b[k]) >= LIM.darkMax));
    redChange.push(areaChange(R[i - 1], R[i], LIM.area, 320));
  }
  const tr = transitionsOf(change, LIM.delta, fps);
  const rtr = transitionsOf(redChange, LIM.redDelta, fps);
  // Opposing pairs: a transition followed by one the other way (a flash, as the whole-screen check counts them).
  let pairs = 0;
  for (let i = 1; i < tr.length; i++) if (tr[i].dir !== tr[i - 1].dir) pairs++;
  const mean = L.map((x) => x.reduce((s, v) => s + v, 0) / x.length);
  const redShare = R.map((x) => x.filter((v) => v > LIM.redDelta).length / x.length);
  return {
    perSecond: mostInWindow(tr),
    transitions: tr.length,
    opposingPairs: pairs,
    first: tr.slice(0, 6).map((t) => [r3(t.t), t.dir, r3(t.size), t.frames]),
    maxStep: r3(change.reduce((m, c) => Math.max(m, Math.abs(c)), 0)),
    meanL: [r3(Math.min(...mean)), r3(Math.max(...mean))],
    red: { perSecond: mostInWindow(rtr), maxShare: r3(Math.max(...redShare)) },
  };
}

for (const f of readdirSync(dir).filter((n) => n.endsWith('.json') && n.includes(filter)).sort()) {
  const meta = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  const raw = readFileSync(join(dir, f.replace(/\.json$/, '.rgba')));
  const size = meta.w * meta.h * 4;
  const frames = [];
  for (let at = 0; at + size <= raw.length; at += size) frames.push({ px: raw.subarray(at, at + size), w: meta.w, h: meta.h });
  const stats = frames.map((x) => frameStats(x.px, x.w, x.h));
  const whole = analyseFrames(stats, meta.fps);
  const wins = windowsOf(meta.w, meta.h).map((win) => ({ win, d: detail(stats, meta.fps, win, meta.w) }));
  wins.sort((a, b) => b.d.perSecond - a.d.perSecond || b.d.maxStep - a.d.maxStep);
  const worst = wins[0];
  const over = wins.filter((x) => x.d.perSecond > LIM.maxTransitions).length;
  console.log(JSON.stringify({
    run: f.replace(/\.json$/, ''),
    whole: { perSecond: whole.perSecond, maxStep: r3(whole.maxStep), field: whole.fieldPerSecond, pass: whole.pass, red: whole.red.perSecond, meanL: [r3(Math.min(...whole.meanL)), r3(Math.max(...whole.meanL))] },
    windows: wins.length,
    windowsOver: over,
    worst: { at: [r3(worst.win.x0 / meta.w), r3(worst.win.y0 / meta.h)], ...worst.d },
  }));
}
