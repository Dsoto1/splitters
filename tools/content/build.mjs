// Content build: converts selected third-party source models into normalised
// GLB files for the client, copies selected sound files, and writes a
// provenance/credits ledger.
//
//   node tools/content/build.mjs           build everything
//   node tools/content/build.mjs --check   verify outputs exist, are up to date, within budget, licensed, and made by
//                                          someone whose files may still ship (legacy-packs.mjs)
//     --files                              … the shipped files only, not the data tables' own checks (seconds, not minutes)
//
// Normalisation: the model's barrel axis becomes +Z (glTF forward), it is
// centred on its bounding box and scaled to the manifest `length` in metres.
// Material names are kept so runtime recolouring can target them.

import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { PNG } from 'pngjs';
import { objToDocument } from './obj.mjs';
import { CLIP_SETS_LOCK, buildSpec, isQueued, looksProblems, readClipSets, readManifests } from './character-manifests.mjs';
import { checkFxMap } from './vfx-map.mjs';
import { lockProblems, readLock } from './lockfile.mjs';
import { loadPropManifest } from './props-manifest.mjs';
import { storyPictureProblems } from './story-maps.mjs';
import { loadSurfaces } from './surfaces.mjs';
import { makerProblems, readLegacyPacks } from './legacy-packs.mjs';
import { ownerAudioEntries } from './owner-audio.mjs';
import { SONNISS_LOCK, specHash, specOf, studioOf } from './sonniss-audio.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const MANIFEST = join(ROOT, 'content/models.json');
const OUT_DIR = join(ROOT, 'packages/client/public/models');
const LEDGER = join(ROOT, 'content/provenance.json');
const SOUND_MANIFEST = join(ROOT, 'content/sounds.json');
const SOUND_DIR = join(ROOT, 'packages/client/public/sounds');
const check = process.argv.includes('--check');
const filesOnly = process.argv.includes('--files');

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const problems = [];

// ---------------------------------------------------------------- math

/** Rotation taking the given source axis to +Z (proper rotations only, no mirroring). */
function forwardRotation(axis) {
  switch (axis) {
    case '+z': return (x, y, z) => [x, y, z];
    case '-z': return (x, y, z) => [-x, y, -z];
    case '+x': return (x, y, z) => [-z, y, x];
    case '-x': return (x, y, z) => [z, y, -x];
    default: throw new Error(`unsupported forward axis ${axis}`);
  }
}

function mat4Mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

const xf = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];

// ---------------------------------------------------------------- OBJ -> triangles (tools/content/obj.mjs)

// ---------------------------------------------------------------- GLB sources

/** Bake node transforms and the normalising transform into vertices; flatten to one node. */
function bakeGlb(doc, transform) {
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const meshes = [];
  const visit = (node, parent) => {
    const world = mat4Mul(parent, node.getMatrix());
    if (node.getMesh()) meshes.push({ mesh: node.getMesh(), world });
    for (const c of node.listChildren()) visit(c, world);
  };
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (const n of scene.listChildren()) visit(n, I);
  const done = new Set();
  for (const { mesh, world } of meshes) {
    for (const prim of mesh.listPrimitives()) {
      for (const [semantic, fn] of [['POSITION', 'point'], ['NORMAL', 'normal']]) {
        const acc = prim.getAttribute(semantic);
        if (!acc || done.has(acc)) continue;
        done.add(acc);
        const arr = acc.getArray().slice();
        for (let i = 0; i < arr.length; i += 3) {
          const w = semantic === 'POSITION' ? 1 : 0;
          const p = xf(world, arr[i], arr[i + 1], arr[i + 2], w);
          arr.set(transform[fn](p[0], p[1], p[2]), i);
        }
        acc.setArray(arr);
      }
    }
  }
  for (const n of scene.listChildren()) n.dispose();
  for (const node of root.listNodes()) node.dispose();
  const holder = doc.createNode('model');
  scene.addChild(holder);
  for (const { mesh } of meshes) holder.addChild(doc.createNode(mesh.getName() || 'part').setMesh(mesh));
}

function recolorTextures(doc, { desaturate = 0, tint = '#ffffff' }) {
  const t = [1, 3, 5].map((i) => parseInt(tint.slice(i, i + 2), 16) / 255);
  for (const tex of doc.getRoot().listTextures()) {
    if (tex.getMimeType() !== 'image/png') continue;
    const png = PNG.sync.read(Buffer.from(tex.getImage()));
    for (let i = 0; i < png.data.length; i += 4) {
      const [r, g, b] = [png.data[i], png.data[i + 1], png.data[i + 2]];
      const l = 0.299 * r + 0.587 * g + 0.114 * b;
      for (let c = 0; c < 3; c++) {
        const base = [r, g, b][c] * (1 - desaturate) + l * desaturate;
        png.data[i + c] = Math.round(Math.min(255, base * t[c]));
      }
    }
    tex.setImage(new Uint8Array(PNG.sync.write(png)));
  }
}

// ---------------------------------------------------------------- normalise

/** Compute the normalising transform: rotate forward to +Z, centre, scale to `length` along Z. */
async function normaliser(entry, rawPoints) {
  const rot = forwardRotation(entry.forward);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const [x, y, z] of rawPoints) {
    const p = rot(x, y, z);
    for (let i = 0; i < 3; i++) {
      min[i] = Math.min(min[i], p[i]);
      max[i] = Math.max(max[i], p[i]);
    }
  }
  const s = entry.length / (max[2] - min[2]);
  const c = [0, 1, 2].map((i) => (min[i] + max[i]) / 2);
  return {
    point: (x, y, z) => rot(x, y, z).map((v, i) => (v - c[i]) * s),
    normal: (x, y, z) => {
      const n = rot(x, y, z);
      const l = Math.hypot(...n) || 1;
      return n.map((v) => v / l);
    },
  };
}

function objPoints(path) {
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((l) => l.startsWith('v '))
    .map((l) => l.trim().split(/\s+/).slice(1, 4).map(Number));
}

async function glbPoints(doc) {
  const pts = [];
  const I = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const visit = (node, parent) => {
    const world = mat4Mul(parent, node.getMatrix());
    const mesh = node.getMesh();
    if (mesh) for (const prim of mesh.listPrimitives()) {
      const a = prim.getAttribute('POSITION').getArray();
      for (let i = 0; i < a.length; i += 3) pts.push(xf(world, a[i], a[i + 1], a[i + 2], 1));
    }
    for (const c of node.listChildren()) visit(c, world);
  };
  const scene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0];
  for (const n of scene.listChildren()) visit(n, I);
  return pts;
}

function triangleCount(doc) {
  let tris = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const p of mesh.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3;
  }
  return tris;
}

// ---------------------------------------------------------------- main

const ledger = { $comment: 'Generated by tools/content/build.mjs. Do not edit by hand.', assets: [] };
/** Each shipped file with the records of the packs it came from: the maker rule (legacy-packs.mjs) reads every name in them. */
const shipped = [];
/** Puts a shipped file on the ledger. */
function ship(asset, ...packs) {
  ledger.assets.push(asset);
  shipped.push({ asset, packs });
}
const legacy = readLegacyPacks(ROOT);

for (const entry of manifest.models) {
  const pack = manifest.packs[entry.pack];
  if (!pack) {
    problems.push(`${entry.out}: unknown pack ${entry.pack}`);
    continue;
  }
  if (!existsSync(join(ROOT, pack.licenseFile))) problems.push(`${entry.out}: licence file missing (${pack.licenseFile})`);
  if (!/^CC0-1\.0$|^CC-BY-(3|4)\.0$|^Owned$/.test(pack.license)) problems.push(`${entry.out}: licence ${pack.license} is not an approved tier`);

  const src = join(ROOT, 'assets-src', entry.pack, entry.file);
  const outPath = join(OUT_DIR, entry.out);
  let doc;
  if (src.endsWith('.obj')) {
    doc = objToDocument(src, await normaliser(entry, objPoints(src)));
  } else {
    doc = await io.read(src);
    bakeGlb(doc, await normaliser(entry, await glbPoints(doc)));
    if (entry.recolor) recolorTextures(doc, entry.recolor);
    // Flat-coloured kits (Quaternius' sci-fi guns): one accent material ("Main") per weapon, so each reads apart.
    if (entry.accent) for (const mat of doc.getRoot().listMaterials()) if (mat.getName() === 'Main') mat.setBaseColorFactor([...[1, 3, 5].map((i) => (parseInt(entry.accent.slice(i, i + 2), 16) / 255) ** 2.2), 1]);
  }
  doc.getRoot().getAsset().generator = 'tiletrigger content build';
  const glb = await io.writeBinary(doc);
  const hash = createHash('sha256').update(glb).digest('hex').slice(0, 16);
  const tris = triangleCount(doc);
  if (tris > manifest.budgets.maxTriangles) problems.push(`${entry.out}: ${tris} triangles exceeds budget ${manifest.budgets.maxTriangles}`);
  if (glb.byteLength > manifest.budgets.maxBytes) problems.push(`${entry.out}: ${glb.byteLength} bytes exceeds budget ${manifest.budgets.maxBytes}`);

  if (check) {
    if (!existsSync(outPath)) problems.push(`${entry.out}: not built (run pnpm content:build)`);
    else if (createHash('sha256').update(readFileSync(outPath)).digest('hex').slice(0, 16) !== hash) problems.push(`${entry.out}: out of date (run pnpm content:build)`);
  } else {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, glb);
  }
  ship({
    file: `models/${entry.out}`,
    sha256: hash,
    triangles: tris,
    bytes: glb.byteLength,
    source: `${entry.pack}/${entry.file}`,
    title: pack.title,
    creator: pack.creator,
    url: pack.url,
    license: pack.license,
    modifications: ['converted to glTF', 'reoriented and scaled', ...(entry.recolor || entry.accent ? ['recoloured'] : [])],
  }, pack);
  console.log(`${check ? 'checked' : 'built  '} ${entry.out.padEnd(26)} ${String(tris).padStart(5)} tris ${String(glb.byteLength).padStart(7)} B  ${pack.creator} (${pack.license})`);
}

// ---------------------------------------------------------------- sounds

// Sound files are shipped as-is (Ogg Vorbis): copied byte for byte, so the
// check needs no audio tools. Synthesised sounds have no files.
const sounds = JSON.parse(readFileSync(SOUND_MANIFEST, 'utf8'));
const soundFiles = new Set();
// Recorded sounds from the Sonniss GDC bundles (tools/content/sonniss-audio.mjs): cut, levelled and encoded from the
// bundles' files, which stay outside the repo; its lock records each file, and this holds the shipped files to it.
const sonnissLock = existsSync(SONNISS_LOCK) ? readLock(SONNISS_LOCK) : { files: [] };
// Freesound credits (sound pass 2): each Freesound variant's name and author, by id (kept out of the menu's manifest).
const freesoundCredits = existsSync(join(ROOT, 'content/freesound.json')) ? JSON.parse(readFileSync(join(ROOT, 'content/freesound.json'), 'utf8')) : { sounds: {} };
function processedSound(out, id, variant, pack) {
  const file = `sounds/${out}`;
  // Processed packs: the Sonniss bundles, or Freesound CC0 previews (sound pass 2; each variant's `freesound` names its author).
  if (pack.license !== 'LicenseRef-Sonniss-GDC' && pack.license !== 'CC0-1.0') problems.push(`${file}: licence ${pack.license} is not an approved tier for a processed pack`);
  const fs = variant.freesound === undefined ? undefined : { id: variant.freesound, ...freesoundCredits.sounds?.[String(variant.freesound)] };
  if (pack.drive === 'freesound' && !(fs && Number.isInteger(fs.id) && fs.author && fs.name)) problems.push(`${file}: a Freesound variant needs its id in \`freesound\`, and its name and author in content/freesound.json`);
  const f = sonnissLock.files.find((x) => x.file === file);
  const spec = specOf(variant, sounds.processing);
  const rebuild = `run ONLY=${id} node tools/content/sonniss-audio.mjs <the sfx folder>`;
  if (!f) return void problems.push(`${file}: not built (${rebuild})`);
  if (f.source !== `${pack.drive}/${variant.file}` || f.spec !== specHash(spec)) problems.push(`${file}: content/sounds.json changed since it was built (${rebuild})`);
  const path = join(SOUND_DIR, out);
  if (!existsSync(path)) return void problems.push(`${file}: missing (${rebuild})`);
  const data = readFileSync(path);
  if (createHash('sha256').update(data).digest('hex').slice(0, 16) !== f.sha256) problems.push(`${file}: differs from content/sonniss.lock.json`);
  if (data.byteLength > sounds.budgets.maxBytes) problems.push(`${file}: ${data.byteLength} bytes exceeds budget ${sounds.budgets.maxBytes}`);
  ship({
    file,
    sha256: f.sha256,
    bytes: data.byteLength,
    source: `${variant.pack}/${variant.file}`,
    title: fs ? `${fs.name} (Freesound ${fs.id})` : pack.title,
    creator: fs ? fs.author : (studioOf(variant.file) ?? pack.creator),
    url: fs ? `https://freesound.org/s/${fs.id}/` : pack.url,
    license: pack.license,
    licenseFile: pack.licenseFile,
    modifications: [`cut to ${spec.length} s from ${spec.start} s`, ...(spec.loop ? [`made a seamless loop (${spec.loop} s crossfade)`] : []), ...(spec.channels === 1 ? ['folded to mono'] : []), `faded, peak set to ${spec.peak} dBFS`, `encoded to Ogg Opus, ${spec.kbps} kbps`],
  }, pack);
}
for (const [id, sound] of Object.entries(sounds.sounds)) {
  if (sound.synth) continue;
  sound.variants.forEach((variant, i) => {
    const out = `${id}_${i}.ogg`;
    soundFiles.add(out);
    const pack = sounds.packs[variant.pack];
    if (!pack) return void problems.push(`sounds/${out}: unknown pack ${variant.pack}`);
    if (!existsSync(join(ROOT, pack.licenseFile))) problems.push(`sounds/${out}: licence file missing (${pack.licenseFile})`);
    if (pack.processed) return void processedSound(out, id, variant, pack);
    if (!/^CC0-1\.0$|^CC-BY-(3|4)\.0$|^Owned$/.test(pack.license)) problems.push(`sounds/${out}: licence ${pack.license} is not an approved tier`);
    const src = join(ROOT, 'assets-src', variant.pack, variant.file);
    if (!existsSync(src)) return void problems.push(`sounds/${out}: source missing (${variant.pack}/${variant.file})`);
    const data = readFileSync(src);
    const hash = createHash('sha256').update(data).digest('hex').slice(0, 16);
    if (data.byteLength > sounds.budgets.maxBytes) problems.push(`sounds/${out}: ${data.byteLength} bytes exceeds budget ${sounds.budgets.maxBytes}`);
    const outPath = join(SOUND_DIR, out);
    if (check) {
      if (!existsSync(outPath)) problems.push(`sounds/${out}: not built (run pnpm content:build)`);
      else if (createHash('sha256').update(readFileSync(outPath)).digest('hex').slice(0, 16) !== hash) problems.push(`sounds/${out}: out of date (run pnpm content:build)`);
    } else {
      mkdirSync(SOUND_DIR, { recursive: true });
      writeFileSync(outPath, data);
    }
    ship({
      file: `sounds/${out}`,
      sha256: hash,
      bytes: data.byteLength,
      source: `${variant.pack}/${variant.file}`,
      title: pack.title,
      creator: pack.creator,
      url: pack.url,
      license: pack.license,
      modifications: [],
    }, pack);
  });
}
// Files left behind by renamed or removed sounds.
for (const f of sonnissLock.files) if (!soundFiles.has(f.file.replace(/^sounds\//, ''))) problems.push(`${f.file}: in content/sonniss.lock.json but not content/sounds.json (run node tools/content/sonniss-audio.mjs <the sfx folder>)`);
for (const f of existsSync(SOUND_DIR) ? readdirSync(SOUND_DIR) : []) {
  if (soundFiles.has(f)) continue;
  if (check) problems.push(`sounds/${f}: not in content/sounds.json (run pnpm content:build)`);
  else rmSync(join(SOUND_DIR, f));
}
console.log(`${check ? 'checked' : 'built  '} ${soundFiles.size} sound files`);

// ---------------------------------------------------------------- the owner's music and announcer
// Encoded by tools/content/owner-audio.mjs from the owner's own files (kept outside the repo); its lock records
// each file, and this holds the shipped files to it. They ship only inside the game (owner, 2026-11-17).
{
  const manifest = JSON.parse(readFileSync(join(ROOT, 'content/owner-audio.json'), 'utf8'));
  const lockPath = join(ROOT, 'content/owner-audio.lock.json');
  const lock = existsSync(lockPath) ? readLock(lockPath) : { files: [] };
  const entries = ownerAudioEntries(manifest);
  const b = manifest.budgets;
  let musicBytes = 0;
  for (const e of entries) {
    const f = lock.files.find((x) => x.id === e.id && x.file === e.file);
    if (!f) {
      problems.push(`${e.file}: not built (run node tools/content/owner-audio.mjs <the owner's files> with ONLY=${e.id})`);
      continue;
    }
    const path = join(ROOT, 'packages/client/public', f.file);
    if (!existsSync(path)) {
      problems.push(`${f.file}: missing (run node tools/content/owner-audio.mjs <the owner's files>)`);
      continue;
    }
    const data = readFileSync(path);
    if (createHash('sha256').update(data).digest('hex').slice(0, 16) !== f.sha256) problems.push(`${f.file}: differs from content/owner-audio.lock.json`);
    if (e.kind === 'music') {
      musicBytes += data.byteLength;
      if (data.byteLength > b.musicTrackBytes) problems.push(`${f.file}: ${data.byteLength} bytes exceeds budget ${b.musicTrackBytes}`);
    } else if (data.byteLength > b.voiceBytes) problems.push(`${f.file}: ${data.byteLength} bytes exceeds budget ${b.voiceBytes}`);
    const enc = manifest.encode[e.kind];
    ship({
      file: f.file,
      sha256: f.sha256,
      bytes: data.byteLength,
      source: `owner-audio/${f.source}`,
      title: manifest.origin.title,
      creator: manifest.origin.creator,
      url: manifest.origin.url,
      license: manifest.origin.license,
      modifications: ['silence trimmed at both ends', `loudness evened out to ${enc.lufs} LUFS`, `encoded to Ogg Opus, ${enc.kbps} kbps ${enc.channels === 1 ? 'mono' : 'stereo'}`],
    }, manifest.origin);
  }
  if (musicBytes > b.musicTotalBytes) problems.push(`music: ${musicBytes} bytes in all exceeds budget ${b.musicTotalBytes}`);
  for (const f of lock.files) if (!entries.some((e) => e.id === f.id && e.file === f.file)) problems.push(`${f.file}: in content/owner-audio.lock.json but not content/owner-audio.json`);
  for (const dir of ['music', 'voice']) {
    const d = join(ROOT, 'packages/client/public', dir);
    for (const f of existsSync(d) ? readdirSync(d) : []) if (!entries.some((e) => e.file === `${dir}/${f}`)) problems.push(`${dir}/${f}: not in content/owner-audio.json`);
  }
  console.log(`${check ? 'checked' : 'built  '} ${entries.length} owner audio files (music ${(musicBytes / 1e6).toFixed(2)} MB)`);
}

// ---------------------------------------------------------------- characters
// Characters are prepared from the full pack downloads by
// tools/content/prepare-characters.mjs (too large to keep in assets-src); its
// lock file records what it wrote, and this checks the shipped files against it.
const CHAR_LOCK = join(ROOT, 'content/characters.lock.json');
const CHAR_MODS = {
  rig: ['clips selected, renamed and resampled', 'mannequin simplified'],
  head: ['cut from the base body', 'rebound to the regular body pose', 'materials simplified'],
  hair: ['rebound to the regular body pose', 'simplified', 'materials simplified'],
  part: ['rebound to the regular body pose', 'simplified', 'materials simplified', 'textures made shared'],
  npc: ['rebound to the rig pose', 'simplified'],
  fparms: ['arms cut from the base body', 'rebound to the regular body pose', 'simplified'],
  meshy: ['re-posed to the rig\'s T-pose', 'rebound to the rig\'s skeleton', 'simplified', 'base colour and normal maps, GPU-compressed (KTX2, Basis Universal)', 'vertices quantized'],
  'meshy-clips': ['clips retargeted onto the rig\'s skeleton (tools/content/clip-set.mjs: rest pose compensated, root motion stripped, hips scaled to the rig\'s legs)', 'no mesh'],
  'meshy-fparms': ['arms cut from the body', 're-posed to the rig\'s T-pose', 'rebound to the rig\'s skeleton', 'vertices quantized'],
  'meshy-autorig': ['rigged in-house (joints placed by hand, skin weights computed from the mesh)', 're-posed to the rig\'s T-pose', 'bound to the rig\'s skeleton', 'simplified', 'base colour and normal maps, GPU-compressed (KTX2, Basis Universal)', 'vertices quantized'],
  texture: ['downscaled to a JPEG'],
};
/** A character built with `surface: rebake` (prepare-meshy-characters.mjs rebakeDownload): what those steps were instead. */
const REBAKED_MODS = {
  simplified: 'simplified with the texture seams closed, laid out afresh and its colour and normal maps painted from the full download',
  'base colour and normal maps, GPU-compressed (KTX2, Basis Universal)': 'base colour and normal maps painted afresh, GPU-compressed (KTX2, Basis Universal)',
};
const charLock = JSON.parse(readFileSync(CHAR_LOCK, 'utf8'));
// Whole-body characters made on the owner's Meshy subscription (tools/content/prepare-meshy-characters.mjs).
const meshyLock = JSON.parse(readFileSync(join(ROOT, 'content/meshy.lock.json'), 'utf8'));
const charFiles = new Set();
// Shared clip sets (content/clip-sets, tools/content/clip-set.mjs --build).
const clipSetLock = existsSync(CLIP_SETS_LOCK) ? JSON.parse(readFileSync(CLIP_SETS_LOCK, 'utf8')) : { files: [] };
const charEntries = [...charLock.files, ...meshyLock.files, ...clipSetLock.files];
// One manifest per whole-body character (content/characters), each built and in the generated looks.
try {
  const all = readManifests();
  problems.push(...looksProblems(all));
  const characters = all.filter((m) => !isQueued(m));
  for (const m of characters) if (!meshyLock.files.some((f) => f.id === m.id)) problems.push(`content/characters/${m.id}.json: not built (run node tools/content/prepare-meshy-characters.mjs <downloads> with ONLY=${m.id})`);
  for (const m of characters) if (m.clipsFrom && !meshyLock.files.some((f) => f.id === `${m.id}_clips`)) problems.push(`content/characters/${m.id}.json: its clip set is not built (run node tools/content/prepare-meshy-characters.mjs <downloads> with ONLY=${m.id})`);
  for (const f of meshyLock.files) if (!characters.some((m) => f.id === m.id || f.id === `${m.id}_fparms` || (f.id === `${m.id}_clips` && m.clipsFrom))) problems.push(`${f.file}: no manifest in content/characters`);
  // Each built file's provenance pack is its manifest's licence's (owned or community). A licence changed in a manifest
  // reaches the lock without a rebuild: prepare-meshy-characters.mjs gives the characters it keeps their manifest's.
  for (const m of characters) {
    const pack = buildSpec(m).pack;
    for (const f of meshyLock.files) if ((f.id === m.id || f.id === `${m.id}_fparms` || f.id === `${m.id}_clips`) && f.source !== pack) problems.push(`${f.file}: content/meshy.lock.json records pack ${f.source}, its manifest's licence is ${pack}'s (run node tools/content/prepare-meshy-characters.mjs <downloads, or any empty dir>)`);
  }
  // The grip fit (tools/content/grip-fit.mjs; docs/CHARACTERS.md, "Grips auto-fit"): every player character fitted; a fit
  // measured on an older build of its model is noted (its offsets still apply until the fit is run again).
  const fits = existsSync(join(ROOT, 'content/grip-fit.json')) ? JSON.parse(readFileSync(join(ROOT, 'content/grip-fit.json'), 'utf8')).characters : {};
  const stale = [];
  for (const m of characters.filter((x) => /player/.test(x.use ?? ''))) {
    const fit = fits[m.id];
    if (!fit) problems.push(`content/characters/${m.id}.json: no grip fit (run ONLY=${m.id} WRITE=1 STRIP=1 node tools/content/grip-fit.mjs <preview url> <work dir>)`);
    else if (fit.hash !== meshyLock.files.find((f) => f.id === m.id)?.sha256) stale.push(m.id);
  }
  if (stale.length) console.log(`grip fit measured on an older model (run tools/content/grip-fit.mjs with ONLY=${stale.join(',')}): ${stale.length}`);
  const sets = readClipSets();
  for (const c of sets) if (!clipSetLock.files.some((f) => f.id === `${c.id}_clips`)) problems.push(`content/clip-sets/${c.id}.json: not built (run node tools/content/clip-set.mjs --build <downloads> ${c.id})`);
  for (const f of clipSetLock.files) if (!sets.some((c) => f.id === `${c.id}_clips`)) problems.push(`${f.file}: no definition in content/clip-sets`);
  console.log(`checked ${characters.length} character manifests and their looks, ${sets.length} clip sets`);
} catch (e) {
  problems.push(e.message);
}

for (const f of charEntries) {
  charFiles.add(f.file);
  const packIds = f.source.split(/,\s*/);
  const packs = packIds.map((id) => manifest.packs[id]);
  if (packs.some((p) => !p)) {
    problems.push(`${f.file}: unknown pack in ${f.source}`);
    continue;
  }
  for (const pack of packs) {
    if (!existsSync(join(ROOT, pack.licenseFile))) problems.push(`${f.file}: licence file missing (${pack.licenseFile})`);
    if (!/^CC0-1\.0$|^CC-BY-(3|4)\.0$|^Owned$/.test(pack.license)) problems.push(`${f.file}: licence ${pack.license} is not an approved tier`);
  }
  const path = join(ROOT, 'packages/client/public', f.file);
  if (!existsSync(path)) problems.push(`${f.file}: missing (run node tools/content/prepare-characters.mjs)`);
  else if (createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16) !== f.sha256) problems.push(`${f.file}: does not match content/characters.lock.json`);
  if (f.triangles > manifest.characterBudgets.maxTriangles) problems.push(`${f.file}: ${f.triangles} triangles exceeds budget ${manifest.characterBudgets.maxTriangles}`);
  if (f.bytes > manifest.characterBudgets.maxBytes) problems.push(`${f.file}: ${f.bytes} bytes exceeds budget ${manifest.characterBudgets.maxBytes}`);
  ship({
    file: f.file,
    sha256: f.sha256,
    triangles: f.triangles,
    bytes: f.bytes,
    source: f.source,
    // Community downloads name the model and the download's file date.
    title: `${packs.map((p) => p.title).join(' + ')}${f.model ? `: ${f.model} (download dated ${f.date})` : ''}`,
    creator: [...new Set(packs.map((p) => p.creator))].join(', '),
    url: packs.map((p) => p.url).join(' '),
    license: [...new Set(packs.map((p) => p.license))].join(', '),
    modifications: [...(CHAR_MODS[f.role] ?? []).map((m) => (f.landmarks === 'found' ? m.replace('joints placed by hand', "joints found from the mesh's silhouette (tools/content/landmarks.mjs)") : m)).map((m) => (f.surface === 'rebake' ? REBAKED_MODS[m] ?? m : m)), ...(f.lodTriangles ? ['low-detail copy of each mesh added'] : []), ...(f.hands ? ['hands measured and the fingers weighted to the rig\'s finger joints (tools/content/hands.mjs)'] : []), ...(f.graft ? [`new hand geometry: the hands replaced by the rig's own (Quaternius Universal Base Characters, CC0, the athlete body part), fitted to them (tools/content/handgraft.mjs)`] : []), ...(f.rig === 'owner' ? ['the models rigged and animated by the owner on their Meshy account; the clips are that work'] : [])],
  }, ...packs);
}
const CHAR_DIR = join(ROOT, 'packages/client/public/characters');
for (const f of existsSync(CHAR_DIR) ? readdirSync(CHAR_DIR, { recursive: true }) : []) {
  const rel = `characters/${String(f).replaceAll('\\', '/')}`;
  if (/\.(glb|jpg|png)$/.test(rel) && !charFiles.has(rel)) problems.push(`${rel}: not in content/characters.lock.json`);
}
console.log(`checked ${charEntries.length} character files`);

// ---------------------------------------------------------------- creatures
// NPC creature models, prepared from the pack downloads by
// tools/content/prepare-creatures.mjs (the Bestiary pack's licence forbids
// redistributing its raw files, so they never enter the repo). Besides the
// free tiers and our own, only the old creatures still listed (legacy-packs.mjs)
// may be under the Quaternius Asset Licence: game-ready models inside the game,
// raw files never redistributed.
const CREATURE_LICENCE = /^CC0-1\.0$|^CC-BY-(3|4)\.0$|^Owned$/;
const OLD_CREATURE_LICENCE = /^LicenseRef-Quaternius-QAL-1\.0$/;
const creatureLock = JSON.parse(readFileSync(join(ROOT, 'content/creatures.lock.json'), 'utf8'));
const creatureFiles = new Set();
for (const f of creatureLock.files) {
  creatureFiles.add(f.file);
  const pack = manifest.packs[f.source];
  if (!pack) {
    problems.push(`${f.file}: unknown pack ${f.source}`);
    continue;
  }
  if (!existsSync(join(ROOT, pack.licenseFile))) problems.push(`${f.file}: licence file missing (${pack.licenseFile})`);
  if (!CREATURE_LICENCE.test(pack.license) && !(OLD_CREATURE_LICENCE.test(pack.license) && legacy.files.includes(f.file))) problems.push(`${f.file}: licence ${pack.license} is not an approved tier`);
  const path = join(ROOT, 'packages/client/public', f.file);
  if (!existsSync(path)) problems.push(`${f.file}: missing (run node tools/content/prepare-creatures.mjs <downloads dir>)`);
  else if (createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16) !== f.sha256) problems.push(`${f.file}: does not match content/creatures.lock.json`);
  if (f.triangles > manifest.characterBudgets.maxTriangles) problems.push(`${f.file}: ${f.triangles} triangles exceeds budget ${manifest.characterBudgets.maxTriangles}`);
  if (f.bytes > manifest.characterBudgets.maxBytes) problems.push(`${f.file}: ${f.bytes} bytes exceeds budget ${manifest.characterBudgets.maxBytes}`);
  ship({
    file: f.file,
    sha256: f.sha256,
    triangles: f.triangles,
    bytes: f.bytes,
    source: `${f.source}/${f.src}`,
    title: pack.title,
    creator: pack.creator,
    url: pack.url,
    license: pack.license,
    modifications: f.src.endsWith('.fbx')
      ? ['converted from FBX to glTF with its own skeleton and clips (renamed, the attack trimmed, still tracks dropped)', 'scaled to 1.8 m and stood on the ground', 'palette texture embedded']
      : ['simplified', 'textures downscaled and embedded', f.clips.length > 1 ? 'our character rig clips retargeted onto its skeleton' : 'idle clip kept'],
  }, pack);
}
const CREATURE_DIR = join(ROOT, 'packages/client/public/creatures');
for (const f of existsSync(CREATURE_DIR) ? readdirSync(CREATURE_DIR) : []) if (!creatureFiles.has(`creatures/${f}`)) problems.push(`creatures/${f}: not in content/creatures.lock.json`);
console.log(`checked ${creatureLock.files.length} creatures`);

// ---------------------------------------------------------------- textures and props
// Prepared by tools/content/prepare-textures.mjs and prepare-props.mjs; their
// lock files record what they wrote, and this checks the shipped files against them.
function checkLocked(lockPath, dir, packFor, budgets, modifications, prepare) {
  const lockFile = JSON.parse(readFileSync(join(ROOT, lockPath), 'utf8'));
  const files = new Set();
  for (const f of lockFile.files) {
    files.add(f.file);
    const pack = packFor(f);
    if (!pack) {
      problems.push(`${f.file}: unknown pack`);
      continue;
    }
    if (!existsSync(join(ROOT, pack.licenseFile))) problems.push(`${f.file}: licence file missing (${pack.licenseFile})`);
    // `Owned`: pieces the team made itself (the Style Pack props and facades, modelled in code).
    // `LicenseRef-Free-Use`: an author's grant to use the models in any project with no conditions at all
    // (the household items); accepted like the credit-only tier, and credited the same way.
    // `LicenseRef-Purchased`: a pack the owner bought a full licence for (always allowed, owner 2026-11-01; CLAUDE.md
    // "Content rules"), recorded with its licence's name in the pack's title and licence file.
    if (!/^CC0-1\.0$|^CC-BY-(3|4)\.0$|^Owned$|^LicenseRef-Free-Use$|^LicenseRef-Purchased$/.test(pack.license)) problems.push(`${f.file}: licence ${pack.license} is not an approved tier`);
    const path = join(ROOT, 'packages/client/public', f.file);
    if (!existsSync(path)) problems.push(`${f.file}: missing (run ${prepare})`);
    else if (createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16) !== f.sha256) problems.push(`${f.file}: does not match ${lockPath}`);
    // Budget tiers (`budgets.tiers`): an entry marked `budget: "<tier>"` (a hero prop, a first-person weapon) is held
    // to that tier's caps instead of the default ones.
    const tier = f.budget ? budgets.tiers?.[f.budget] : budgets;
    if (!tier) problems.push(`${f.file}: unknown budget tier ${f.budget}`);
    const name = f.budget ? `${f.budget} budget` : 'budget';
    if (tier?.maxBytes && f.bytes > tier.maxBytes) problems.push(`${f.file}: ${f.bytes} bytes exceeds ${name} ${tier.maxBytes}`);
    if (tier?.maxTriangles && f.triangles > tier.maxTriangles) problems.push(`${f.file}: ${f.triangles} triangles exceeds ${name} ${tier.maxTriangles}`);
    if (tier?.maxLodTriangles && f.triangles > tier.maxLodTriangles && !(f.lodTriangles?.length ?? f.lodTriangles)) problems.push(`${f.file}: ${f.triangles} triangles and no lower level of detail (the ${name} asks for one above ${tier.maxLodTriangles})`);
    ship({
      file: f.file,
      sha256: f.sha256,
      ...(f.sourceSha256 ? { sourceSha256: f.sourceSha256 } : {}),
      ...(f.triangles !== undefined ? { triangles: f.triangles } : {}),
      bytes: f.bytes,
      source: f.asset ? `${pack.id ?? 'ambientcg'}:${f.asset}` : `${f.source}/${f.src}`,
      title: f.asset ? `${pack.title}: ${f.asset}` : f.title ? `${pack.title}: ${f.title}` : pack.title,
      creator: pack.creator,
      // A model's own page (its community post, content/guns.json `url`) where one is recorded, else its pack's.
      url: f.asset ? `https://ambientcg.com/view?id=${f.asset}` : f.url ?? pack.url,
      license: pack.license,
      modifications: typeof modifications === 'function' ? modifications(f, pack) : modifications,
    }, pack);
  }
  const full = join(ROOT, 'packages/client/public', dir);
  for (const f of existsSync(full) ? readdirSync(full) : []) if (!files.has(`${dir}/${f}`)) problems.push(`${dir}/${f}: not in ${lockPath}`);
  return lockFile.files.length;
}
const textureManifest = JSON.parse(readFileSync(join(ROOT, 'content/textures.json'), 'utf8'));
const textureCount = checkLocked('content/textures.lock.json', 'textures', () => textureManifest.pack, textureManifest.budgets, (f) => ['downscaled to 512 px', 'colour, normal and emission maps only', ...(f.map === 'color' && textureManifest.adjust?.[f.asset]?.contrast ? [`contrast lowered to ${textureManifest.adjust[f.asset].contrast}`] : []), ...(f.map === 'color' && textureManifest.adjust?.[f.asset]?.gain ? [`red, green and blue times ${textureManifest.adjust[f.asset].gain.join(', ')}`] : [])], 'node tools/content/prepare-textures.mjs');
// The prop surfaces (tools/content/surfaces.mjs): their mapping files checked, their shared pictures locked.
try {
  loadSurfaces();
} catch (e) {
  problems.push(String(e.message ?? e));
}
const surfaceCount = checkLocked('content/surfaces.lock.json', 'surfaces', () => textureManifest.pack, { maxBytes: 160000 }, ['packed into one Babylon detail map at 256 px (high-passed brightness, normal, roughness) with tileable grime worked into brightness and roughness; WebP'], 'node tools/content/surfaces.mjs');
const propManifest = loadPropManifest();
const propById = new Map(propManifest.props.map((p) => [`props/${p.id}.glb`, p]));
const propCount = checkLocked(
  'content/props.lock.json',
  'props',
  (f) => propManifest.packs[f.source],
  propManifest.budgets,
  (f, pack) => (pack.nature ? ['converted to glTF (FBX via three.js FBXLoader)', 'turned, centred, stood on the ground and scaled to metres', 'decimated with meshoptimizer (leaf masses rebuilt on a voxel grid first), with lower levels of detail and, for trees, a camera-facing picture card for the distance', "colour map baked into one colour per face (no image shipped but the card's)", 'emissive and metal/roughness/normal maps dropped']  : pack.meshy ? [/\.glb$/i.test(f.src) ? "read from Meshy's textured GLB download (base colour map only)" : 'converted to glTF (FBX via three.js FBXLoader)', propById.get(f.file)?.meshSurface === 'texture' ? "simplified keeping the download's own texture charts (seam-aware; tools/content/meshy-mesh.mjs)" : 'simplified with the texture seams closed, the colour map painted afresh onto new flat charts from the full download (tools/content/meshy-mesh.mjs)', ...(propById.get(f.file)?.stone ? ['colour map turned to stone'] : []), ...(propById.get(f.file)?.paintOut ? ['markings painted out of the colour map (a logo)'] : []), ...(propById.get(f.file)?.dropHidden ? ['triangles nothing outside can see dropped'] : []), ...(f.normalMap ? ['normal map baked from the full download onto the cut mesh (its own normal map included; tangents added)'] : []), ...(f.lodTriangles ? ['lower level of detail added'] : []), 'turned to face +Z, centred, stood on the ground and scaled to metres', ...(propById.get(f.file)?.cut ? ['openings cut through the model (doors)'] : []), `maps re-encoded as JPEGs (${propById.get(f.file)?.textureSize ?? pack.textureSize} px colour)`] : pack.convert ? [/\.fbx(#|$)/i.test(f.src) ? 'converted to glTF (FBX via three.js FBXLoader)' : 'read from the glTF in the download', 'turned to face +Z, centred, stood on the ground and scaled to metres', pack.flatten || propById.get(f.file)?.flatten ? 'photo textures replaced by one flat colour per face (no image shipped)' : pack.colors ? 'untextured materials given flat colours (per material, some pieces banded by height)' : pack.textureSize ? `embedded maps re-encoded as ${pack.textureSize} px JPEGs` : pack.untextured ? "untextured: each material keeps the pack's own colour" : 'palette texture embedded'] : pack.download && pack.images ? ['turned to face +Z, centred and stood on the ground', 'textures downscaled and embedded, metal/roughness maps dropped', ...(f.src.includes(' + ') ? ['kit pieces combined'] : [])] : pack.license === 'Owned' ? [`built in code by ${pack.url}`, 'centred, stood on the ground and scaled to metres'] : ['centred, stood on the ground and scaled to metres', 'texture embedded']).concat(f.surfaces ? [`colours mapped to shared surfaces (${f.surfaces.join(', ')}): roughness, metalness and box-projected detail coordinates (tools/content/surfaces.mjs)`] : []).concat((propById.get(f.file)?.leaveOut ?? []).map((r) => `${r.what} left out`)).concat(pack.nature ? [] : ["materials keyed to the pack's material atlas, flat colours moved into the vertices (tools/content/prop-atlas.mjs)"]),
  'node tools/content/prepare-props.mjs',
);
const skyManifest = JSON.parse(readFileSync(join(ROOT, 'content/skies.json'), 'utf8'));
const skyPacks = Object.fromEntries(
  skyManifest.skies.map((s) => [s.id, { title: s.title, creator: s.authors, url: `https://polyhaven.com/a/${s.source}`, license: skyManifest.license, licenseFile: 'assets-src/polyhaven/License.txt' }]),
);
const skyCount = checkLocked('content/skies.lock.json', 'skies', (f) => skyPacks[f.source], { maxBytes: 400000 }, ['tonemapped photo scaled to a 2048 × 1024 equirectangular JPEG', 'colour graded where content/skies.json gives a grade (night)'], 'node tools/content/prepare-skies.mjs');
const cityManifest = JSON.parse(readFileSync(join(ROOT, 'content/city.json'), 'utf8'));
const cityCount = checkLocked('content/city.lock.json', 'city', () => cityManifest.pack, cityManifest.budgets, ['scaled by 4/3 (buildings fitted to whole cells)', 'variant materials merged, normal and ORM maps dropped, colour maps shrunk', 'interior wall faces removed; buildings simplified'], 'node tools/content/prepare-city.mjs <kit folder>');
const packsManifest = JSON.parse(readFileSync(join(ROOT, 'content/packs.json'), 'utf8'));
const packFileCount = checkLocked(
  'content/packs.lock.json',
  'packs',
  (f) => packsManifest.packs[f.source],
  packsManifest.budgets,
  (f, pack) => (pack.download ? ['fitted to whole cells (centred, stood on the ground, uniform scale)', 'colour map embedded as a palette PNG and reused as a faint emissive map (night city)'] : ['modelled in code by tools/content/prepare-packs.mjs']),
  'node tools/content/prepare-packs.mjs [--downloads <dir>]',
);
const gunsManifest = JSON.parse(readFileSync(join(ROOT, 'content/guns.json'), 'utf8'));
const gunByFile = new Map(gunsManifest.models.map((m) => [`models/${m.out}`, m]));
const gunCount = checkLocked(
  'content/guns.lock.json',
  'models/guns',
  (f) => gunsManifest.packs[f.source],
  gunsManifest.budgets,
  (f, pack) => {
    // A held copy (`tier`: medium, high) is its world copy's entry with sharper maps.
    const entry = gunByFile.get(f.heldOf ?? f.file);
    const sizes = f.tier === 'high' ? 'colour map 2048 px, normal map 1024, metal/roughness 512' : f.tier === 'medium' ? 'colour map 1024 px, normal map 512, metal/roughness 256' : null;
    const finish = entry?.pbr ? 'its own metal and roughness kept (glTF metallicRoughnessTexture), not made matte' : entry?.roughness !== undefined ? `non-metal material, roughness ${entry.roughness}` : 'matte material';
    const shipped = sizes ? `the held copy for ${f.tier === 'high' ? 'High' : 'Medium'} graphics: ${sizes}; no lower level of detail` : `colour map shrunk to ${entry?.textureSize ?? 512} px${entry?.pbr ? ', metal/roughness to 256' : ''}`;
    if (pack.meshy)
      return [
        pack.glb ? `read from Meshy's textured GLB download (${entry?.pbr ? 'base colour, normal and metal/roughness maps' : 'base colour map only'})` : 'converted to glTF (FBX via three.js FBXLoader)',
        'simplified with the texture seams closed, the colour map painted afresh onto new flat charts from the full download (tools/content/meshy-mesh.mjs)',
        ...(entry?.pbr ? ['metal/roughness map painted into the same charts from the same rays'] : []),
        ...(/markings painted out/.test(f.src) ? ['lettering and logos painted out of the colour map'] : []),
        ...(entry?.metalDarken !== undefined ? ['bare metal parts (its metal/roughness map) darkened into the colour map'] : []),
        ...(entry?.glow ? [`glowing parts recoloured to ${entry.glow.color}, with an emissive map of them`] : []),
        ...(f.normalMap ? ['normal map baked from the full download onto the cut mesh (its own normal map included; tangents added)'] : []),
        ...(f.lodTriangles ? ['lower level of detail added'] : []),
        ...(entry?.rows ? ['made longer by repeating rows of its own pattern, its windows cut open with one pane each (tools/content/rows.mjs)'] : []),
        ...(entry?.plate ? ['a flat deck plate added under the floor where the cut left holes in it, coloured like the floor (tools/content/deck-plate.mjs)'] : []),
        ...(f.interiorOf ? [`the cockpit of ${f.interiorOf}: cropped to a box in its frame from the same download, cut far less, with colour and normal maps of its own; placed exactly as the body`] : []),
        /^models\/vehicles\//.test(f.file) ? 'turned so its front faces +Z, centred and scaled' : 'turned so the barrel runs along +Z, centred and scaled',
        // (Entries from before the texture tiers keep their one line.)
        ...(entry?.pbr || sizes ? [shipped, finish] : [`${shipped}, ${finish}`]),
      ];
    if (entry?.maps || entry?.materials)
      return [
        'converted to glTF (FBX via three.js FBXLoader), its objects joined into one mesh',
        "the pack's own maps put on it: colour, normal (a DirectX map's green channel flipped for glTF), metal and roughness packed into glTF's metallicRoughnessTexture",
        ...(entry.move ? [`moved back into place: ${Object.keys(entry.move).join(', ')} (laid out beside the model for show in the download)`] : []),
        ...(f.lodTriangles ? ['lower level of detail added'] : []),
        entry.height ? 'centred and scaled to its height' : 'turned so the barrel runs along +Z, centred and scaled',
        shipped,
        finish,
        'vertices quantized',
      ];
    return ['turned so the barrel runs along +Z, centred and scaled', 'colour map shrunk to 512 px, normal map to 256 px, matte material'];
  },
  'node tools/content/prepare-guns.mjs --downloads <dir>',
);
// The weapon attachments of our own (tools/content/attachments-own.mjs): made in code, owned; files locked.
const ownAttachments = JSON.parse(readFileSync(join(ROOT, 'content/attachments-own.lock.json'), 'utf8'));
const ownAttachmentCount = checkLocked('content/attachments-own.lock.json', 'models/attachments', () => ownAttachments.pack, ownAttachments.budgets, ['generated in code (tools/content/attachments-own.mjs): plain geometry, one material, a 32 px palette picture'], 'node tools/content/attachments-own.mjs');
console.log(`checked ${ownAttachmentCount} attachments of our own`);
const vfxManifest = JSON.parse(readFileSync(join(ROOT, 'content/vfx.json'), 'utf8'));
const vfxCount = checkLocked('content/vfx.lock.json', 'vfx', (f) => vfxManifest.packs[f.source], vfxManifest.budgets, (f) => (f.file.endsWith('.json') ? ['effect settings read from the Godot scenes and materials into JSON (tools/content/prepare-vfx.mjs); the shaders redrawn for Babylon.js', ...(f.source === 'binbun-muzzle-flash' ? [] : ['only the effects the game plays (content/vfx.json map)'])] : f.source === 'binbun-muzzle-flash' ? ['textures packed into one grey atlas, 256 px each'] : ['texture an effect the game plays samples, shrunk to at most 256 px, WebP']), 'node tools/content/prepare-vfx.mjs --downloads <dir>');
problems.push(...checkFxMap());
console.log(`checked ${vfxCount} effect files`);
const gearManifest = JSON.parse(readFileSync(join(ROOT, 'content/gear.json'), 'utf8'));
const gearCount = checkLocked(
  'content/gear.lock.json',
  'gear',
  (f) => gearManifest.packs[f.source],
  gearManifest.budgets,
  ['simplified with the texture seams closed, the colour map painted afresh onto new flat charts from the full download (tools/content/meshy-mesh.mjs)', 'colour map only, a 512 px JPEG', 'turned and fitted to the head in skull radii', 'vertices quantized'],
  'node tools/content/prepare-gear.mjs --downloads <dir>',
);
console.log(`checked ${gearCount} gear models`);
// The painted characters (tools/content/character-art.mjs): a backdrop and a tile of each painting. The paintings themselves never ship.
const artManifest = JSON.parse(readFileSync(join(ROOT, 'content/character-art.json'), 'utf8'));
const artCount = checkLocked(
  'content/character-art.lock.json',
  'art/characters',
  (f) => artManifest.packs[f.source],
  { maxBytes: artManifest.pictures.backdrop.atMost, tiers: { tile: { maxBytes: artManifest.pictures.tile.maxBytes } } },
  (f) => [...(f.mirror ? ['mirrored (its figure stands on the right in all of them)'] : []), ...(f.crop ? [`a square cut from the painting (${f.crop.join(', ')}: its \`grid\` in content/character-art.json) and scaled to ${f.width} px`] : ['the whole painting at its own size']), `encoded to WebP, quality ${f.quality}`],
  "node tools/content/character-art.mjs <the paintings' folder>",
);
console.log(`checked ${artCount} pictures of painted characters`);
// The maps' paintings (tools/content/map-backdrops.mjs): what Match Setup stands on for a map that has one. The paintings themselves never ship.
const backdropManifest = JSON.parse(readFileSync(join(ROOT, 'content/map-backdrops.json'), 'utf8'));
const backdropCount = checkLocked('content/map-backdrops.lock.json', 'maps/backdrops', () => backdropManifest.pack, backdropManifest.budgets, (f) => [f.crop ? `the piece ${f.crop.join(', ')} of the painting scaled to ${f.width} × ${f.height}` : 'the whole painting at its own size', `encoded to WebP, quality ${f.quality}`], "node tools/content/map-backdrops.mjs <the paintings' folder>");
console.log(`checked ${backdropCount} map paintings`);
// The marks rounds leave (tools/content/impact-marks.mjs): the bullet cells of GPT's sheet and the plain hole on one picture. The sheet itself never ships.
const marksManifest = JSON.parse(readFileSync(join(ROOT, 'content/impact-marks.json'), 'utf8'));
const marksCount = checkLocked('content/impact-marks.lock.json', 'marks', () => marksManifest.pack, marksManifest.budgets, (f) => [f.file.includes('/blast_') ? 'one blast mark cut from the sheet' : 'the 40 bullet marks of the sheet set beside the plain hole the game drew before', "the clear texels' colour taken from the painted ones nearest", ...(f.file.endsWith('.low.webp') ? ['half the size, for Low graphics'] : []), 'encoded to lossless WebP'], "node tools/content/impact-marks.mjs <the sheet's folder>");
console.log(`checked ${marksCount} pictures of impact marks`);
// The procedural environment (tools/content/environment.mjs): generated in code from seeds, owned; its files locked.
const envManifest = JSON.parse(readFileSync(join(ROOT, 'content/environment.json'), 'utf8'));
const envCount = checkLocked('content/environment.lock.json', 'env', () => envManifest.pack, { maxBytes: envManifest.budgets.maxBytes }, (f) => (f.file.endsWith('.glb') ? ['generated in code from its seed (tools/content/environment.mjs): levels of detail and a two-card stand-in for the distance'] : ['drawn in code from seeded noise (tools/content/env/textures.mjs)']), 'node tools/content/environment.mjs');
console.log(`checked ${envCount} environment files`);

// The kit props (tools/content/kitprops.mjs): simple man-made props generated in code from seeds, owned; files locked.
const kitManifest = JSON.parse(readFileSync(join(ROOT, 'content/kitprops.json'), 'utf8'));
const kitCount = checkLocked('content/kitprops.lock.json', 'kit', () => kitManifest.pack, { maxBytes: kitManifest.budgets.maxBytes, tiers: Object.fromEntries(Object.entries(kitManifest.budgets.maxBytesByKind ?? {}).map(([kind, maxBytes]) => [kind, { maxBytes }])) }, (f) => (f.src === 'weathering' ? ['generated in code (tools/content/kit/weathering.mjs): tiling rust and streak fields, lossless WebP'] : ['generated in code from its seed (tools/content/kitprops.mjs): plain geometry and vertex colours, levels of detail for the distance']), 'node tools/content/kitprops.mjs');
console.log(`checked ${kitCount} kit-prop files`);
console.log(`checked ${textureCount} texture files, ${surfaceCount} prop surfaces, ${propCount} props, ${skyCount} skies, ${cityCount} city files, ${packFileCount} style pack files and ${gunCount} gun models`);

// Map pictures (tools/content/capture-map-shots.mjs): one 640×360 JPEG per shipped (not retired, not test) map, within budget, nothing else.
const SHOTS_DIR = join(ROOT, 'packages/client/public/maps/shots');
const SHOT_MAX_BYTES = 60 * 1024;
/** Width and height from a JPEG's start-of-frame marker. */
function jpegSize(buf) {
  for (let i = 2; i + 9 < buf.length; ) {
    if (buf[i] !== 0xff) return null;
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) return { width: buf.readUInt16BE(i + 7), height: buf.readUInt16BE(i + 5) };
    i += 2 + len;
  }
  return null;
}
const retiredSrc = readFileSync(join(ROOT, 'packages/shared/src/map/retired.ts'), 'utf8');
// (RETIRED_MAPS only: the training maps after it keep their picture, which the loading screen shows.)
const retiredBlock = retiredSrc.slice(retiredSrc.indexOf('new Set(['), retiredSrc.indexOf(']);', retiredSrc.indexOf('new Set([')));
const retiredMaps = new Set([...retiredBlock.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]));
/** Test maps (metadata.testOnly: maps/test_coverage.json) have no map card, so no picture either. */
const isTestMap = (f) => {
  try {
    return JSON.parse(readFileSync(join(ROOT, 'maps', f), 'utf8')).metadata?.testOnly === true;
  } catch {
    return false;
  }
};
const shotNames = new Set(readdirSync(join(ROOT, 'maps')).filter((f) => f.endsWith('.json') && !retiredMaps.has(f.slice(0, -5)) && !isTestMap(f)).map((f) => `${f.slice(0, -5)}.jpg`));
let shotBytes = 0;
for (const name of shotNames) {
  const path = join(SHOTS_DIR, name);
  if (!existsSync(path)) {
    problems.push(`maps/shots/${name}: missing (run tools/content/capture-map-shots.mjs)`);
    continue;
  }
  const buf = readFileSync(path);
  shotBytes += buf.length;
  const size = jpegSize(buf);
  if (!size || size.width !== 640 || size.height !== 360) problems.push(`maps/shots/${name}: must be a 640×360 JPEG`);
  if (buf.length > SHOT_MAX_BYTES) problems.push(`maps/shots/${name}: ${buf.length} bytes exceeds budget ${SHOT_MAX_BYTES}`);
}
for (const f of existsSync(SHOTS_DIR) ? readdirSync(SHOTS_DIR) : []) if (!shotNames.has(f)) problems.push(`maps/shots/${f}: not a shipped map's picture`);
console.log(`checked ${shotNames.size} map pictures (${(shotBytes / 1024).toFixed(0)} KB)`);
const story = await storyPictureProblems(ROOT);
problems.push(...story.problems);
console.log(`checked ${story.count} Story pictures (${(story.bytes / 1024).toFixed(0)} KB)`);

// MapMaker palette pictures (tools/content/build-palette-atlas.mjs): every shipped tile, prop and
// vehicle/turret has a cell in an atlas (one per Style Pack's tiles, per content pack's props, and
// vehicles), made from its current model or definition (same hash); the atlases are WebP sprite sheets
// of the right size, each and all within budget, the index too, and nothing else is there.
const THUMBS_DIR = join(ROOT, 'packages/client/public/thumbs');
const ATLAS_MAX_BYTES = 400 * 1024;
const ATLAS_TOTAL_MAX_BYTES = 3 * 1024 * 1024;
/** The index MapMaker loads first (about 60 bytes a piece). */
const ATLAS_INDEX_MAX_BYTES = 160 * 1024;
const ATLAS_FIX = 'run pnpm content:rebuild';
/** Width and height of a WebP (lossy, lossless or extended). */
function webpSize(buf) {
  if (buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WEBP') return null;
  const chunk = buf.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
  if (chunk === 'VP8L') {
    const b = buf.readUInt32LE(21);
    return { width: 1 + (b & 0x3fff), height: 1 + ((b >> 14) & 0x3fff) };
  }
  if (chunk === 'VP8 ') return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
  return null;
}
const atlasManifestPath = join(THUMBS_DIR, 'palette.json');
if (!existsSync(atlasManifestPath)) problems.push(`thumbs/palette.json: missing (${ATLAS_FIX})`);
else {
  const atlas = JSON.parse(readFileSync(atlasManifestPath, 'utf8'));
  if (atlas.version !== 2) problems.push(`thumbs/palette.json: version ${atlas.version}, not 2 (${ATLAS_FIX})`);
  // The index: one entry per atlas with its pieces in cell order as [key, source hash].
  const items = {};
  for (const [group, a] of Object.entries(atlas.atlases ?? {})) (a.items ?? []).forEach(([key, hash], i) => (items[key] = [group, i, hash]));
  const pieces = JSON.parse(execFileSync(process.execPath, ['--experimental-transform-types', '--no-warnings', join(ROOT, 'tools/content/palette-items.ts')], { cwd: ROOT, maxBuffer: 64 << 20 }).toString());
  const missing = [];
  const stale = [];
  for (const p of pieces) {
    const it = items[p.key];
    if (!it) missing.push(p.key);
    else if (it[2] !== p.hash || it[0] !== p.group) stale.push(p.key);
  }
  const list = (keys) => `${keys.slice(0, 8).join(', ')}${keys.length > 8 ? ` and ${keys.length - 8} more` : ''}`;
  if (missing.length) problems.push(`thumbs/palette.json: no palette picture for ${missing.length} shipped pieces: ${list(missing)} (${ATLAS_FIX})`);
  if (stale.length) problems.push(`thumbs/palette.json: ${stale.length} palette pictures are out of date (model, tile or pack changed): ${list(stale)} (${ATLAS_FIX})`);
  const shipped = new Set(pieces.map((p) => p.key));
  const extra = Object.keys(items).filter((k) => !shipped.has(k));
  if (extra.length) problems.push(`thumbs/palette.json: pictures of pieces that aren't shipped: ${list(extra)} (${ATLAS_FIX})`);
  const names = Object.keys(atlas.atlases ?? {});
  if (names.join('\n') !== [...names].sort().join('\n')) problems.push(`thumbs/palette.json: atlases not sorted by name (${ATLAS_FIX})`);
  let atlasBytes = 0;
  const files = new Set(['palette.json']);
  for (const [group, a] of Object.entries(atlas.atlases ?? {})) {
    files.add(a.file);
    if (!a.file.startsWith(`${group}.`)) problems.push(`thumbs/${a.file}: atlas ${group}'s file must be named ${group}.<hash>.webp`);
    const path = join(THUMBS_DIR, a.file);
    if (!existsSync(path)) {
      problems.push(`thumbs/${a.file}: missing (${ATLAS_FIX})`);
      continue;
    }
    const buf = readFileSync(path);
    atlasBytes += buf.length;
    const count = a.items?.length ?? 0;
    const size = webpSize(buf);
    if (!count || a.rows !== Math.ceil(count / atlas.cols)) problems.push(`thumbs/palette.json: atlas ${group} lists ${count} pieces in ${a.rows} rows`);
    if (a.bytes !== buf.length) problems.push(`thumbs/palette.json: atlas ${group} says ${a.bytes} bytes, its file has ${buf.length}`);
    if (!size || size.width !== atlas.cols * atlas.cell || size.height !== a.rows * atlas.cell) problems.push(`thumbs/${a.file}: must be a ${atlas.cols * atlas.cell}×${a.rows * atlas.cell} WebP`);
    if (buf.length > ATLAS_MAX_BYTES) problems.push(`thumbs/${a.file}: ${buf.length} bytes exceeds budget ${ATLAS_MAX_BYTES}`);
  }
  if (atlasBytes > ATLAS_TOTAL_MAX_BYTES) problems.push(`thumbs: atlases total ${atlasBytes} bytes, over budget ${ATLAS_TOTAL_MAX_BYTES}`);
  const indexBytes = statSync(atlasManifestPath).size;
  if (indexBytes > ATLAS_INDEX_MAX_BYTES) problems.push(`thumbs/palette.json: ${indexBytes} bytes, over budget ${ATLAS_INDEX_MAX_BYTES}`);
  if (atlas.cell > 128) problems.push(`thumbs/palette.json: ${atlas.cell} px cells are over 128 px`);
  for (const f of readdirSync(THUMBS_DIR)) if (!files.has(f)) problems.push(`thumbs/${f}: not part of the palette atlas (${ATLAS_FIX})`);
  console.log(`checked ${pieces.length} palette pictures in ${names.length} atlases (${(atlasBytes / 1024).toFixed(0)} KB, index ${(indexBytes / 1024).toFixed(0)} KB)`);
}

// Who made each file (legacy-packs.mjs): nothing by the two old packs' makers but the files on their list, and every file on it.
{
  const licences = new Map();
  const licenceText = (file) => licences.get(file) ?? (licences.set(file, existsSync(join(ROOT, file)) ? readFileSync(join(ROOT, file), 'utf8') : ''), licences.get(file));
  problems.push(...makerProblems(shipped, legacy, licenceText));
  console.log(`checked who made ${shipped.length} files (${legacy.files.length} old ones by ${legacy.makers.join(' and ')} listed)`);
}

// The data tables (weapons, vehicles, NPC roles, pickups, weapon sets, materials, surface types, tiles, set pieces, the old packs'
// props) and the measured hit shapes (hitboxes): their content checks, and the generated files and codes lock up to date.
// prop-openings: no prop's collision fills an opening it doesn't say why it fills (docs/CONTENT_PIPELINE.md, "Prop collision").
for (const gen of ['legacy-packs', 'weapons', 'vehicles', 'npcs', 'pickups', 'weapon-sets', 'roulette', 'match-play', 'materials', 'surface-types', 'tiles', 'setpieces', 'hitboxes', 'environment', 'kitprops', 'prop-contacts', 'sight-fit', 'optics', 'attachments', 'gun-pieces', 'prop-openings', 'map-cards', 'character-art', 'impact-marks']) {
  if (!check || filesOnly) break;
  try {
    execFileSync(process.execPath, [join(ROOT, `tools/content/${gen}.mjs`), '--check'], { cwd: ROOT, stdio: 'inherit' });
  } catch {
    problems.push(`tools/content/${gen}.mjs --check failed (above)`);
  }
}

// One asset a line, sorted by file: branches that add or rebuild different files change different lines.
problems.push(...lockProblems());
ledger.assets.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));
const ledgerText = `{\n  "$comment": ${JSON.stringify(ledger.$comment)},\n  "assets": [\n${ledger.assets.map((a) => `    ${JSON.stringify(a)}`).join(',\n')}\n  ]\n}\n`;
if (check) {
  if (!existsSync(LEDGER) || readFileSync(LEDGER, 'utf8') !== ledgerText) problems.push('content/provenance.json is out of date (run pnpm content:build)');
} else writeFileSync(LEDGER, ledgerText);

if (problems.length) {
  for (const p of problems) console.error(`ERROR ${p}`);
  process.exit(1);
}
console.log(check ? `content OK${filesOnly ? ' (the shipped files; not the data tables)' : ''}` : `wrote ${manifest.models.length} models, ${soundFiles.size} sounds and content/provenance.json`);
