// A far planet (kit-prop type `planet`, docs/CONTENT_PIPELINE.md, "Kit props"): scenery for a map in space, stood well past its
// boundary. Drawn here from numbers: no picture, no real planet's map, no text.
//
// Only the side that looks at the map is there (+Z; the piece's yaw turns it), since nobody gets round it. The light on it is
// part of its colours: a lit limb, a soft edge into a dark side. So every normal points straight up: the map's own light
// then brightens or dims it evenly, wherever the map's sun stands. The thin air past its edge fades into a night sky's
// near black, so the piece is for the dark skies (space, night).

import { noise3 } from '../env/noise.mjs';
import { Mesh, bare, clamp01, hex, mix3, scale3 } from './geom.mjs';

const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** `rings` from the middle to the limb, `seg` round it, `air` the thin air's width as a share of the radius, `light` where its sun stands. */
export function planetMesh(seed, size, g, look) {
  const m = new Mesh();
  const [R, seg, rings] = [size[1] / 2 / (1 + g.air), g.seg, g.rings];
  const L = Math.hypot(...g.light);
  const sun = g.light.map((v) => v / L);
  const n = noise3(seed);
  const wisps = noise3(seed + 7);
  const [sea, deep, land, cloud, rim, dark, sky] = ['sea', 'deep', 'land', 'cloud', 'rim', 'dark', 'sky'].map((k) => hex(look[k]));
  // (About 0 to 1, its middle at a half.)
  const fbm = (f, p, k) => 0.5 + 0.55 * (f(p[0] * k, p[1] * k, p[2] * k) + 0.45 * f(p[0] * k * 2.1, p[1] * k * 2.1, p[2] * k * 2.1) + 0.12 * f(p[0] * k * 4.3, p[1] * k * 4.3, p[2] * k * 4.3));
  const day = (d) => smooth(-0.1, 0.62, d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2]);
  const colour = (d) => {
    let c = mix3(deep, sea, smooth(0.2, 0.8, fbm(n, [d[1], d[2], d[0]], 1.3)));
    c = mix3(c, land, 0.6 * smooth(0.6, 0.78, fbm(n, d, 1.5)));
    // Clouds in long thin bands, bent by a broader swirl.
    const bend = 0.4 * n(d[0] * 1.4 + 5, d[1] * 1.4, d[2] * 1.4);
    c = mix3(c, cloud, 0.78 * smooth(0.54, 0.76, fbm(wisps, [d[0] * 0.6, (d[1] + bend) * 2.2, d[2] * 0.6], 1.9)));
    // The air is thickest toward the limb: a broad pale veil, and a thin bright line at the very edge.
    c = mix3(c, rim, 0.6 * (1 - d[2]) ** 2.4);
    c = mix3(c, [1, 1, 1], 0.8 * smooth(0.24, 0.03, d[2]));
    return mix3(dark, c, day(d));
  };
  const up = [0, 1, 0];
  const at = (r, z, s) => { const a = (s / seg) * Math.PI * 2; return [Math.cos(a) * r, size[1] / 2 + Math.sin(a) * r, z]; };
  bare(m, () => {
    const rows = [];
    for (let i = 0; i <= rings; i++) {
      // Even steps of angle: seen from the front they crowd toward the limb, where the light changes fastest.
      const t = (i / rings) * (Math.PI / 2);
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const p = at(Math.sin(t) * R, Math.cos(t) * R - size[2] / 2, s);
        row.push(m.vertex(p, up, [0, 0], colour([p[0] / R, (p[1] - size[1] / 2) / R, Math.cos(t)])));
      }
      rows.push(row);
    }
    // The thin air past the limb: bright at the edge on the lit side, gone at its outer end.
    for (const [k, glow] of [[0.12, 0.85], [0.35, 0.36], [0.65, 0.1], [1, 0]]) {
      const row = [];
      for (let s = 0; s <= seg; s++) {
        const a = (s / seg) * Math.PI * 2;
        row.push(m.vertex(at(R * (1 + g.air * k), -size[2] / 2, s), up, [0, 0], mix3(sky, scale3(rim, 1), glow * day([Math.cos(a), Math.sin(a), 0]))));
      }
      rows.push(row);
    }
    for (let i = 0; i + 1 < rows.length; i++) {
      for (let s = 0; s < seg; s++) {
        const [a, b, c, d] = [rows[i][s], rows[i + 1][s], rows[i + 1][s + 1], rows[i][s + 1]];
        if (i === 0) m.tri(a, b, c);
        else m.quad(a, b, c, d);
      }
    }
  });
  return m;
}
