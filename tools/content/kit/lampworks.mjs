// Street lamps drawn again (KIT-REFRESH wave 6, docs/coordination/2026-12-29-kit-refresh.md): a cast post on a moulded round foot with a fluted or a banded shaft and a lantern
// hung from it (`streetlamp`), and a slim one with its lantern on top in a cradle of four arms (`toplantern`). The lantern's place, the size of its glass and how that shines
// are those of the first version (lamps.mjs, which still draws the two-armed post): the lights on the maps stand where they stood.

import { norm } from '../env/mesh.mjs';
import { apart, layerStep } from './coplanar.mjs';
import { Mesh, hex, quadN } from './geom.mjs';
import { paintedIron, pane, squared } from './lamps.mjs';
import { along, fill, skin, tube } from './vessel.mjs';

const TAU = Math.PI * 2;
const ring = (r, y, z, n, cut = 0) => Array.from({ length: n }, (_, s) => { const a = ((s + 0.5) / n) * TAU; const k = cut && s % 2 ? r * (1 - cut) : r; return [Math.cos(a) * k, y, z + Math.sin(a) * k]; });

/** A turned part at `z`: `rows` [[radius, height, crease?], …] from its foot up. */
const turnedAt = (m, z, rows, n, colour) => skin(m, rows.map(([r, y]) => ring(r, y, z, n)), (p, q) => colour(p, q[1] < -0.4 ? 0.62 : q[1] > 0.5 ? 1.12 : 1), { wrap: true, hard: rows.flatMap((r, i) => (r[2] ? [i] : [])) });

/** The shaft from (r0, y0) to (r1, y1): `n` flutes, their grooves in shade; 0: plain and round. */
function shaft(m, z, [r0, y0], [r1, y1], flutes, colour) {
  const n = flutes * 2 || 10;
  skin(m, [ring(r0, y0, z, n, flutes ? 0.13 : 0), ring(r1, y1, z, n, flutes ? 0.13 : 0)], (p) => colour(p, flutes && Math.round(((Math.atan2(p[2] - z, p[0]) + TAU) / TAU) * n - 0.5) % 2 ? 0.6 : 1.04), { wrap: true });
}

/**
 * The lantern round (0, z): a dished tray with a drop, four panes in a frame with a glazing bar each, a roof that sweeps up to a vent and a ball. `h`: heights [the drop, the
 * glass's foot, its head, the roof's top, the tip]; `w`: half widths [the glass's foot, its head, the eaves].
 */
function headLantern(m, z, h, w, iron, glass, level) {
  const [drop, foot, head, roof, tip] = h;
  const [w0, w1, eaves] = w;
  const shade = (p) => iron(p, 1.1);
  const up = roof - head;
  if (level < 2) squared(m, z, level ? [[0.014, drop], [w0 + 0.014, foot], [w0 - 0.03, foot]] : [[0.012, drop], [0.03, drop + (foot - drop) * 0.3], [w0 * 0.62, drop + (foot - drop) * 0.6], [w0 + 0.014, foot - 0.016], [w0 + 0.014, foot], [w0 - 0.03, foot]], iron);
  squared(m, z, [[level < 2 ? w1 - 0.03 : w0, head], [eaves, head]], (p) => iron(p, 0.62));
  if (level === 0) squared(m, z, [[eaves, head], [eaves, head + 0.016], [eaves * 0.72, head + up * 0.34], [eaves * 0.42, head + up * 0.72], [eaves * 0.3, roof], [eaves * 0.36, roof + 0.004], [eaves * 0.36, roof + 0.03], [eaves * 0.12, roof + 0.05], [eaves * 0.12, tip - 0.036], [eaves * 0.19, tip - 0.022], [0.006, tip]], shade);
  else if (level === 1) squared(m, z, [[eaves, head], [eaves * 0.46, head + up * 0.6], [eaves * 0.3, roof + 0.03], [0.008, tip]], shade);
  else squared(m, z, [[eaves, head], [eaves * 0.3, roof], [0.02, tip]], shade);
  const inset = level === 0 ? 0.008 : 0;
  const [a, b] = level < 2 ? [foot - 0.02, head + 0.02] : [foot, head];
  const wide = (y) => w0 + ((w1 - w0) * (y - foot)) / (head - foot) - inset;
  const four = (y, s) => [[-s, y, z - s], [s, y, z - s], [s, y, z + s], [-s, y, z + s]];
  const [lo, hi, LO, HI] = [four(foot, w0), four(head, w1), four(a, wide(a)), four(b, wide(b))];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const out = [lo[k][0] + lo[j][0], 0, lo[k][2] + lo[j][2] - 2 * z];
    pane(m, [LO[k], LO[j], HI[j], HI[k]], out, glass, level === 0);
    if (level > 0) continue;
    // The frame: a stile at either corner, a rail below and above, and a thin bar up the middle.
    const at = (s, t) => { const [p, q] = [lo, hi].map((R) => R[k].map((v, i) => v + (R[j][i] - v) * s)); return p.map((v, i) => v + (q[i] - v) * t); };
    const slat = (s0, t0, s1, t1, k2 = 1) => quadN(m, at(s0, t0), at(s1, t0), at(s1, t1), at(s0, t1), out, (p) => iron(p, k2));
    const [bw, rail] = [0.055, 0.045];
    slat(0, 0, bw, 1); slat(1 - bw, 0, 1, 1);
    slat(bw, 0, 1 - bw, rail, 1.05); slat(bw, 1 - rail, 1 - bw, 1, 0.9);
    slat(0.468, rail, 0.532, 1 - rail);
  }
}

/** The foot and the lower part of a post, from the ground to its shaft: a low square plinth and turned mouldings on it (`g.foot` [[radius, height, crease?], …]; from afar those of `g.far`, and farthest the shaft with it, four-sided, up to `end`). */
function footing(m, z, g, iron, level, end) {
  const [half, side, top] = g.plinth;
  const last = g.far[g.far.length - 1];
  if (level === 2) return squared(m, z, [[half, 0], [half, side], ...g.far.slice(1).filter((_, i, a) => i !== a.length - 2).map(([r, y]) => [r * 0.84, y]), [g.shaft[0][0] * 0.82, last[1] + 0.04], [g.shaft[1][0] * 0.82, end]], iron);
  squared(m, z, [[half, 0], [half, side], [half - 0.02, side + 0.018], [top * 0.6, side + 0.018]], iron);
  if (level < 2) turnedAt(m, z, level ? [...g.far, [g.shaft[0][0] * 0.8, last[1] + 0.03]] : g.foot, level ? 7 : half > 0.2 ? 11 : 9, iron);
}

/**
 * A street lamp: the post stands at `at` (z), its lantern hangs at `lantern` (z). Settings `g`: `plinth` [half its width, its side's height, the foot's radius on it], `foot`, `far`
 * (`footing`), `shaft` [[r, y], [r, y]], `flutes`, `bands` [heights of the shaft's rings], `arm` ('bracket': out of the post under a finial, a scroll below | 'crook': the post itself
 * bends over), `lamp`, `wide` (`headLantern`), `boxes`. `look`: `iron`, `worn`, `glass`.
 */
export function streetLampMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const iron = paintedIron(seed, look);
  const tall = size[1];
  const z = g.at;
  const far = g.lantern - z;
  const [lo, hi] = g.shaft;
  footing(m, z, g, iron, level, g.arm === 'crook' ? hi[1] : tall - 0.15);
  const near = level === 0;
  if (level < 2) shaft(m, z, lo, hi, near ? g.flutes : 3, iron);
  const rAt = (y) => lo[0] + ((hi[0] - lo[0]) * (y - lo[1])) / (hi[1] - lo[1]);
  if (near) for (const y of g.bands) { const r = rAt(y); turnedAt(m, z, [[r * 0.9, y - 0.024, 1], [r + 0.02, y - 0.014], [r + 0.02, y + 0.014], [r * 0.9, y + 0.024, 1]], 8, iron); }
  const tip = g.lamp[4];
  const on = (list) => list.map(([d, y]) => [0, y, z + d]);
  if (g.arm === 'crook') {
    // The post itself bends over: half a circle and a little more, down to the lantern's loop.
    const R = far / 2;
    const cy = tall - R - 0.026;
    const arc = (a) => [R - R * Math.cos(a), cy + R * Math.sin(a)];
    const n = near ? 8 : level === 1 ? 4 : 3;
    const bend = Array.from({ length: n + 1 }, (_, i) => arc((i / n) * Math.PI * 0.94));
    const path = on([[0, hi[1] - 0.02], ...(level === 2 ? bend.slice(1) : [...bend, [far, tip - 0.02]])]);
    along(m, [0, 1, 0], () => tube(m, path, path.map((_, i) => hi[0] * 0.92 + (0.02 - hi[0] * 0.92) * Math.min(1, i / (path.length - 1)) ** 0.8), near ? 6 : 3, (p) => iron(p)));
    if (near) {
      turnedAt(m, z, [[hi[0] * 0.9, hi[1] - 0.03, 1], [hi[0] + 0.03, hi[1] - 0.012], [hi[0] + 0.03, hi[1] + 0.014], [hi[0] * 0.8, hi[1] + 0.04, 1]], 8, iron);
      // A scroll in the bend.
      const curl = Array.from({ length: 7 }, (_, i) => { const a = -0.5 + i * 0.86; const r = 0.115 - i * 0.013; return [R * 0.72 + r * Math.cos(a), cy + 0.03 + r * Math.sin(a)]; });
      tube(m, on([[0.03, hi[1] + 0.02], [R * 0.5, cy - 0.12], ...curl]), 0.012, 3, (p) => iron(p, 0.92));
    }
  } else {
    const top = hi[1];
    // The head of the post: a collar, a turned block and a finial over it.
    if (level < 2) turnedAt(m, z, near ? [[hi[0] * 0.9, top - 0.03, 1], [hi[0] + 0.036, top], [hi[0] + 0.036, top + 0.022], [hi[0] * 0.95, top + 0.05], [hi[0] * 0.86, tall - 0.2, 1], [hi[0] + 0.02, tall - 0.18], [hi[0] + 0.02, tall - 0.155], [0.03, tall - 0.12, 1], [0.052, tall - 0.075], [0.03, tall - 0.03], [0.003, tall]] : [[hi[0] * 0.9, top - 0.02], [hi[0] + 0.02, top + 0.02], [hi[0] * 0.85, tall - 0.17], [0.05, tall - 0.08], [0.003, tall]], near ? 7 : 5, iron);
    else squared(m, z, [[hi[0] * 0.82, tall - 0.15], [0.01, tall]], iron);
    const y0 = tall - 0.29;
    const neck = near ? [[0.03, y0], [far * 0.22, y0 + 0.09], [far * 0.48, y0 + 0.17], [far * 0.74, y0 + 0.175], [far * 0.93, y0 + 0.11], [far, tip - 0.02]] : level === 1 ? [[0.02, y0], [far * 0.5, y0 + 0.17], [far, tip - 0.03]] : [[0, y0 + 0.1], [far, tip - 0.03]];
    tube(m, on(neck), near ? [0.038, 0.034, 0.031, 0.028, 0.024, 0.018] : 0.032, near ? 6 : 3, (p) => iron(p));
    if (near) {
      const curl = Array.from({ length: 7 }, (_, i) => { const a = 2.5 - i * 0.86; const r = 0.088 - i * 0.01; return [far * 0.42 + r * Math.cos(a), y0 + 0.03 + r * Math.sin(a)]; });
      tube(m, on([[0.05, top + 0.05], [far * 0.12, y0 - 0.12], ...curl]), 0.012, 3, (p) => iron(p, 0.92));
    }
  }
  headLantern(m, g.lantern, g.lamp, g.wide, iron, hex(look.glass), level);
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}

/**
 * A slim street lantern: its post, a ladder's bar, the lantern on top in a cradle of four curved arms. Settings as the street lamp's (`plinth`, `foot`, `far`, `shaft`, `flutes`,
 * `bands`, `lamp`, `wide`), and `bar` [its height, half its length].
 */
export function topLanternMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const iron = paintedIron(seed, look);
  const near = level === 0;
  const [lo, hi] = g.shaft;
  const [drop, foot] = g.lamp;
  footing(m, 0, g, iron, level, foot + 0.01);
  if (level < 2) shaft(m, 0, lo, hi, near ? g.flutes : 3, iron);
  if (near) for (const y of g.bands) { const r = lo[0] + ((hi[0] - lo[0]) * (y - lo[1])) / (hi[1] - lo[1]); turnedAt(m, 0, [[r * 0.9, y - 0.02, 1], [r + 0.016, y - 0.011], [r + 0.016, y + 0.011], [r * 0.9, y + 0.02, 1]], 8, iron); }
  if (level < 2) {
    turnedAt(m, 0, near ? [[hi[0] * 0.9, hi[1] - 0.03, 1], [hi[0] + 0.026, hi[1] - 0.012], [hi[0] + 0.026, hi[1] + 0.01], [hi[0] * 0.75, hi[1] + 0.04], [0.028, drop + 0.03]] : [[hi[0] + 0.02, hi[1]], [0.03, drop + 0.02]], near ? 8 : 5, iron);
    const [y, half] = g.bar;
    along(m, [1, 0, 0], () => tube(m, [[-half, y, 0], [half, y, 0]], 0.011, near ? 5 : 3, (p) => iron(p), { caps: near }));
    if (near) for (const s of [-1, 1]) tube(m, [[s * (half - 0.022), y, 0], [s * (half - 0.011), y, 0], [s * half, y, 0]], [0.008, 0.021, 0.006], 5, (p) => iron(p, 1.1), { caps: true });
  }
  // The cradle: from the post's head out under the tray's corners.
  if (near) for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
    const w = g.wide[0] + 0.004;
    const P = [[0.022, hi[1] + 0.012], [w * 0.75, hi[1] + 0.03], [w, foot - 0.03], [w, foot + 0.012]].map(([r, y]) => [x * r, y, z * r]);
    tube(m, P, [0.013, 0.012, 0.01, 0.008], 3, (p) => iron(p, 0.95), { up: norm([x, 0, -z]) });
  }
  headLantern(m, 0, g.lamp, g.wide, iron, hex(look.glass), level);
  return Object.assign(fill(apart(m, layerStep(size, level)), size), { boxes: g.boxes });
}
