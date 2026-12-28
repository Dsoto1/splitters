// A clip set: clips from rigged Meshy "All Animations" downloads (Mixamo joint names), retargeted onto the game's
// rig (retarget.mjs) and written as one small GLB of the rig's joints and those clips
// (packages/client/public/characters/<id>_clips.glb). Every character built on the rig plays them: looks move with
// the default set (DEFAULT_CLIP_SET in packages/shared/src/content/looks.ts) unless their manifest names another
// (`clips`) or opts out (`clips: false`); docs/CHARACTERS.md. Two kinds of set:
//   - a shared set, content/clip-sets/<id>.json: each clip taken from whichever download does it best (`sources`
//     record each download's model and licence, `clips` which clip comes from which). Built here:
//       node tools/content/clip-set.mjs --build <downloads dir> [<id> ...]
//     (writes the set and its entry in content/clip-sets.lock.json; pnpm content:build then records its provenance);
//   - one character's own (`clipsFrom` in its manifest), built with it by prepare-meshy-characters.mjs.
// Run on one download it only reports what its clips would give (speeds, directions):
//
//   node tools/content/clip-set.mjs <download.glb> [out.glb] [as=Source_Clip ...]
//
// The clips' natural ground speeds (m/s at the rig's size, from the planted foot) and directions go in the top
// node's extras ({ clips: { <as>: { speed, dir: [x, z], seconds, from } } }): the game plays each at the rate that
// keeps the feet still.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { RIG_FROM_MESHY, faceAhead, meshyName, retargetClip } from './retarget.mjs';
import { CLIP_SETS_LOCK, readClipSets } from './character-manifests.mjs';
import { writeLock } from './lockfile.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'packages/client/public/characters');
const RIG = join(OUT, 'rig.glb');
/** Frames a second the clips are sampled at (the downloads' own rate). */
const FPS = 30;

/** A skeleton (retarget.mjs) of a document's joints and every node above them, named by `nameOf`. */
function skeletonOf(doc, nameOf) {
  const joints = doc.getRoot().listSkins()[0]?.listJoints() ?? [];
  const nodes = [];
  const seen = new Set();
  const add = (n) => {
    if (seen.has(n)) return;
    const p = n.getParentNode();
    if (p) add(p);
    seen.add(n);
    nodes.push(n);
  };
  for (const j of joints) add(j);
  const index = new Map(nodes.map((n, i) => [n, i]));
  const names = nodes.map((n) => nameOf(n.getName()));
  return {
    nodes,
    names,
    parent: nodes.map((n) => (n.getParentNode() ? (index.get(n.getParentNode()) ?? -1) : -1)),
    rest: nodes.map((n) => ({ t: n.getTranslation(), q: n.getRotation(), s: n.getScale()[0] })),
  };
}

/** Each source joint's tracks in one animation: { r: [times, values], t: [times, values] } by Meshy name. */
function tracksOf(anim) {
  const tracks = {};
  let end = 0;
  for (const ch of anim.listChannels()) {
    const path = ch.getTargetPath();
    if (path !== 'rotation' && path !== 'translation') continue;
    const s = ch.getSampler();
    if (s.getInterpolation() === 'CUBICSPLINE') throw new Error(`${anim.getName()}: cubic spline keys are not read`);
    const name = meshyName(ch.getTargetNode().getName());
    const times = Array.from(s.getInput().getArray());
    end = Math.max(end, times[times.length - 1]);
    (tracks[name] ??= {})[path === 'rotation' ? 'r' : 't'] = [times, Array.from(s.getOutput().getArray())];
  }
  return { tracks, end };
}

/**
 * Retarget `clips` onto the rig: { as: source clip name } from `srcDoc`, or { as: { doc, clip, src } } each from its
 * own download (`src`: which one, recorded with the clip's measurements). Returns the clip set's document and each
 * clip's measurements.
 */
export async function clipSet(srcDoc, clips, rigDoc) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  rigDoc ??= await io.read(RIG);
  const skeletons = new Map();
  const skeleton = (doc) => {
    if (!skeletons.has(doc)) skeletons.set(doc, skeletonOf(doc, meshyName));
    return skeletons.get(doc);
  };
  const rig = skeletonOf(rigDoc, (n) => n);
  const out = new Document();
  const buffer = out.createBuffer();
  const scene = out.createScene('clips');
  // The rig's joints that the clips drive and every joint above them, at the rig's rest.
  const used = new Set();
  for (const name of Object.keys(RIG_FROM_MESHY)) for (let i = rig.names.indexOf(name); i >= 0 && !used.has(i); i = rig.parent[i]) used.add(i);
  const nodes = new Map();
  rig.nodes.forEach((n, i) => {
    if (!used.has(i)) return;
    const node = out.createNode(n.getName()).setTranslation(n.getTranslation()).setRotation(n.getRotation()).setScale(n.getScale());
    nodes.set(n.getName(), node);
    if (rig.parent[i] >= 0) nodes.get(rig.names[rig.parent[i]]).addChild(node);
    else scene.addChild(node);
  });
  const report = {};
  for (const [as, what] of Object.entries(clips)) {
    if (what && typeof what === 'object' && what.kept) {
      // A clip kept as built (its download isn't at hand): copied from the set's file as it is.
      copyClip(out, buffer, nodes, what.kept, as);
      report[as] = cutAs(out, as, what.cut, what.report);
      continue;
    }
    const { doc, clip: from, src: source, climb, cut } = typeof what === 'string' ? { doc: srcDoc, clip: what } : what;
    const anim = doc.getRoot().listAnimations().find((a) => a.getName() === from);
    if (!anim) throw new Error(`no clip ${from}${source ? ` in ${source}` : ''} (has ${doc.getRoot().listAnimations().map((a) => a.getName()).join(', ')})`);
    const src = skeleton(doc);
    const { tracks, end } = tracksOf(anim);
    const climbing = !!climb || isClimbClip(as);
    if (climbing && tracks.Hips?.r) tracks.Hips.r = faceAhead(tracks.Hips.r);
    const count = Math.max(2, Math.round(end * FPS) + 1);
    const times = Array.from({ length: count }, (_, i) => (i * end) / (count - 1));
    const r = retargetClip(src, tracks, times, rig, { climb: climbing });
    const input = out.createAccessor().setType('SCALAR').setArray(new Float32Array(times)).setBuffer(buffer);
    const a = out.createAnimation(as);
    const channel = (node, path, type, values) => {
      const output = out.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
      const sampler = out.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR');
      a.addSampler(sampler).addChannel(out.createAnimationChannel().setTargetNode(node).setTargetPath(path).setSampler(sampler));
    };
    for (const name of Object.keys(RIG_FROM_MESHY)) {
      const node = nodes.get(name);
      if (!node || !r.frames[0].has(name)) continue;
      // Each key on the same side as the one before (no long way round between keys).
      const values = [];
      let prev = null;
      for (const f of r.frames) {
        let q = f.get(name);
        if (prev && q[0] * prev[0] + q[1] * prev[1] + q[2] * prev[2] + q[3] * prev[3] < 0) q = q.map((x) => -x);
        values.push(...q);
        prev = q;
      }
      channel(node, 'rotation', 'VEC4', values);
    }
    channel(nodes.get('pelvis'), 'translation', 'VEC3', r.pelvis.flat());
    const measured = { from, ...(source ? { src: source } : {}), seconds: +end.toFixed(3), speed: +r.speed.toFixed(3), dir: r.dir.map((x) => +x.toFixed(3)), footDown: +r.footDown.toFixed(3), ...(r.rise !== undefined ? { rise: +r.rise.toFixed(3) } : {}) };
    report[as] = cutAs(out, as, cut, measured);
  }
  scene.listChildren()[0].setExtras({ clips: report });
  return { doc: out, report };
}

/** A ladder clip (clip_climb_*): retargeted on the spot, its rise measured instead of a ground speed (retarget.mjs climbInPlace). */
export const isClimbClip = (as) => /^clip_climb_/.test(as);

/** One animation of an already built clip set (`anim`, a gltf-transform Animation) copied into `out` as `as`, onto its nodes by name. */
function copyClip(out, buffer, nodes, anim, as) {
  const a = out.createAnimation(as);
  const inputs = new Map();
  for (const ch of anim.listChannels()) {
    const node = nodes.get(ch.getTargetNode()?.getName());
    if (!node) continue;
    const s = ch.getSampler();
    const src = s.getInput();
    if (!inputs.has(src)) inputs.set(src, out.createAccessor().setType('SCALAR').setArray(new Float32Array(src.getArray())).setBuffer(buffer));
    const output = out.createAccessor().setType(s.getOutput().getType()).setArray(s.getOutput().getArray().slice()).setNormalized(s.getOutput().getNormalized()).setBuffer(buffer);
    const sampler = out.createAnimationSampler().setInput(inputs.get(src)).setOutput(output).setInterpolation(s.getInterpolation());
    a.addSampler(sampler).addChannel(out.createAnimationChannel().setTargetNode(node).setTargetPath(ch.getTargetPath()).setSampler(sampler));
  }
}

/**
 * A clip's `cut` in its set (`{ use: [from, to], fps }`: the share of it the game plays, and the keys a second that takes), made on the
 * animation `as` of `out`: only that part, at that rate, the turns in 16 bits. For clips played by where a body is rather than by time
 * (the ladder's). Returns its measurements with the cut in them; one cut so already is left alone.
 */
export function cutAs(out, as, cut, report) {
  const same = (a, b) => JSON.stringify([a?.use, a?.fps]) === JSON.stringify([b?.use, b?.fps]);
  if (!cut || same(cut, report)) return report;
  if (report.use) throw new Error(`${as}: built cut to ${report.use} at ${report.fps} a second already; another cut needs its download`);
  const anim = out.getRoot().listAnimations().find((a) => a.getName() === as);
  const [from, to] = cut.use;
  const end = report.seconds;
  const seconds = (to - from) * end;
  const count = Math.max(2, Math.round(seconds * cut.fps) + 1);
  const at = Array.from({ length: count }, (_, i) => (i * seconds) / (count - 1));
  const times = new Map();
  for (const s of anim.listSamplers()) {
    const [input, output] = [s.getInput(), s.getOutput()];
    if (!times.has(input)) times.set(input, input.getArray());
    const [was, n] = [times.get(input), output.getElementSize()];
    const turns = n === 4;
    const values = at.flatMap((t) => sampleKeys(was, output, Math.min(was[was.length - 1], from * end + t), turns));
    output.setArray(turns ? Int16Array.from(values, (v) => Math.round(v * 32767)) : new Float32Array(values)).setNormalized(turns);
  }
  for (const input of times.keys()) input.setArray(new Float32Array(at));
  return { ...report, seconds: +seconds.toFixed(3), use: cut.use, fps: cut.fps };
}

/** An accessor's value at time `t` between its keys at `times` (a turn: the short way, one long again). */
function sampleKeys(times, output, t, turn) {
  let i = 0;
  while (i < times.length - 2 && times[i + 1] <= t) i++;
  const [a, b] = [output.getElement(i, []), output.getElement(i + 1, [])];
  const k = Math.max(0, Math.min(1, (t - times[i]) / (times[i + 1] - times[i] || 1)));
  const side = turn && a.reduce((sum, v, j) => sum + v * b[j], 0) < 0 ? -1 : 1;
  const v = a.map((x, j) => x + (side * b[j] - x) * k);
  const long = turn ? Math.hypot(...v) : 1;
  return v.map((x) => x / long);
}

/** Write a clip set; returns its bytes. */
export async function writeClipSet(doc, path) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const glb = await io.writeBinary(doc);
  writeFileSync(path, glb);
  return glb;
}

/**
 * Build the shared clip sets (content/clip-sets/<id>.json; `only`: just these ids) from the downloads in `dir`:
 * each set's file in packages/client/public/characters and its entry in content/clip-sets.lock.json (the others
 * kept as they were).
 */
export async function buildClipSets(dir, only) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const rigDoc = await io.read(RIG);
  const sets = readClipSets();
  for (const id of only ?? []) if (!sets.some((s) => s.id === id)) throw new Error(`no clip set content/clip-sets/${id}.json`);
  const old = existsSync(CLIP_SETS_LOCK) ? JSON.parse(readFileSync(CLIP_SETS_LOCK, 'utf8')) : { files: [] };
  const lock = { $comment: 'Generated by tools/content/clip-set.mjs --build. Do not edit by hand.', files: [] };
  const files = readdirSync(dir);
  for (const set of sets) {
    if (only && !only.includes(set.id)) {
      lock.files.push(...old.files.filter((f) => f.id === `${set.id}_clips`));
      continue;
    }
    // Each download the set takes a clip from, read once. A download not in the dir keeps its clips as built, when the
    // set's file and its lock entry have them from that same source and clip (KEEP=0: every download must be there).
    const docs = new Map();
    const findDownload = (key) => {
      const re = new RegExp(set.sources[key].file);
      return files.filter((f) => re.test(f)).sort().pop() ?? null;
    };
    const docOf = async (key) => {
      if (!docs.has(key)) {
        const file = findDownload(key);
        if (!file) throw new Error(`${set.id}: no download for ${key} (${set.sources[key].file}) in ${dir}`);
        docs.set(key, { file, doc: await io.read(join(dir, file)) });
      }
      return docs.get(key);
    };
    const was = old.files.find((f) => f.id === `${set.id}_clips`);
    const builtPath = join(OUT, `${set.id}_clips.glb`);
    const built = was && existsSync(builtPath) && process.env.KEEP !== '0' ? await io.read(builtPath) : null;
    const kept = new Map();
    const clips = {};
    for (const [as, c] of Object.entries(set.clips)) {
      const model = set.sources[c.from].community.model;
      const before = was?.clips?.[as];
      const anim = built?.getRoot().listAnimations().find((a) => a.getName() === as);
      if (!findDownload(c.from) && anim && before && before.from === c.clip && before.src === model) {
        clips[as] = { kept: anim, report: before, cut: c.cut };
        const builtFrom = was.src.split(/,\s*/);
        kept.set(c.from, builtFrom.find((f) => new RegExp(set.sources[c.from].file).test(f)) ?? `${model} (kept as built)`);
        continue;
      }
      clips[as] = { doc: (await docOf(c.from)).doc, clip: c.clip, src: model, cut: c.cut };
    }
    const { doc, report } = await clipSet(null, clips, rigDoc);
    const out = `${set.id}_clips.glb`;
    const glb = await writeClipSet(doc, join(OUT, out));
    for (const [as, r] of Object.entries(report)) console.log(`  ${as.padEnd(18)} ${r.src}, ${r.from}: ${r.seconds} s, ${r.speed} m/s${r.rise !== undefined ? `, rises ${r.rise} m/s` : ''}${clips[as].kept ? ' (kept as built)' : ''}`);
    console.log(`${out.padEnd(28)} ${Object.keys(report).length} clips ${(glb.byteLength / 1024).toFixed(0).padStart(6)} KB`);
    for (const [k, file] of kept) if (!docs.has(k)) docs.set(k, { file });
    const used = [...new Set(Object.values(set.clips).map((c) => c.from))];
    const PACK = { CC0: 'meshy-community-characters', owned: 'meshy-owned' };
    const dates = [...new Set(used.map((k) => set.sources[k].date))].sort();
    lock.files.push({
      role: 'meshy-clips',
      id: `${set.id}_clips`,
      source: [...new Set(used.map((k) => PACK[set.sources[k].license]))].join(', '),
      model: used.map((k) => set.sources[k].community.model).join(', '),
      date: dates[dates.length - 1],
      src: used.map((k) => docs.get(k).file).join(', '),
      ...(used.every((k) => set.sources[k].rig === 'owner') ? { rig: 'owner' } : {}),
      file: `characters/${out}`,
      sha256: createHash('sha256').update(glb).digest('hex').slice(0, 16),
      triangles: 0,
      bytes: glb.byteLength,
      clips: report,
    });
  }
  writeLock(CLIP_SETS_LOCK, lock);
  console.log(`wrote ${lock.files.length} clip sets and ${basename(CLIP_SETS_LOCK)}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === '--build') {
  const [dir, ...ids] = process.argv.slice(3);
  if (!dir) throw new Error('usage: clip-set.mjs --build <downloads dir> [<set id> ...]');
  await buildClipSets(dir, ids.length ? ids : undefined);
} else if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [file, outPath, ...pairs] = process.argv.slice(2);
  if (!file) throw new Error('usage: clip-set.mjs <download.glb> [out.glb] [as=Source_Clip ...]');
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(file);
  const names = doc.getRoot().listAnimations().map((a) => a.getName());
  const clips = pairs.length ? Object.fromEntries(pairs.map((p) => p.split('='))) : Object.fromEntries(names.map((n) => [n, n]));
  const { doc: set, report } = await clipSet(doc, clips);
  for (const [as, r] of Object.entries(report)) console.log(`${as.padEnd(40)} ${r.seconds.toFixed(2)} s  ${r.speed.toFixed(2)} m/s toward [${r.dir.join(', ')}], left foot down at ${r.footDown}  (from ${r.from})`);
  if (outPath && outPath !== '-') console.log(`wrote ${outPath}: ${((await writeClipSet(set, outPath)).byteLength / 1024).toFixed(0)} KB`);
}
