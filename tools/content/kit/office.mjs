// An office's furniture in two groups (St. Jasper's, 2026-12; the owner: "make it look good and work"): kit families
// `kit.school.desk_group` (and `kit.school.desk_chair`, the same desk without its visitors' chairs) and
// `kit.school.table_group`, items of the generator `schoolfittings` (kit/campus.mjs). Each is
// one piece because a room of single desks and chairs costs one of a map's props a chair, and because nine chairs keep
// more triangles from afar than a whole room should: here the far levels are drawn for the group.
//
// `desk_group`: a pedestal desk 1.7 m long with a leather inlay, a swivel armchair behind it (at -z, its sitter faces
// +z) and two side chairs before it (at +z, facing the desk). `table_group`: a table 2.4 m long (along x) with three
// chairs pushed in on either long side. On the tops lies what the variant names (`g.things`): a desk's `orders` (lamp,
// telephone, trays, a cap), `charts` (lamp, rolled charts, a cap, an ink stand) or `books`; a table's `papers`, `chart`
// (a chart of islands nobody will find, with markers) or `books`. No writing, no mark, no real place; nothing glows.
//
// Every variant stands in the same places, so a family has one collision: the desk or the table to its top, a chair as
// its seat and its back (a chair pushed in: what is left of it outside the table).
//
// Level 1 keeps the tops, the chairs' outline and the largest things; level 2 keeps the tops, the seats and the backs.

import { rng } from '../env/rng.mjs';
import { Mesh, bar, box, cyl, hex, lathe, pad, quadN, scale3, triN } from './geom.mjs';
import { woodTone } from './crate.mjs';

/** How high a desk's and a table's top lies (m). */
const TOP = 0.78;
const DESK = [0.85, 0.43];
const LONG = [1.05, 0.475];
/** How far a chair's top rail stands out past its posts (m): their ends in one plane would shimmer. */
const RAIL = 0.004;
/** Where a pushed-in chair's back ends, from the table's middle line (m), and where the three stand along it. */
const TUCKED = 0.805;
const THREE = [-0.66, 0, 0.66];

/** `sub`, turned by `yaw` about y and moved, added to `m`. */
function put(m, sub, x, y, z, yaw = 0) {
  const [c, s] = [Math.cos(yaw), Math.sin(yaw)];
  const o = m.vertexCount;
  for (let i = 0; i < sub.P.length; i += 3) {
    const [px, py, pz, nx, ny, nz] = [sub.P[i], sub.P[i + 1], sub.P[i + 2], sub.N[i], sub.N[i + 1], sub.N[i + 2]];
    m.vertex([px * c + pz * s + x, py + y, -px * s + pz * c + z], [nx * c + nz * s, ny, -nx * s + nz * c], [0, 0], [sub.C[i], sub.C[i + 1], sub.C[i + 2]]);
  }
  for (const i of sub.I) m.I.push(i + o);
}

/** A side chair facing +z, its seat's middle over the origin; `tucked`: its front stands under a table. */
function sideChair(wood, seat, level, tucked = false) {
  const m = new Mesh();
  const [w, d] = [0.205, 0.2];
  const back = scale3(wood, 1.05);
  if (level >= 2) {
    box(m, [-w, tucked ? 0.3 : 0.44, -d - 0.02], [w, 0.95, -d + 0.02], back, tucked ? ['ny', 'pz'] : ['ny', 'px', 'nx']);
    if (!tucked) box(m, [-w, 0.36, -d + 0.02], [w, 0.48, d], seat, ['ny', 'nz']);
    return m;
  }
  if (level === 1) {
    box(m, [-w, 0.4, -d + 0.02], [w, 0.48, d], seat, ['ny', 'nz']);
    box(m, [-w - RAIL, 0.66, -d - 0.03], [w + RAIL, 0.95, -d], back, ['ny']);
    for (const s of [-1, 1]) {
      bar(m, [s * (w - 0.017), 0, -d], [s * (w - 0.017), 0.7, -d - 0.012], 0.034, wood);
      if (!tucked) bar(m, [s * (w - 0.02), 0, d - 0.02], [s * (w - 0.02), 0.4, d - 0.02], 0.034, wood);
    }
    return m;
  }
  // Two posts from the floor to the top rail, leaning back; two slats between them; the seat's frame and its cushion.
  for (const s of [-1, 1]) {
    bar(m, [s * (w - 0.017), 0, -d + 0.01], [s * (w - 0.017), 0.93, -d - 0.03], 0.034, wood);
    bar(m, [s * (w - 0.02), 0, d - 0.02], [s * (w - 0.02), 0.41, d - 0.02], 0.034, wood);
  }
  box(m, [-w - RAIL, 0.88, -d - 0.046], [w + RAIL, 0.955, -d - 0.014], back);
  for (const y of [0.62, 0.75]) box(m, [-w + 0.034, y, -d - 0.032], [w - 0.034, y + 0.05, -d - 0.012], back, ['px', 'nx']);
  box(m, [-w, 0.4, -d + 0.012], [w, 0.45, d], wood, ['ny', 'py']);
  pad(m, [-w + 0.005, 0.45, -d + 0.02], [w - 0.005, 0.485, d - 0.005], 0.02, seat);
  return m;
}

/** The desk's armchair on its turning foot, facing +z, its seat's middle over the origin. */
function armchair(wood, leather, level) {
  const m = new Mesh();
  const [w, d] = [0.25, 0.23];
  if (level >= 2) {
    box(m, [-w, 0.38, -d + 0.03], [w, 0.5, d], leather, ['ny', 'nz']);
    box(m, [-w, 0.5, -d - 0.05], [w, 1.08, -d + 0.03], leather, ['ny', 'px', 'nx']);
    return m;
  }
  const dark = scale3(wood, 0.85);
  // Four feet, a post, the seat, the padded back on its bracket, two arms on their posts.
  if (level === 0) for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) bar(m, [0, 0.1, 0], [x * 0.2, 0.03, z * 0.2], 0.045, dark, { ends: true });
  else for (const s of [-1, 1]) bar(m, [-0.2, 0.05, -0.2 * s], [0.2, 0.05, 0.2 * s], 0.045, dark);
  if (level === 0) cyl(m, 1, 0, 0, 0.08, 0.42, 0.032, 6, hex('#2b2c2e'));
  else bar(m, [0, 0.05, 0], [0, 0.42, 0], 0.05, hex('#2b2c2e'));
  box(m, [-w, 0.41, -d], [w, 0.455, d], dark, level === 0 ? ['py'] : ['py', 'ny']);
  pad(m, [-w + 0.01, 0.455, -d + 0.01], [w - 0.01, 0.51, d - 0.01], 0.03, leather);
  box(m, [-w + 0.02, 0.6, -d - 0.05], [w - 0.02, 1.08, -d + 0.02], leather);
  if (level === 0) {
    box(m, [-w, 1.04, -d - 0.06], [w, 1.1, -d + 0.03], dark, ['ny']);
    for (const s of [-1, 1]) bar(m, [s * 0.16, 0.43, -d + 0.01], [s * 0.16, 0.66, -d - 0.03], 0.035, dark);
  }
  for (const s of [-1, 1]) {
    box(m, [s * (w + 0.01) - 0.025, 0.66, -d], [s * (w + 0.01) + 0.025, 0.695, d - 0.08], dark, level === 0 ? [] : ['ny']);
    if (level === 0) bar(m, [s * (w + 0.005), 0.43, d - 0.13], [s * (w + 0.005), 0.66, d - 0.13], 0.032, dark);
  }
  return m;
}

/** A sheet lying at (x, z), `w` by `d`, turned by `a`, `y` above the top. */
function sheet(m, x, z, w, d, a, y, colour) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const at = (u, v) => [x + u * c + v * s, y, z - u * s + v * c];
  quadN(m, at(-w / 2, -d / 2), at(w / 2, -d / 2), at(w / 2, d / 2), at(-w / 2, d / 2), [0, 1, 0], colour);
}

/** A desk lamp with a long shade along x, unlit: its foot at (x, z). */
function lamp(m, x, z, shade, metal, level) {
  if (level >= 2) return;
  const y = TOP;
  if (level === 1) {
    box(m, [x - 0.15, y + 0.3, z - 0.07], [x + 0.15, y + 0.39, z + 0.07], shade, ['ny']);
    return;
  }
  cyl(m, 1, z, x, y, y + 0.022, 0.085, 8, metal, { caps: '1' });
  bar(m, [x, y + 0.02, z], [x, y + 0.36, z], 0.018, metal);
  // The shade: half a tube, seen from inside too.
  const pts = [0, 1, 2, 3, 4].map((i) => {
    const a = (i / 4) * Math.PI;
    return [Math.cos(a) * 0.075, y + 0.3 + Math.sin(a) * 0.09];
  });
  for (let i = 0; i < 4; i++) {
    const [[z0, y0], [z1, y1]] = [pts[i], pts[i + 1]];
    const n = [0, y0 + y1 - 2 * (y + 0.3), z0 + z1];
    const [a, b, c, d] = [[x - 0.15, y0, z + z0], [x + 0.15, y0, z + z0], [x + 0.15, y1, z + z1], [x - 0.15, y1, z + z1]];
    quadN(m, a, b, c, d, n, shade);
    quadN(m, a, b, c, d, [0, -n[1], -n[2]], hex('#e3dfcf'));
  }
  for (const s of [-1, 1]) quadN(m, [x + s * 0.15, pts[0][1], z + pts[0][0]], [x + s * 0.15, pts[1][1], z + pts[1][0]], [x + s * 0.15, pts[3][1], z + pts[3][0]], [x + s * 0.15, pts[4][1], z + pts[4][0]], [s, 0, 0], scale3(shade, 0.85));
}

/** A telephone with its receiver on it, its dial toward `a`. */
function telephone(m, x, z, a, level) {
  if (level >= 1) return;
  const black = hex('#1d1e20');
  const t = new Mesh();
  pad(t, [-0.11, 0, -0.09], [0.11, 0.09, 0.09], 0.035, black);
  // The dial leans on the front.
  quadN(t, [-0.05, 0.03, 0.085], [0.05, 0.03, 0.085], [0.05, 0.082, 0.064], [-0.05, 0.082, 0.064], [0, 0.5, 1], hex('#c9c6b8'));
  box(t, [-0.12, 0.105, -0.022], [0.12, 0.135, 0.022], scale3(black, 1.5));
  for (const s of [-1, 1]) box(t, [s * 0.1 - 0.028, 0.08, -0.03], [s * 0.1 + 0.028, 0.115, 0.03], black, ['ny', 'py']);
  put(m, t, x, TOP, z, a);
}

/** An officer's peaked cap lying on the top, its peak toward `a`; no badge. */
function cap(m, x, z, a, cloth, level) {
  if (level >= 1) return;
  const t = new Mesh();
  const band = scale3(cloth, 0.55);
  lathe(t, [[0.095, 0], [0.098, 0.05], [0.142, 0.088], [0.12, 0.108], [0.001, 0.112]], 8, (p, n, row) => (row === 0 ? band : cloth), { hard: [1] });
  const [r0, r1] = [0.094, 0.15];
  const ring = [-0.9, -0.3, 0.3, 0.9];
  for (let i = 0; i < 3; i++) {
    const [p, q] = [ring[i], ring[i + 1]];
    quadN(t, [Math.sin(p) * r0, 0.03, Math.cos(p) * r0], [Math.sin(q) * r0, 0.03, Math.cos(q) * r0], [Math.sin(q) * r1, 0.008, Math.cos(q) * r1], [Math.sin(p) * r1, 0.008, Math.cos(p) * r1], [0, 1, 0.4], hex('#17181a'));
  }
  put(m, t, x, TOP, z, a);
}

/** Books lying on one another at (x, z), the lowest first: [width, depth, thickness, colour, turn]. */
function stack(m, x, z, books, level) {
  let y = TOP;
  if (level === 1) {
    const h = books.reduce((s, b) => s + b[2], 0);
    box(m, [x - books[0][0] / 2, y, z - books[0][1] / 2], [x + books[0][0] / 2, y + h, z + books[0][1] / 2], hex(books[0][3]), ['ny']);
    return;
  }
  if (level >= 2) return;
  for (const [w, d, t, c, a] of books) {
    const b = new Mesh();
    // The covers' colour, the pages on three sides.
    box(b, [-w / 2, 0, -d / 2], [w / 2, t, d / 2], hex(c), ['ny', 'px', 'pz']);
    quadN(b, [w / 2, 0, -d / 2], [w / 2, 0, d / 2], [w / 2, t, d / 2], [w / 2, t, -d / 2], [1, 0, 0], hex('#d9d0b8'));
    quadN(b, [-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, t, d / 2], [-w / 2, t, d / 2], [0, 0, 1], hex('#d9d0b8'));
    put(m, b, x, y, z, a);
    y += t;
  }
}

/** An open book at (x, z), turned by `a`: two leaves rising to the fold, a few grey lines. */
function openBook(m, x, z, a, level) {
  if (level >= 1) return;
  const t = new Mesh();
  const [w, d] = [0.17, 0.12];
  for (const s of [-1, 1]) {
    quadN(t, [0, 0.03, -d], [s * w, 0.008, -d], [s * w, 0.008, d], [0, 0.03, d], [s * 0.1, 1, 0], hex(s > 0 ? '#ece5d1' : '#e6dec8'));
    for (const v of [-0.06, 0, 0.06]) quadN(t, [s * 0.03, 0.0295, v - 0.008], [s * (w - 0.03), 0.0145, v - 0.008], [s * (w - 0.03), 0.0145, v + 0.008], [s * 0.03, 0.0295, v + 0.008], [s * 0.1, 1, 0], hex('#b9b09a'));
  }
  put(m, t, x, TOP, z, a);
}

const PAPER = hex('#e9e4d4');
const INK = hex('#a9a797');

/** A written sheet: the paper and two blocks of grey lines on it. */
function written(m, x, z, a, y = TOP + 0.003) {
  sheet(m, x, z, 0.21, 0.297, a, y, PAPER);
  const [c, s] = [Math.cos(a), Math.sin(a)];
  for (const [v, h] of [[-0.06, 0.1], [0.07, 0.08]]) sheet(m, x + v * s, z + v * c, 0.15, h, a, y + 0.0015, INK);
}

/** What lies on the desk. */
function deskThings(m, what, look, level) {
  const metal = hex(look.metal ?? '#b08d4a');
  const shade = hex(look.shade ?? '#2f5a3c');
  if (level < 2) sheet(m, 0, -0.17, 0.62, 0.42, 0, TOP + 0.004, scale3(hex(look.inlay ?? '#2f4a36'), 0.6));
  if (level === 0) written(m, -0.02, -0.17, 0.08, TOP + 0.006);
  if (level === 1) sheet(m, -0.02, -0.17, 0.21, 0.297, 0.08, TOP + 0.007, PAPER);
  lamp(m, -0.58, 0.08, shade, metal, level);
  if (what === 'orders') {
    telephone(m, 0.62, -0.18, 2.7, level);
    // Two trays over one another on four pins, papers in both.
    const tray = hex('#4a4038');
    for (const y of [0, 0.085]) {
      box(m, [0.46, TOP + y, 0.1], [0.76, TOP + y + (level ? 0.05 : 0.018), 0.34], tray, level ? ['ny'] : []);
      if (!level) sheet(m, 0.61, 0.22, 0.27, 0.21, 0.03 - y, TOP + y + 0.03, PAPER);
      if (level) break;
    }
    cap(m, 0.08, 0.24, 0.5, hex(look.cap ?? '#2f3a2c'), level);
  } else if (what === 'charts') {
    const paper = hex('#dccfae');
    if (level === 0) {
      for (const [z, y, r, t] of [[0.1, 0.028, 0.028, 0], [0.165, 0.026, 0.026, 0.01], [0.13, 0.072, 0.025, -0.02]]) cyl(m, 0, TOP + y, z + t, 0.22, 0.8, r, 5, paper, { caps: '01' });
      box(m, [0.5, TOP, -0.24], [0.7, TOP + 0.03, -0.14], scale3(hex(look.wood), 0.8), ['ny']);
      cyl(m, 1, -0.19, 0.56, TOP + 0.03, TOP + 0.075, 0.022, 6, hex('#20242c'), { caps: '1' });
      bar(m, [0.63, TOP + 0.03, -0.19], [0.69, TOP + 0.2, -0.17], 0.012, metal);
    } else if (level === 1) box(m, [0.22, TOP, 0.07], [0.8, TOP + 0.08, 0.19], paper, ['ny']);
    cap(m, -0.12, 0.26, -0.4, hex(look.cap ?? '#2c3350'), level);
  } else {
    stack(m, 0.6, 0.12, [[0.3, 0.22, 0.05, '#5a2420', 0.05], [0.27, 0.2, 0.045, '#2c4f6b', -0.12], [0.24, 0.18, 0.035, '#6b6547', 0.2]], level);
    stack(m, 0.2, 0.27, [[0.25, 0.18, 0.04, '#24543a', -0.1], [0.23, 0.17, 0.05, '#7a5a30', 0.12]], level);
    openBook(m, 0.55, -0.2, 0.25, level);
  }
}

/** What lies on the long table. */
function tableThings(m, what, look, level) {
  const wood = hex(look.wood);
  if (what === 'papers') {
    // A sheet at every place, some with a pencil; a jug and two glasses, a ledger.
    if (level === 0) {
      THREE.forEach((x, i) => {
        written(m, x + 0.02, -0.28, 0.06 - i * 0.07);
        written(m, x - 0.03, 0.28, Math.PI + 0.09 * (i - 1));
        if (i !== 1) bar(m, [x + 0.15, TOP + 0.006, -0.36], [x + 0.19, TOP + 0.006, -0.2], 0.01, hex('#b8862f'));
      });
      const jug = new Mesh();
      lathe(jug, [[0.05, 0], [0.066, 0.05], [0.06, 0.12], [0.034, 0.18], [0.044, 0.22]], 7, () => hex('#a9bcc0'));
      put(m, jug, 0.36, TOP, 0.02);
      for (const [x, z] of [[0.5, 0.06], [0.47, -0.06]]) cyl(m, 1, z, x, TOP, TOP + 0.1, 0.028, 6, hex('#c3d0d2'), { caps: '1' });
    } else if (level === 1) for (const x of THREE) for (const s of [-1, 1]) sheet(m, x, s * 0.28, 0.21, 0.297, 0, TOP + 0.006, PAPER);
    stack(m, -0.38, 0.0, [[0.34, 0.24, 0.045, '#4b2a2a', 0.1]], level);
  } else if (what === 'chart') {
    if (level >= 2) return;
    // One large chart: sea, two islands with their hills, a border; its ends rolled.
    const y = TOP + 0.004;
    const sea = hex('#9fb3b0');
    const land = hex('#c9b684');
    sheet(m, 0, 0, 1.76, 0.8, 0, y, hex('#e0d6ba'));
    sheet(m, 0, 0, 1.66, 0.72, 0, y + 0.002, sea);
    const isle = (pts, h, c) => {
      const [cx, cz] = pts.reduce(([a, b], p) => [a + p[0] / pts.length, b + p[1] / pts.length], [0, 0]);
      for (let i = 0; i < pts.length; i++) {
        const [p, q] = [pts[i], pts[(i + 1) % pts.length]];
        triN(m, [cx, h, cz], [p[0], h, p[1]], [q[0], h, q[1]], [0, 1, 0], c);
      }
    };
    const west = [[-0.72, -0.1], [-0.5, -0.27], [-0.16, -0.2], [-0.05, 0.02], [-0.22, 0.22], [-0.56, 0.18]];
    const east = [[0.2, -0.24], [0.52, -0.3], [0.7, -0.08], [0.58, 0.16], [0.3, 0.1]];
    isle(west, y + 0.004, land);
    isle(east, y + 0.004, land);
    if (level === 0) {
      isle(west.map(([x, z]) => [-0.36 + (x + 0.36) * 0.45, -0.02 + (z + 0.02) * 0.45]), y + 0.006, hex('#a3895a'));
      isle(east.map(([x, z]) => [0.46 + (x - 0.46) * 0.42, -0.08 + (z + 0.08) * 0.42]), y + 0.006, hex('#a3895a'));
      for (const s of [-1, 1]) cyl(m, 2, s * 0.89, TOP + 0.022, -0.4, 0.4, 0.022, 5, hex('#d2c6a4'), { caps: '01' });
      // Markers of the two sides, a rule, dividers.
      for (const [x, z, c] of [[-0.5, -0.05, '#2f6fa8'], [-0.2, -0.1, '#2f6fa8'], [0.36, -0.12, '#c2562a'], [0.55, -0.02, '#c2562a']]) box(m, [x - 0.024, y, z - 0.012], [x + 0.024, y + 0.03, z + 0.012], hex(c), ['ny']);
      box(m, [-0.1, y + 0.006, 0.26], [0.5, y + 0.014, 0.3], hex('#c9a878'), ['ny']);
      const brass = hex('#b08d4a');
      bar(m, [0.06, y + 0.012, 0.06], [0.16, y + 0.016, -0.12], 0.012, brass);
      bar(m, [0.22, y + 0.012, 0.05], [0.16, y + 0.016, -0.12], 0.012, brass);
    }
  } else {
    stack(m, -0.8, 0.02, [[0.32, 0.24, 0.05, '#2c4f6b', 0.08], [0.3, 0.22, 0.045, '#7a5a30', -0.1], [0.27, 0.2, 0.05, '#5a2420', 0.15], [0.23, 0.17, 0.035, '#24543a', -0.2]], level);
    stack(m, 0.08, 0.05, [[0.3, 0.22, 0.05, '#6b6547', -0.06], [0.27, 0.2, 0.045, '#5a2420', 0.16]], level);
    stack(m, 0.83, -0.05, [[0.3, 0.23, 0.045, '#24543a', 0.1], [0.28, 0.2, 0.05, '#3b3a42', -0.08], [0.24, 0.18, 0.04, '#8c6a2c', 0.22]], level);
    openBook(m, -0.42, -0.26, 0.1, level);
    openBook(m, 0.45, 0.27, Math.PI - 0.12, level);
    if (level === 0) {
      written(m, 0.62, -0.28, -0.15);
      written(m, -0.55, 0.28, Math.PI + 0.1);
      cyl(m, 1, -0.16, 0.34, TOP, TOP + 0.05, 0.026, 6, scale3(wood, 0.6), { caps: '1' });
    }
  }
}

/** The solid boxes of a chair standing free at (x, z), its back toward `dir` along z. */
const chairBoxes = (x, z, dir, w, d, seat, back, top) => {
  const lo = (a, b) => [x - w, 0, Math.min(a, b), x + w, 0, Math.max(a, b)];
  const [b0, b1] = [z + dir * (d + back), z + dir * (d - 0.05)];
  const [p, q] = [lo(b0, b1), lo(b1, z - dir * d)];
  p[4] = top;
  q[4] = seat;
  return [p, q];
};

export function deskGroup(m, seed, g, look, level, solids) {
  // (`desk_chair`: the desk with its own chair alone, for a room where nobody is received.)
  const guests = g.item !== 'desk_chair';
  const r = rng(seed);
  const wood = hex(look.wood);
  const [X, Z] = DESK;
  solids.push([-X, 0, -Z, X, TOP + 0.03, Z], ...chairBoxes(0, -0.73, -1, 0.32, 0.25, 0.72, 0.07, 1.12), ...(guests ? [-0.44, 0.44] : []).flatMap((x) => chairBoxes(x, 0.74, 1, 0.205, 0.2, 0.485, 0.045, 0.95)));
  if (level >= 2) {
    box(m, [-X, TOP - 0.06, -Z], [X, TOP, Z], wood, ['ny']);
    for (const s of [-1, 1]) box(m, [s > 0 ? 0.42 : -0.8, 0, -Z + 0.05], [s > 0 ? 0.8 : -0.42, TOP - 0.06, Z - 0.05], scale3(wood, 0.85), ['ny', 'py', s > 0 ? 'nx' : 'px']);
  } else {
    const tone = (c, k) => (level === 0 ? woodTone(c, r, look, seed + k) : c);
    // The top on two pedestals, its leather inlay, a panel between them on the visitors' side.
    box(m, [-X, TOP - 0.045, -Z], [X, TOP, Z], tone(wood, 1), level === 0 ? [] : ['ny']);
    sheet(m, 0, 0, 1.5, 0.68, 0, TOP + 0.002, hex(look.inlay ?? '#2f4a36'));
    for (const s of [-1, 1]) box(m, [s > 0 ? 0.42 : -0.8, 0, -Z + 0.05], [s > 0 ? 0.8 : -0.42, TOP - 0.045, Z - 0.05], tone(scale3(wood, 0.92), 3 + s), ['ny', 'py']);
    box(m, [-0.42, 0.12, Z - 0.13], [0.42, TOP - 0.045, Z - 0.1], scale3(wood, 0.8), ['ny', 'py', 'px', 'nx']);
    if (level === 0) for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [0.42, 0.8] : [-0.8, -0.42];
      // A raised field on the front and the side, three drawers with their pulls behind.
      quadN(m, [a + 0.05, 0.1, Z - 0.046], [b - 0.05, 0.1, Z - 0.046], [b - 0.05, 0.66, Z - 0.046], [a + 0.05, 0.66, Z - 0.046], [0, 0, 1], scale3(wood, 1.12));
      const x = s * 0.804;
      quadN(m, [x, 0.1, -Z + 0.12], [x, 0.1, Z - 0.12], [x, 0.66, Z - 0.12], [x, 0.66, -Z + 0.12], [s, 0, 0], scale3(wood, 1.12));
      for (const [y0, y1] of [[0.08, 0.32], [0.35, 0.53], [0.56, 0.71]]) {
        const z = -Z + 0.046;
        quadN(m, [a + 0.03, y0, z], [b - 0.03, y0, z], [b - 0.03, y1, z], [a + 0.03, y1, z], [0, 0, -1], scale3(wood, 1.14));
        const cy = (y0 + y1) / 2;
        const cx = (a + b) / 2;
        quadN(m, [cx - 0.06, cy - 0.01, z - 0.006], [cx + 0.06, cy - 0.01, z - 0.006], [cx + 0.06, cy + 0.01, z - 0.006], [cx - 0.06, cy + 0.01, z - 0.006], [0, 0, -1], hex(look.metal ?? '#b08d4a'));
      }
    }
  }
  const chairWood = hex(look.chair ?? look.wood);
  put(m, armchair(chairWood, hex(look.leather ?? '#4a2f22'), level), 0, 0, -0.73, level === 0 ? 0.12 : 0);
  if (guests) {
    const side = sideChair(chairWood, hex(look.seat), level);
    put(m, side, -0.44, 0, 0.74, Math.PI + (level === 0 ? 0.09 : 0));
    put(m, side, 0.44, 0, 0.74, Math.PI - (level === 0 ? 0.06 : 0));
  }
  deskThings(m, g.things, look, level);
}

export function tableGroup(m, seed, g, look, level, solids) {
  const r = rng(seed);
  const wood = hex(look.wood);
  const [X, Z] = LONG;
  solids.push([-X, 0, -Z, X, TOP + 0.03, Z], ...[-1, 1].flatMap((s) => THREE.map((x) => [x - 0.205, 0, s > 0 ? Z : -TUCKED, x + 0.205, 0.955, s > 0 ? TUCKED : -Z])));
  if (level >= 2) {
    box(m, [-X, TOP - 0.08, -Z], [X, TOP, Z], wood, ['ny']);
    box(m, [-X + 0.12, 0, -0.1], [X - 0.12, TOP - 0.08, 0.1], scale3(wood, 0.6), ['ny', 'py']);
  } else {
    const tone = (c, k) => (level === 0 ? woodTone(c, r, look, seed + k) : c);
    if (level === 0) {
      // Four boards and a breadboard at either end; an apron; four square legs with a foot, a stretcher between the ends.
      for (let i = 0; i < 4; i++) box(m, [-X + 0.12, TOP - 0.04, -Z + (2 * Z * i) / 4], [X - 0.12, TOP, -Z + (2 * Z * (i + 1)) / 4], tone(wood, i), ['px', 'nx', ...(i ? ['nz'] : []), ...(i < 3 ? ['pz'] : [])]);
      for (const s of [-1, 1]) box(m, [s > 0 ? X - 0.12 : -X, TOP - 0.04, -Z], [s > 0 ? X : -X + 0.12, TOP, Z], tone(scale3(wood, 0.95), 7 + s));
    } else box(m, [-X, TOP - 0.05, -Z], [X, TOP, Z], wood, ['ny']);
    box(m, [-X + 0.1, TOP - 0.14, -Z + 0.07], [X - 0.1, TOP - 0.04, Z - 0.07], scale3(wood, 0.82), ['ny', 'py']);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const [x, z] = [sx * (X - 0.13), sz * (Z - 0.1)];
      box(m, [x - 0.04, 0, z - 0.04], [x + 0.04, TOP - 0.14, z + 0.04], scale3(wood, 0.9), ['ny', 'py']);
    }
  }
  const chairWood = hex(look.chair ?? look.wood);
  const seat = hex(look.seat);
  const chair = sideChair(chairWood, seat, level, true);
  // The backs end `TUCKED` from the middle; a hand's turn here and there.
  const z = TUCKED - 0.248;
  THREE.forEach((x, i) => {
    put(m, chair, x, 0, -z, level === 0 ? [0.05, -0.04, 0][i] : 0);
    put(m, chair, x, 0, z, Math.PI + (level === 0 ? [0, 0.06, -0.05][i] : 0));
  });
  tableThings(m, g.things, look, level);
}
