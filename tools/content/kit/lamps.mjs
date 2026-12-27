// Street lamps (kit-prop type `lamp`, docs/CONTENT_PIPELINE.md, "Kit props"; CAMPUS-LAMPS, 2026-12-27): a cast-iron post with a
// lantern hung from a swan neck, the same with one on either side, and a slim post with its lantern on top. Drawn here from
// numbers: no picture, no maker's mark, no text. Posts and pedestals are as stout as the pieces' they stand in for: a lamp post
// is cover, and a shot strikes what is drawn (tools/content/compare-pieces.mts).
//
// Parts run on into each other by 2 cm and more: the sun's shadow map pulls every face in along its normal, and two that only
// met would let a thin line of light through (docs/coordination/2026-12-27-camp-kit/leaks.mjs).
//
// Their glass shines from dusk to dawn (as does that of the banner lamp and of the globe on the gate pier, kit/grounds.mjs). It is no second material (a piece of ours is one mesh in one material, so that its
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
  return (p, k = 1) => scale3(mix3(iron, worn, clamp01(0.12 + 0.55 * n(p[0] * 6, p[1] * 4.3, p[2] * 6))), k * groundShade(p[1], 0.35, 0.84));
}

/** A turned part (`lathe`) standing at `z`; every second side a shade darker (`flutes`: the shaft's grooves). */
function turned(m, z, profile, seg, colour, flutes = false) {
  const t = new Mesh();
  lathe(t, profile, seg, (p) => colour([p[0], p[1], p[2] + z], flutes && Math.round((Math.atan2(p[2], p[0]) / (2 * Math.PI)) * seg + seg) % 2 ? 0.62 : 1));
  for (let i = 2; i < t.P.length; i += 3) t.P[i] += z;
  m.append(t);
}

/** A part of `seg` flat sides standing at `z`, crisp at every edge: `profile` as `turned`'s. */
function sided(m, z, profile, seg, colour) {
  const at = ([r, y], s) => { const a = ((s + 0.5) / seg) * Math.PI * 2; return [Math.cos(a) * r, y, z + Math.sin(a) * r]; };
  for (let i = 0; i + 1 < profile.length; i++) {
    const [lo, hi] = [profile[i], profile[i + 1]];
    for (let s = 0; s < seg; s++) {
      const a = ((s + 1) / seg) * Math.PI * 2;
      const [out, up] = [hi[1] - lo[1], lo[0] - hi[0]];
      quadN(m, at(lo, s), at(lo, s + 1), at(hi, s + 1), at(hi, s), [Math.cos(a) * out, up, Math.sin(a) * out], (p) => colour(p));
    }
  }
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

/** What `draw` puts on `m` is glass in one even tone: `share` of the night's light at every corner. */
export function shining(m, share, draw) {
  const from = m.vertexCount;
  draw();
  for (let v = from; v < m.vertexCount; v++) [m.UV[v * 2], m.UV[v * 2 + 1]] = [share, 0.5];
}

/** One pane, its corners in order round it: brightest in its middle where the light stands behind it (`near`), else one even tone. */
export function pane(m, q, out, glass, near) {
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
  const shade = (p) => iron(p, 1.12);
  if (level < 2) squared(m, z, [[0.012, drop], [w0 + 0.016, foot - 0.022], [w0 + 0.016, foot], [w0 - 0.03, foot]], iron);
  // (Under the eaves the soffit, seen from the street.)
  squared(m, z, [[level < 2 ? w1 - 0.03 : w0, head], [eaves, head]], under);
  if (level < 2) {
    squared(m, z, [[eaves, head], [eaves, head + 0.022], [vent * 0.8, roof + (roof - head) * 0.05]], shade);
    squared(m, z, [[vent, roof - 0.035], [vent * 0.92, roof + (tip - roof) * 0.4], [0.006, tip]], shade);
  } else squared(m, z, [[eaves, head], [0.02, tip]], shade);
  const inset = level === 0 ? 0.008 : 0;
  const [a, b] = level < 2 ? [foot - 0.02, head + 0.02] : [foot, head];
  const wide = (y) => w0 + ((w1 - w0) * (y - foot)) / (head - foot) - inset;
  const ring = (y, s) => [[-s, y, z - s], [s, y, z - s], [s, y, z + s], [-s, y, z + s]];
  const [lo, hi] = [ring(foot, w0), ring(head, w1)];
  const [LO, HI] = [ring(a, wide(a)), ring(b, wide(b))];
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

/**
 * The post at `z`: a square plinth (`plinth`: half its width, how high its side stands, where its slope ends and half its width
 * there), an eight-sided pedestal and the ring on it, a tapering shaft (fluted near by) and a turned crown, each a list of
 * [radius, height], every one starting inside the one under it. From afar
 * the same outline, four-sided, up to `under` where a lantern stands on it.
 */
function post(m, z, g, iron, level, under = 0) {
  const [half, side, slope, top] = g.plinth;
  if (level === 2) {
    // (A square as wide, seen from all round, as the round part it stands for.)
    const flat = ([r, y]) => [r * 0.79, y];
    const [ped, shaft, crown] = [g.pedestal, g.shaft, g.crown];
    return squared(m, z, [[half, 0], [half, side], flat(ped[0]), flat(ped[1]), flat(shaft[0]), flat(shaft[shaft.length - 1]), ...(under ? [[shaft[shaft.length - 1][0], under]] : [flat(crown[1]), [0.01, crown[crown.length - 1][1]]])], iron);
  }
  squared(m, z, [[half, 0], [half, side], [top, slope], [g.pedestal[0][0] * 0.6, slope]], iron);
  if (level === 0) for (const part of [g.pedestal, g.ring]) sided(m, z, part, 8, iron);
  else turned(m, z, [...g.pedestal, ...g.ring.slice(1)], 6, iron);
  turned(m, z, g.shaft, level === 0 ? 12 : 6, iron, level === 0);
  turned(m, z, g.crown, level === 0 ? 7 : 5, iron);
}

/**
 * The lamp post with hanging lanterns. Settings `g`: `at` where the post stands (z), `lanterns` where they hang (z, one or two),
 * `plinth`, `pedestal`, `ring`, `shaft`, `crown` (`post`), `lamp` [the five heights of the lantern], `wide` [its three half widths],
 * `boxes`. `look`: `iron`, `worn`, `glass` (the panes by day).
 */
export function lampPostMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const iron = paintedIron(seed, look);
  const glass = hex(look.glass);
  const tall = size[1];
  post(m, g.at, g, iron, level);
  for (const z of g.lanterns) {
    const s = Math.sign(z - g.at);
    const far = Math.abs(z - g.at);
    const tip = g.lamp[4];
    // The swan neck: out of the crown, up and over, down to the lantern's ring.
    const neck = [[0.05, tall - 0.36], [far * 0.3, tall - 0.15], [far * 0.6, tall - 0.045], [far * 0.9, tall - 0.06], [far, tip - 0.04]];
    const on = (list) => list.map(([d, y]) => [0, y, g.at + s * d]);
    if (level === 0) {
      tube(m, on(neck), [0.042, 0.038, 0.034, 0.03, 0.022], 5, (p) => iron(p));
      // A bracket under it, bent the other way.
      tube(m, on([[0.05, tall - 0.66], [far * 0.26, tall - 0.42], [far * 0.44, tall - 0.12]]), [0.02, 0.017, 0.013], 3, (p) => iron(p, 0.9));
    } else tube(m, on(level === 1 ? [neck[0], neck[2], neck[4]] : [[0, tall - 0.12], neck[4]]), level === 1 ? 0.034 : 0.036, 3, (p) => iron(p));
    lantern(m, z, g.lamp, g.wide, iron, glass, level);
  }
  return Object.assign(fill(m, size), { boxes: g.boxes });
}

/** The street lantern: a slim post, a ladder's bar under the head, the lantern on top. Settings as the lamp post's, `bar` [the ladder's bar's height, half its length]. */
export function lanternPostMesh(seed, size, g, look, level) {
  const m = new Mesh();
  const iron = paintedIron(seed, look);
  post(m, 0, g, iron, level, g.lamp[1] + 0.01);
  if (level < 2) tube(m, [[-g.bar[1], g.bar[0], 0], [g.bar[1], g.bar[0], 0]], 0.013, level === 0 ? 4 : 3, (p) => iron(p), { caps: level === 0 });
  lantern(m, 0, g.lamp, g.wide, iron, hex(look.glass), level);
  return Object.assign(fill(m, size), { boxes: g.boxes });
}
