// Laid stone walls (KIT-REFRESH, docs/coordination/2026-12-29-kit-refresh.md): a field wall of split stones (`stonewall`), whole or fallen away towards one
// end. It fills its bounds, [-w/2, w/2] × [0, h] × [-d/2, d/2], and keeps the solid of its first version: its box, or the broken one's six steps.

import { noise3 } from '../env/noise.mjs';
import { rng } from '../env/rng.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, clamp01, groundShade, hex, mix3, quadN, scale3 } from './geom.mjs';
import { frame } from './fence.mjs';
import { lerp } from './plantwork.mjs';
import { fill } from './vessel.mjs';

/**
 * A wall of split stones laid in rough courses under a row of flat capstones. Settings `g`: `courses`, `stone` [min, max] (a stone's length, m), `cap`
 * (the capstones' height, m), `inset` (how far a stone may sit back from the face, m), `broken` (0–1: the top falls away towards +u, with fallen stones on
 * what is left). `look`: `stone`, `dark` (hex: the joints), `moss` (hex), `jitter`.
 */
export function laidWallMesh(seed, size, g, look, level) {
  const f = frame(size);
  const { L, T, h } = f;
  const [U, V] = [L / 2, T / 2];
  const r = rng(seed);
  const m = new Mesh();
  const n = noise3(seed);
  const stone = hex(look.stone);
  const moss = look.moss ? hex(look.moss) : null;
  const broken = g.broken ?? 0;
  const heightAt = (u) => (broken > 0 ? h * (1 - broken * clamp01((u + L * 0.12) / (L * 0.5))) : h);
  // The solid's height over `u`: six steps.
  const step = (u) => { const u0 = -U + (L * Math.max(0, Math.min(5, Math.floor(((u + U) / L) * 6)))) / 6; return Math.max((h - g.cap) / g.courses, Math.round(heightAt(u0 - g.stone[0] / 2) * 100) / 100); };
  if (broken > 0) {
    // Collision: the wall as it stands, in six steps down to its low end, each as high as its stones reach (one may lie half its length past the slope).
    m.boxes = f.solids;
    for (let i = 0; i < 6; i++) {
      const u0 = -U + (L * i) / 6;
      f.solid(u0, 0, -V, u0 + L / 6, step(u0 + L / 12), V);
    }
  }
  // Each stone its own shade: a few warmer, a few paler.
  const tint = (k = 1) => {
    const c = scale3(stone, k * (1 + r.jitter((look.jitter ?? 0.12) * 1.15)));
    const warm = r.jitter(0.035);
    const s = [c[0] * (1 + warm), c[1], c[2] * (1 - warm)];
    return (p, nn = [0, 0, 0]) => {
      let col = scale3(s, groundShade(p[1], 0.25, 0.72) * (1 - 0.12 * clamp01(n(p[0] * 7, p[1] * 7, p[2] * 7))) * (nn[1] > 0.5 ? 1.05 : 1));
      if (moss && nn[1] > 0.3) col = mix3(col, moss, 0.6 * clamp01(n(p[0] * 3, 1, p[2] * 3) * 0.5 + 0.55));
      return col;
    };
  };
  const quad = (a, b, c, d, want, col) => quadN(m, f.P(...a), f.P(...b), f.P(...c), f.P(...d), f.D(...want), col);
  if (level > 1) {
    const steps = broken > 0 ? 3 : 1;
    for (let i = 0; i < steps; i++) f.bx(m, -U + (L * i) / steps, 0, -V, -U + (L * (i + 1)) / steps, broken > 0 ? step(-U + (L * (i + 0.5)) / steps) : h, V, tint(), ['ny']);
    return m;
  }
  const fine = level === 0;
  const dark = scale3(hex(look.dark ?? '#2b2a27'), 1.15);
  const N = g.courses;
  const body = h - g.cap;
  // The courses: some higher, some lower, their joints running a little up and down (the same for the stones over and under one).
  const weigh = Array.from({ length: N }, () => 1 + r.jitter(0.22));
  const sum = weigh.reduce((a, b) => a + b, 0);
  const base = [0];
  for (const w of weigh) base.push(base[base.length - 1] + (w / sum) * body);
  if (broken > 0) for (let c = 1; c < N; c++) base[c] = lerp(base[c], (body * c) / N, 0.6);
  const bed = (c, u) => (c === 0 || c === N || !fine ? base[c] : base[c] + n(u * 2.3, c * 7.7, 3.1) * 0.022);
  const deep = 0.032;
  /**
   * A stone's face between its joints: from the dark joint out to a face with its corners knocked off. `q`: four corners [along, y], `s`: which side,
   * `end`: of the wall's end, not its long side.
   */
  const dress = (q, s, col, back, end = false) => {
    const reach = end ? U : V;
    const at = (a, y, o) => (end ? [s * o, y, a] : [a, y, s * o]);
    const mid = [0, 1].map((i) => (q[0][i] + q[1][i] + q[2][i] + q[3][i]) / 4);
    const top = q.map(([u, y]) => {
      const e = 0.017 + r.next() * 0.02;
      const go = (a, c, k) => a + Math.sign(c - a) * Math.min(k, Math.abs(c - a) * 0.6);
      return at(go(u, mid[0], e * 1.15), go(y, mid[1], e * 0.8), reach - 0.004 - back - r.next() * 0.009);
    });
    const low = q.map(([u, y]) => at(u, y, reach - deep));
    // (The joint itself is in shadow.)
    const edge = (p, nn) => (Math.abs(p[(size[2] > size[0]) === end ? 2 : 0]) < reach - deep + 1e-4 ? dark : col(p, nn));
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; const [a, b] = [q[j][1] - q[k][1], q[k][0] - q[j][0]]; quad(low[k], low[j], top[j], top[k], end ? [s * 0.4, b, a] : [a, b, s * 0.4], edge); }
    quad(...top, end ? [s, 0, 0] : [0, 0, s], col);
  };
  const rows = [];
  for (let c = 0; c < N; c++) {
    const row = [];
    let u = -U;
    let first = c % 2 ? r.range(g.stone[0] * 0.5, g.stone[0] * 0.9) : r.range(g.stone[0], g.stone[1]);
    while (u < U - 0.001) {
      let len = first ?? r.range(g.stone[0], g.stone[1]);
      first = null;
      if (U - (u + len) < g.stone[0] * 0.55) len = U - u;
      // (A joint leans; the ends of the wall are plumb.)
      const lean = u + len > U - 0.001 ? 0 : r.jitter(0.018);
      row.push({ u0: u, u1: u + len, lean, stands: broken === 0 || c === 0 || (body * (c + 1)) / N <= step(lerp(u, u + len, 0.62)) + 0.05 });
      u += len;
    }
    rows.push(row);
  }
  // (No stone hangs out over the next one down: what carries it stands too.)
  for (let c = N - 2; c >= 0; c--) {
    const reach = Math.max(-U, ...rows[c + 1].filter((q) => q.stands).map((q) => q.u1));
    for (const q of rows[c]) if (q.u0 < reach - 0.1) q.stands = true;
  }
  // How far along the next course covers this one.
  const covered = (c) => (c + 1 < N ? Math.max(-U, ...rows[c + 1].filter((q) => q.stands).map((q) => q.u1)) : -U);
  rows.forEach((row, c) => row.forEach((q, i) => {
    if (!q.stands) return;
    const before = row[i - 1]?.lean ?? 0;
    const [a0, a1, b0, b1] = [q.u0 - before, q.u0 + before, q.u1 - q.lean, q.u1 + q.lean];
    const corners = [[a0, bed(c, q.u0)], [b0, bed(c, q.u1)], [b1, bed(c + 1, q.u1)], [a1, bed(c + 1, q.u0)]];
    const k = 1 + r.jitter(0.04);
    if (!fine) {
      const col = tint(0.93);
      for (const s of [-1, 1]) quad(...corners.map(([u, y]) => [u, y, s * V]), [0, 0, s], col);
      if (i === 0) quad([-U, corners[0][1], -V], [-U, corners[0][1], V], [-U, corners[3][1], V], [-U, corners[3][1], -V], [-1, 0, 0], col);
      if (!row[i + 1]?.stands) quad([b0, corners[1][1], -V], [b0, corners[1][1], V], [b1, corners[2][1], V], [b1, corners[2][1], -V], [1, 0, 0], col);
      if (broken > 0 && covered(c) < q.u1 - 0.001) quad([a1, corners[3][1], -V], [b1, corners[2][1], -V], [b1, corners[2][1], V], [a1, corners[3][1], V], [0, 1, 0], col);
      return;
    }
    // A stone here and there is two thin ones, one on the other.
    const split = q.u1 - q.u0 < 0.42 && corners[3][1] - corners[0][1] > 0.17 && r.next() < 0.3;
    const parts = split ? [[0, 0.5 + r.jitter(0.08)], [0, 1]] : [[0, 1]];
    if (split) parts[1][0] = parts[0][1];
    for (const s of [-1, 1]) for (const [t0, t1] of parts) {
      const at = (e, t) => { const [lo, hi] = e ? [corners[1], corners[2]] : [corners[0], corners[3]]; return [lerp(lo[0], hi[0], t), lerp(lo[1], hi[1], t)]; };
      dress([at(0, t0), at(1, t0), at(1, t1), at(0, t1)].map(([p, y]) => [Math.max(-U + 0.014, Math.min(U - 0.014, p)), y]), s, tint(k), c === 0 && i === 0 ? 0 : r.next() * g.inset * 0.7);
    }
    // The ends one can see: of the wall, and where it has fallen away.
    const w = V - deep + 0.004;
    const end = (e, su) => {
      const [lo, hi] = e ? [corners[1], corners[2]] : [corners[0], corners[3]];
      const col = tint(k * 0.97);
      const low = [[lo[0], lo[1], -w], [lo[0], lo[1], w], [hi[0], hi[1], w], [hi[0], hi[1], -w]];
      quad(...low, [su, 0, 0], (p, nn) => col(p, nn));
    };
    const z = V - 0.01;
    const sideOn = (k0) => [[-z, corners[k0][1]], [z, corners[k0][1]], [z, corners[3 - k0][1]], [-z, corners[3 - k0][1]]];
    if (i === 0) dress(sideOn(0), -1, tint(k * 0.97), 0, true);
    if (q.u1 > U - 0.001) dress(sideOn(1), 1, tint(k * 0.97), 0, true);
    else if (!row[i + 1]?.stands) end(1, 1);
    if (broken > 0 && covered(c) < q.u1 + 0.02) quad([a1, corners[3][1], -w], [b1, corners[2][1], -w], [b1, corners[2][1], w], [a1, corners[3][1], w], [0, 1, 0], tint(k * 1.03));
  }));
  if (fine) {
    // The heart behind the faces, so that no light shows where three joints meet.
    for (let c = 0; c < N; c++) {
      const on = rows[c].filter((q) => q.stands);
      const [a, b] = [on[0].u0 + deep + 0.004, on[on.length - 1].u1 - deep - 0.004];
      f.bx(m, a, base[c] - (c ? 0.03 : 0), -V + deep + 0.004, b, base[c + 1] - (broken > 0 ? 0.03 : 0), V - deep - 0.004, dark, ['ny', 'py', ...f.ends]);
    }
  }
  // Capstones: flat, the full depth, where the wall still stands whole; their edges are rough.
  let u = -U;
  let caps = 0;
  while (u < U - 0.001) {
    let len = r.range(g.stone[0] * 1.2, g.stone[1] * 1.5);
    if (U - (u + len) < g.stone[0]) len = U - u;
    if (caps && step(u + len * 0.7) < h - 0.03) break;
    const col = tint(0.96);
    const y1 = h - (caps && fine ? r.next() * 0.014 : 0);
    if (!fine) f.bx(m, u, body, -V, u + len, h, V, col, []);
    else {
      const [x0, x1] = [u + (caps ? 0.005 : 0), u + len - (u + len > U - 0.001 ? 0 : 0.005)];
      const ring = (y, i) => [[x0 + i, -V + i], [lerp(x0, x1, 0.45 + r.jitter(0.12)), -V + i + 0.012], [x1 - i, -V + i], [x1 - i, V - i], [lerp(x0, x1, 0.5 + r.jitter(0.12)), V - i - 0.012], [x0 + i, V - i]].map(([p, q], k) => [p, y, q + (caps && (k === 0 || k === 2) ? r.next() * 0.01 : 0)]);
      const [P, Q] = [ring(body - 0.012, 0.006), ring(body + g.cap * 0.55, 0)];
      const R = Q.map(([p, , q], k) => [p + (k === 0 || k === 5 ? 1 : k === 2 || k === 3 ? -1 : 0) * 0.02, y1 - (k % 3 === 1 ? 0 : 0.004), q + (k < 3 ? 1 : -1) * 0.022]);
      const face2 = [[0, -1], [0, -1], [1, 0], [0, 1], [0, 1], [-1, 0]];
      for (let k = 0; k < 6; k++) { const j = (k + 1) % 6; const [du, dv] = face2[k]; quad(P[k], P[j], Q[j], Q[k], [du, 0, dv], col); quad(Q[k], Q[j], R[j], R[k], [du, 0.9, dv], col); }
      quad(R[0], R[1], R[4], R[5], [0, 1, 0], col);
      quad(R[1], R[2], R[3], R[4], [0, 1, 0], col);
      quad(P[0], P[2], P[3], P[5], [0, -1, 0], dark);
    }
    caps++;
    u += len;
  }
  if (broken > 0 && fine) {
    // Fallen stones on the low end, inside its steps: tipped, corners off.
    for (let i = 0; i < 5; i++) {
      const s = r.range(0.1, 0.17);
      const uu = r.range(L * 0.05, U - s);
      const side = i % 2 ? 1 : -1;
      // (On the highest stone that still stands there.)
      const top = rows.reduce((y, row, c) => (row.some((q) => q.stands && q.u0 < uu && q.u1 > uu) ? base[c + 1] : y), 0);
      const [y0, y1] = [top - 0.012, top + s * 0.62];
      const [cu, cv, a] = [uu, side * (V - s * 0.62), r.next() * 1.5];
      const [c, q] = [Math.cos(a), Math.sin(a)];
      const at = (x, z, y) => { const p = [cu + (x * c - z * q) * s * 0.6, y + x * 0.012, cv + (x * q + z * c) * s * 0.42]; return [Math.min(U - 0.002, p[0]), p[1], Math.max(-V + 0.002, Math.min(V - 0.002, p[2]))]; };
      const lo = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const [A, B] = [lo.map(([x, z]) => at(x, z, y0)), lo.map(([x, z]) => at(x * 0.78, z * 0.76, y1 - 0.012))];
      const col = tint(1.02);
      for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; const mid = [(A[k][0] + A[j][0]) / 2 - cu, 0.2 * s, (A[k][2] + A[j][2]) / 2 - cv]; quad(A[k], A[j], B[j], B[k], mid, col); }
      quad(...B, [0, 1, 0], col);
    }
  }
  const done = fine ? fill(apart(m, layerStep(size, level)), size) : fill(m, size);
  // From afar the joints are a shade darker than the stones, not black: the lighter levels take their colours from this.
  if (fine) {
    const joint = scale3(stone, 0.62);
    done.farC = Array.from(done.C, (x, i) => { const v = i - (i % 3); return [0, 1, 2].every((k) => Math.abs(done.C[v + k] - dark[k]) < 1e-6) ? joint[i % 3] : x; });
  }
  return done;
}
