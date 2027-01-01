// Builds the placeable props listed in content/props/<pack>.json (read by props-manifest.mjs): each is centred on
// its footprint, stood on y = 0, scaled to its real-world height (or kept at
// the pack's own metric scale), and written as a self-contained GLB (textures
// embedded) to packages/client/public/props. Also writes
// content/props.lock.json (checked by `pnpm content:check`) and
// packages/shared/src/content/props.generated.ts, the sizes and collision
// boxes the simulation, bots and MapMaker use.
//
//   node tools/content/prepare-props.mjs [--downloads <dir>]
//
// Most packs live in assets-src/<pack>/. Packs with a `download` folder in
// content/props/<pack>.json (the Quaternius Modular SciFi MegaKit, and the Kenney
// kits behind the Style Packs) stay out of the repo: their props are rebuilt only when --downloads points at a
// directory holding the extracted download (directly or one level down);
// otherwise (or when that pack's folder is not there) the props already built
// from them are kept as they are.
//
// Packs with `convert: true` (FBX-only packs and one-scene sets: Designersoup's
// cars, the household items, Elbolillo's gas station and metro) are read with
// tools/content/fbx.mjs (or as GLB), one prop per `src`: `file.fbx` or
// `file.fbx#<regex>` to keep only the scene's objects whose name (or a parent's)
// matches. `flatten` packs lose their (third-party photo) textures for a flat
// colour per face (tools/content/flatten.mjs).
//
// Packs with `meshy: true` (Meshy community downloads, CC0 per the owner) are
// Meshy's textured FBX folders, one per prop (the prop's own `download`):
// tools/content/meshy-mesh.mjs cuts each to `triangles` and paints its colour
// map afresh onto new charts (`surface`, default `rebake`; `meshSurface` when `surface` names the prop's surface
// type, as `texture`: the download's own charts kept, a cleaner look for a low, cel-shaded download), dropping what can't
// be seen from outside first where `dropHidden` says so; `stone` turns the
// colour map to weathered stone of that colour (a statue). `paintOut` (the
// guns' colour rules, meshy-mesh.mjs `markings`) paints lettering and logos out
// of the download's colour map first; `bakeSize` is the size of the map the
// rebake paints (px, default 1024) before `textureSize` shrinks it.
//
// `cut` (any prop): boxes [x0, y0, z0, x1, y1, z1] in the prop's space as the
// game draws it (metres, x mirrored like the collision boxes) where the built
// model is cut away, every level of detail included, the triangles crossing a
// box clipped to its faces so the opening has straight edges: the doors of an
// airliner's shell. `collide: "boxes"` takes the prop's collision from its own
// `boxes` (same space), `collide: "model"` from the `collision` boxes a
// code-built GLB carries in its first node's extras (in the GLB's own frame,
// normalised with the model).
//
// `leaveOut` (a prop from a `convert` pack): faces of the download that have no
// place in the game (a real maker's name), by the object they belong to and a
// box in the same space (tools/content/leave-out.mjs). It reaches a prop kept
// as built too.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Logger, NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, mergeDocuments, normals, prune, quantize, simplify, unweld, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { fbxToDocument } from './fbx.mjs';
import { flattenTextures } from './flatten.mjs';
import { buildNatureDocument, cutBelow, normalise, readSoup } from './nature.mjs';
import { MESHY_QUANTIZE, markings, meshyDocument, normalJpeg, paintOut } from './meshy-mesh.mjs';
import { readLock, writeLock } from './lockfile.mjs';
import { applySurfaces, isSurfaced, surfaceRules } from './surfaces.mjs';
import { addBacks } from './backs.mjs';
import { leaveOut } from './leave-out.mjs';
import { applyAtlas, isAtlased } from './prop-atlas.mjs';
import { loadPropManifest } from './props-manifest.mjs';
import { sceneTriangles, trunkBoxes, voxelBudget, voxelCollision } from './voxel-collision.mjs';

await MeshoptSimplifier.ready;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const manifest = loadPropManifest();
const OUT = join(ROOT, 'packages/client/public/props');
const LOCK = join(ROOT, 'content/props.lock.json');
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const arg = process.argv.indexOf('--downloads');
const downloads = arg > 0 ? resolve(process.argv[arg + 1] ?? '') : null;
const oldLock = existsSync(LOCK) ? readLock(LOCK) : { files: [] };
const only = process.env.ONLY?.split(',').filter(Boolean) ?? null;
for (const id of only ?? []) if (!manifest.props.some((p) => p.id === id)) throw new Error(`ONLY: no prop ${id} in content/props/*.json`);

mkdirSync(OUT, { recursive: true });
const lock = { $comment: 'Generated by tools/content/prepare-props.mjs. Do not edit by hand.', files: [] };
const defs = [];
const round = (v) => Math.round(v * 1000) / 1000;
/** Steps and ramps are cut into boxes no taller than this, so players and bots walk up them (PLAYER.maxStepHeight is 0.3 m). */
const STEP_RISE = 0.25;
/** Thinnest collision box: single-sided kit walls are planes. */
const MIN_THICKNESS = 0.2;

/** The folder of an extracted download: directly under the downloads dir or one level down (null: not there, so that pack is kept as built). */
function downloadDir(folder) {
  if (!downloads) return null;
  const direct = join(downloads, folder);
  if (existsSync(direct)) return direct;
  for (const d of readdirSync(downloads, { withFileTypes: true })) {
    if (d.isDirectory() && existsSync(join(downloads, d.name, folder))) return join(downloads, d.name, folder);
  }
  return null;
}

/** Read a .gltf from a download whose images live in a separate folder (and whose buffer names may be off), or a .glb (Kenney kits: textures beside it). */
async function readKitGltf(path, imageDir) {
  if (path.endsWith('.glb')) {
    const doc = await io.read(path);
    doc.setLogger(quiet);
    return doc;
  }
  const json = JSON.parse(readFileSync(path, 'utf8'));
  const dir = dirname(path);
  const resources = {};
  for (const b of json.buffers ?? []) {
    let file = join(dir, decodeURIComponent(b.uri));
    // A few files name their buffer "<name>_001.bin" but ship "<name>.bin".
    if (!existsSync(file)) file = path.replace(/\.gltf$/, '.bin');
    resources[b.uri] = new Uint8Array(readFileSync(file));
  }
  for (const img of json.images ?? []) resources[img.uri] = new Uint8Array(readFileSync(join(imageDir, decodeURIComponent(img.uri))));
  const doc = await io.readJSON({ json, resources });
  doc.setLogger(quiet);
  return doc;
}

const quiet = new Logger(Logger.Verbosity.WARN);

/** Merge several kit pieces (a wall and its top) into the first document, in their shared kit space. */
async function readPieces(files, imageDir) {
  const [first, ...rest] = await Promise.all(files.map((f) => readKitGltf(f, imageDir)));
  for (const other of rest) {
    mergeDocuments(first, other);
    const scene = first.getRoot().listScenes()[0];
    const otherScene = first.getRoot().listScenes().at(-1);
    for (const n of otherScene.listChildren()) {
      otherScene.removeChild(n);
      scene.addChild(n);
    }
    otherScene.dispose();
  }
  // Merging leaves one buffer per source; GLB output needs exactly one.
  const [buffer, ...extra] = first.getRoot().listBuffers();
  for (const acc of first.getRoot().listAccessors()) acc.setBuffer(buffer);
  for (const b of extra) b.dispose();
  return first;
}

/**
 * Make a kit's materials cheap and self-contained: base colour downscaled to a
 * JPEG (PNG where it is cut out), normal map smaller still, metal/roughness
 * maps dropped for flat factors, decals cut out, glass see-through.
 */
async function bakeKitMaterials(doc, o) {
  const cache = new Map();
  const shrink = async (tex, size, alpha) => {
    const key = `${tex.getURI()}|${size}|${alpha}`;
    if (!cache.has(key)) {
      const img = sharp(Buffer.from(tex.getImage())).resize(size, size, { kernel: 'lanczos3' });
      cache.set(key, alpha ? await img.png({ palette: true, quality: 90 }).toBuffer() : await img.removeAlpha().jpeg({ quality: 82, mozjpeg: true }).toBuffer());
    }
    return { data: cache.get(key), mime: alpha ? 'image/png' : 'image/jpeg' };
  };
  for (const mat of doc.getRoot().listMaterials()) {
    const name = mat.getName();
    const decal = /Decal/i.test(name);
    mat.setMetallicRoughnessTexture(null).setOcclusionTexture(null);
    mat.setMetallicFactor(0).setRoughnessFactor(decal ? 0.8 : 0.6);
    for (const ext of mat.listExtensions()) ext.dispose();
    if (decal && mat.getBaseColorTexture()) mat.setAlphaMode('MASK').setAlphaCutoff(0.5);
    if (/Glass/i.test(name)) mat.setBaseColorFactor([0.55, 0.75, 0.85, 0.35]).setAlphaMode('BLEND').setRoughnessFactor(0.1);
    if (/^M_Light/.test(name) && mat.getEmissiveFactor().every((v) => v === 0)) mat.setEmissiveFactor(mat.getBaseColorFactor().slice(0, 3));
    const base = mat.getBaseColorTexture();
    if (base) {
      const r = await shrink(base, decal ? o.decalSize : o.textureSize, decal);
      base.setImage(r.data).setMimeType(r.mime).setURI('');
    }
    const normal = mat.getNormalTexture();
    if (normal && o.normalSize) {
      const r = await shrink(normal, o.normalSize, false);
      normal.setImage(r.data).setMimeType(r.mime).setURI('');
    } else if (normal) mat.setNormalTexture(null);
  }
  // Every texture gets a fresh name so dedup can merge identical images.
  for (const t of doc.getRoot().listTextures()) t.setName('');
}

/** Rotation quaternion of `deg` degrees about +Y (kit pieces face other ways than our props). */
const yawQuat = (deg) => [0, Math.sin((deg * Math.PI) / 360), 0, Math.cos((deg * Math.PI) / 360)];

/** The inverse of an affine glTF matrix (column-major 4 × 4). */
function invertAffine(m) {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]];
  const det = a * (e * i - f * h) - d * (b * i - c * h) + g * (b * f - c * e);
  const r = [(e * i - f * h) / det, (c * h - b * i) / det, (b * f - c * e) / det, (f * g - d * i) / det, (a * i - c * g) / det, (c * d - a * f) / det, (d * h - e * g) / det, (b * g - a * h) / det, (a * e - b * d) / det];
  const t = [m[12], m[13], m[14]];
  const tt = [0, 1, 2].map((k) => -(r[k] * t[0] + r[k + 3] * t[1] + r[k + 6] * t[2]));
  return [r[0], r[1], r[2], 0, r[3], r[4], r[5], 0, r[6], r[7], r[8], 0, tt[0], tt[1], tt[2], 1];
}

const applyMat = (m, [x, y, z]) => [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]];

/**
 * `cut` (see the header): every mesh of the document loses what lies inside the boxes (given in the game's frame,
 * mirrored to the glTF's here). A triangle crossing a box is clipped against its six faces in turn, keeping the parts
 * outside each (convex, fanned back into triangles), every attribute interpolated along the cut edges.
 */
function cutOpenings(doc, boxes) {
  const B = boxes.map(([x0, y0, z0, x1, y1, z1]) => ({ min: [-x1, y0, z0], max: [-x0, y1, z1] }));
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const M = node.getWorldMatrix();
    const inv = invertAffine(M);
    for (const prim of mesh.listPrimitives()) {
      const sem = prim.listSemantics();
      const accs = sem.map((k) => prim.getAttribute(k));
      const size = accs.map((a) => a.getElementSize());
      const n = accs[0].getCount();
      const idx = prim.getIndices()?.getArray() ?? Array.from({ length: n }, (_, i) => i);
      const pi = sem.indexOf('POSITION');
      const ni = sem.indexOf('NORMAL');
      const vert = (i) => {
        const v = accs.map((a) => a.getElement(i, []));
        v[pi] = applyMat(M, v[pi]);
        return v;
      };
      const lerp = (u, v, t) => u.map((arr, k) => arr.map((q, j) => (k === sem.indexOf('TANGENT') && j === 3 ? q : q + (v[k][j] - q) * t)));
      // Clip a convex polygon to one side of the plane axis = value (keep > value when `above`).
      const clip = (poly, axis, value, above) => {
        const out = [];
        for (let i = 0; i < poly.length; i++) {
          const a = poly[i];
          const b = poly[(i + 1) % poly.length];
          const da = (a[pi][axis] - value) * (above ? 1 : -1);
          const db = (b[pi][axis] - value) * (above ? 1 : -1);
          if (da >= 0) out.push(a);
          if (da >= 0 !== db >= 0) out.push(lerp(a, b, da / (da - db)));
        }
        return out.length >= 3 ? out : null;
      };
      let tris = [];
      for (let t = 0; t + 2 < idx.length; t += 3) tris.push([vert(idx[t]), vert(idx[t + 1]), vert(idx[t + 2])]);
      let cut = 0;
      for (const box of B) {
        const next = [];
        for (const tri of tris) {
          const lo = [0, 1, 2].map((k) => Math.min(...tri.map((v) => v[pi][k])));
          const hi = [0, 1, 2].map((k) => Math.max(...tri.map((v) => v[pi][k])));
          if ([0, 1, 2].some((k) => hi[k] <= box.min[k] || lo[k] >= box.max[k])) {
            next.push(tri);
            continue;
          }
          cut++;
          let rest = tri;
          for (const [axis, value, above] of [[0, box.min[0], false], [0, box.max[0], true], [1, box.min[1], false], [1, box.max[1], true], [2, box.min[2], false], [2, box.max[2], true]]) {
            const outside = clip(rest, axis, value, above);
            if (outside) for (let k = 1; k + 1 < outside.length; k++) next.push([outside[0], outside[k], outside[k + 1]]);
            rest = clip(rest, axis, value, !above);
            if (!rest) break;
          }
        }
        tris = next;
      }
      if (!cut) continue;
      const arrays = accs.map((a, k) => new Float32Array(tris.length * 3 * size[k]));
      tris.flat().forEach((v, i) => {
        const local = v.map((x) => x.slice());
        local[pi] = applyMat(inv, v[pi]);
        if (ni >= 0) {
          const l = Math.hypot(...local[ni]) || 1;
          local[ni] = local[ni].map((q) => q / l);
        }
        local.forEach((x, k) => arrays[k].set(x, i * size[k]));
      });
      const buffer = accs[0].getBuffer();
      sem.forEach((k, j) => prim.setAttribute(k, doc.createAccessor().setType(accs[j].getType()).setArray(arrays[j]).setBuffer(buffer)));
      prim.setIndices(null);
      console.log(`  cut ${cut} triangles round ${B.length} openings in ${mesh.getName() || node.getName() || 'mesh'}`);
    }
  }
}

/** Cell size of the `shell` collision grid (metres). */
const SHELL_CELL = 0.4;
/**
 * Cells whose heights differ by more than the step (metres) are never one `shell` box: the finest step that keeps the
 * prop within its box budget (voxelBudget: 48, hero 160), down to any height (Infinity, a box as tall as its
 * tallest cell) for an outline too ragged for its budget (the bucket-wheel excavator).
 */
const SHELL_STEPS = [0.1, 0.25, 0.5, 1, Infinity];

/**
 * Collision that follows the model's footprint (corners, curved walls and
 * railings): the triangles are rasterised onto a grid seen from above, each
 * covered cell becomes a column as tall as the geometry in it, and runs of
 * cells of about the same height (within `step`) are merged into as few boxes as possible. `below` (a prop's `shellTop`,
 * metres) leaves out what is higher than that: a crane's boom passes overhead
 * instead of standing on a wall of columns.
 */
function shellBoxes(size, tris, below = Infinity, step = SHELL_STEPS[0]) {
  const [w, , d] = size;
  const nx = Math.max(1, Math.ceil(w / SHELL_CELL));
  const nz = Math.max(1, Math.ceil(d / SHELL_CELL));
  const top = new Float32Array(nx * nz);
  const cell = (x, z) => [Math.min(nx - 1, Math.max(0, Math.floor((x + w / 2) / SHELL_CELL))), Math.min(nz - 1, Math.max(0, Math.floor((z + d / 2) / SHELL_CELL)))];
  for (const [a, b, c] of tris) {
    const len = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(b[0] - c[0], b[2] - c[2]), Math.hypot(c[0] - a[0], c[2] - a[2]));
    const n = Math.max(1, Math.ceil(len / (SHELL_CELL / 3)));
    for (let i = 0; i <= n; i++)
      for (let j = 0; i + j <= n; j++) {
        const [u, v] = [i / n, j / n];
        const q = [0, 1, 2].map((k) => a[k] * (1 - u - v) + b[k] * u + c[k] * v);
        if (q[1] > below) continue;
        const [ix, iz] = cell(q[0], q[2]);
        top[iz * nx + ix] = Math.max(top[iz * nx + ix], q[1], 0.05);
      }
  }
  const used = new Uint8Array(nx * nz);
  // Runs merge only cells of about the same height: one box at the tallest of very different cells stood a wall of
  // air over the low ones (a boat's deck beside its mast, a stair's lower steps).
  let lo = 0;
  let hi = 0;
  const free = (ix, iz) => top[iz * nx + ix] > 0 && !used[iz * nx + ix] && Math.max(hi, top[iz * nx + ix]) - Math.min(lo, top[iz * nx + ix]) <= step;
  const boxes = [];
  for (let iz = 0; iz < nz; iz++)
    for (let ix = 0; ix < nx; ix++) {
      [lo, hi] = [top[iz * nx + ix], top[iz * nx + ix]];
      if (!free(ix, iz)) continue;
      let x1 = ix;
      while (x1 + 1 < nx && free(x1 + 1, iz)) {
        x1++;
        [lo, hi] = [Math.min(lo, top[iz * nx + x1]), Math.max(hi, top[iz * nx + x1])];
      }
      let z1 = iz;
      while (z1 + 1 < nz) {
        let [rl, rh] = [lo, hi];
        let ok = true;
        for (let k = ix; k <= x1 && ok; k++) {
          const t = top[(z1 + 1) * nx + k];
          if (!(t > 0) || used[(z1 + 1) * nx + k]) ok = false;
          else [rl, rh] = [Math.min(rl, t), Math.max(rh, t)];
        }
        if (!ok || rh - rl > step) break;
        z1++;
        [lo, hi] = [rl, rh];
      }
      let h = 0;
      for (let z = iz; z <= z1; z++)
        for (let x = ix; x <= x1; x++) {
          used[z * nx + x] = 1;
          h = Math.max(h, top[z * nx + x]);
        }
      boxes.push([-w / 2 + ix * SHELL_CELL, 0, -d / 2 + iz * SHELL_CELL, Math.min(w / 2, -w / 2 + (x1 + 1) * SHELL_CELL), h, Math.min(d / 2, -d / 2 + (z1 + 1) * SHELL_CELL)].map(round));
    }
  return boxes;
}

/**
 * `collide: "voxel"` boxes (voxel-collision.mjs), kept between runs in a local cache (node_modules/.cache, never
 * committed: CI checks, it doesn't rebuild) by the model's bytes, the prop's settings and the module's source, so a
 * rebuild only voxelises what changed.
 */
const VOXEL_CACHE = join(ROOT, 'node_modules/.cache/tiletrigger/voxel-collision.json');
const voxelSource = createHash('sha256').update(readFileSync(join(ROOT, 'tools/content/voxel-collision.mjs'))).digest('hex').slice(0, 16);
const voxelCache = (() => {
  try {
    const c = JSON.parse(readFileSync(VOXEL_CACHE, 'utf8'));
    return c.source === voxelSource ? c : { source: voxelSource, props: {} };
  } catch {
    return { source: voxelSource, props: {} };
  }
})();
function voxelProp(p, tris, glb) {
  const opts = { budget: voxelBudget(p), ...(p.voxelCell ? { cell: p.voxelCell } : {}), ...(p.voxelAir ? { air: p.voxelAir } : {}), minThickness: MIN_THICKNESS };
  const key = createHash('sha256').update(glb).update(JSON.stringify(opts)).digest('hex').slice(0, 24);
  const hit = voxelCache.props[p.id];
  if (hit?.key === key) return hit.boxes;
  const fit = voxelCollision(tris, opts);
  if (!fit.boxes.length) throw new Error(`${p.id}: collide "voxel" but its model gives no collision boxes`);
  if (fit.boxes.length > opts.budget) console.warn(`  ${p.id}: voxel collision has ${fit.boxes.length} boxes, over its budget of ${opts.budget} (pnpm content:check fails)`);
  if (fit.openings.length) console.warn(`  ${p.id}: voxel collision still fills an opening (${JSON.stringify(fit.openings[0])})`);
  voxelCache.props[p.id] = { key, boxes: fit.boxes };
  return fit.boxes;
}

/**
 * Collision as several boxes in the prop's own space, [minX, minY, minZ, maxX, maxY, maxZ]:
 * `stairs` climb toward +Z (or +X with `climbs: "+x"`) in steps a player can walk up (ramps too); `frame`
 * keeps a doorway open between its posts and under its lintel; `openings` keeps
 * every doorway along a wall open (Low Poly Wild West's shop fronts); `shell`
 * follows the footprint (see shellBoxes); `voxel` follows the model in 3D, so arches, windows, holes and the space
 * under bridges and tables stay open (voxel-collision.mjs); `trunk` is a column standing on the model's real trunk
 * (null, the plain `collision` column, when that is the footprint's middle anyway).
 */
function collisionBoxes(p, size, tris, modelBoxes = null, glb = null) {
  const [w, h, d] = size;
  // Given in the game's frame: mirrored here so the caller's mirror puts them back.
  if (p.collide === 'boxes') return p.boxes.map(([x0, y0, z0, x1, y1, z1]) => [-x1, y0, z0, -x0, y1, z1].map(round));
  if (p.collide === 'model') {
    if (!modelBoxes?.length) throw new Error(`${p.id}: collide "model" but the GLB carries no collision boxes`);
    return modelBoxes.map((b) => b.map(round));
  }
  if (p.collide === 'shell') {
    for (const step of SHELL_STEPS) {
      const boxes = shellBoxes(size, tris, p.shellTop, step);
      if (boxes.length <= voxelBudget(p) || step === Infinity) return boxes;
    }
  }
  if (p.collide === 'voxel') return voxelProp(p, tris, glb);
  if (p.collide === 'trunk') return trunkBoxes(tris, size);
  const pts = tris.flat();
  if (p.collide === 'stairs') {
    const n = Math.max(1, Math.ceil(h / STEP_RISE));
    // `climbs: "auto"`: toward whichever side the model is tallest at (the mean height of its outer quarter).
    let climbs = p.climbs;
    if (climbs === 'auto') {
      const side = (axis, sign) => {
        const half = (axis === 0 ? w : d) / 2;
        const near = pts.filter((q) => sign * q[axis] > half / 2);
        return near.length ? near.reduce((s, q) => s + q[1], 0) / near.length : 0;
      };
      climbs = [['+x', 0, 1], ['-x', 0, -1], ['+z', 2, 1], ['-z', 2, -1]].map(([k, a, sg]) => [k, side(a, sg)]).sort((a, b) => b[1] - a[1])[0][0];
    }
    if (climbs === '-x') return Array.from({ length: n }, (_, i) => [-w / 2, 0, -d / 2, w / 2 - (w * i) / n, (h * (i + 1)) / n, d / 2].map(round));
    if (climbs === '-z') return Array.from({ length: n }, (_, i) => [-w / 2, 0, -d / 2, w / 2, (h * (i + 1)) / n, d / 2 - (d * i) / n].map(round));
    // `climbs: "+x"` for models whose steps rise along x instead of z.
    if (climbs === '+x') return Array.from({ length: n }, (_, i) => [-w / 2 + (w * i) / n, 0, -d / 2, w / 2, (h * (i + 1)) / n, d / 2].map(round));
    return Array.from({ length: n }, (_, i) => [-w / 2, 0, -d / 2 + (d * i) / n, w / 2, (h * (i + 1)) / n, d / 2].map(round));
  }
  if (p.collide === 'openings') {
    // A wall piece along x with doorways anywhere in it: 10 cm columns are solid where any face crosses waist
    // to head height (0.4–1.9 m; window sills count), open elsewhere, each opening under a lintel down to its top.
    const bin = 0.1;
    const nb = Math.max(1, Math.ceil(w / bin));
    const solid = new Uint8Array(nb);
    const ix = (x) => Math.min(nb - 1, Math.max(0, Math.floor((x + w / 2) / bin)));
    for (const tri of tris) {
      const ys = tri.map((q) => q[1]);
      if (Math.max(...ys) < 0.4 || Math.min(...ys) > 1.9) continue;
      const xs = tri.map((q) => q[0]);
      for (let i = ix(Math.min(...xs) + 0.02); i <= ix(Math.max(...xs) - 0.02); i++) solid[i] = 1;
    }
    const t = Math.max(d, MIN_THICKNESS) / 2;
    const out = [];
    for (let i = 0; i < nb; ) {
      let j = i;
      while (j + 1 < nb && solid[j + 1] === solid[i]) j++;
      const [x0, x1] = [-w / 2 + i * bin, Math.min(w / 2, -w / 2 + (j + 1) * bin)];
      if (solid[i] || x1 - x0 < 0.6) out.push([x0, 0, -t, x1, h, t]);
      else {
        // The lintel: the lowest face over the opening (faces reaching across it, wherever their corners are).
        const over = tris.filter((tri) => Math.min(...tri.map((q) => q[1])) > 1.9 && Math.max(...tri.map((q) => q[0])) > x0 + 0.05 && Math.min(...tri.map((q) => q[0])) < x1 - 0.05);
        const top = Math.min(h, ...over.map((tri) => Math.min(...tri.map((q) => q[1]))));
        if (top < h) out.push([x0, top, -t, x1, h, t]);
      }
      i = j + 1;
    }
    return out.map((b) => b.map(round));
  }
  if (p.collide === 'frame') {
    // The opening: the widest gap in x round the middle with no geometry below head height.
    const low = pts.filter((q) => q[1] > 0.3 && q[1] < 2);
    const inner = Math.min(...low.filter((q) => q[0] > 0).map((q) => q[0]), w / 2);
    const innerL = Math.max(...low.filter((q) => q[0] < 0).map((q) => q[0]), -w / 2);
    // `frameTop`: the opening's height (metres), for lintels with no vertex inside the opening's width.
    const top = p.frameTop ?? Math.min(...pts.filter((q) => q[0] > innerL + 0.05 && q[0] < inner - 0.05 && q[1] > 1).map((q) => q[1]), h);
    const t = Math.max(d, MIN_THICKNESS) / 2;
    return [
      [-w / 2, 0, -t, innerL, h, t],
      [inner, 0, -t, w / 2, h, t],
      [innerL, top, -t, inner, h, t],
    ].map((b) => b.map(round));
  }
  return null;
}

const built = new Map(oldLock.files.map((f) => [f.file, f]));
/** The surfaces each prop was given (tools/content/surfaces.mjs), for the lock file. */
const surfaced = new Map();

/**
 * The pack's material atlas (tools/content/prop-atlas.mjs): flat colours into the vertices, every material its pack's
 * key. Nature props (the environment's own batches draw them) are left alone, and so is a fire prop's flame (the game
 * hides it by its material's name).
 */
function atlasProp(doc, p) {
  if (manifest.packs[p.pack]?.nature) return null;
  return applyAtlas(doc, p.pack, { skip: p.flame?.hide ?? [] });
}

/** The scene's bounds without the parts in materials `names` (`flame.unmeasured`: a flame over the rim is no part of a barrel's size). */
function boundsWithout(doc, scene, names) {
  const aside = [];
  for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) if (names.includes(prim.getMaterial()?.getName())) aside.push([mesh, prim]);
  for (const [mesh, prim] of aside) mesh.removePrimitive(prim);
  const b = getBounds(scene);
  for (const [mesh, prim] of aside) mesh.addPrimitive(prim);
  return b;
}

/**
 * A single-file GLB (the Kenney kits and our own code-built pieces): centred on
 * its footprint, stood on y = 0 and scaled to the prop's `height`.
 */
async function normaliseGlb(src, p) {
  const doc = await io.read(src);
  const scene = doc.getRoot().listScenes()[0];
  const b = p.flame?.unmeasured ? boundsWithout(doc, scene, p.flame.hide) : getBounds(scene);
  // `scale` instead of `height`: pieces modelled to size in code (the cabin kit) keep exactly their size.
  const s = p.height ? p.height / Math.max(1e-6, b.max[1] - b.min[1]) : (p.scale ?? 1);
  const cx = (b.min[0] + b.max[0]) / 2;
  const cz = (b.min[2] + b.max[2]) / 2;
  // `collide: "model"`: the collision boxes the code-built GLB carries, normalised with it.
  const carried = scene.listChildren().map((n) => n.getExtras()?.collision).find(Array.isArray) ?? null;
  const boxes = carried?.map(([x0, y0, z0, x1, y1, z1]) => [(x0 - cx) * s, (y0 - b.min[1]) * s, (z0 - cz) * s, (x1 - cx) * s, (y1 - b.min[1]) * s, (z1 - cz) * s]) ?? null;
  for (const n of scene.listChildren()) if (n.getExtras()?.collision) n.setExtras({ ...n.getExtras(), collision: undefined });
  const root = doc.createNode('prop').setScale([s, s, s]).setTranslation([-cx * s, -b.min[1] * s, -cz * s]);
  for (const child of scene.listChildren()) {
    scene.removeChild(child);
    root.addChild(child);
  }
  scene.addChild(root);
  if (p.cut) cutOpenings(doc, p.cut);
  if (p.backs) addBacks(doc, p.backs);
  // Real surfaces for man-made kit props (content/surfaces/<pack>.json), measured in the prop's frame as drawn.
  surfaced.set(p.id, await applySurfaces(doc, p.pack, p.id));
  // A surfaced prop's second coordinates are read by the game, not by a texture in the file: prune keeps them.
  atlasProp(doc, p);
  await doc.transform(weld(), dedup(), prune({ keepAttributes: !!surfaced.get(p.id) }));
  return { glb: Buffer.from(await io.writeBinary(doc)), size: [round((b.max[0] - b.min[0]) * s), round((b.max[1] - b.min[1]) * s), round((b.max[2] - b.min[2]) * s)], boxes };
}

const linear = (hex) => [1, 3, 5].map((i) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
});

/** Cut a triangle ([{ p, n }] × 3) by the plane at height y: the pieces either side, each a triangle, winding kept. */
function cutTriangle(tri, y) {
  const side = tri.map((v) => v.p[1] > y);
  const up = side.filter(Boolean).length;
  if (up === 0 || up === 3) return [tri];
  // Rotate so the lone vertex (the one on its own side) comes first.
  const lone = side.findIndex((s) => s === (up === 1));
  const [a, b, c] = [tri[lone], tri[(lone + 1) % 3], tri[(lone + 2) % 3]];
  const at = (u, v) => {
    const t = (y - u.p[1]) / (v.p[1] - u.p[1]);
    const mix = (x, z) => x.map((q, i) => q + (z[i] - q) * t);
    const n = mix(u.n, v.n);
    const l = Math.hypot(...n) || 1;
    return { p: mix(u.p, v.p), n: n.map((q) => q / l) };
  };
  const ab = at(a, b);
  const ac = at(a, c);
  return [[a, ab, ac], [ab, b, c], [ab, c, ac]];
}

/**
 * Colours for a pack that ships untextured grey materials (madduck's hospital
 * set): `colors` gives each material (by name) a flat colour, or
 * `{ color, emissive, alpha }`; `meshColors` colours whole objects by a name
 * regex (door handles); a prop's own `colors` override the pack's, and its
 * `bands` ([[from, colour], …], `from` a fraction of the model's height) paint
 * each face by the height of its centre (legs, seat, mattress; a wall's dado),
 * as vertex colours on the opaque materials.
 */
async function paintFlat(doc, pack, p) {
  const colors = { ...pack.colors, ...(p.colors ?? {}) };
  const spec = (name) => {
    const c = colors[name];
    return typeof c === 'string' ? { color: c } : c;
  };
  for (const mat of doc.getRoot().listMaterials()) {
    const c = spec(mat.getName());
    if (!c) continue;
    mat.setBaseColorFactor([...linear(c.color), c.alpha ?? 1]);
    if (c.alpha !== undefined && c.alpha < 1) mat.setAlphaMode('BLEND');
    if (c.emissive) mat.setEmissiveFactor(linear(c.emissive));
  }
  const byMesh = Object.entries(pack.meshColors ?? {}).map(([re, hex]) => [new RegExp(re), hex]);
  if (!p.bands && !byMesh.some(([re]) => doc.getRoot().listMeshes().some((m) => re.test(m.getName())))) return;
  await doc.transform(unweld());
  const b = getBounds(doc.getRoot().listScenes()[0]);
  const h = Math.max(1e-6, b.max[1] - b.min[1]);
  const buffer = doc.getRoot().listBuffers()[0];
  // Meshes painted whole get a material of their own (white, so the vertex colour shows as it is).
  const painted = new Map();
  for (const mesh of doc.getRoot().listMeshes()) {
    const whole = byMesh.find(([re]) => re.test(mesh.getName()))?.[1];
    for (const prim of mesh.listPrimitives()) {
      const mat = prim.getMaterial();
      if (!mat || mat.getAlphaMode() === 'BLEND') continue;
      if (!whole && !p.bands) continue;
      const base = mat.getBaseColorFactor();
      const pos = prim.getAttribute('POSITION');
      const nrm = prim.getAttribute('NORMAL');
      // Faces that straddle a band's edge are cut along it, so each band is painted exactly where it starts.
      const cuts = whole ? [] : p.bands.slice(1).map(([from]) => b.min[1] + from * h);
      let tris = [];
      for (let t = 0; t + 2 < pos.getCount(); t += 3) tris.push([0, 1, 2].map((k) => ({ p: pos.getElement(t + k, []), n: nrm ? nrm.getElement(t + k, []) : [0, 1, 0] })));
      for (const y of cuts) tris = tris.flatMap((tri) => cutTriangle(tri, y));
      const P = new Float32Array(tris.length * 9);
      const N = new Float32Array(tris.length * 9);
      const out = new Float32Array(tris.length * 12);
      tris.forEach((tri, t) => {
        const f = (tri.reduce((y, v) => y + v.p[1], 0) / 3 - b.min[1]) / h;
        const hex = whole ?? [...p.bands].reverse().find(([from]) => f >= from)?.[1];
        const c = hex ? [...linear(hex), 1] : base;
        tri.forEach((v, k) => {
          P.set(v.p, (t * 3 + k) * 3);
          N.set(v.n, (t * 3 + k) * 3);
          out.set(c, (t * 3 + k) * 4);
        });
      });
      for (const sem of prim.listSemantics()) prim.setAttribute(sem, null);
      prim.setIndices(null);
      prim.setAttribute('POSITION', doc.createAccessor().setType('VEC3').setArray(P).setBuffer(buffer));
      if (nrm) prim.setAttribute('NORMAL', doc.createAccessor().setType('VEC3').setArray(N).setBuffer(buffer));
      prim.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(out).setBuffer(buffer));
      if (!painted.has(mat)) painted.set(mat, mat.clone().setBaseColorFactor([1, 1, 1, base[3]]));
      prim.setMaterial(painted.get(mat));
    }
  }
}

/**
 * `stone`: a colour map turned to weathered stone of the given colour, keeping its light and shade (each pixel's
 * brightness against the map's average) so carved detail still reads.
 */
function stone({ data }, hex) {
  const tint = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  let mean = 0;
  for (let i = 0; i < data.length; i += 3) mean += data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
  mean /= data.length / 3;
  for (let i = 0; i < data.length; i += 3) {
    const l = (data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / mean;
    for (let ch = 0; ch < 3; ch++) data[i + ch] = Math.min(255, Math.round(tint[ch] * (0.45 + 0.55 * l)));
  }
}

/**
 * A hero piece's lower level of detail (`lod` on a prop: [share of the triangles, metres from which it is drawn]):
 * big landmark pieces carry three to four times a small prop's triangles up close, and about a small prop's from here on.
 */
const HERO_LOD = [0.25, 40];

/**
 * The size of a Meshy prop's baked normal map (px): `normalSize` on the prop or its pack, else half its colour map
 * (`textureSize` on the prop, else the pack's). 0: none.
 */
function normalSizeOf(pack, p) {
  if (!pack.meshy) return 0;
  const size = p.normalSize ?? pack.normalSize ?? (p.textureSize ?? pack.textureSize) / 2;
  return Math.max(0, Math.min(1024, size ?? 256));
}

/**
 * The texels of a GLB download's colour map that its triangles inside `boxes` cover (1), for `paintOut` rules with
 * `within`. The boxes are in the built prop's frame as the game draws it (as `cut`): the download is turned by the
 * prop's `yaw`, centred on its footprint, stood on y = 0 and scaled by its `scale` here the way convertPiece does it.
 */
async function regionMask(path, p, boxes, W, H) {
  const doc = await io.read(path);
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const P = prim.getAttribute('POSITION').getArray();
  const UV = prim.getAttribute('TEXCOORD_0').getArray();
  const idx = prim.getIndices()?.getArray() ?? Array.from({ length: P.length / 3 }, (_, i) => i);
  const a = ((p.yaw ?? 0) * Math.PI) / 180;
  const turn = (i) => [P[i * 3] * Math.cos(a) + P[i * 3 + 2] * Math.sin(a), P[i * 3 + 1], -P[i * 3] * Math.sin(a) + P[i * 3 + 2] * Math.cos(a)];
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length / 3; i++) turn(i).forEach((v, k) => ((lo[k] = Math.min(lo[k], v)), (hi[k] = Math.max(hi[k], v))));
  const s = p.height ? p.height / (hi[1] - lo[1]) : (p.scale ?? 1);
  const built = (i) => {
    const [x, y, z] = turn(i);
    return [-(x - (lo[0] + hi[0]) / 2) * s, (y - lo[1]) * s, (z - (lo[2] + hi[2]) / 2) * s];
  };
  const mask = new Uint8Array(W * H);
  for (let t = 0; t + 2 < idx.length; t += 3) {
    const c = [0, 1, 2].map((k) => (built(idx[t])[k] + built(idx[t + 1])[k] + built(idx[t + 2])[k]) / 3);
    if (!boxes.some(([x0, y0, z0, x1, y1, z1]) => c[0] >= x0 && c[0] <= x1 && c[1] >= y0 && c[1] <= y1 && c[2] >= z0 && c[2] <= z1)) continue;
    const uv = [idx[t], idx[t + 1], idx[t + 2]].map((v) => [UV[v * 2] * W, UV[v * 2 + 1] * H]);
    const [x0, x1] = [Math.floor(Math.min(...uv.map((q) => q[0]))) - 1, Math.ceil(Math.max(...uv.map((q) => q[0]))) + 1];
    const [y0, y1] = [Math.floor(Math.min(...uv.map((q) => q[1]))) - 1, Math.ceil(Math.max(...uv.map((q) => q[1]))) + 1];
    const [A, B, C] = uv;
    const d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]);
    if (Math.abs(d) < 1e-9) continue;
    for (let y = Math.max(0, y0); y <= Math.min(H - 1, y1); y++)
      for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) {
        const u = ((x + 0.5 - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y + 0.5 - A[1])) / d;
        const v = ((B[0] - A[0]) * (y + 0.5 - A[1]) - (x + 0.5 - A[0]) * (B[1] - A[1])) / d;
        // A pixel's margin round the triangle, so its edge texels count.
        if (u >= -0.02 && v >= -0.02 && u + v <= 1.04) mask[y * W + x] = 1;
      }
  }
  return mask;
}

/** A prop from a `convert` pack: picked from its FBX/GLB, flattened if asked, turned, centred, stood on the ground and scaled. */
async function convertPiece(dir, pack, p) {
  const [file, pickSrc] = p.src.split('#');
  const path = join(dir, pack.models ?? '.', file);
  const pick = pickSrc ? new RegExp(pickSrc) : null;
  let doc;
  if (pack.meshy) {
    // What paintOut painted, so the download's normal map goes flat there too (its relief would draw the marking).
    const painted = {};
    const renormal = p.paintOut ? ({ data, info }) => {
      let flat = 0;
      for (const mask of painted.masks ?? []) {
        if (mask.length !== info.width * info.height) throw new Error(`${p.id}: the download's normal map is ${info.width} px, its colour map isn't`);
        for (let i = 0; i < mask.length; i++) if (mask[i]) (data.set([128, 128, 255], i * 3), flat++);
      }
      console.log(`  ${p.id}: normal map flat under ${flat} px of markings`);
    } : null;
    const recolor = p.stone || p.paintOut ? async (map) => {
      // Rules with `within` (boxes in the built prop's frame, as `cut`) only touch the texels of the download's
      // triangles there: lettering on an engine, not the dark windows of the same colour.
      const global = p.paintOut?.filter((r) => !r.within) ?? [];
      if (global.length) console.log(`  ${p.id}: painted out ${await paintOut(map, markings(global), { grow: p.grow ?? 2, holes: p.holes ?? 0, keep: painted })} px of markings`);
      for (const r of p.paintOut?.filter((q) => q.within) ?? []) {
        const within = await regionMask(path, p, r.within, map.info.width, map.info.height);
        console.log(`  ${p.id}: painted out ${await paintOut(map, markings([r]), { grow: p.grow ?? 2, holes: p.holes ?? 0, within, keep: painted })} px of markings in ${r.within.length} region(s)`);
      }
      if (p.stone) stone(map, p.stone);
    } : null;
    ({ doc } = await meshyDocument(path, { triangles: p.triangles, maxError: p.maxError, surface: p.meshSurface ?? p.surface ?? 'rebake', dropHidden: p.dropHidden, normalSize: normalSizeOf(pack, p) ? 1024 : 0, lod: p.lod ?? (p.budget === 'hero' ? HERO_LOD : null), recolor, renormal, ...(p.bakeSize ? { textureSize: p.bakeSize } : {}) }));
  }
  else if (/\.fbx$/i.test(file)) ({ doc } = await fbxToDocument(path, { pick }));
  else {
    doc = await io.read(path);
    doc.setLogger(quiet);
    // Drop whole subtrees: the objects not picked, and collision-only meshes (Unity's `-colonly` convention).
    const drop = (n) => {
      for (const c of n.listChildren()) drop(c);
      n.dispose();
    };
    for (const n of doc.getRoot().listScenes()[0].listChildren()) if (pick && !pick.test(n.getName())) drop(n);
    for (const n of doc.getRoot().listNodes()) if (/-colonly$/.test(n.getName())) drop(n);
    await doc.transform(prune());
  }
  doc.setLogger(quiet);
  // `maps`: colour maps that sit beside the model unlinked (the Mines and Caves set), by material name.
  for (const [name, file] of Object.entries(pack.maps ?? {})) {
    const mats = doc.getRoot().listMaterials().filter((m) => m.getName() === name);
    if (!mats.length) continue;
    const tex = doc.createTexture(name).setImage(readFileSync(join(dir, file))).setMimeType('image/png');
    for (const m of mats) m.setBaseColorTexture(tex).setBaseColorFactor([1, 1, 1, 1]);
  }
  // `dropEmissive`: Meshy's FBX give every material a white emissive colour (meant for its emission map).
  if (pack.dropEmissive) for (const m of doc.getRoot().listMaterials()) m.setEmissiveFactor([0, 0, 0]).setEmissiveTexture(null);
  // Vertex colours some exports carry as painting masks, not colours.
  if (pack.dropVertexColors) for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute('COLOR_0', null);
  // `flatten` on a prop: only those pieces carry third-party photo maps (loafbrr's metal fence).
  if (pack.flatten || p.flatten) await flattenTextures(doc);
  if (pack.colors) await paintFlat(doc, pack, p);
  for (const mat of doc.getRoot().listMaterials()) {
    // Meshy props keep the normal map baked from the full download (meshy-mesh.mjs); other kits' maps go.
    mat.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setMetallicFactor(0).setRoughnessFactor(0.8);
    if (!pack.meshy) mat.setNormalTexture(null);
    for (const ext of mat.listExtensions()) ext.dispose();
    if (/glass/i.test(mat.getName())) mat.setBaseColorFactor([0.3, 0.38, 0.42, 0.45]).setAlphaMode('BLEND').setRoughnessFactor(0.15);
  }
  const scene = doc.getRoot().listScenes()[0];
  const turn = doc.createNode('turn').setRotation(yawQuat(p.yaw ?? 0));
  for (const child of scene.listChildren()) {
    scene.removeChild(child);
    turn.addChild(child);
  }
  scene.addChild(turn);
  const b = getBounds(scene);
  const s = p.height ? p.height / Math.max(1e-6, b.max[1] - b.min[1]) : (p.scale ?? pack.scale ?? 1);
  const root = doc.createNode('prop').setScale([s, s, s]).setTranslation([(-(b.min[0] + b.max[0]) / 2) * s, -b.min[1] * s + (p.lift ?? 0), (-(b.min[2] + b.max[2]) / 2) * s]);
  scene.removeChild(turn);
  root.addChild(turn);
  scene.addChild(root);
  if (p.simplify) {
    // Flat-shaded exports split every face apart by its normal, which leaves the simplifier nothing to
    // collapse: drop the normals, simplify the welded mesh, then give each face its own normal again.
    for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) prim.setAttribute('NORMAL', null);
    await doc.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: p.simplify, error: 0.01 }), unweld(), normals({ overwrite: true }));
  }
  if (p.cut) cutOpenings(doc, p.cut);
  if (p.leaveOut && !leaveOut(doc, p.leaveOut)) throw new Error(`${p.id}: leaveOut finds no face in its boxes`);
  await doc.transform(weld(), dedup(), prune(), quantize(pack.meshy ? MESHY_QUANTIZE : undefined));
  // Embedded textures: palettes (the cars') as small PNGs, painted maps (`textureSize`) as JPEGs.
  const normalMaps = new Set(doc.getRoot().listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
  for (const t of doc.getRoot().listTextures()) {
    if (normalMaps.has(t)) {
      t.setImage(await normalJpeg(t.getImage(), normalSizeOf(pack, p))).setMimeType('image/jpeg').setURI('');
      continue;
    }
    const textureSize = p.textureSize ?? pack.textureSize;
    if (textureSize) {
      const img = sharp(Buffer.from(t.getImage())).resize(textureSize, textureSize, { fit: 'inside', kernel: 'lanczos3' });
      t.setImage(await img.removeAlpha().jpeg({ quality: 80, mozjpeg: true }).toBuffer()).setMimeType('image/jpeg').setURI('');
      continue;
    }
    const img = sharp(Buffer.from(t.getImage())).resize(128, 128, { fit: 'inside', kernel: 'nearest' });
    t.setImage(await img.png({ palette: true }).toBuffer()).setMimeType('image/png').setURI('');
  }
  // After quantizing: the colours moved into the vertices stay full floats (8 bits lose the near-blacks).
  atlasProp(doc, p);
  await doc.transform(prune({ keepAttributes: true }));
  return Buffer.from(await io.writeBinary(doc));
}

/**
 * A prop from a `nature` pack (the Meshy community plants, trees and rocks):
 * decimated, painted per face and given levels of detail by tools/content/nature.mjs.
 * `nature` on the prop: `lods` [[triangles, distance], …] (LOD0 first; distance where
 * it gives way to the next), `impostor` (distance of the camera-facing card, or
 * none), `remesh` (voxel cells; `shell` for open leaves), `flags` for the
 * simplifier, `cut` (share of the raw height to cut off the bottom: a scene's
 * ground plate), `doubleSided`.
 */
async function natureProp(dir, pack, p) {
  const n = p.nature;
  let soup = await readSoup(join(dir, p.src));
  const cut = n.cut ?? 0;
  const total = p.height / (1 - cut);
  normalise(soup.P, { yaw: p.yaw ?? 0, height: total });
  if (cut) {
    soup = cutBelow(soup, total * cut);
    for (let i = 1; i < soup.P.length; i += 3) soup.P[i] -= total * cut;
  }
  const lods = n.lods.map(([triangles, distance]) => ({ triangles, distance }));
  const { doc } = await buildNatureDocument(soup, {
    lods,
    impostor: n.impostor ? { distance: n.impostor, size: 256 } : null,
    remesh: n.remesh ?? 0,
    shell: !!n.shell,
    flags: n.flags ?? ['Prune'],
    doubleSided: !!n.doubleSided,
    name: p.id,
  });
  // Centred on LOD0's footprint after the cut.
  const lod0 = doc.getRoot().listNodes()[0];
  const b = getBounds(lod0);
  for (const node of doc.getRoot().listNodes()) node.setTranslation([-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2]);
  // Face normals need no more than 8 bits.
  await doc.transform(dedup(), prune(), quantize({ quantizeNormal: 8 }));
  return { glb: Buffer.from(await io.writeBinary(doc)), size: [round(b.max[0] - b.min[0]), round(b.max[1] - b.min[1]), round(b.max[2] - b.min[2])] };
}

for (const p of manifest.props) {
  const pack = manifest.packs[p.pack];
  const file = `props/${p.id}.glb`;
  const path = join(ROOT, 'packages/client/public', file);
  // A pack with a `download` folder is rebuilt only from a downloads directory (it stays out of the
  // repo), except for pieces of it already kept in assets-src/ (older imports of the same kit).
  const local = !Array.isArray(p.src) && existsSync(join(ROOT, 'assets-src', p.pack, p.src));
  // Meshy packs name each prop's own download folder (`download` on the prop).
  const external = !!(p.download ?? pack.download) && !local;
  // Packs with an `images` folder (the MegaKit's glTF, the Orbital and Neon Kenney kits) get their materials
  // baked and shrunk; other GLB kits are normalised as they are.
  const gltfKit = external && !!pack.images;
  const converted = external && (!!pack.convert || !!pack.nature);
  // ONLY=<id>,<id> rebuilds just those props from the downloads (the rest are kept as built and checked).
  const dir = external && downloads && (!only || only.includes(p.id)) ? downloadDir(p.download ?? pack.download) : null;
  let glb;
  let size;
  let modelBoxes = null;
  if (gltfKit && dir) {
    const srcs = Array.isArray(p.src) ? p.src : [p.src];
    const doc = await readPieces(srcs.map((s) => join(dir, pack.models, s)), join(dir, pack.images));
    await bakeKitMaterials(doc, pack);
    const scene = doc.getRoot().listScenes()[0];
    const turn = doc.createNode('turn').setRotation(yawQuat(p.yaw ?? 0));
    for (const child of scene.listChildren()) {
      scene.removeChild(child);
      turn.addChild(child);
    }
    scene.addChild(turn);
    const b = getBounds(scene);
    const s = p.height ? p.height / Math.max(1e-6, b.max[1] - b.min[1]) : (p.scale ?? 1);
    const root = doc.createNode('prop').setScale([s, s, s]).setTranslation([(-(b.min[0] + b.max[0]) / 2) * s, -b.min[1] * s + (p.lift ?? 0), (-(b.min[2] + b.max[2]) / 2) * s]);
    scene.removeChild(turn);
    root.addChild(turn);
    scene.addChild(root);
    surfaced.set(p.id, await applySurfaces(doc, p.pack, p.id));
    atlasProp(doc, p);
    await doc.transform(weld(), dedup(), ...(p.simplify ? [simplify({ simplifier: MeshoptSimplifier, ratio: p.simplify, error: 0.002 })] : []), prune({ keepAttributes: !!surfaced.get(p.id) }));
    glb = Buffer.from(await io.writeBinary(doc));
    writeFileSync(path, glb);
  } else if (external && pack.nature && dir) {
    ({ glb, size } = await natureProp(dir, pack, p));
    writeFileSync(path, glb);
  } else if (converted && dir) {
    glb = await convertPiece(dir, pack, p);
    writeFileSync(path, glb);
  } else if (external && dir) {
    ({ glb, size } = await normaliseGlb(join(dir, pack.models, p.src), p));
    writeFileSync(path, glb);
  } else if (external) {
    // Not rebuilding this pack: keep the prop as built (already normalised) and measure it again.
    if (!existsSync(path)) throw new Error(`${file} is missing; rebuild it with --downloads <dir> (see docs/CONTENT_PIPELINE.md)`);
    glb = readFileSync(path);
    const was = built.get(file);
    if (was?.sha256 !== createHash('sha256').update(glb).digest('hex').slice(0, 16)) throw new Error(`${file} does not match content/props.lock.json; rebuild it with --downloads <dir>`);
    if (was.size) size = was.size;
    // Surfaces reach a kit prop kept as built once (they can't be taken off again without its download).
    const kept = await io.readBinary(new Uint8Array(glb));
    if (isSurfaced(kept)) surfaced.set(p.id, was.surfaces ?? null);
    else if (surfaceRules(p.pack, p.id)) {
      surfaced.set(p.id, await applySurfaces(kept, p.pack, p.id));
      await kept.transform(weld(), dedup(), prune({ keepAttributes: true }));
      glb = Buffer.from(await io.writeBinary(kept));
      writeFileSync(path, glb);
    }
    // Faces to leave out go from a prop kept as built once (tools/content/leave-out.mjs; after that there are none).
    const gone = p.leaveOut ? leaveOut(kept, p.leaveOut) : 0;
    if (gone) {
      await kept.transform(prune({ keepAttributes: true }));
      glb = Buffer.from(await io.writeBinary(kept));
      writeFileSync(path, glb);
      console.log(`  ${p.id}: kept as built, ${gone} faces left out`);
    }
    // The pack's material atlas reaches a prop kept as built once (prop-atlas.mjs; again only when its version changes).
    if (!pack.nature && !isAtlased(kept) && atlasProp(kept, p) !== null) {
      await kept.transform(prune({ keepAttributes: true }));
      glb = Buffer.from(await io.writeBinary(kept));
      writeFileSync(path, glb);
    }
    // A new `height` (docs/CONTENT_PIPELINE.md, "Real-world sizes") reaches a prop kept as built too: it is scaled to it
    // about its foot, as it was centred and stood there when built (a download rebuilds it at that height anyway).
    // Nature props keep theirs: their levels of detail settle a little under the entry's height.
    const keptScene = kept.getRoot().listScenes()[0];
    const kb = getBounds(keptScene);
    if (p.height && !pack.nature && Math.abs(kb.max[1] - kb.min[1] - p.height) > 0.002) {
      const f = p.height / (kb.max[1] - kb.min[1]);
      const node = kept.createNode('height').setScale([f, f, f]).setTranslation([0, kb.min[1] * (1 - f), 0]);
      for (const child of keptScene.listChildren()) {
        keptScene.removeChild(child);
        node.addChild(child);
      }
      keptScene.addChild(node);
      glb = Buffer.from(await io.writeBinary(kept));
      writeFileSync(path, glb);
      size = null;
      console.log(`  ${p.id}: kept as built, scaled ×${f.toFixed(3)} to its height ${p.height} m`);
    }
  } else {
    ({ glb, size, boxes: modelBoxes } = await normaliseGlb(join(ROOT, 'assets-src', p.pack, p.src), p));
    writeFileSync(path, glb);
  }
  // Measure what was written (the same whether it was just built or kept).
  const doc = await io.readBinary(new Uint8Array(glb));
  const scene = doc.getRoot().listScenes()[0];
  let triangles = 0;
  // Lower levels of detail (nature.mjs) are counted apart: the budget is for the full-detail model.
  const lodTriangles = [];
  for (const mesh of doc.getRoot().listMeshes()) {
    let t = 0;
    for (const prim of mesh.listPrimitives()) t += (prim.getIndices()?.getCount() ?? prim.getAttribute('POSITION').getCount()) / 3;
    if (mesh.listParents().some((n) => n.propertyType === 'Node' && n.getExtras()?.lod)) lodTriangles.push(t);
    else triangles += t;
  }
  if (!size) {
    const b = getBounds(scene);
    // Flat pieces (floor plates, decals) are lifted a little off the floor; their footprint still starts at 0.
    size = [round(b.max[0] - b.min[0]), round(Math.max(b.max[1], 0.01)), round(b.max[2] - b.min[2])];
  }
  const thick = (v) => round(Math.max(v, MIN_THICKNESS));
  const collision = p.collide === 'none' ? null : p.collide === 'trunk' ? [Math.min(0.5, size[0]), size[1], Math.min(0.5, size[2])] : gltfKit || converted ? [thick(size[0]), size[1], thick(size[2])] : size;
  // The game draws glTF models mirrored in x (Babylon's import into its left-handed space), so the boxes are too.
  const boxes = collision ? collisionBoxes(p, size, sceneTriangles(scene), modelBoxes, glb)?.map(([x0, y0, z0, x1, y1, z1]) => [round(-x1), y0, z0, round(-x0), y1, z1]) : null;
  defs.push({ id: `prop.${p.id}`, file, displayName: p.name, category: p.category, size, collision, ...(boxes ? { boxes } : {}), ...(p.breakable && collision ? { breakable: p.breakable } : {}), ...(p.conceals ? { conceals: true } : {}), ...(p.flame ? { flame: propFlame(p) } : {}), ...(p.pictured ? { pictured: propPictured(p) } : {}) });
  lock.files.push({ file, source: p.pack, ...(p.budget ? { budget: p.budget } : {}), ...(p.source ? { title: `${p.source.model} (download dated ${p.source.date})` } : {}), src: Array.isArray(p.src) ? p.src.join(' + ') : p.src, triangles, ...(lodTriangles.length ? { lodTriangles } : {}), ...(pack.meshy && doc.getRoot().listMaterials().some((m) => m.getNormalTexture()) ? { normalMap: true } : {}), ...(surfaced.get(p.id) ? { surfaces: surfaced.get(p.id) } : {}), bytes: glb.byteLength, sha256: createHash('sha256').update(glb).digest('hex').slice(0, 16) , ...(external && !gltfKit ? { size } : {}) });
}

/**
 * A fire prop's open flame (`flame` in content/props/<pack>.json), drawn as a Binbun Flame FX effect (content/vfx.json
 * map.lasting `flame.<fx>`): `at` is where the flame stands in the prop's own space as the game draws it (x
 * mirrored like the collision boxes; metres at scale 1), `size` its height in metres, `hide` the model's
 * materials (its own flame) that give way to it while it is drawn, `smoke` (optional) the size of a column of smoke
 * rising from it (a burning wreck: Smoke VFX's thin smoke, map.lasting `smoke.wreck`). `unmeasured` (optional): the
 * `hide` materials don't count for the prop's height, size and box (a flame that stands over a barrel's rim).
 */
function propFlame(p) {
  const f = p.flame;
  const kinds = ['brazier', 'torch', 'candle', 'campfire'];
  if (!kinds.includes(f.fx)) throw new Error(`${p.id}: flame.fx must be one of ${kinds.join(', ')}`);
  if (!Array.isArray(f.at) || f.at.length !== 3 || !f.at.every(Number.isFinite)) throw new Error(`${p.id}: flame.at must be [x, y, z]`);
  if (!(f.size > 0)) throw new Error(`${p.id}: flame.size must be above 0`);
  if (f.unmeasured && !f.hide?.length) throw new Error(`${p.id}: flame.unmeasured needs flame.hide`);
  if (f.smoke !== undefined && !(f.smoke > 0)) throw new Error(`${p.id}: flame.smoke must be above 0`);
  return { fx: f.fx, at: f.at.map(round), size: round(f.size), ...(f.hide?.length ? { hide: f.hide } : {}), ...(f.smoke ? { smoke: round(f.smoke) } : {}) };
}

/** `pictured: "back"` (a prop whose front stands at -z, against the rule): the side MapMaker's palette pictures it from (modelThumbs.ts). */
function propPictured(p) {
  if (p.pictured !== 'back') throw new Error(`${p.id}: pictured is "back" or left out (a prop is pictured from its front, +z)`);
  return p.pictured;
}

// Files left behind by renamed or removed props.
const keep = new Set(lock.files.map((f) => f.file));
for (const f of readdirSync(OUT)) if (!keep.has(`props/${f}`)) rmSync(join(OUT, f), { recursive: true, force: true });

writeLock(LOCK, lock);
mkdirSync(dirname(VOXEL_CACHE), { recursive: true });
writeFileSync(VOXEL_CACHE, JSON.stringify({ source: voxelSource, props: Object.fromEntries(Object.entries(voxelCache.props).filter(([id]) => manifest.props.some((p) => p.id === id && p.collide === 'voxel'))) }));
const categories = [...new Set(manifest.props.map((p) => p.category))];
writeFileSync(
  join(ROOT, 'packages/shared/src/content/props.generated.ts'),
  `// Generated by tools/content/prepare-props.mjs from content/props/*.json. Do not edit by hand.
import type { PropDefinition } from './props.ts';

export const PROP_CATEGORIES = [${categories.map((c) => `'${c}'`).join(', ')}] as const;

export const CORE_PROPS: readonly PropDefinition[] = [
${defs.map((d) => `  ${JSON.stringify(d).replace(/"(\w+)":/g, '$1: ').replace(/,(?=\w+: )/g, ', ').replace(/"/g, "'")},`).join('\n')}
];
`,
);
console.log(`wrote ${defs.length} props${downloads ? '' : ' (packs from downloads kept as built)'}`);
