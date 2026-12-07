// The thin coloured lines along the seams of a character's arms and hands (owner, 2026-12-06: "thin blue lines on the
// back of the hand" in first person; docs/CHARACTERS.md, "Seam lines on the arms").
//
// A Meshy colour map is a patchwork of thousands of charts packed edge to edge with no gutter between them, and the
// build's simplifier (meshy-mesh.mjs, seamAwareSimplify) straightens each chart's ragged border: a triangle along it
// then covers a sliver of the chart next door (Cai's blue jeans beside his hand's skin), drawn as a thin line of the
// wrong colour on the body. Third person rarely shows it; first person puts the forearms and hands a few centimetres
// from the eye.
//
// For every triangle with a corner on the forearms, hands or fingers (first person draws it): where it covers texels
// another chart also covers (Meshy's charts never overlap; the straightened border made it), its corners on the chart's
// border move in toward the chart, a quarter texel at a time and at most 4 from where they were built, while that frees
// any. Then the next chart's paint left along its chart border (within BAND texels of it, and SPILL past it: filtering
// and the smaller mip levels blend that in; far from the triangle's own colour and much like a texel outside the chart
// a few texels off) is painted over with the triangle's own nearest texel, only where no other chart draws it and only
// on a plain triangle (PLAIN), and the colour map is encoded again in its own format (the body's KTX2 as built, the
// forearms file's JPEG). Deeper in, a chart's own pattern (spots, stripes) is never touched, and
// only true overlaps move corners (a moved corner shifts the paint across a seam, which shows on a pattern). The mesh,
// the skin and the grips stay as they are; the lock and the grip fit's model hash follow the file. Each look's body
// and its own first-person forearms (`<id>_fparms`).
//
//   node tools/content/arm-seams.mjs                 report every character (nothing written)
//   ONLY=<ids> node tools/content/arm-seams.mjs      just those
//   WRITE=1 ...                                      write the characters with at least MIN_TEXELS (default 4) freed or painted
//   NOLOCK=1 ...                                     not saving the lock (runs side by side); then REHASH=1 brings it to the files
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { buildSpec, readManifests } from './character-manifests.mjs';
import { encodeKtx2, readPicture } from './ktx2.mjs';
import { writeLock } from './lockfile.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(ROOT, 'packages/client/public/characters');
const LOCK = join(ROOT, 'content/meshy.lock.json');
const FIT = join(ROOT, 'content/grip-fit.json');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);

/** The joints whose skin first person draws closest: forearms, hands, fingers and thumbs. */
const ARM = /^(lowerarm|hand|index|middle|ring|pinky|thumb)(_0\d)?_[lr]$/;
/** How far (texels) a border corner moves in one step, and at most. */
export const STEP = 0.25;
export const MOST = 4;
export const SLIVER = 0.4;
/** A texel this far (RGB distance) from its triangle's own colour... */
export const FAR = 70;
/** ...and within NEAR of a texel outside the chart within REACH texels, is the chart next door's paint. */
export const NEAR = 40;
export const REACH = 3;
/** A painted texel takes the colour of its triangle's own nearest texel within this many texels, else the triangle's colour. */
export const PAINT_REACH = 6;
/** Texels this close past a triangle's edge (texels) count as its own: filtering blends them in where it is drawn. */
export const MARGIN = 1;
/** Painted this far past its edge (texels no chart draws): the smaller mip levels blend them in too. */
export const SPILL = 2;
/**
 * Only texels this close to the triangle's chart border (texels) are looked at: the lines are the chart next door's
 * paint along that border; anything deeper is the chart's own pattern (a cheetah's spots, a duck's stripes).
 */
export const BAND = 1.5;
/** A triangle whose texels stray further than this from its own colour (RGB) is a pattern and is not painted. */
export const PLAIN = 28;

/**
 * Pull the arms' chart borders out of the charts next door (`uv` flat 0..1, changed in place; `size` the colour map's
 * px; `idx` triangles; `arm(v)` whether a vertex is on the arms; `data` the map's RGBA texels, optional). Charts are the triangles joined by shared vertices
 * (a texture seam splits a vertex). A Meshy atlas's charts don't overlap; where an arm triangle now covers texels
 * another chart covers, its corners on the chart's border (on an edge only one triangle has) move in toward the
 * chart, STEP texels at a time, at most MOST, until it covers none; what that leaves of the next chart's paint along
 * the border (BAND) that no other chart draws is painted over (in `data`). Returns the corners moved, the texels freed
 * and the texels painted.
 */
export function mendSeams(size, uv, idx, arm, data = null) {
  const nv = uv.length / 2;
  const parent = new Int32Array(nv).map((_, i) => i);
  const root = (v) => {
    while (parent[v] !== v) v = parent[v] = parent[parent[v]];
    return v;
  };
  for (let t = 0; t < idx.length; t += 3) {
    const a = root(idx[t]);
    for (let k = 1; k < 3; k++) {
      const b = root(idx[t + k]);
      if (a !== b) parent[b] = a;
    }
  }
  const chartOf = (t) => root(idx[t]);
  // The border: edges one triangle has (a chart's edge).
  const uses = new Map();
  for (let t = 0; t < idx.length; t += 3)
    for (let k = 0; k < 3; k++) {
      const [a, b] = [idx[t + k], idx[t + ((k + 1) % 3)]];
      const key = a < b ? a * nv + b : b * nv + a;
      uses.set(key, (uses.get(key) ?? 0) + 1);
    }
  /**
   * The texels a triangle covers (their centres inside it), or within `margin` texels of it: a texel just past its edge
   * is still blended in where it is drawn (filtered between texels and in the smaller mip levels).
   */
  const isBorder = (a, b) => uses.get(a < b ? a * nv + b : b * nv + a) === 1;
  const texels = (t, visit, margin = 0, band = Infinity) => {
    const p = [0, 1, 2].map((k) => [uv[idx[t + k] * 2] * size, uv[idx[t + k] * 2 + 1] * size]);
    const area = (p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1]);
    // (Nothing for a degenerate one, or one spread over a big share of the map: a broken stand-in's, never an arm's.)
    if (Math.abs(area) < 1e-12 || Math.abs(area) / 2 > Math.max(4096, (size * size) / 64)) return;
    const x0 = Math.max(0, Math.floor(Math.min(p[0][0], p[1][0], p[2][0]) - margin));
    const x1 = Math.min(size - 1, Math.ceil(Math.max(p[0][0], p[1][0], p[2][0]) + margin));
    const y0 = Math.max(0, Math.floor(Math.min(p[0][1], p[1][1], p[2][1]) - margin));
    const y1 = Math.min(size - 1, Math.ceil(Math.max(p[0][1], p[1][1], p[2][1]) + margin));
    const sign = Math.sign(area);
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const [px, py] = [x + 0.5, y + 0.5];
        let inside = true;
        let near = band === Infinity;
        for (let k = 0; k < 3 && inside; k++) {
          const [a, b] = [p[(k + 1) % 3], p[(k + 2) % 3]];
          // (The texel centre's distance inside this edge, in texels.)
          const d = (sign * ((b[0] - a[0]) * (py - a[1]) - (px - a[0]) * (b[1] - a[1]))) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);
          if (d < -(margin || 1e-6)) inside = false;
          else if (!near && d <= band && isBorder(idx[t + ((k + 1) % 3)], idx[t + ((k + 2) % 3)])) near = true;
        }
        if (inside && near) visit(y * size + x);
      }
  };
  // Which charts cover each texel: the first, and any more (few texels).
  const first = new Int32Array(size * size).fill(-1);
  const more = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    const c = chartOf(t);
    texels(t, (i) => {
      if (first[i] === -1 || first[i] === c) first[i] = c;
      else (more.get(i) ?? more.set(i, new Set()).get(i)).add(c);
    });
  }
  const other = (i, c) => (first[i] !== -1 && first[i] !== c) || [...(more.get(i) ?? [])].some((x) => x !== c);
  const dist = (i, r, g, b) => Math.hypot(data[i * 4] - r, data[i * 4 + 1] - g, data[i * 4 + 2] - b);
  /**
   * A texel an arm triangle shouldn't cover: one another chart covers, or one of another colour (FAR from the
   * triangle's own) much like a texel outside its chart within REACH (the chart next door's paint past the border).
   */
  const bad = (i, c, own) => {
    if (other(i, c)) return true;
    if (!data || !own || dist(i, ...own) < FAR) return false;
    const away = dist(i, ...own);
    const [x, y] = [i % size, Math.floor(i / size)];
    for (let dy = -REACH; dy <= REACH; dy++)
      for (let dx = -REACH; dx <= REACH; dx++) {
        const [qx, qy] = [x + dx, y + dy];
        if (qx < 0 || qy < 0 || qx >= size || qy >= size) continue;
        const q = qy * size + qx;
        if (first[q] === c && !more.has(q)) continue;
        const d = dist(i, data[q * 4], data[q * 4 + 1], data[q * 4 + 2]);
        if (d < NEAR && d < away * 0.35) return true;
      }
    return false;
  };
  /** A triangle's own colour: the median of its texels (null without a map). */
  const ownColour = new Map();
  const colourOf = (t) => {
    if (!data) return null;
    if (ownColour.has(t)) return ownColour.get(t);
    const ch = [[], [], []];
    texels(t, (i) => {
      for (let k = 0; k < 3; k++) ch[k].push(data[i * 4 + k]);
    });
    const med = ch[0].length ? ch.map((v) => v.sort((a, b) => a - b)[v.length >> 1]) : null;
    ownColour.set(t, med);
    return med;
  };
  /**
   * How far a triangle's texels stray from its own colour (RGB, the root mean square), away from its chart border
   * (deeper than BAND: the next chart's paint along the border left out); all of them for a thin one.
   */
  const spread = (t) => {
    const own = colourOf(t);
    if (!own) return 0;
    const edge = new Set();
    texels(t, (i) => edge.add(i), 0, BAND);
    const deep = [];
    const all = [];
    texels(t, (i) => {
      all.push(i);
      if (!edge.has(i)) deep.push(i);
    });
    const use = deep.length >= 8 ? deep : all;
    let sum = 0;
    for (const i of use) sum += dist(i, ...own) ** 2;
    return use.length ? Math.sqrt(sum / use.length) : 0;
  };
  /** The texels of a triangle another chart also covers (what moving its corners can free: a straightened border's overlap). */
  const overlap = (t, c) => {
    let n = 0;
    texels(t, (i) => {
      if (other(i, c)) n++;
    });
    return n;
  };
  /** Overlapping its neighbour along a sliver only (a chart drawn twice over, a mirrored hand, is left alone). */
  const overlapSliver = (t, c) => {
    let [n, all] = [0, 0];
    texels(t, (i) => {
      all++;
      if (other(i, c)) n++;
    });
    return n > 0 && n < all * SLIVER;
  };
  /** The next chart's paint along a sliver of a triangle's chart border (under SLIVER of its texels). */
  const sliver = (t, c) => {
    const own = colourOf(t);
    let [n, all] = [0, 0];
    texels(t, () => all++);
    texels(
      t,
      (i) => {
        if (bad(i, c, own)) n++;
      },
      MARGIN,
      BAND,
    );
    return n > 0 && n < all * SLIVER;
  };
  const onBorder = new Uint8Array(nv);
  for (const [key, n] of uses) if (n === 1) (onBorder[Math.floor(key / nv)] = 1), (onBorder[key % nv] = 1);
  const trisOf = new Map();
  for (let t = 0; t < idx.length; t += 3) for (let k = 0; k < 3; k++) (trisOf.get(idx[t + k]) ?? trisOf.set(idx[t + k], []).get(idx[t + k])).push(t);
  let moved = 0;
  let freed = 0;
  const origin = new Map();
  for (let t = 0; t < idx.length; t += 3) {
    if (!(arm(idx[t]) || arm(idx[t + 1]) || arm(idx[t + 2]))) continue;
    const c = chartOf(t);
    if (!overlapSliver(t, c)) continue;
    const was = overlap(t, c);
    // Each border corner of it, in toward the middle of the triangles round it, a step at a time while that helps.
    for (let k = 0; k < 3; k++) {
      const v = idx[t + k];
      if (!onBorder[v]) continue;
      const round = trisOf.get(v);
      const mid = [0, 0];
      let n = 0;
      for (const r of round)
        for (let j = 0; j < 3; j++)
          if (idx[r + j] !== v) (mid[0] += uv[idx[r + j] * 2]), (mid[1] += uv[idx[r + j] * 2 + 1]), n++;
      if (!n) continue;
      const dir = [mid[0] / n - uv[v * 2], mid[1] / n - uv[v * 2 + 1]];
      const len = Math.hypot(dir[0], dir[1]) * size;
      if (len < 1e-6) continue;
      const step = [(dir[0] / len) * STEP, (dir[1] / len) * STEP];
      const total = () => round.reduce((s, r) => s + overlap(r, c), 0);
      const start = [uv[v * 2], uv[v * 2 + 1]];
      let best = total();
      let at = 0;
      // (At most MOST from where the corner was built, however many of its triangles move it.)
      const home = origin.get(v) ?? origin.set(v, start).get(v);
      for (let s = 1; s * STEP <= Math.min(MOST, len * 0.5) && best > 0; s++) {
        uv[v * 2] = start[0] + step[0] * s;
        uv[v * 2 + 1] = start[1] + step[1] * s;
        if (Math.hypot(uv[v * 2] - home[0], uv[v * 2 + 1] - home[1]) * size > MOST + 1e-9) break;
        const now = total();
        if (now < best) (best = now), (at = s);
      }
      uv[v * 2] = start[0] + step[0] * at;
      uv[v * 2 + 1] = start[1] + step[1] * at;
      if (at) moved++;
    }
    freed += was - overlap(t, c);
  }
  // What moving the corners can't reach (a notch in the chart's border under a long straightened edge: Cai's forearm):
  // a texel of the chart next door's paint that no other chart draws is painted over with the nearest of the
  // triangle's own texels (or its own colour), so no other part of the body changes.
  let painted = 0;
  if (data)
    for (let t = 0; t < idx.length; t += 3) {
      if (!(arm(idx[t]) || arm(idx[t + 1]) || arm(idx[t + 2]))) continue;
      const c = chartOf(t);
      if (!sliver(t, c)) continue;
      const own = colourOf(t);
      // (Only on a plain surface: on a pattern, spots or stripes, the next chart's paint is lost in it, and paint
      // taken from the nearest texel would break the pattern.)
      if (spread(t) > PLAIN) continue;
      const good = [];
      const fix = [];
      texels(t, (i) => !bad(i, c, own) && good.push(i));
      texels(t, (i) => bad(i, c, own) && !other(i, c) && fix.push(i), SPILL, BAND);
      const ownTexels = new Set(good);
      for (const i of fix) {
        const [x, y] = [i % size, Math.floor(i / size)];
        let near = null;
        let best = Infinity;
        // (Its own texels round it, nearest first in reading order.)
        for (let qy = Math.max(0, y - PAINT_REACH); qy <= Math.min(size - 1, y + PAINT_REACH); qy++)
          for (let qx = Math.max(0, x - PAINT_REACH); qx <= Math.min(size - 1, x + PAINT_REACH); qx++) {
            const q = qy * size + qx;
            if (!ownTexels.has(q)) continue;
            const d = Math.hypot(qx - x, qy - y);
            if (d < best) (best = d), (near = q);
          }
        const rgb = near !== null && best <= PAINT_REACH ? [data[near * 4], data[near * 4 + 1], data[near * 4 + 2]] : own;
        data[i * 4] = rgb[0];
        data[i * 4 + 1] = rgb[1];
        data[i * 4 + 2] = rgb[2];
        painted++;
      }
    }
  return { moved, freed, painted };
}

/** The arms' vertices of a primitive (most of their weight on ARM joints). */
function armVertices(prim, names) {
  const J = prim.getAttribute('JOINTS_0');
  const W = prim.getAttribute('WEIGHTS_0');
  if (!J || !W) return () => false;
  const on = new Uint8Array(J.getCount());
  const j = [];
  const w = [];
  for (let v = 0; v < on.length; v++) {
    J.getElement(v, j);
    W.getElement(v, w);
    let s = 0;
    for (let k = 0; k < 4; k++) if (ARM.test(names[j[k]] ?? '')) s += w[k];
    on[v] = s >= 0.5 ? 1 : 0;
  }
  return (v) => on[v] === 1;
}

/** The lock's hashes and sizes (and the grip fit's model hashes) brought to the character files as they are. */
function rehash() {
  const lock = JSON.parse(readFileSync(LOCK, 'utf8'));
  const fit = existsSync(FIT) ? JSON.parse(readFileSync(FIT, 'utf8')) : null;
  let n = 0;
  for (const entry of lock.files) {
    if (!/^meshy/.test(entry.role ?? '')) continue;
    const path = join(DIR, `${entry.id}.glb`);
    if (!existsSync(path)) continue;
    const glb = readFileSync(path);
    const sha = createHash('sha256').update(glb).digest('hex').slice(0, 16);
    if (sha === entry.sha256) continue;
    const f = fit?.characters?.[entry.id];
    if (f && f.hash === entry.sha256) f.hash = sha;
    Object.assign(entry, { sha256: sha, bytes: glb.byteLength });
    n++;
  }
  writeLock(LOCK, lock);
  if (fit) writeFileSync(FIT, `${JSON.stringify(fit, null, 1)}\n`);
  console.log(`${n} lock entries brought to their files`);
}

async function main() {
  if (process.env.REHASH === '1') return rehash();
  const only = process.env.ONLY?.split(',').filter(Boolean);
  const write = process.env.WRITE === '1';
  const minTexels = Number(process.env.MIN_TEXELS ?? 4);
  const specs = readManifests({ ready: true }).map(buildSpec);
  const lock = JSON.parse(readFileSync(LOCK, 'utf8'));
  const fit = existsSync(FIT) ? JSON.parse(readFileSync(FIT, 'utf8')) : null;
  let changed = 0;
  // Each character's body and, where it has them, its own first-person forearms (`<id>_fparms`, worn with First person:
  // Arms only).
  const ids = specs.filter((c) => !only || only.includes(c.id)).flatMap((c) => [c.id, `${c.id}_fparms`]);
  for (const id of ids) {
    const c = { id };
    const path = join(DIR, `${c.id}.glb`);
    const entry = lock.files.find((f) => f.id === c.id);
    if (!entry || !existsSync(path)) continue;
    const doc = await io.read(path);
    const tex = doc.getRoot().listMaterials().map((m) => m.getBaseColorTexture()).find(Boolean);
    const skin = doc.getRoot().listSkins()[0];
    const size = tex?.getSize()?.[0];
    if (!tex || !skin || !size) continue;
    const names = skin.listJoints().map((n) => n.getName());
    const { data } = await sharp(readPicture(tex)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    let moved = 0;
    let freed = 0;
    let painted = 0;
    for (const mesh of doc.getRoot().listMeshes())
      for (const prim of mesh.listPrimitives()) {
        const acc = prim.getAttribute('TEXCOORD_0');
        const idx = prim.getIndices()?.getArray();
        if (!acc || !idx || prim.getMaterial()?.getBaseColorTexture() !== tex) continue;
        // Normalized integers (KHR_mesh_quantization) or floats: worked in 0..1, written back the same way.
        const raw = acc.getArray();
        const scale = acc.getNormalized() ? (raw instanceof Uint16Array ? 65535 : raw instanceof Uint8Array ? 255 : 1) : 1;
        const uv = Float64Array.from(raw, (x) => x / scale);
        const r = mendSeams(size, uv, idx, armVertices(prim, names), data);
        moved += r.moved;
        freed += r.freed;
        painted += r.painted;
        if (r.moved) for (let i = 0; i < raw.length; i++) raw[i] = scale === 1 ? uv[i] : Math.round(uv[i] * scale);
        acc.setArray(raw);
      }
    console.log(`${c.id.padEnd(28)} ${String(freed).padStart(5)} texels of other charts freed from the arms (${moved} corners moved), ${painted} painted`);
    if (!write || freed + painted < minTexels) continue;
    // The colour map again, with the painted texels (KTX2 as built: tools/content/ktx2.mjs).
    if (painted) {
      const png = await sharp(Buffer.from(data.buffer, data.byteOffset, data.byteLength), { raw: { width: size, height: size, channels: 4 } }).png().toBuffer();
      // (In the map's own format: the body's KTX2, a first-person forearms file's JPEG.)
      if (tex.getMimeType() === 'image/ktx2') tex.setImage(await encodeKtx2(png, { kind: 'colour' }));
      else if (tex.getMimeType() === 'image/jpeg') tex.setImage(await sharp(png).jpeg({ quality: 92, mozjpeg: true }).toBuffer());
      else tex.setImage(await sharp(png).png().toBuffer()).setMimeType('image/png');
    }
    const glb = await io.writeBinary(doc);
    writeFileSync(path, glb);
    const old = entry.sha256;
    Object.assign(entry, { sha256: createHash('sha256').update(glb).digest('hex').slice(0, 16), bytes: glb.byteLength });
    // The grip fit was measured on this mesh and skeleton, unchanged (only texture coordinates move): it follows the file.
    const f = fit?.characters?.[c.id];
    if (f && f.hash === old) f.hash = entry.sha256;
    changed++;
    // (Saved as each file is written: a run stopped part way leaves the lock true to the files. NOLOCK=1: not saved,
    // for runs side by side on separate ONLY lists; REHASH=1 afterwards brings the lock to the files.)
    if (process.env.NOLOCK === '1') continue;
    writeLock(LOCK, lock);
    if (fit) writeFileSync(FIT, `${JSON.stringify(fit, null, 1)}\n`);
  }
  console.log(`${changed} characters written`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
