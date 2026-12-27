// Street lamps (kit-prop type `lamp`, docs/CONTENT_PIPELINE.md, "Kit props"; CAMPUS-LAMPS, 2026-12-27): a cast-iron post with a
// lantern hung from a swan neck, the same with one on either side, and a slim post with its lantern on top. Drawn here from
// numbers: no picture, no maker's mark, no text.
//
// Their glass shines from dusk to dawn. It is no second material (a piece of ours is one mesh in one material, so that its
// lighter levels and its batches work): the family says `panes` (the light's colour), the glass's corners carry how much of it
// they show in the first texture coordinate (0: iron, 1: the brightest glass), and the game turns that one colour up at dusk and
// down at dawn (packages/client/src/content/lampPanes.ts). By day the glass is only its own pale colour. A light on the ground
// is the map's own light entity beside the lantern, as with the lamps before.

import { cross, norm, sub } from '../env/mesh.mjs';
import { noise3 } from '../env/noise.mjs';
import { Mesh, clamp01, groundShade, hex, lathe, mix3, quadN, scale3 } from './geom.mjs';
import { fill, tube } from './vessel.mjs';

/** Cast iron under its paint: a little paler where hands and weather have been, darker at the foot. */
function paintedIron(seed, look) {
  const n = noise3(seed + 3);
  const [iron, worn] = [hex(look.iron), hex(look.worn)];
  return (p, k = 1) => scale3(mix3(iron, worn, clamp01(0.12 + 0.55 * n(p[0] * 6, p[1] * 4.3, p[2] * 6))), k * groundShade(p[1], 0.45, 0.72));
}

/** A turned part (`lathe`) standing at `z`; every second side a shade darker (`flutes`: the shaft's grooves). */
function turned(m, z, profile, seg, colour, flutes = false) {
  const t = new Mesh();
  lathe(t, profile, seg, (p) => colour([p[0], p[1], p[2] + z], flutes && Math.round((Math.atan2(p[2], p[0]) / (2 * Math.PI)) * seg + seg) % 2 ? 0.62 : 1));
  for (let i = 2; i < t.P.length; i += 3) t.P[i] += z;
  m.append(t);
}

/** A four-sided part round (0, z): `rows` [[half its width, height], …] from its foot up, each strip facing outward (a ledge up or down). */
function squared(m, z, rows, colour) {
  const ring = ([h, y]) => [[-h, y, z - h], [h, y, z - h], [h, y, z + h], [-h, y, z + h]];
  const sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  for (let r = 0; r + 1 < rows.length; r++) {
    const [A, B] = [ring(rows[r]), ring(rows[r + 1])];
    const [out, up] = [rows[r + 1][1] - rows[r][1], rows[r][0] - rows[r + 1][0]];
    sides.forEach(([x, d], k) => quadN(m, A[k], A[(k + 1) % 4], B[(k + 1) % 4], B[k], [x * out, up, d * out], (p) => colour(p)));
  }
}

/** One pane, its corners in order round it: brightest in its middle where the light stands behind it (`near`), else one even tone. */
function pane(m, q, out, glass, near) {
  const turn = cross(sub(q[1], q[0]), sub(q[3], q[0]));
  const c = turn[0] * out[0] + turn[1] * out[1] + turn[2] * out[2] < 0 ? [...q].reverse() : q;
  const n = norm(cross(sub(c[1], c[0]), sub(c[3], c[0])));
  const at = (p, u, k) => m.vertex(p, n, [u, 0.5], scale3(glass, k));
  if (!near) {
    const i = c.map((p) => at(p, 0.7, 0.95));
    m.quad(i[0], i[1], i[2], i[3]);
    return;
  }
  const mid = at([0, 1, 2].map((j) => (c[0][j] + c[1][j] + c[2][j] + c[3][j]) / 4), 1, 1.06);
  const i = c.map((p) => at(p, 0.45, 0.86));
  for (let k = 0; k < 4; k++) m.tri(mid, i[k], i[(k + 1) % 4]);
}

/**
 * The lantern round (0, z): a tray with a drop under it, four panes between corner bars, wider at the top, eaves, a hipped roof,
 * a vent and a finial. `h`: its heights [the drop, the tray, the glass's top, the roof's top, the finial's tip]; `w`: half its
 * width at the glass's foot, at its head, at the eaves.
 */
function lantern(m, z, h, w, iron, glass, level) {
  const [drop, foot, head, roof, tip] = h;
  const [w0, w1, eaves] = w;
  const vent = eaves * 0.3;
  const under = (p) => iron(p, 0.7);
  if (level < 2) squared(m, z, [[0.012, drop], [w0 + 0.016, foot - 0.022], [w0 + 0.016, foot], [w0 - 0.03, foot]], iron);
  // (Under the eaves the soffit, seen from the street.)
  squared(m, z, [[level < 2 ? w1 - 0.03 : w0, head], [eaves, head]], under);
  squared(m, z, level < 2 ? [[eaves, head], [eaves, head + 0.022], [vent, roof], [vent * 0.92, roof + (tip - roof) * 0.4], [0.006, tip]] : [[eaves, head], [0.02, tip]], (p) => iron(p, 1.12));
  const inset = level === 0 ? 0.008 : 0;
  const ring = (y, s) => [[-s, y, z - s], [s, y, z - s], [s, y, z + s], [-s, y, z + s]];
  const [lo, hi] = [ring(foot, w0), ring(head, w1)];
  const [LO, HI] = [ring(foot, w0 - inset), ring(head, w1 - inset)];
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4;
    const out = [lo[k][0] + lo[j][0], 0, lo[k][2] + lo[j][2] - 2 * z];
    pane(m, [LO[k], LO[j], HI[j], HI[k]], out, glass, level === 0);
    if (level > 0) continue;
    // The corner bars: a strip on either side of every corner, standing before the glass.
    const along = (p, q, by) => { const d = norm(sub(q, p)); return [p[0] + d[0] * by, p[1], p[2] + d[2] * by]; };
    const bw = 0.017;
    quadN(m, lo[k], along(lo[k], lo[j], bw), along(hi[k], hi[j], bw), hi[k], out, (p) => iron(p));
    quadN(m, lo[j], along(lo[j], lo[k], bw), along(hi[j], hi[k], bw), hi[j], out, (p) => iron(p));
  }
}

/** The post at `z` from its square plinth up to a ball and spike: `g.tall` its height, `g.half` half its plinth's width, `g.thick` the shaft's radius. */
function post(m, z, g, iron, level) {
  const { half, thick, tall, shaft } = g;
  if (level === 2) return squared(m, z, [[half, 0], [half * 0.58, half * 0.62], [half * 0.4, g.pedestal], [thick * 0.86, g.pedestal], [thick * 0.72, tall]], iron);
  squared(m, z, [[half, 0], [half, half * 0.36], [half * 0.66, half * 0.62], [half * 0.36, half * 0.62]], iron);
  const [a, b] = [half * 0.62, g.pedestal];
  turned(m, z, [[half * 0.56, a], [half * 0.43, b - 0.12], [half * 0.54, b - 0.05], [thick * 1.15, b + 0.04]], level === 0 ? 8 : 6, iron);
  turned(m, z, [[thick, b + 0.04], [thick * 0.76, shaft]], level === 0 ? 12 : 6, iron, level === 0);
}

/**
 * The lamp post with hanging lanterns. Settings `g`: `at` where the post stands (z), `lanterns` where they hang (z, one or two),
 * `half`, `thick`, `pedestal`, `shaft` (heights), `lamp` [the five heights of the lantern], `wide` [its three half widths], `boxes`.
 * `look`: `iron`, `worn`, `glass` (the panes by day).
 */
export function lampPostMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const iron = paintedIron(seed, look);
  const glass = hex(look.glass);
  const tall = size[1];
  post(m, g.at, { ...g, tall: level === 2 ? tall - 0.1 : tall }, iron, level);
  const top = g.shaft;
  if (level < 2) turned(m, g.at, [[g.thick * 0.76, top], [g.thick * 1.35, top + 0.03], [g.thick * 0.78, top + 0.1], [g.thick * 0.7, tall - 0.27], [g.thick * 1.25, tall - 0.2], [g.thick * 0.9, tall - 0.11], [0.004, tall]].filter((_, i) => level === 0 || i !== 2), level === 0 ? 6 : 4, iron);
  for (const z of g.lanterns) {
    const s = Math.sign(z - g.at);
    const tip = g.lamp[4];
    // The swan neck: out of the post, up and over, down to the lantern's ring.
    const neck = [[g.at + s * 0.02, top + 0.2], [g.at + s * 0.1, tall - 0.16], [g.at + (z - g.at) * 0.45, tall - 0.045], [z - s * 0.07, tall - 0.07], [z, tip - 0.01]];
    if (level === 0) {
      tube(m, neck.map(([q, y]) => [0, y, q]), [0.024, 0.022, 0.02, 0.019, 0.014], 5, (p) => iron(p));
      // A bracket under it, bent the other way.
      tube(m, [[0, top + 0.02, g.at + s * 0.03], [0, tall - 0.34, g.at + (z - g.at) * 0.24], [0, tall - 0.06, g.at + (z - g.at) * 0.42]], [0.013, 0.011, 0.009], 3, (p) => iron(p, 0.9));
    } else tube(m, (level === 1 ? [neck[0], neck[2], neck[4]] : [[g.at, tall - 0.12], neck[4]]).map(([q, y]) => [0, y, q]), level === 1 ? 0.022 : 0.026, 3, (p) => iron(p));
    lantern(m, z, g.lamp, g.wide, iron, glass, level);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** The street lantern: a slim post, a ladder's bar under the head, the lantern on top. Settings as the lamp post's, `bar` the height of the ladder's bar. */
export function lanternPostMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const iron = paintedIron(seed, look);
  const [drop, foot] = g.lamp;
  post(m, 0, { ...g, tall: foot }, iron, level);
  if (level < 2) {
    turned(m, 0, [[g.thick * 0.76, g.shaft], [g.thick * 1.5, g.shaft + 0.03], [g.thick * 0.9, g.shaft + 0.075], [g.wide[0] * 0.9, drop + 0.045]], level === 0 ? 6 : 4, iron);
    tube(m, [[-g.reach, g.bar, 0], [g.reach, g.bar, 0]], 0.011, level === 0 ? 4 : 3, (p) => iron(p), { caps: level === 0 });
  }
  lantern(m, 0, g.lamp, g.wide, iron, hex(look.glass), level);
  return Object.assign(fill(m, size), { boxes: g.boxes });
}
