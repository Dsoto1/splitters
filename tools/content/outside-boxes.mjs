// outside-boxes.mjs: how much of what a kit piece draws lies outside its collision boxes. Reads only. From the repository's root:
//   node tools/content/outside-boxes.mjs train,depot            every piece of these types (content/kitprops/<type>.json)
//   node tools/content/outside-boxes.mjs train tram,tank_wagon  these pieces, with where the parts lie: area (m²), lowest and highest corner
//
// Why: a shot counts only on drawn faces inside a piece's boxes (packages/shared/src/sim/propShotShapes.ts). A box drawn 2 cm inside a wall, or boxes set
// inside a round body, let every shot through there. So the boxes hold what is drawn: a round body gets nested boxes that hold its circle, not boxes within it
// (a tank 6 m across: nine of them, 25 cm of air at the worst corner). What may stay outside is what a round may pass: wires, rods, rungs, small fittings.
// The check that holds it: tools/content/test/outsideBoxes.test.mjs.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { KINDS } from './kitprops.mjs';

/** Faces up to this far outside a box still count as held (m); the game's own margin is of that order. */
const NEAR = 0.003;

const familyLists = new Map();
const familiesOf = (type) => {
  if (!familyLists.has(type)) familyLists.set(type, JSON.parse(readFileSync(new URL(`../../content/kitprops/${type}.json`, import.meta.url), 'utf8')).props);
  return familyLists.get(type);
};

/** A family's nearest model and its own boxes, or null when it has none of its own (its whole size, which holds everything, or no collision). */
export function pieceWithBoxes(p) {
  if (p.collide === 'none' || p.generator.kind === 'set' || !KINDS[p.generator.kind]) return null;
  const v = p.variants[0];
  const mesh = KINDS[p.generator.kind](v.seed, p.size, { ...p.generator, ...(v.set ?? {}) }, v.look, 0);
  return mesh.boxes?.length ? mesh : null;
}

/** Points spread evenly over a mesh's faces, one for each `step` m² or part of it: `see(point, area it stands for)`. */
function sample(m, step, see) {
  for (let i = 0; i < m.I.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map((k) => { const a = m.I[i + k] * 3; return [m.P[a], m.P[a + 1], m.P[a + 2]]; });
    const u = q.map((c, k) => c - p[k]);
    const w = r.map((c, k) => c - p[k]);
    const area = Math.hypot(u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]) / 2;
    const n = Math.max(1, Math.min(200, Math.ceil(area / step)));
    for (let s = 0; s < n; s++) {
      let a = (0.33 + s * 0.7548776662) % 1;
      let b = (0.33 + s * 0.569840291) % 1;
      if (a + b > 1) [a, b] = [1 - a, 1 - b];
      see(p.map((c, k) => c + u[k] * a + w[k] * b), area / n);
    }
  }
}

/** Where a point lies against a box, seen in the box's own axes (a seventh number turns it about its own middle: tools/content/kitprops.mjs). */
function against(b, q) {
  if (!b[6]) return q;
  const [cx, cz, c, s] = [(b[0] + b[3]) / 2, (b[2] + b[5]) / 2, Math.cos(b[6]), Math.sin(b[6])];
  const [x, z] = [q[0] - cx, q[2] - cz];
  return [cx + x * c - z * s, q[1], cz + x * s + z * c];
}
const held = (boxes, q) => boxes.some((b) => against(b, q).every((c, k) => c >= b[k] - NEAR && c <= b[k + 3] + NEAR));

/** The share (0 to 1) of a piece's drawn surface that none of its boxes holds. */
export function outsideShare(mesh, step = 0.02) {
  let [all, out] = [0, 0];
  sample(mesh, step, (q, area) => { all += area; if (!held(mesh.boxes, q)) out += area; });
  return out / all;
}

/** Where it lies: neighbouring parts together, the largest first ({ area, lo, hi }). */
export function outsideParts(mesh, step = 0.004, cell = 0.12) {
  const cells = new Map();
  sample(mesh, step, (q, area) => {
    if (held(mesh.boxes, q)) return;
    const key = q.map((c) => Math.floor(c / cell)).join();
    const o = cells.get(key) ?? { area: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
    o.area += area;
    q.forEach((c, k) => { o.lo[k] = Math.min(o.lo[k], c); o.hi[k] = Math.max(o.hi[k], c); });
    cells.set(key, o);
  });
  const parts = [];
  const seen = new Set();
  for (const first of cells.keys()) {
    if (seen.has(first)) continue;
    seen.add(first);
    const part = { area: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] };
    for (const next = [first]; next.length; ) {
      const key = next.pop();
      const o = cells.get(key);
      part.area += o.area;
      for (let k = 0; k < 3; k++) { part.lo[k] = Math.min(part.lo[k], o.lo[k]); part.hi[k] = Math.max(part.hi[k], o.hi[k]); }
      const at = key.split(',').map(Number);
      for (let i = 0; i < 27; i++) {
        const q = [at[0] + (i % 3) - 1, at[1] + (Math.floor(i / 3) % 3) - 1, at[2] + Math.floor(i / 9) - 1].join();
        if (cells.has(q) && !seen.has(q)) { seen.add(q); next.push(q); }
      }
    }
    parts.push(part);
  }
  return parts.sort((a, b) => b.area - a.area);
}

export { familiesOf };

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [types, only] = process.argv.slice(2);
  if (!types) { console.error('which types? node tools/content/outside-boxes.mjs <type,…> [piece,…]'); process.exit(1); }
  for (const p of types.split(',').flatMap(familiesOf)) {
    const name = p.id.split('.')[2];
    if (only && !only.split(',').includes(name)) continue;
    const mesh = pieceWithBoxes(p);
    if (!mesh) { if (only) console.log(`${p.id}: no boxes of its own`); continue; }
    console.log(`${p.id}: ${mesh.boxes.length} boxes, ${(100 * outsideShare(mesh, 0.004)).toFixed(1)} % of what is drawn lies outside them`);
    if (only) for (const o of outsideParts(mesh).slice(0, 14)) if (o.area > 0.05) console.log(`    ${o.area.toFixed(2)} m²  ${o.lo.map((c) => c.toFixed(2)).join(' ')}  to  ${o.hi.map((c) => c.toFixed(2)).join(' ')}`);
  }
}
