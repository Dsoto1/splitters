// Whole-body Meshy characters (made on the owner's Meshy subscription, or CC0
// Meshy community models), turned into parts that ride the game's own rig, so
// every clip in rig.glb drives them unchanged. Each character is one manifest,
// content/characters/<id>.json (docs/CHARACTERS.md): adding one needs no code.
//
//   node tools/content/prepare-meshy-characters.mjs <downloads dir>
//   ONLY=<ids> node tools/content/prepare-meshy-characters.mjs <downloads dir>   just those
//
// The downloads dir (outside the repo: the files are large, and raw downloads
// are never committed) holds what tools/content/fetch-meshy.mjs saves: a
// rigged Meshy GLB as <id>.glb, or an unrigged textured FBX (with its .png
// beside it) anywhere under it, matched by the manifest's `source.fbx`.
// Outputs go to packages/client/public/characters/<id>.glb (the body, with a
// low-detail copy) and, with `firstPerson.ownArms`, <id>_fparms.glb (its
// forearms for the first-person view), recorded in content/meshy.lock.json,
// which `pnpm content:check` verifies. A character whose download isn't there
// (or isn't in ONLY) is kept as built, checked against the lock.
//
// What it does to each:
// - skins the Meshy mesh in its rest pose, then turns its arms out level and its
//   legs straight down (Meshy poses vary; the rig stands in a T-pose), with
//   Meshy's own weights;
// - moves the rig's joints onto the character's (keeping the rig's joint
//   orientations, so the clips' rotations mean the same thing) and rebinds the
//   mesh to them, its weights carried over joint by joint;
// - keeps the base colour (2048 px) and a normal map, both GPU-compressed (KTX2, Basis Universal: ktx2.mjs),
//   simplifies the mesh and adds the low-detail copy the game draws for distant characters.
//
// An unrigged FBX download is rigged here first: the mesh is welded and
// pre-simplified, the joints go where the manifest's `landmarks` place them
// (by hand, read off front and side views and side profiles, in units of the
// model's height), and the skin weights come from autoskin.mjs (bone heat with
// sight tests through a voxel fill of the body; cloth below the hips follows
// the pelvis, the chest stays off the clavicles and arms; four influences);
// a tail rides on the hips, hunched bodies lean back (`fixes.lean`), and the
// feet are turned to the rig's too (`fixes.feet`: bent knees leave toes
// pointing down once the legs are straightened). SKIN_DEBUG=<dir> writes each
// rest mesh coloured by its joints (and <id>.cloth.glb: red where no bone is in
// sight, green what counts as cloth), to check the weights. Then it goes
// through the same steps as the rest. The manifest's licence picks the
// provenance pack (owned: meshy-owned; CC0: meshy-community-characters, with
// the model's name and date recorded in the lock).

import { createHash } from 'node:crypto';
import { closeSync, existsSync, openSync, readFileSync, readSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { compactPrimitive, dedup, dequantize, prune, quantize, transformMesh, weld } from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { autoSkin } from './autoskin.mjs';
import { buildSpec, jointsFromLandmarks, readManifests } from './character-manifests.mjs';
import { findLandmarks, landmarkPicture } from './landmarks.mjs';
import { addPlugs, plugGeometry } from './plugs.mjs';
import { fbxToDocument } from './fbx.mjs';
import { fitHands } from './hands.mjs';
import { bindRigid, bodySkin, cutCovered, evenNear, fingerSkin, fixBodySkin, moveJoints } from './skinfix.mjs';
import { keepArmsToArms } from './armweights.mjs';
import { seatLegs } from './legseat.mjs';
import { SIDE_DEPTH, capTears, cleanSkin, tearStretched } from './skinclean.mjs';
import { addLowDetail } from './character-lod.mjs';
import { clipSet, writeClipSet } from './clip-set.mjs';
import { meshyName } from './retarget.mjs';
import { GREEN, HANDS_SHARE, HEAD_SHARE, bakeNormals, padCharts, cutKeeping, normalJpeg, rebake, seamAwareSimplify } from './meshy-mesh.mjs';
import { writeLock } from './lockfile.mjs';
import { texturesToKtx2 } from './ktx2.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'packages/client/public/characters');
const LOCK = join(ROOT, 'content/meshy.lock.json');
const downloads = process.argv[2];
if (!downloads) throw new Error('usage: prepare-meshy-characters.mjs <downloads dir>');

/** The characters: one manifest each in content/characters (character-manifests.mjs reads and checks them). */
const SPECS = readManifests({ ready: true }).map(buildSpec);

/** Meshy's joints onto the rig's (its head's end markers fold into the head). */
const JOINT_MAP = {
  Hips: 'pelvis',
  Spine02: 'spine_01',
  Spine01: 'spine_02',
  Spine: 'spine_03',
  neck: 'neck_01',
  Head: 'Head',
  head_end: 'Head',
  headfront: 'Head',
  LeftShoulder: 'clavicle_l',
  LeftArm: 'upperarm_l',
  LeftForeArm: 'lowerarm_l',
  LeftHand: 'hand_l',
  RightShoulder: 'clavicle_r',
  RightArm: 'upperarm_r',
  RightForeArm: 'lowerarm_r',
  RightHand: 'hand_r',
  LeftUpLeg: 'thigh_l',
  LeftLeg: 'calf_l',
  LeftFoot: 'foot_l',
  LeftToeBase: 'ball_l',
  RightUpLeg: 'thigh_r',
  RightLeg: 'calf_r',
  RightFoot: 'foot_r',
  RightToeBase: 'ball_r',
  // End markers some Mixamo-named rigs carry (the hand's tip, the toes' tip): folded into their joint.
  LeftHandMiddle4: 'hand_l',
  RightHandMiddle4: 'hand_r',
  LeftToe_End: 'ball_l',
  RightToe_End: 'ball_r',
};

/**
 * A download's finger chains (Mixamo names: LeftHandThumb1 ... LeftHandPinky4) onto the rig's (thumb_01_l ...
 * pinky_04_leaf_l), per side: `joints` the source joint for each rig finger joint (its place), `skin` the rig joint
 * each source finger joint's weights go to (the end markers, ...4, onto the last joint, ..._03).
 */
const FINGER_CHAINS = ['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'];
const fingerMap = (s) => {
  const S = s === 'l' ? 'Left' : 'Right';
  const joints = {};
  const skin = {};
  for (const F of FINGER_CHAINS) {
    const f = F.toLowerCase();
    for (let i = 1; i <= 4; i++) {
      const rig = i === 4 ? `${f}_04_leaf_${s}` : `${f}_0${i}_${s}`;
      joints[rig] = `${S}Hand${F}${i}`;
      skin[`${S}Hand${F}${i}`] = `${f}_0${Math.min(3, i)}_${s}`;
    }
  }
  return { joints, skin };
};
const FINGERS = { l: fingerMap('l'), r: fingerMap('r') };
/** The sides of a download whose finger chains are whole: every finger and the thumb, three joints each (the end markers may be missing). */
const fingerSides = (names) => ['l', 'r'].filter((s) => Object.values(FINGERS[s].joints).filter((m) => !/4$/.test(m)).every((m) => names.includes(m)));
/** Fewest vertices a kept finger may mostly hold (fewer: Meshy left that finger on the hand, and the re-fit is used). */
const OWN_FINGER_MIN = 6;

/**
 * The rig joint each source joint's skin goes to: its own (JOINT_MAP, or the finger chains of the sides in `own`:
 * `fixes.fingers`), else its nearest ancestor's. Finger chains not kept (LeftHandIndex1 ...: hands.mjs fits the
 * rig's fingers to the mesh itself), end markers and extra bones (a mummy's wrappings, a heel bone) ride the joint
 * they hang from.
 */
function rigJoints(names, parent, file, own = []) {
  const map = { ...JOINT_MAP, ...Object.assign({}, ...own.map((s) => FINGERS[s].skin)) };
  return names.map((n, i) => {
    for (let k = i; k >= 0; k = parent[k]) if (map[names[k]]) return map[names[k]];
    if (names.every((m) => m !== 'Hips')) throw new Error(`${file}: no Hips joint (name the rig's joints with source.joints)`);
    return 'pelvis';
  });
}

/** Bones turned to point the way the rig's do (Meshy joint, its child, rig joint, rig child). */
const REPOSE = ['l', 'r'].flatMap((s) => {
  const S = s === 'l' ? 'Left' : 'Right';
  return [
    [`${S}Arm`, `${S}ForeArm`, `upperarm_${s}`, `lowerarm_${s}`],
    [`${S}ForeArm`, `${S}Hand`, `lowerarm_${s}`, `hand_${s}`],
    [`${S}UpLeg`, `${S}Leg`, `thigh_${s}`, `calf_${s}`],
    [`${S}Leg`, `${S}Foot`, `calf_${s}`, `foot_${s}`],
  ];
});

/** Feet turned to point the way the rig's do (FBX characters, whose knees are often bent with the toes pointing down once straightened). */
const REPOSE_FEET = ['l', 'r'].map((s) => {
  const S = s === 'l' ? 'Left' : 'Right';
  return [`${S}Foot`, `${S}ToeBase`, `foot_${s}`, `ball_${s}`];
});

/** Rig joints that make up the first-person arms (forearms and hands: bulky upper sleeves would fill the view). */
const ARM_JOINT = /^(lowerarm|hand|index|middle|pinky|ring|thumb)_/;

/** The baked normal map's size (px; half the colour map's; `fixes.normalSize` 1024 for a character whose face and hands want it). */
const NORMAL_SIZE = 512;
/** Standing height everyone is scaled to, feet on the ground (the rig's mannequin is this tall). */
const HEIGHT = 1.83;
/** Share of the Meshy triangles kept (their meshes are dense for a character this size). */
const FULL_RATIO = 0.5;

// ---------------------------------------------------------------- vector maths (quaternions [x, y, z, w])

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => scale(a, 1 / (Math.hypot(...a) || 1));
const qmul = (a, b) => [
  a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
  a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
  a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
  a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
];
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
const qrot = (q, v) => {
  const t = scale(cross(q, v), 2);
  return add(add(v, scale(t, q[3])), cross(q, t));
};
/** The shortest rotation taking direction a onto direction b. */
function qFromTo(a, b) {
  const d = dot(a, b);
  if (d < -0.9999) {
    const axis = norm(Math.abs(a[0]) < 0.9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0]));
    return [...axis, 0];
  }
  const c = cross(a, b);
  const q = [c[0], c[1], c[2], 1 + d];
  const l = Math.hypot(...q);
  return q.map((x) => x / l);
}
/** Column-major 4x4 times a point. */
const mulPoint = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
const mulDir = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2], m[1] * v[0] + m[5] * v[1] + m[9] * v[2], m[2] * v[0] + m[6] * v[1] + m[10] * v[2]];
function mat4Mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}
/** The inverse of a rigid transform (rotation q, then translation t) as a column-major matrix. */
function inverseRigid(q, t) {
  const qi = qinv(q);
  const ti = scale(qrot(qi, t), -1);
  const [x, y, z, w] = qi;
  return [
    1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0,
    2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0,
    2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0,
    ti[0], ti[1], ti[2], 1,
  ];
}

// ---------------------------------------------------------------- the build

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

/** World rotation and position of a node at rest (the rig has no scaling). */
function worldRest(node, cache = new Map()) {
  if (cache.has(node)) return cache.get(node);
  const parent = node.getParentNode();
  const p = parent ? worldRest(parent, cache) : { q: [0, 0, 0, 1], t: [0, 0, 0] };
  const r = { q: qmul(p.q, node.getRotation()), t: add(p.t, qrot(p.q, node.getTranslation())) };
  cache.set(node, r);
  return r;
}

/** A Meshy rigged GLB at rest (its joints, and each vertex's world position as each joint holding it puts it), re-posed to the rig's stance. */
async function readMeshy(file, ual, c) {
  const doc = await io.read(file);
  const skin = doc.getRoot().listSkins()[0];
  const joints = skin.listJoints();
  const ibm = skin.getInverseBindMatrices().getArray();
  // A rig whose joints carry no names we know (Bone_000, ...) is named by its manifest (`source.joints`).
  const nameOf = (j) => c.rigJoints?.[j.getName()] ?? meshyName(j.getName());
  const names = joints.map(nameOf);
  if (new Set(names).size !== names.length) throw new Error(`${file}: two joints share a name (${names.join(', ')})`);
  const world = joints.map((j) => j.getWorldMatrix());
  const skinMat = joints.map((_, i) => mat4Mul(world[i], Array.from(ibm.slice(i * 16, i * 16 + 16))));
  const rest = world.map((m) => [m[12], m[13], m[14]]);
  const mesh = doc.getRoot().listMeshes()[0];
  if (doc.getRoot().listMeshes().length !== 1 || mesh.listPrimitives().length !== 1) throw new Error(`${file}: expected one mesh with one primitive`);
  const prim = mesh.listPrimitives()[0];
  let P = prim.getAttribute('POSITION').getArray();
  let N = prim.getAttribute('NORMAL').getArray();
  let J = prim.getAttribute('JOINTS_0').getArray();
  let W = prim.getAttribute('WEIGHTS_0').getArray();
  let UV = prim.getAttribute('TEXCOORD_0').getArray();
  let indices = prim.getIndices().getArray();
  const material = prim.getMaterial();
  let baseColor = material.getBaseColorTexture()?.getImage();
  if (!baseColor) throw new Error(`${file}: no base colour texture`);
  let normalMap = material.getNormalTexture()?.getImage() ?? null;
  let metalRough = c.finishMaps ? (material.getMetallicRoughnessTexture()?.getImage() ?? null) : null;
  let ownNormalMap = false;
  if (c.surface === 'rebake') {
    // Cut to the budget with the seams closed and painted afresh (rebakeDownload), in the mesh's own bind pose; each
    // vertex kept is one of the download's, so it keeps its skin weights. The head and hands are the vertices mostly
    // on the head or a hand joint.
    const major = (v) => {
      let b = 0;
      for (let k = 1; k < 4; k++) if (W[v * 4 + k] > W[v * 4 + b]) b = k;
      return names[J[v * 4 + b]];
    };
    const head = { inside: (v) => /^(Head|head_end|headfront)$/.test(major(v)), share: c.headShare ?? HEAD_SHARE, dense: true };
    const out = await rebakeDownload({ P, N, UV, I: indices }, baseColor, normalMap, c.triangles ?? 11000, metalRough, [
      ...faceParts(c, P, head),
      head,
      { inside: (v) => /Hand/.test(major(v)), share: c.handsShare ?? REBAKE_HANDS_SHARE },
    ]);
    const J2 = new J.constructor(out.from.length * 4);
    const W2 = new W.constructor(out.from.length * 4);
    out.from.forEach((v, i) => {
      J2.set(J.subarray(v * 4, v * 4 + 4), i * 4);
      W2.set(W.subarray(v * 4, v * 4 + 4), i * 4);
    });
    [P, N, UV, indices, J, W, baseColor, normalMap] = [out.P, out.N, out.UV, out.I, J2, W2, Buffer.from(out.colour), out.normal];
    metalRough = out.metalRough;
    ownNormalMap = true;
  }
  const index = new Map(names.map((n, i) => [n, i]));
  const parent = joints.map((j) => (j.getParentNode() ? (index.get(nameOf(j.getParentNode())) ?? -1) : -1));
  // `fixes.fingers` (default `own`): a side whose finger chains are whole keeps the download's finger joints and
  // weights; otherwise (`fit`, or no whole chains: a 24-joint rig, a three-fingered frog) hands.mjs re-fits them.
  const whole = fingerSides(names);
  const own = c.fingers === 'fit' ? [] : whole;
  if (c.fingers !== 'fit' && whole.length < 2) console.log(`  fingers: ${whole.length ? `only the ${whole[0] === 'l' ? 'left' : 'right'} hand's` : 'no'} finger chains whole in the download; ${whole.length ? 'the other is' : 'both are'} re-fitted`);
  const skel = { names, parent, rest, rig: rigJoints(names, parent, file, own), own };
  const verts = {
    count: P.length / 3,
    joints: J,
    weights: W,
    // Rest pose in world space as joint j holds the vertex.
    at: (v, j) => [mulPoint(skinMat[j], [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]), mulDir(skinMat[j], [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]])],
    uv: UV,
    indices,
    baseColor,
    normalMap,
    metalRough,
    ownNormalMap,
  };
  // Joints moved along their bone toward their parent (`fixes.rejoint`, skinfix.mjs), in the download's own pose, with
  // the skin past the new place handed to the joint: a rig whose shoulders sat out at a robe's seam.
  if (c.rejoint) {
    const restAt = (v) => {
      let p = [0, 0, 0];
      for (let k = 0; k < 4; k++) if (W[v * 4 + k]) p = add(p, scale(verts.at(v, J[v * 4 + k])[0], W[v * 4 + k]));
      return p;
    };
    const done = moveJoints({ count: verts.count, at: restAt, J, W, rest, parent, rigOf: skel.rig ?? names.map((n) => JOINT_MAP[n]), moves: c.rejoint });
    const cm = (a, b) => (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 100).toFixed(1);
    for (const [name, move] of Object.entries(c.rejoint)) {
      const out = (typeof move === 'number' ? move : move.share) > 1;
      for (const r of done.filter((d) => d.joint === name || d.joint.startsWith(`${name}_`)))
        console.log(`  rejoint: ${r.joint} moved ${cm(r.from, r.to)} cm ${out ? 'out past its place' : 'toward its parent'}, ${r.moved} vertices handed ${out ? 'back to the parent' : 'to it'} (limb radius ${(r.radius * 100).toFixed(1)} cm)`);
    }
  }
  // Hip and ankle joints re-seated from the skin (legseat.mjs; on unless `fixes.seat` is false): Meshy's auto-rig puts
  // the hips out at the thighs' outer half and the ankles up the shin, which splayed the feet and tipped the soles.
  // Only joints past their limits move, so a body on a human-like skeleton (The Dapper's) keeps its own.
  // (The skin's weights shift between shin and foot only where both hold a vertex in one place: a download standing in
  // its bind pose, as Meshy's do. One that isn't is left as it is.)
  const legs = names.map((n, i) => [n, i]).filter(([n]) => /(UpLeg|Leg|Foot)$/.test(n)).map(([, i]) => i);
  const bound = legs.every((i) => skinMat[i].every((x, k) => Math.abs(x - (k % 5 === 0 ? 1 : 0)) < 1e-3));
  if (c.seat !== false && !bound) console.log('  seat: skipped (the download does not stand in its bind pose)');
  if (c.seat !== false && bound) {
    const restAt = (v) => {
      let p = [0, 0, 0];
      for (let k = 0; k < 4; k++) if (W[v * 4 + k]) p = add(p, scale(verts.at(v, J[v * 4 + k])[0], W[v * 4 + k]));
      return p;
    };
    // A heeled shoe (`fixes.heels`) stands its ankle as high as the heel lifts it: its ankle joints stay where the
    // download has them (re-seated down to 6% of the height they sat in the heel block, and the clips turned the foot about it).
    const seat = seatLegs({ count: verts.count, at: restAt, J, W, rest, rigOf: skel.rig ?? names.map((n) => JOINT_MAP[n]), opts: c.heels ? { ...(c.seat ?? {}), ankles: false } : (c.seat ?? {}) });
    const cm = (a, b) => ((Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) * 180) / seat.height).toFixed(1);
    skel.seated = seat.moved.length > 0;
    for (const r of seat.moved) console.log(`  seat: ${r.joint} moved ${cm(r.from, r.to)} cm at 1.8 m (${r.why})${r.handed ? `, ${r.handed} vertices eased from the foot to the shin` : ''}`);
  }
  // `fixes.plugs` (plugs.mjs) on a rigged download: the closed shapes go in in the download's own pose (after any
  // rejoint), each new vertex skinned as the download's vertex nearest it, so a plug moves with the skin round it.
  if (c.plugs) plugRigged(verts, c);
  return pose(skel, verts, ual, c);
}

/** `fixes.plugs` added to a rigged download's mesh (`verts` of readMeshy, changed in place). */
function plugRigged(verts, c) {
  const n = verts.count;
  const { joints: J, weights: W } = verts;
  const world = new Float32Array(n * 3);
  for (let v = 0; v < n; v++) {
    let p = [0, 0, 0];
    for (let k = 0; k < 4; k++) if (W[v * 4 + k]) p = add(p, scale(verts.at(v, J[v * 4 + k])[0], W[v * 4 + k]));
    world.set(p, v * 3);
  }
  const g = plugGeometry(world, verts.uv, c.plugs.at, c.plugs.shrink);
  for (const line of g.log) console.log(`  ${c.id} ${line}`);
  const m = g.pos.length;
  if (!m) return;
  const J2 = new J.constructor((n + m) * 4);
  const W2 = new W.constructor((n + m) * 4);
  J2.set(J);
  W2.set(W);
  const UV2 = new Float32Array((n + m) * 2);
  UV2.set(verts.uv);
  g.pos.forEach((q, i) => {
    let best = 0;
    let bd = Infinity;
    for (let v = 0; v < n; v++) {
      const d = (world[v * 3] - q[0]) ** 2 + (world[v * 3 + 1] - q[1]) ** 2 + (world[v * 3 + 2] - q[2]) ** 2;
      if (d < bd) [bd, best] = [d, v];
    }
    J2.set(J.subarray(best * 4, best * 4 + 4), (n + i) * 4);
    W2.set(W.subarray(best * 4, best * 4 + 4), (n + i) * 4);
    UV2.set(g.uv[i], (n + i) * 2);
  });
  const I2 = new Uint32Array(verts.indices.length + g.idx.length);
  I2.set(verts.indices);
  g.idx.forEach((x, i) => (I2[verts.indices.length + i] = n + x));
  const at = verts.at;
  Object.assign(verts, {
    count: n + m,
    joints: J2,
    weights: W2,
    uv: UV2,
    indices: I2,
    // The new vertices sit where they were made, whichever of their joints is asked.
    at: (v, j) => (v < n ? at(v, j) : [g.pos[v - n], g.nrm[v - n]]),
  });
  console.log(`  ${c.id} plugs: ${g.idx.length / 3} triangles`);
}

/**
 * A skinned mesh at rest re-posed to the rig's stance (arms out level, legs
 * straight down), then stood at the rig's height with its feet on the ground.
 * `skel` is the source joints (Meshy names, parent indices, world positions),
 * `verts` the mesh (`at(v, j)`: vertex v's world position and normal as joint j holds it).
 */
function pose(skel, verts, ual, c) {
  const { names, parent, rest } = skel;
  const seated = !!skel.seated;
  const { count } = verts;
  let J = verts.joints;
  let W = verts.weights;
  // The copies of a vertex either side of a texture seam (one position, two texture coordinates) follow the same
  // bones: skinned apart, posing pulled them apart, the cut took each side for an open edge, and the face opened along
  // its seams onto the inside of the head (owner, 2026-11-03: "distorted faces"; Cal's face split down the middle).
  ({ J, W } = shareSeamWeights(count, J, W, (v) => verts.at(v, J[v * 4])[0]));
  // The vertices where the download stands (its own pose), for the weight cleanup and the tear test below.
  const restAt = (v) => {
    let p = [0, 0, 0];
    for (let k = 0; k < 4; k++) if (W[v * 4 + k]) p = add(p, scale(verts.at(v, J[v * 4 + k])[0], W[v * 4 + k]));
    return p;
  };
  const clean = !!c.skinClean;
  let restPos = null;
  if (clean) {
    restPos = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) restPos.set(restAt(v), v * 3);
    // Weights leaking across the download's contacts (hands on the hips, sleeves on the body) off (skinclean.mjs).
    W = Float32Array.from(W);
    J = J.slice();
    const restNrmAt = (v) => {
      let n = [0, 0, 0];
      for (let q = 0; q < 4; q++) if (W[v * 4 + q]) n = add(n, scale(verts.at(v, J[v * 4 + q])[1], W[v * 4 + q]));
      return n;
    };
    const restN = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) restN.set(restNrmAt(v), v * 3);
    const changed = cleanSkin({ rig: skel.rig ?? names.map((n) => JOINT_MAP[n]), parent, rest, restAt: (v) => [restPos[v * 3], restPos[v * 3 + 1], restPos[v * 3 + 2]], restNrm: (v) => [restN[v * 3], restN[v * 3 + 1], restN[v * 3 + 2]], count, J, W, indices: verts.indices });
    console.log(`  skin: ${changed} vertices kept to their own limb (weights from far joints dropped)`);
  }
  // Hard parts bound whole to one joint (`fixes.skin.rigid`, skinfix.mjs), here in the download's own pose: turning
  // the arms out below dragged a back pack the arms partly held out of shape in the bind pose itself (Starfarer's).
  if (c.skin?.rigid) {
    const at = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) at.set(restAt(v), v * 3);
    W = Float32Array.from(W);
    J = J.slice();
    const done = bindRigid({ count, at: (v) => [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]], J, W, rigOf: skel.rig ?? names.map((n) => JOINT_MAP[n]), regions: c.skin.rigid });
    for (const r of done) console.log(`  skin: ${r.bound} vertices bound whole to ${r.joint} (fixes.skin.rigid), ${r.eased} round them eased toward it`);
  }
  // Layers of cloth lying on each other made to move together (`fixes.skin.near`, skinfix.mjs), in the same pose.
  if (c.skin?.near) {
    const at = new Float32Array(count * 3);
    for (let v = 0; v < count; v++) at.set(restAt(v), v * 3);
    W = Float32Array.from(W);
    J = J.slice();
    const place = (v) => [at[v * 3], at[v * 3 + 1], at[v * 3 + 2]];
    const done = evenNear({ count, at: place, J, W, regions: c.skin.near });
    const all = verts.indices.length;
    verts = { ...verts, indices: cutCovered({ count, at: place, indices: verts.indices, regions: c.skin.near }) };
    console.log(`  skin: ${done.join(' + ')} vertices evened with those near them (fixes.skin.near), ${(all - verts.indices.length) / 3} triangles under another layer cut`);
  }
  // Re-pose: walk the joints parents first, turning the listed bones to the rig's directions.
  const index = new Map(names.map((n, i) => [n, i]));
  let rot = new Array(names.length);
  let posed = new Array(names.length);
  /** Extra turns (world) for a joint after its rule: the feet levelled on their soles (below). */
  const level = new Map();
  const visit = (i) => {
    if (rot[i]) return;
    const pi = parent[i];
    if (pi >= 0) {
      visit(pi);
      rot[i] = rot[pi];
      posed[i] = add(posed[pi], qrot(rot[pi], sub(rest[i], rest[pi])));
    } else {
      rot[i] = [0, 0, 0, 1];
      posed[i] = rest[i];
    }
    // (A heeled shoe keeps the download's foot pitch: pointed the rig's flat way, its heel block came under the ankle.)
    // (A download without toe joints, Annie Oakley's: nothing to point the foot by; it is levelled on its sole below.)
    const rule = (c.feet && !c.heels ? [...REPOSE, ...REPOSE_FEET] : REPOSE).find((r) => r[0] === names[i] && index.has(r[1]));
    if (rule) {
      const child = index.get(rule[1]);
      const now = norm(qrot(rot[i], sub(rest[child], rest[i])));
      const want = norm(sub(ual.get(rule[3]).t, ual.get(rule[2]).t));
      rot[i] = qmul(qFromTo(now, want), rot[i]);
    }
    // Hunched bodies sit up: the spine joints lean back by the character's `lean` (degrees, about the body's left-right axis),
    // and the head keeps the way it faced (the shared clips lean and turn the head themselves).
    const lean = c.lean?.[names[i]];
    if (lean) rot[i] = qmul([Math.sin((-lean * Math.PI) / 360), 0, 0, Math.cos((-lean * Math.PI) / 360)], rot[i]);
    if (c.lean && names[i] === 'Head') rot[i] = c.lean.Head ? [Math.sin((-c.lean.Head * Math.PI) / 360), 0, 0, Math.cos((-c.lean.Head * Math.PI) / 360)] : [0, 0, 0, 1];
    if (level.has(i)) rot[i] = qmul(level.get(i), rot[i]);
  };
  // Children's positions depend on their parents' final turn, so settle every parent before its children.
  const depth = (i) => {
    let d = 0;
    for (let p = parent[i]; p >= 0; p = parent[p]) d++;
    return d;
  };
  for (const i of [...names.keys()].sort((a, b) => depth(a) - depth(b))) visit(i);
  // Feet (`feet`): the foot bone pointed the rig's way can still leave the sole tilted (Meshy's rig puts the toe joint
  // higher on the foot than ours, so its feet came out toes up): turn each foot about its ankle until the lowest point
  // of the heel and the lowest point of the front of the foot are level, as they stood on the ground in the download.
  if (c.feet) {
    const placed = (v) => {
      let p = [0, 0, 0];
      for (let k = 0; k < 4; k++) {
        const w = W[v * 4 + k];
        if (!w) continue;
        const j = J[v * 4 + k];
        p = add(p, scale(add(posed[j], qrot(rot[j], sub(verts.at(v, j)[0], rest[j]))), w));
      }
      return p;
    };
    const major = (v) => {
      let best = 0;
      for (let k = 1; k < 4; k++) if (W[v * 4 + k] > W[v * 4 + best]) best = k;
      return J[v * 4 + best];
    };
    /** The middle of the skin a foot joint holds (null for too little of it). */
    const footMiddle = (f) => {
      let [m, k] = [[0, 0, 0], 0];
      for (let v = 0; v < count; v++) if (major(v) === f) [m, k] = [add(m, placed(v)), k + 1];
      return k < 20 ? null : scale(m, 1 / k);
    };
    // Turning moves which points are lowest, so measure again after each turn (three passes settle it).
    for (let pass = 0; pass < 3; pass++) {
      let turned = false;
      for (const S of ['Left', 'Right']) {
        const [f, t] = [index.get(`${S}Foot`), index.get(`${S}ToeBase`)];
        if (f === undefined) continue;
        // (No toe joint in the download, Annie Oakley's: ahead is where most of the foot lies from its ankle.)
        const front = t === undefined ? footMiddle(f) : posed[t];
        if (!front) continue;
        const ahead = norm([front[0] - posed[f][0], 0, front[2] - posed[f][2]]);
        const side = norm(cross([0, 1, 0], ahead));
        const pts = [];
        for (let v = 0; v < count; v++) {
          const m = major(v);
          if (m === f || m === t) {
            const p = placed(v);
            pts.push([dot(sub(p, posed[f]), ahead), p[1], dot(sub(p, posed[f]), side)]);
          }
        }
        if (pts.length < 20) continue;
        const [s0, s1] = [Math.min(...pts.map((q) => q[0])), Math.max(...pts.map((q) => q[0]))];
        let [heel, toe] = [null, null];
        for (const q of pts) {
          const at = (q[0] - s0) / (s1 - s0 || 1);
          if (at <= 0.3 && (!heel || q[1] < heel[1])) heel = q;
          if (at >= 0.6 && (!toe || q[1] < toe[1])) toe = q;
        }
        if (!heel || !toe) continue;
        const tilt = Math.atan2(toe[1] - heel[1], toe[0] - heel[0]);
        // A few degrees either way is the shoe's own shape: leave it.
        if (Math.abs(tilt) >= (3 * Math.PI) / 180) {
          const turn = Math.max(-0.6, Math.min(0.6, -tilt));
          const axis = norm(cross(ahead, [0, 1, 0]));
          level.set(f, qmul([...scale(axis, Math.sin(turn / 2)), Math.cos(turn / 2)], level.get(f) ?? [0, 0, 0, 1]));
          turned = true;
          if (!pass) console.log(`  ${S.toLowerCase()} foot levelled: its sole was ${((tilt * 180) / Math.PI).toFixed(0)}° toes up`);
        }
        // Across too, where the leg seats were re-seated (legseat.mjs): straightening a leg that stood splayed in the
        // download turns its foot onto an edge, the more so the further in its hip went. The lowest points of the
        // sole's two sides (its middle, from 20% to 85% along) levelled, as they stood on the ground in the download.
        if (!seated) continue;
        const mid = pts.filter((q) => {
          const at = (q[0] - s0) / (s1 - s0 || 1);
          return at >= 0.2 && at <= 0.85;
        });
        const [w0, w1] = [Math.min(...mid.map((q) => q[2])), Math.max(...mid.map((q) => q[2]))];
        let [lo, hi] = [null, null];
        for (const q of mid) {
          const at = (q[2] - w0) / (w1 - w0 || 1);
          if (at <= 0.3 && (!lo || q[1] < lo[1])) lo = q;
          if (at >= 0.7 && (!hi || q[1] < hi[1])) hi = q;
        }
        if (!lo || !hi) continue;
        const roll = Math.atan2(hi[1] - lo[1], hi[2] - lo[2]);
        if (Math.abs(roll) < (3 * Math.PI) / 180) continue;
        const across = Math.max(-0.4, Math.min(0.4, -roll));
        level.set(f, qmul([...scale(ahead, Math.sin(across / 2)), Math.cos(across / 2)], level.get(f) ?? [0, 0, 0, 1]));
        turned = true;
        if (!pass) console.log(`  ${S.toLowerCase()} foot levelled across: its sole was rolled ${((roll * 180) / Math.PI).toFixed(0)}°`);
      }
      if (!turned) break;
      rot = new Array(names.length);
      posed = new Array(names.length);
      for (const i of [...names.keys()].sort((a, b) => depth(a) - depth(b))) visit(i);
    }
  }

  const rigOf = skel.rig ?? names.map((n) => JOINT_MAP[n]);
  /** Vertex v (of the original `o`'s skin, with row v's influences) at the joints' turned places, and its normal. */
  const place = (v, o) => {
    let p = [0, 0, 0];
    let n = [0, 0, 0];
    for (let q = 0; q < 4; q++) {
      const w = W[v * 4 + q];
      if (!w) continue;
      const j = J[v * 4 + q];
      // Rest pose in world space, then about the joint to its re-posed place.
      const [pw, nw] = verts.at(o, j);
      p = add(p, scale(add(posed[j], qrot(rot[j], sub(pw, rest[j]))), w));
      n = add(n, scale(qrot(rot[j], nw), w));
    }
    return [p, norm(n)];
  };
  const pos = new Float32Array(count * 3);
  const nrm = new Float32Array(count * 3);
  for (let v = 0; v < count; v++) {
    const [p, n] = place(v, v);
    pos.set(p, v * 3);
    nrm.set(n, v * 3);
  }
  // Meshy sizes the model as it was posed (bent knees and all): stand it at the rig's height, feet on the ground.
  let [low, high] = [Infinity, -Infinity];
  for (let v = 1; v < pos.length; v += 3) [low, high] = [Math.min(low, pos[v]), Math.max(high, pos[v])];
  const k = HEIGHT / (high - low);
  // `fixes.centre`: the body moved over its own origin by its hips. Meshy centres a download's box, so a long tail
  // behind left the body standing that far ahead of the origin the game moves and collides it by (the crocodile's
  // hips 0.39 m ahead at 1.8 m; Character Select drew it nearer the camera than everyone else, head out of frame).
  const hips = c.centre ? posed[index.get('Hips')] : null;
  const fit = (p) => [(p[0] - (hips?.[0] ?? 0)) * k, (p[1] - low) * k, (p[2] - (hips?.[2] ?? 0)) * k];
  if (hips) console.log(`  centred over its hips: moved ${(-hips[0] * k).toFixed(3)} m across, ${(-hips[2] * k).toFixed(3)} m front to back`);
  for (let v = 0; v < pos.length; v += 3) pos.set(fit([pos[v], pos[v + 1], pos[v + 2]]), v);
  let out = { pos, nrm, uv: verts.uv, J, W, indices: verts.indices };
  if (clean) {
    const sideOf = (v) => {
      const s = { l: 0, r: 0, body: 0 };
      for (let q = 0; q < 4; q++) {
        const m = /^(upperarm|lowerarm|hand)_([lr])$/.exec(rigOf[J[v * 4 + q]] ?? '');
        s[m ? m[2] : 'body'] += W[v * 4 + q];
      }
      return s.l >= 0.5 ? 'l' : s.r >= 0.5 ? 'r' : 'body';
    };
    // Triangles the turn stretched far past their length in the download joined parts that only touched there (a
    // fingertip fused to a thigh): torn out, and the holes they leave closed (skinclean.mjs).
    // Skin between the upper arm and the body rightly stretches as the arm comes up (the armpit, down the side under a
    // cape): only triangles reaching a forearm or a hand (a sleeve's cuff on the hip, fingertips on a thigh) are torn.
    const major = (v) => {
      let b = 0;
      for (let q = 1; q < 4; q++) if (W[v * 4 + q] > W[v * 4 + b]) b = q;
      return rigOf[J[v * 4 + b]] ?? '';
    };
    const spare = (...tri) => !tri.some((v) => /^(lowerarm|hand)_/.test(major(v)));
    const torn = tearStretched(verts.indices, restPos, pos, k, HEIGHT, spare);
    // A body rim against an arm that reaches well below the shoulder (in the T-pose: the arm is level) is a side the
    // arm covered in the download.
    const shoulderYs = ['l', 'r'].map((s) => posed[rigOf.indexOf(`upperarm_${s}`)]).filter(Boolean).map((p) => fit(p)[1]);
    const top = shoulderYs.length ? Math.min(...shoulderYs) : -Infinity;
    const deep = (ring) => ring.some((v) => pos[v * 3 + 1] < top - SIDE_DEPTH * HEIGHT);
    out = capTears({ before: verts.indices, after: torn.indices, pos, nrm, uv: verts.uv, J, W, side: sideOf, deep });
    if (torn.torn || out.sides) console.log(`  skin: ${torn.torn} triangles stretched across a contact in the download's pose torn out, ${out.capped} holes closed, ${out.sides} sides the arms hid closed`);
  }
  for (let i = 0; i < posed.length; i++) posed[i] = fit(posed[i]);
  return {
    names,
    rig: skel.rig ?? names.map((n) => JOINT_MAP[n]),
    own: skel.own ?? [],
    posed: new Map(names.map((n, i) => [n, posed[i]])),
    pos: out.pos,
    nrm: out.nrm,
    uv: out.uv,
    joints: out.J,
    weights: out.W,
    indices: out.indices,
    baseColor: verts.baseColor,
    normalMap: verts.normalMap ?? null,
    metalRough: verts.metalRough ?? null,
    ownNormalMap: verts.ownNormalMap ?? false,
  };
}

/** The joints an FBX character is rigged with (Meshy's names) and their parents. */
const FBX_JOINTS = [
  ['Hips', null],
  ['Spine02', 'Hips'],
  ['Spine01', 'Spine02'],
  ['Spine', 'Spine01'],
  ['neck', 'Spine'],
  ['Head', 'neck'],
  ...['Left', 'Right'].flatMap((S) => [
    [`${S}Shoulder`, 'Spine'],
    [`${S}Arm`, `${S}Shoulder`],
    [`${S}ForeArm`, `${S}Arm`],
    [`${S}Hand`, `${S}ForeArm`],
    [`${S}UpLeg`, 'Hips'],
    [`${S}Leg`, `${S}UpLeg`],
    [`${S}Foot`, `${S}Leg`],
    [`${S}ToeBase`, `${S}Foot`],
  ]),
];
/** The bones that hold the mesh, as [joint, from landmark, to landmark] (the pelvis spans both hips too). */
const FBX_BONES = [
  ['Hips', 'Hips', 'Spine02'],
  ['Hips', 'LeftUpLeg', 'RightUpLeg'],
  ['Spine02', 'Spine02', 'Spine01'],
  ['Spine01', 'Spine01', 'Spine'],
  ['Spine', 'Spine', 'neck'],
  ['neck', 'neck', 'Head'],
  ['Head', 'Head', 'head_end'],
  ...['Left', 'Right'].flatMap((S) =>
    [
      ['Shoulder', 'Arm'],
      ['Arm', 'ForeArm'],
      ['ForeArm', 'Hand'],
      ['Hand', 'HandTip'],
      ['UpLeg', 'Leg'],
      ['Leg', 'Foot'],
      ['Foot', 'ToeBase'],
      ['ToeBase', 'ToeTip'],
    ].map(([a, b]) => [`${S}${a}`, `${S}${a}`, `${S}${b}`]),
  ),
];
/** Triangles an unrigged mesh is cut to before rigging (the rig is fitted at this detail, then build() simplifies further). */
const WORK_TRIANGLES = 40000;
/** Before its joints are found, a download's head is what lies above this share of its height... */
const HEAD_FROM = 0.84;
/** ...and its hands what lies out past this share of its half-width (the arms are held out). */
const HANDS_FROM = 0.8;
/**
 * An unrigged Meshy download (a textured FBX, or a textured GLB with no skin), rigged from its
 * landmarks (the manifest's, or found from the mesh by landmarks.mjs) and re-posed to the rig's stance.
 */
async function readUnrigged(file, c, ual) {
  const glb = /\.glb$/i.test(file);
  let doc;
  let sourceTriangles;
  if (glb) {
    doc = await io.read(file);
    if (doc.getRoot().listSkins().length) throw new Error(`${file}: has a skin; save it as ${c.id}.glb to import it as a rigged download`);
    // Node transforms into the vertices (the downloads are one node, but may be turned or scaled).
    await doc.transform(dequantize());
    for (const node of doc.getRoot().listNodes()) {
      if (!node.getMesh()) continue;
      transformMesh(node.getMesh(), node.getWorldMatrix());
      node.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    }
    const p0 = doc.getRoot().listMeshes()[0]?.listPrimitives()[0];
    sourceTriangles = p0 ? (p0.getIndices()?.getCount() ?? p0.getAttribute('POSITION').getCount()) / 3 : 0;
  } else {
    doc = (await fbxToDocument(file)).doc;
    // fbxToDocument writes unindexed triangles.
    sourceTriangles = doc.getRoot().listMeshes()[0].listPrimitives()[0].getAttribute('POSITION').getCount() / 3;
  }
  const mesh = doc.getRoot().listMeshes()[0];
  if (doc.getRoot().listMeshes().length !== 1 || mesh.listPrimitives().length !== 1) throw new Error(`${file}: expected one mesh with one material`);
  // Million-triangle downloads: a first rough cut, so welding and the careful cut below stay quick.
  {
    const p = mesh.listPrimitives()[0];
    if (!p.getIndices()) p.setIndices(doc.createAccessor().setType('SCALAR').setArray(Uint32Array.from({ length: p.getAttribute('POSITION').getCount() }, (_, i) => i)));
  }
  await doc.transform(weld());
  // `fixes.plugs` (plugs.mjs): closed shapes inside the body where the download's own surface is open, added before it
  // is rigged (bone heat rigs them with the rest).
  if (c.plugs) {
    const added = addPlugs(mesh.listPrimitives()[0], c.plugs.at, c.plugs.shrink, (l) => console.log(`  ${c.id} ${l}`));
    console.log(`  ${c.id} plugs: ${added} triangles`);
  }
  let rebaked = null;
  {
    // Cut to the working detail (texture seams are kept, so the base colour still fits); a mesh the
    // seams hold above twice that gets a looser cut, then a sloppy one.
    // The head (the top of the model, before its joints are found) and the hands (the far ends of the arms held
    // out in the T- or A-pose) keep their share of the cut, never sloppy: a million-triangle download cut by error
    // alone, then sloppily, kept a face of a hundred triangles (lumpy) and hands of a few dozen (shards).
    const p = mesh.listPrimitives()[0];
    const target = Math.min(p.getIndices().getCount() / 3, WORK_TRIANGLES);
    const pos = new Float32Array(p.getAttribute('POSITION').getArray());
    let [y0, y1, x0, x1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (let v = 0; v < pos.length; v += 3) [x0, x1, y0, y1] = [Math.min(x0, pos[v]), Math.max(x1, pos[v]), Math.min(y0, pos[v + 1]), Math.max(y1, pos[v + 1])];
    const neck = y0 + HEAD_FROM * (y1 - y0);
    const xm = (x0 + x1) / 2;
    const reach = HANDS_FROM * ((x1 - x0) / 2);
    const parts = [{ inside: (v) => pos[v * 3 + 1] > neck, share: HEAD_SHARE }, { inside: (v) => Math.abs(pos[v * 3] - xm) > reach, share: HANDS_SHARE }];
    if (c.surface === 'rebake') {
      // Cut straight to the character's budget with its seams closed, and painted afresh from the full download.
      const mat = p.getMaterial();
      const image = glb ? mat?.getBaseColorTexture()?.getImage() : readFileSync(file.replace(/\.fbx$/i, '.png'));
      if (!image) throw new Error(`${file}: no base colour texture`);
      const normalImage = glb ? (mat?.getNormalTexture()?.getImage() ?? null) : existsSync(file.replace(/\.fbx$/i, '_normal.png')) ? readFileSync(file.replace(/\.fbx$/i, '_normal.png')) : null;
      const full = { P: pos, N: new Float32Array(p.getAttribute('NORMAL').getArray()), UV: new Float32Array(p.getAttribute('TEXCOORD_0').getArray()), I: new Uint32Array(p.getIndices().getArray()) };
      const mrImage = glb && c.finishMaps ? (mat?.getMetallicRoughnessTexture()?.getImage() ?? null) : null;
      const head = { ...parts[0], share: c.headShare ?? HEAD_SHARE, dense: true };
      rebaked = await rebakeDownload(full, image, normalImage, c.triangles ?? 11000, mrImage, [...faceParts(c, pos, head), head, { ...parts[1], share: c.handsShare ?? REBAKE_HANDS_SHARE }]);
      const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(doc.getRoot().listBuffers()[0]);
      p.setAttribute('POSITION', acc('VEC3', rebaked.P)).setAttribute('NORMAL', acc('VEC3', rebaked.N)).setAttribute('TEXCOORD_0', acc('VEC2', rebaked.UV)).setIndices(acc('SCALAR', rebaked.I));
      for (const sem of p.listSemantics()) if (!['POSITION', 'NORMAL', 'TEXCOORD_0'].includes(sem)) p.setAttribute(sem, null);
    } else {
      let cut = new Uint32Array(p.getIndices().getArray());
      if (cut.length / 3 > target * 1.5) cut = cutKeeping(cut, pos, target, parts, { errors: [0.01, 0.03], sloppy: true, seamParts: [0] });
      p.getIndices().setArray(cut);
      compactPrimitive(p);
    }
  }
  await doc.transform(prune({ keepAttributes: true }));
  const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
  const P = prim.getAttribute('POSITION').getArray();
  const N = prim.getAttribute('NORMAL').getArray();
  const indices = prim.getIndices().getArray();
  let [low, high] = [Infinity, -Infinity];
  for (let v = 1; v < P.length; v += 3) [low, high] = [Math.min(low, P[v]), Math.max(high, P[v])];
  const H = high - low;
  // Landmarks: the manifest's, else found from the mesh (T-pose or A-pose).
  let joints = c.joints;
  let found = null;
  if (!joints) {
    found = findLandmarks(P, indices);
    joints = jointsFromLandmarks(found.landmarks);
    if (process.env.LANDMARK_PRINT) console.log(`${c.id} landmarks (paste into content/characters/${c.id}.json to adjust):\n${JSON.stringify(found.landmarks)}`);
    if (process.env.LANDMARK_DEBUG) await landmarkPicture(P, indices, found, join(process.env.LANDMARK_DEBUG, `${c.id}.landmarks.png`));
  }
  const at = (name) => {
    const l = joints[name];
    if (!l) throw new Error(`${c.id}: no landmark ${name}`);
    return [l[0] * H, low + l[1] * H, l[2] * H];
  };
  const names = FBX_JOINTS.map(([n]) => n);
  const index = new Map(names.map((n, i) => [n, i]));
  const bones = FBX_BONES.map(([j, a, b]) => ({ joint: index.get(j), a: at(a), b: at(b) }));
  // A tail rides on the hips.
  const tail = (c.tail ?? []).map((l) => [l[0] * H, low + l[1] * H, l[2] * H]);
  for (let i = 1; i < tail.length; i++) bones.push({ joint: index.get('Hips'), a: tail[i - 1], b: tail[i], tail: true });
  const body = {
    pelvis: index.get('Hips'),
    chest: index.get('Spine'),
    neck: index.get('neck'),
    head: index.get('Head'),
    chestAt: at('Spine'),
    neckAt: at('neck'),
    center: at('Hips'),
    cloth: !!c.cloth,
    sides: ['Left', 'Right'].map((S) => ({
      clavicle: index.get(`${S}Shoulder`),
      upperarm: index.get(`${S}Arm`),
      thigh: index.get(`${S}UpLeg`),
      calf: index.get(`${S}Leg`),
      clavicleAt: [at(`${S}Shoulder`), at(`${S}Arm`)],
      shoulder: at(`${S}Arm`),
      hip: at(`${S}UpLeg`),
      knee: at(`${S}Leg`),
    })),
  };
  const { joints: J, weights, stats } = autoSkin(P, N, indices, bones, H, names.length, body);
  console.log(`${c.id}: ${(stats.inside * 100).toFixed(0)}% of the grid inside, ${stats.unseen} vertices with no bone in sight, ${stats.cloth} cloth vertices`);
  if (process.env.SKIN_DEBUG) {
    await writeSkinDebug(join(process.env.SKIN_DEBUG, `${c.id}.glb`), P, indices, J, weights);
    // Red: no bone in sight; green: treated as cloth.
    await writeSkinDebug(join(process.env.SKIN_DEBUG, `${c.id}.cloth.glb`), P, indices, J, weights, stats.debugColor);
    writeFileSync(join(process.env.SKIN_DEBUG, `${c.id}.marks.json`), JSON.stringify(joints));
  }
  // The base colour: the GLB's own, or the map beside the FBX (Meshy embeds it too, but not every download links it).
  let baseColor;
  let normalMap = null;
  let metalRough = null;
  if (glb) {
    const image = prim.getMaterial()?.getBaseColorTexture()?.getImage();
    if (!image) throw new Error(`${file}: no base colour texture`);
    baseColor = Buffer.from(image);
    normalMap = prim.getMaterial()?.getNormalTexture()?.getImage() ?? null;
    if (c.finishMaps) metalRough = prim.getMaterial()?.getMetallicRoughnessTexture()?.getImage() ?? null;
  } else {
    const png = file.replace(/\.fbx$/i, '.png');
    if (!existsSync(png)) throw new Error(`${file}: no base colour map ${basename(png)} beside it`);
    baseColor = readFileSync(png);
    const normal = file.replace(/\.fbx$/i, '_normal.png');
    if (existsSync(normal)) normalMap = readFileSync(normal);
  }
  if (rebaked) [baseColor, normalMap, metalRough] = [Buffer.from(rebaked.colour), rebaked.normal, rebaked.metalRough];
  const src = pose(
    { names, parent: FBX_JOINTS.map(([, p]) => (p ? index.get(p) : -1)), rest: names.map(at) },
    {
      count: P.length / 3,
      joints: J,
      weights,
      at: (v) => [[P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], [N[v * 3], N[v * 3 + 1], N[v * 3 + 2]]],
      uv: prim.getAttribute('TEXCOORD_0').getArray(),
      indices,
      baseColor,
      normalMap,
      metalRough,
      ownNormalMap: !!rebaked,
    },
    ual,
    c,
  );
  return { src, sourceTriangles, workTriangles: indices.length / 3, landmarks: found ? 'found' : 'manifest' };
}

const SKIN_DEBUG_COLORS = [
  [0.5, 0.3, 0.1], [0.4, 0.4, 0.4], [0.65, 0.65, 0.65], [0.9, 0.9, 0.9], [0.8, 0.7, 0.5], [1, 0.95, 0.6],
  [0.5, 0, 0], [1, 0, 0], [1, 0.5, 0], [1, 1, 0], [0, 0.4, 0], [0, 0.8, 0], [0.6, 1, 0.2], [0.5, 0.6, 0],
  [0, 0, 0.5], [0, 0.2, 1], [0, 0.8, 1], [0.6, 1, 1], [0.4, 0, 0.5], [0.8, 0, 0.8], [1, 0.5, 0.8], [0.6, 0.4, 1],
];

/** With SKIN_DEBUG=<dir>: the rest mesh coloured by the joint each vertex mostly follows, to check the weights. */
async function writeSkinDebug(path, P, indices, joints, weights, given) {
  const { Document } = await import('@gltf-transform/core');
  const doc = new Document();
  const buffer = doc.createBuffer();
  const n = P.length / 3;
  const col = given ?? new Float32Array(n * 4);
  for (let v = 0; v < (given ? 0 : n); v++) {
    let k = 0;
    for (let i = 1; i < 4; i++) if (weights[v * 4 + i] > weights[v * 4 + k]) k = i;
    // FBX_JOINTS order: spine in greys (pelvis brown, head beige), left arm reds, left leg greens, right arm blues, right leg purples; darker where shared.
    const c = SKIN_DEBUG_COLORS[joints[v * 4 + k]];
    const f = 0.35 + 0.65 * weights[v * 4 + k];
    col.set([c[0] * f, c[1] * f, c[2] * f, 1], v * 4);
  }
  const acc = (type, a) => doc.createAccessor().setType(type).setArray(a).setBuffer(buffer);
  const prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(P))).setAttribute('COLOR_0', acc('VEC4', col)).setIndices(acc('SCALAR', new Uint32Array(indices))).setMaterial(doc.createMaterial('debug'));
  doc.createScene().addChild(doc.createNode('debug').setMesh(doc.createMesh('debug').addPrimitive(prim)));
  writeFileSync(path, await io.writeBinary(doc));
}

/** How much of the first-person arms shows and how bulky: the elbow end goes, sleeves pull in towards the bone, hands shrink. */
const FP_KEEP_FROM = 0.4;
const FP_SLEEVE = 0.6;
const FP_HAND = 0.78;

/**
 * Arms for the first-person view, which sit right in front of the camera:
 * bulky sleeves, gauntlets and gloves covered the sights. Only the wrist half
 * of each forearm stays, pulled in towards the bone, and the hands shrink
 * about their joint (so the grip stays where the weapon is).
 */
function slimArms(src, major) {
  const pos = new Float32Array(src.pos);
  const drop = new Uint8Array(pos.length / 3);
  for (const [s, S] of [['l', 'Left'], ['r', 'Right']]) {
    const E = src.posed.get(`${S}ForeArm`);
    const H = src.posed.get(`${S}Hand`);
    const axis = sub(H, E);
    const len = Math.hypot(...axis);
    const d = scale(axis, 1 / len);
    for (let v = 0; v < drop.length; v++) {
      const p = [pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]];
      if (major[v] === `lowerarm_${s}`) {
        const t = Math.min(1, Math.max(0, dot(sub(p, E), d) / len));
        if (t < FP_KEEP_FROM) drop[v] = 1;
        const a = add(E, scale(d, t * len));
        pos.set(add(a, scale(sub(p, a), FP_SLEEVE)), v * 3);
      } else if (/^(hand|index|middle|pinky|ring|thumb)_/.test(major[v]) && major[v].endsWith(`_${s}`)) {
        pos.set(add(H, scale(sub(p, H), FP_HAND)), v * 3);
      }
    }
  }
  return { pos, drop };
}

/**
 * `fixes.scrubBlue`: recolour strongly blue pixels (badges and insignia painted on by the generator) to a colour, or
 * leave the image as it is. `spec` is the colour (#rrggbb: every such pixel), or `{ color, within }` to repaint only
 * those inside `within`'s boxes ([u0, v0, u1, v1], shares of the map's width and height, in the download's own layout),
 * so a badge goes and a blue part beside it stays (the Spacewalker's mission patch went; the flag on its other
 * shoulder stayed).
 */
async function scrub(image, spec) {
  if (!spec) return Buffer.from(image);
  const { color, within } = typeof spec === 'string' ? { color: spec, within: null } : spec;
  const { data, info } = await sharp(Buffer.from(image)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const to = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  const boxes = within?.map(([u0, v0, u1, v1]) => [u0 * info.width, v0 * info.height, u1 * info.width, v1 * info.height]);
  for (let i = 0, p = 0; i < data.length; i += 3, p++) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    if (!(b > r + 35 && b > g + 15)) continue;
    if (boxes) {
      const x = p % info.width;
      const y = Math.floor(p / info.width);
      if (!boxes.some(([x0, y0, x1, y1]) => x >= x0 && x < x1 && y >= y0 && y < y1)) continue;
    }
    data.set(to, i);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
}

/**
 * `fixes.recolor`: shift colours of the download's colour map by rule, so a model can be told apart from a look it
 * resembles (Azure Sentinel's black coat to navy, its teal lenses to amber). Each rule picks pixels by `hue` (degrees
 * [from, to], wrapping past 360), `sat` and `light` (HSL, 0–1 [from, to]); a pixel's share fades out over `feather`
 * (default 0.06, in the same units; hue in degrees × 1/360) past each bound, so no hard edge shows at a seam or along
 * a gradient. A picked pixel gets `toHue` (degrees), its saturation `toSat` (or times `satScale`) and its lightness
 * times `lightScale`, mixed by `amount` (0–1, default 1) times its share. Applied in order, after scrubBlue.
 */
export function recolorPixels(data, rules) {
  const f = (v, [a, b], fe) => (v < a ? Math.max(0, 1 - (a - v) / fe) : v > b ? Math.max(0, 1 - (v - b) / fe) : 1);
  for (let i = 0; i < data.length; i += 3) {
    let r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    for (const rule of rules) {
      const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
      const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
      let h = 0;
      if (d) h = 60 * (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4);
      const fe = rule.feather ?? 0.06;
      let w = (rule.amount ?? 1) * (rule.sat ? f(s, rule.sat, fe) : 1) * (rule.light ? f(l, rule.light, fe) : 1);
      if (rule.hue && w > 0) {
        const [a, bb] = rule.hue;
        const inside = a <= bb ? h >= a && h <= bb : h >= a || h <= bb;
        const dist = inside ? 0 : Math.min(...[a, bb].map((e) => Math.min(Math.abs(h - e), 360 - Math.abs(h - e))));
        w *= Math.max(0, 1 - dist / (fe * 360));
      }
      if (w <= 0) continue;
      const nh = rule.toHue ?? h;
      const ns = Math.min(1, rule.toSat ?? s * (rule.satScale ?? 1));
      const nl = Math.min(1, l * (rule.lightScale ?? 1));
      const c = (1 - Math.abs(2 * nl - 1)) * ns, x = c * (1 - Math.abs(((nh / 60) % 2) - 1)), m = nl - c / 2;
      const [rr, gg, bb2] = nh < 60 ? [c, x, 0] : nh < 120 ? [x, c, 0] : nh < 180 ? [0, c, x] : nh < 240 ? [0, x, c] : nh < 300 ? [x, 0, c] : [c, 0, x];
      r += (rr + m - r) * w; g += (gg + m - g) * w; b += (bb2 + m - b) * w;
    }
    data[i] = Math.round(Math.min(1, Math.max(0, r)) * 255);
    data[i + 1] = Math.round(Math.min(1, Math.max(0, g)) * 255);
    data[i + 2] = Math.round(Math.min(1, Math.max(0, b)) * 255);
  }
  return data;
}

async function recolor(image, rules) {
  if (!rules?.length) return image;
  const { data, info } = await sharp(Buffer.from(image)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  recolorPixels(data, rules);
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } }).png().toBuffer();
}

/**
 * `fixes.face` (`{ box, share }`): the face as its own part of a rebaked cut, ahead of the rest of the head, with its
 * own share of the budget out of the head's (the head part's share less it), its charts laid out as finely as the
 * head's. A head part's share counts the hair, a cap or a helmet too, and cut by error alone a face's eyes went: Sgt.
 * Mackie's brim and cap took the head's triangles, and a wedge of cheek ran up over each eye (owner, 2026-11-17: "face
 * still softer than the download"). `box` is in shares of the download's height in its own pose (feet at 0, x and z
 * from its origin, +z its front: the `landmarks` and `rigid` frame). `P`: the download's positions; `head`: its head
 * part (its share is lowered by the face's).
 */
function faceParts(c, P, head) {
  if (!c.face) return [];
  let [lo, hi] = [Infinity, -Infinity];
  for (let v = 1; v < P.length; v += 3) [lo, hi] = [Math.min(lo, P[v]), Math.max(hi, P[v])];
  const H = hi - lo;
  const [x0, y0, z0, x1, y1, z1] = c.face.box;
  head.share = Math.max(0.02, head.share - c.face.share);
  const inside = (v) => {
    const x = P[v * 3] / H;
    const y = (P[v * 3 + 1] - lo) / H;
    const z = P[v * 3 + 2] / H;
    return x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1;
  };
  return [{ inside, share: c.face.share, dense: true }];
}

/**
 * The colour map a rebaked character is painted at (px): 2048, the size it ships at (COLOUR_SIZE), so it is resampled
 * once (owner, 2026-11-25: painted at 1024 and then shrunk, faces read soft up close). Its charts are packed at the
 * same 2-texel gutter, so at 2048 they also cover more of the map.
 */
const REBAKE_SIZE = 2048;
/** A character's colour map (px), shipped as KTX2 (ktx2.mjs): at most the download's own map's size. */
const COLOUR_SIZE = 2048;
/** Its charts: grown while each triangle faces within this many degrees of the chart's first (meshy-mesh.mjs rebake). */
const REBAKE_GROW = 60;
/** How far its rays look for the download's surface (share of the model's size: the cut moves it far less). */
const REBAKE_REACH = 0.012;
/** How much finer a rebaked head's charts are laid out than the rest of the body (linear: 2.5 is 6 times the texels). */
const REBAKE_HEAD_DENSITY = 2.5;
/** The hands' share of a rebaked cut (straight from a million triangles to the budget, a paw at 4% came out a cone). */
const REBAKE_HANDS_SHARE = 0.08;

/**
 * `surface: rebake`, for a download whose texture is cut into thousands of small islands (every cut that keeps its
 * texture coordinates stops over the budget, and even the careful cut scrambles the coat in places). Done on the
 * download as it stands, before it is rigged and posed: the copies of a vertex on either side of a seam become one,
 * the mesh is cut to `target` with `parts` (cutKeeping: head and hands) keeping their share, laid out afresh in grown
 * charts and its colour map painted from the full download (rebake); its normal map is baked from the full download
 * too (bakeNormals, the download's own normal map bent in). Both maps are in the new layout, so they hold through the
 * posing (the normal map is in tangent space). `mesh`: { P, N, UV, I } (welded, full detail); `parts` take a welded
 * vertex index and its position. Returns { P, N, UV, I, from, colour, normal }: `from[i]` is the download vertex the
 * new vertex i is (the cut only removes vertices), for its skin weights.
 */
async function rebakeDownload(mesh, image, normalImage, target, metalRoughImage, parts) {
  const { P, N, UV, I } = mesh;
  const n = P.length / 3;
  const index = new Uint32Array(n);
  const keys = new Map();
  const first = [];
  for (let v = 0; v < n; v++) {
    const key = `${P[v * 3].toFixed(5)},${P[v * 3 + 1].toFixed(5)},${P[v * 3 + 2].toFixed(5)}`;
    let k = keys.get(key);
    if (k === undefined) {
      k = first.length;
      keys.set(key, k);
      first.push(v);
    }
    index[v] = k;
  }
  const pos = new Float32Array(first.length * 3);
  first.forEach((v, k) => pos.set([P[v * 3], P[v * 3 + 1], P[v * 3 + 2]], k * 3));
  const tris = [];
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, d] = [index[I[i]], index[I[i + 1]], index[I[i + 2]]];
    if (a !== b && b !== d && a !== d) tris.push(a, b, d);
  }
  const at = (k) => [pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]];
  const cut = cutKeeping(Uint32Array.from(tris), pos, target, parts.map((p) => ({ share: p.share, inside: (k) => p.inside(first[k], at(k)) })), { errors: [0.004, 0.008] });
  console.log(`  seams closed: ${n} vertices welded to ${first.length}, ${I.length / 3} triangles cut to ${cut.length / 3}`);
  // Each part's triangles after the cut (a triangle in the first part with two of its corners inside), for the log.
  const counts = parts.map(() => 0);
  for (let t = 0; t < cut.length; t += 3) {
    const k = parts.findIndex((p) => [0, 1, 2].filter((i) => p.inside(first[cut[t + i]], at(cut[t + i]))).length >= 2);
    if (k >= 0) counts[k]++;
  }
  console.log(`  parts kept: ${counts.join(' / ')} triangles (shares ${parts.map((p) => p.share).join(' / ')})`);
  const map = await sharp(Buffer.from(image)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  // The head's charts laid out finer (REBAKE_HEAD_DENSITY): at one density for the whole body a face got a few dozen
  // texels across and read as a smear up close.
  const denseParts = parts.filter((p) => p.dense);
  const headK = (k) => denseParts.some((p) => p.inside(first[k], at(k)));
  const dense = (t) => (headK(cut[t * 3]) + headK(cut[t * 3 + 1]) + headK(cut[t * 3 + 2]) >= 2 ? REBAKE_HEAD_DENSITY : 1);
  const out = await rebake({ pos, idx: cut }, { P, I, UV }, map, REBAKE_SIZE, 0.008, { grow: REBAKE_GROW, crease: -1, reach: REBAKE_REACH, dense });
  const hiMap = normalImage ? await sharp(Buffer.from(normalImage)).removeAlpha().raw().toBuffer({ resolveWithObject: true }) : null;
  let [lo, hi] = [Infinity, -Infinity];
  for (let v = 1; v < P.length; v += 3) [lo, hi] = [Math.min(lo, P[v]), Math.max(hi, P[v])];
  const { png } = await bakeNormals({ P: out.pos, N: out.nrm, UV: out.uv, idx: out.idx }, { P, N, UV, I }, { size: REBAKE_SIZE, reach: (hi - lo) * REBAKE_REACH * 1.5, hiMap });
  // The download's metal-roughness map (`finish.maps`), painted into the same new layout: the cut and the charts don't
  // depend on the map painted, so a second pass lays out the same charts.
  let metalRough = null;
  if (metalRoughImage) {
    const mr = await sharp(Buffer.from(metalRoughImage)).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const again = await rebake({ pos, idx: cut }, { P, I, UV }, mr, REBAKE_SIZE, 0.008, { grow: REBAKE_GROW, crease: -1, reach: REBAKE_REACH, dense });
    if (again.uv.length !== out.uv.length || again.uv.some((u, i) => Math.abs(u - out.uv[i]) > 1e-6)) throw new Error('metal-roughness rebake laid out different charts');
    metalRough = Buffer.from(again.png);
  }
  return { P: out.pos, N: out.nrm, UV: out.uv, I: out.idx, from: Uint32Array.from(out.from, (k) => first[k]), colour: out.png, normal: png, metalRough };
}

/**
 * A character's normal map texture at `size`: a JPEG for the first-person arms (as before), else lossless until
 * texturesToKtx2 compresses it.
 */
async function normalTexture(doc, c, image, size, firstPerson) {
  const data = firstPerson ? await normalJpeg(image, size) : await sharp(Buffer.from(image)).resize(size, size, { fit: 'inside', kernel: 'lanczos3' }).removeAlpha().png({ compressionLevel: 1 }).toBuffer();
  return doc.createTexture(`${c.id}_normal`).setImage(new Uint8Array(data)).setMimeType(firstPerson ? 'image/jpeg' : 'image/png');
}

/** Every group of vertices at one position given the same skin: their weights summed per joint, the four largest kept. */
function shareSeamWeights(count, J, W, at) {
  const groups = new Map();
  for (let v = 0; v < count; v++) {
    const p = at(v);
    const key = `${p[0].toFixed(6)},${p[1].toFixed(6)},${p[2].toFixed(6)}`;
    const g = groups.get(key);
    if (g) g.push(v);
    else groups.set(key, [v]);
  }
  const J2 = J.slice();
  const W2 = Float32Array.from(W);
  let shared = 0;
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const sum = new Map();
    for (const v of g) for (let k = 0; k < 4; k++) if (W[v * 4 + k] > 0) sum.set(J[v * 4 + k], (sum.get(J[v * 4 + k]) ?? 0) + W[v * 4 + k]);
    const top = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const total = top.reduce((a, [, w]) => a + w, 0) || 1;
    for (const v of g) {
      for (let k = 0; k < 4; k++) {
        J2[v * 4 + k] = top[k]?.[0] ?? 0;
        W2[v * 4 + k] = top[k] ? top[k][1] / total : 0;
      }
    }
    shared += g.length;
  }
  console.log(`  seams: ${shared} vertices on texture seams share their skin`);
  return { J: J2, W: W2 };
}

function triangles(doc) {
  let tris = 0;
  for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) tris += p.getIndices().getCount() / 3;
  return tris;
}

/**
 * The rig's skeleton fitted to this character, with its mesh bound to it.
 * `keep` filters triangles by the rig joint most of their vertices follow
 * (the first-person arms keep only arm triangles).
 */
async function build(c, src, out, { keep = () => true, ratio = FULL_RATIO, lod = true, firstPerson = false, loose = false } = {}) {
  const doc = await io.read(join(OUT, 'rig.glb'));
  const root = doc.getRoot();
  const skin = root.listSkins()[0];
  const joints = skin.listJoints();
  const rigNames = joints.map((j) => j.getName());
  const cache = new Map();
  const ual = new Map(joints.map((j) => [j.getName(), worldRest(j, cache)]));

  // Each rig joint onto its Meshy counterpart; the rest (fingers, leaf ends) keep their offsets from their parents.
  const target = new Map();
  const reverse = new Map(Object.entries(JOINT_MAP).filter(([m]) => !/head_end|headfront|Middle4|Toe_End/.test(m)).map(([m, u]) => [u, m]));
  // The download's own fingers (`fixes.fingers`): the rig's finger joints on its (an end marker it lacks: the rig's offset).
  for (const s of src.own ?? []) for (const [u, m] of Object.entries(FINGERS[s].joints)) if (src.posed.has(m)) reverse.set(u, m);
  const place = (j) => {
    const name = j.getName();
    if (target.has(name)) return target.get(name);
    const parent = j.getParentNode();
    const parentIsJoint = parent && ual.has(parent.getName());
    let t;
    // (A joint the download lacks, its toes: the rig's offset from its parent.)
    if (src.posed.has(reverse.get(name))) t = src.posed.get(reverse.get(name));
    else if (parentIsJoint) t = add(place(parent), sub(ual.get(name).t, ual.get(parent.getName()).t));
    else t = ual.get(name).t;
    target.set(name, t);
    return t;
  };
  for (const j of joints) place(j);
  // First-person arms shrink their hands about the hand joint (slimArms): the download's own finger joints with them.
  if (firstPerson) {
    for (const s of src.own ?? []) {
      const H = target.get(`hand_${s}`);
      for (const u of Object.keys(FINGERS[s].joints)) if (target.has(u)) target.set(u, add(H, scale(sub(target.get(u), H), FP_HAND)));
    }
  }

  // Out with the mannequin and the clips; in with the character.
  for (const a of root.listAnimations()) {
    for (const ch of a.listChannels()) ch.dispose();
    for (const s of a.listSamplers()) s.dispose();
    a.dispose();
  }
  for (const n of root.listNodes()) if (n.getMesh()) n.dispose();
  for (const m of root.listMeshes()) m.dispose();
  for (const m of root.listMaterials()) m.dispose();

  const count = src.pos.length / 3;
  const rigIndex = new Map(rigNames.map((n, i) => [n, i]));
  const J = new Uint16Array(count * 4);
  const W = new Float32Array(count * 4);
  const major = new Array(count);
  for (let v = 0; v < count; v++) {
    const acc = new Map();
    for (let k = 0; k < 4; k++) {
      const w = src.weights[v * 4 + k];
      if (!w) continue;
      let joint = src.rig[src.joints[v * 4 + k]];
      // Rolling (no legs to walk on), or hovering with the clips' legs (`hoverPose: clips`): what the legs held rides the
      // pelvis, whole. Other hovering bodies keep their legs: off the ground they hang (CharacterAnimator's HOVER_POSES).
      if ((c.locomotion === 'roll' || (c.locomotion === 'hover' && c.hoverPose === 'clips')) && /^(thigh|calf|foot|ball)_/.test(joint)) joint = 'pelvis';
      const u = rigIndex.get(joint);
      acc.set(u, (acc.get(u) ?? 0) + w);
    }
    const top = [...acc].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
    top.forEach(([u, w], k) => {
      J[v * 4 + k] = u;
      W[v * 4 + k] = w / sum;
    });
    major[v] = rigNames[top[0]?.[0] ?? 0];
  }
  const fp = firstPerson ? slimArms(src, major) : null;
  // Hands: measured from the mesh, the finger joints fitted to them and the fingers weighted (hands.mjs).
  const pos = fp ? fp.pos : new Float32Array(src.pos);
  const fitted = new Map(rigNames.map((n) => [n, { q: ual.get(n).q, t: target.get(n) }]));
  // Cloth hanging off an arm goes with the body (armweights.mjs), then the hands are fitted without it.
  // Opt-in (fixes.armCloth), by distance along the surface.
  if (!fp && c.armCloth) keepArmsToArms({ meshes: [{ pos, J, W, idx: src.indices }], jointNames: rigNames, world: fitted, log: (l) => console.log(`  ${out} ${l}`) });
  const hands = fitHands({ meshes: [{ pos, J, W, idx: src.indices }], jointNames: rigNames, world: fitted, rig: ual, overrides: c.hands, skin: fingerSkin(c.skin), keep: src.own ?? [], log: (l) => console.log(`  ${out} ${l}`) });
  // This look's own body skin fixes (fixes.skin: hops, clamp, smooth; skinfix.mjs), recorded on the skin.
  const skinBody = bodySkin(c.skin);
  if (skinBody) {
    const parentOf = new Map(joints.map((j) => [j.getName(), j.getParentNode()?.getName()]));
    fixBodySkin({ meshes: [{ pos, J, W, idx: src.indices }], jointNames: rigNames, parentOf, fix: skinBody, world: new Map([...fitted].map(([n, w]) => [n, { ...w, t: target.get(n) }])), hands: hands.data, log: (l) => console.log(`  ${out} ${l}`) });
    skin.setExtras({ ...skin.getExtras(), skinFix: skinBody });
  }
  for (const [n, t] of hands.moved) target.set(n, t);
  for (const j of joints) if (hands.data[j.getName().slice(-1)] && j.getName().startsWith('hand_')) j.setExtras({ hand: hands.data[j.getName().slice(-1)] });
  for (const j of joints) {
    const parent = j.getParentNode();
    const pw = parent ? worldRest(parent) : { q: [0, 0, 0, 1], t: [0, 0, 0] };
    const pt = parent && ual.has(parent.getName()) ? target.get(parent.getName()) : pw.t;
    j.setTranslation(qrot(qinv(pw.q), sub(target.get(j.getName()), pt)));
  }
  // Bind matrices at the fitted rest pose (rotations are the rig's own).
  const ibm = new Float32Array(joints.length * 16);
  joints.forEach((j, i) => ibm.set(inverseRigid(ual.get(j.getName()).q, target.get(j.getName())), i * 16));
  skin.getInverseBindMatrices().setArray(ibm);
  const kept = [];
  for (let i = 0; i < src.indices.length; i += 3) {
    const a = src.indices[i];
    const b = src.indices[i + 1];
    const d = src.indices[i + 2];
    const m = major[a] === major[b] || major[a] === major[d] ? major[a] : major[b];
    if (keep(m) && !(fp && (fp.drop[a] || fp.drop[b] || fp.drop[d]))) kept.push(a, b, d);
  }

  const buffer = root.listBuffers()[0] ?? doc.createBuffer();
  const acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  // The download's own layout: its gutters filled before it is shrunk (padCharts; a rebake fills its own).
  const padded = (image) => (src.ownNormalMap ? Buffer.from(image) : padCharts(image, src.uv, src.indices));
  const colour = await recolor(await scrub(await padded(src.baseColor), c.scrubBlue), c.recolor);
  // (The 1024 px JPEG also guides the seam-aware cut, as it always has: the cut, and so the model, stay as they were.)
  const jpeg = await sharp(colour).resize(1024, 1024).jpeg({ quality: 86 }).toBuffer();
  // The body's colour map: COLOUR_SIZE (or the download's own size, if smaller), lossless here and KTX2 once written
  // (texturesToKtx2 below). The first-person arms (unused by the game since the universal arms) keep the JPEG.
  const size = Math.min(COLOUR_SIZE, 2 ** Math.floor(Math.log2((await sharp(colour).metadata()).width)));
  const colourImage = firstPerson ? jpeg : await sharp(colour).resize(size, size, { kernel: 'lanczos3' }).png({ compressionLevel: 1 }).toBuffer();
  const tex = doc.createTexture(`${c.id}_albedo`).setImage(new Uint8Array(colourImage)).setMimeType(firstPerson ? 'image/jpeg' : 'image/png');
  // The game leaves materials it doesn't recognise as they are (textureFor), so this one keeps its texture.
  const material = doc.createMaterial(`MI_Meshy_${c.id}`).setBaseColorTexture(tex).setMetallicFactor(c.metallic).setRoughnessFactor(c.roughness);
  // `finish.maps`: the download's metal-roughness map (G roughness, B metal) at half the colour map's size; the
  // factors are then the download's own (1), as glTF multiplies them in. Grinning Gus's and Dog Tag Doyle's black
  // chrome skulls came out matte white with one finish for the whole body.
  if (src.metalRough) {
    const mr = await sharp(await padded(src.metalRough)).resize(512, 512).removeAlpha()[firstPerson ? 'jpeg' : 'png'](firstPerson ? { quality: 85 } : { compressionLevel: 1 }).toBuffer();
    material.setMetallicRoughnessTexture(doc.createTexture(`${c.id}_metalrough`).setImage(new Uint8Array(mr)).setMimeType(firstPerson ? 'image/jpeg' : 'image/png')).setMetallicFactor(1).setRoughnessFactor(1);
  }
  const prim = doc
    .createPrimitive()
    .setMaterial(material)
    .setAttribute('POSITION', acc('VEC3', pos))
    .setAttribute('NORMAL', acc('VEC3', src.nrm))
    .setAttribute('TEXCOORD_0', acc('VEC2', src.uv))
    .setAttribute('JOINTS_0', acc('VEC4', J))
    .setAttribute('WEIGHTS_0', acc('VEC4', W))
    .setIndices(acc('SCALAR', new Uint32Array(kept)));
  const node = doc.createNode(c.id).setMesh(doc.createMesh(c.id).addPrimitive(prim)).setSkin(skin);
  root.listScenes()[0].listChildren()[0].addChild(node);

  await doc.transform(dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }), prune({ keepAttributes: true }), weld());
  // The surface before the cut, for the normal map (bakeNormals).
  const high = { P: prim.getAttribute('POSITION').getArray().slice(), N: prim.getAttribute('NORMAL').getArray().slice(), UV: prim.getAttribute('TEXCOORD_0').getArray().slice(), I: prim.getIndices().getArray().slice() };
  // Meshy's texture seams are everywhere, so they can't all be locked or the mesh barely simplifies.
  if (ratio < 1 && c.seamWeld) await seamAwareSimplify(prim, jpeg, Math.floor((prim.getIndices().getCount() / 3) * ratio));
  else if (ratio < 1) {
    const want = Math.floor(triangles(doc) * ratio);
    // The head and the hands (skin mostly on the Head joint, on a hand or finger joint) keep their share of the
    // budget (meshy-mesh.mjs cutKeeping).
    // A dense rigged download (Meshy's rigging keeps every triangle sent to it) can hold the careful cut far above
    // its target: cut looser then, as an unrigged download is cut to its working detail.
    // An unrigged download is already cut to its working detail: it keeps the careful cut (looser passes there cost
    // the hands and feet their shape, and changed the shipped builds).
    const headJoint = rigIndex.get('Head');
    const handJoints = new Set(rigNames.map((n, i) => (/^(hand|index|middle|ring|pinky|thumb)_/.test(n) ? i : -1)).filter((i) => i >= 0));
    const PJ = prim.getAttribute('JOINTS_0').getArray();
    const PW = prim.getAttribute('WEIGHTS_0').getArray();
    const majorOf = (v) => {
      let b = 0;
      for (let k = 1; k < 4; k++) if (PW[v * 4 + k] > PW[v * 4 + b]) b = k;
      return PJ[v * 4 + b];
    };
    const parts = [
      { inside: (v) => majorOf(v) === headJoint, share: c.headShare ?? HEAD_SHARE },
      // (`fixes.handsShare`: more, where cuffs the skinning left on the hands took their share: King Aldric's.)
      { inside: (v) => handJoints.has(majorOf(v)), share: c.handsShare ?? HANDS_SHARE },
    ];
    const cut = cutKeeping(prim.getIndices().getArray(), prim.getAttribute('POSITION').getArray(), want, parts, { errors: loose ? [0.008, 0.02, 0.05] : [0.008], seamParts: [0] });
    prim.getIndices().setArray(cut);
    compactPrimitive(prim);
  }
  await doc.transform(prune({ keepAttributes: true }));
  // The shape the cut took away (and the download's own normal map) as a normal map in the download's texture
  // layout, drawn with the TANGENT attribute: without it the cut body shades as flat facets.
  const normalSize = c.normalSize ?? NORMAL_SIZE;
  if (normalSize && !(ratio < 1) && src.normalMap && !src.ownNormalMap) {
    // Not cut (a low-poly download within its budget: Biker Gang Girl's, Kenji's): the download's own normal map on its
    // own texture layout, drawn as the download is (no TANGENT attribute: the texel's own derivatives). Baked again
    // into per-vertex frames it drew a pale wedge down Biker Gang Girl's nose where her face's charts meet mirrored;
    // with the download's map the build shades as the download does (agent scratchpad charfix2/swap-biker.jpg).
    material.setNormalTexture(await normalTexture(doc, c, await padCharts(src.normalMap, src.uv, src.indices), normalSize, firstPerson));
  } else if (normalSize) {
    const hiMap = src.normalMap ? await sharp(Buffer.from(src.normalMap)).removeAlpha().raw().toBuffer({ resolveWithObject: true }) : null;
    const low = { P: prim.getAttribute('POSITION').getArray(), N: prim.getAttribute('NORMAL').getArray(), UV: prim.getAttribute('TEXCOORD_0').getArray(), idx: prim.getIndices().getArray() };
    // A rebaked character's map is our own bake (rebakeDownload), in our green, not the download's: read as the
    // download's it was bent in upside down, lighting the faces' detail from below (Cal's cheek line, Sgt. Mackie's
    // dark wedge; 2026-11-03).
    const { tangents, png } = await bakeNormals(low, high, { size: normalSize * 2, reach: HEIGHT * 0.03, hiMap, ...(src.ownNormalMap ? { hiGreen: GREEN } : {}) });
    prim.setAttribute('TANGENT', acc('VEC4', tangents));
    material.setNormalTexture(await normalTexture(doc, c, png, normalSize, firstPerson));
  }
  const fullTris = triangles(doc);
  if (lod) addLowDetail(doc, c.lod, (l) => console.log(`  ${out} ${l}`));
  // Smaller vertices (KHR_mesh_quantization, read natively by the game's loader). One volume for the body and its
  // far copy: quantized each on its own, the far copy got a skin of its own (the dequantizing in its bind matrices),
  // the game a second skeleton for it, posed apart from the body's: far characters were drawn in another pose than
  // their full body (Hyena Warrior 1.5-1.8 of 2.1 m on CI; 2026-11-09, tools/content/lod-audit.mjs).
  await doc.transform(quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12, quantizeWeight: 8, quantizationVolume: 'scene' }));
  for (const a of root.listAccessors()) if (a.listParents().every((p) => p.propertyType === 'Root')) a.dispose();
  // The body's maps GPU-compressed (KTX2, Basis Universal, with mipmaps: ktx2.mjs).
  if (!firstPerson) await texturesToKtx2(doc);
  root.getAsset().generator = 'tiletrigger prepare-meshy-characters';
  const glb = await io.writeBinary(doc);
  writeFileSync(join(OUT, out), glb);
  const lodTris = triangles(doc) - fullTris;
  console.log(`${out.padEnd(28)} ${String(fullTris).padStart(6)} tris ${lod ? `(+${lodTris} low-detail)` : ''} ${(glb.byteLength / 1024).toFixed(0).padStart(6)} KB`);
  return { file: `characters/${out}`, sha256: createHash('sha256').update(glb).digest('hex').slice(0, 16), triangles: fullTris, ...(lod ? { lodTriangles: lodTris } : {}), bytes: glb.byteLength, hands: true };
}

const lock = { $comment: 'Generated by tools/content/prepare-meshy-characters.mjs. Do not edit by hand.', files: [] };
const oldLock = existsSync(LOCK) ? JSON.parse(readFileSync(LOCK, 'utf8')) : { files: [] };
const rigDoc = await io.read(join(OUT, 'rig.glb'));
const rigCache = new Map();
const ual = new Map(rigDoc.getRoot().listSkins()[0].listJoints().map((j) => [j.getName(), worldRest(j, rigCache)]));

/**
 * A kept file's lock entry with its provenance as the manifest gives it now: the licence's pack and, for a community
 * model, its name and date as on the download. The built files don't carry the licence, so a licence change (a model
 * recorded as owned that is a community one, or the other way round) needs no rebuild: run this without downloads.
 */
function provenance(f, c) {
  const { role, id, source, meshy, model, date, ...rest } = f;
  return { role, id, source: c.pack, ...(meshy ? { meshy } : {}), ...(c.community ?? {}), ...rest };
}

/** Keep a character whose download isn't in the downloads dir as built (its files must still match the lock). */
function keepAsBuilt(c) {
  const id = c.id;
  const was = oldLock.files.filter((f) => f.id === id || f.id === `${id}_fparms` || f.id === `${id}_clips`).map((f) => provenance(f, c));
  if (!was.length && only && !only.includes(id)) {
    console.log(`${id.padEnd(28)} not built yet (not in ONLY)`);
    return;
  }
  if (!was.length) throw new Error(`no download for ${id} in ${downloads}, and it was never built`);
  for (const f of was) {
    const path = join(ROOT, 'packages/client/public', f.file);
    if (!existsSync(path) || createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 16) !== f.sha256) throw new Error(`no download for ${id} in ${downloads}, and ${f.file} is not built as content/meshy.lock.json records`);
  }
  console.log(`${id.padEnd(28)} kept (no download)`);
  lock.files.push(...was);
}

// ONLY=meshy_pirate,meshy_toad rebuilds just those (the rest kept as built).
const only = process.env.ONLY?.split(',').filter(Boolean);
for (const id of only ?? []) if (!SPECS.some((c) => c.id === id)) throw new Error(`ONLY: no manifest content/characters/${id}.json`);
// Downloads are found by name anywhere under the downloads dir.
const downloaded = readdirSync(downloads, { recursive: true }).map((f) => join(downloads, String(f)));
/** A character's download: a rigged GLB (<id>.glb, or a .glb matching the manifest's `source.file`) or an unrigged textured FBX. */
function findDownload(c) {
  const own = join(downloads, `${c.id}.glb`);
  if (existsSync(own)) return { file: own, rigged: glbHasSkin(own) };
  const named = downloaded.filter((f) => (c.file && c.file.test(basename(f))) || basename(f) === `${c.id}_texture.fbx`);
  const glb = named.find((f) => /\.glb$/i.test(f));
  if (glb) return { file: glb, rigged: glbHasSkin(glb) };
  const fbx = named.find((f) => /\.fbx$/i.test(f));
  return fbx ? { file: fbx, rigged: false } : null;
}
/** Whether a GLB carries a skin (a rigged download) or is a plain textured mesh (rigged here), from its JSON chunk alone. */
function glbHasSkin(file) {
  const fd = openSync(file, 'r');
  try {
    const head = Buffer.alloc(20);
    readSync(fd, head, 0, 20, 0);
    const json = Buffer.alloc(head.readUInt32LE(12));
    readSync(fd, json, 0, json.length, 20);
    return (JSON.parse(json.toString('utf8')).skins ?? []).length > 0;
  } finally {
    closeSync(fd);
  }
}
/**
 * The download's own fingers checked before they are kept (`fixes.fingers: own`): each of the four fingers must
 * mostly hold at least OWN_FINGER_MIN vertices and its tip must lie further from the wrist than its knuckle. A side
 * that fails (Meshy left a finger on the palm, or its chain runs back into the hand) goes back to the re-fit
 * (hands.mjs), its finger weights onto the hand joint. Returns what was found, for the log and the lock.
 */
function checkOwnFingers(src) {
  const count = new Map();
  for (let v = 0; v < src.pos.length / 3; v++) {
    let b = 0;
    for (let k = 1; k < 4; k++) if (src.weights[v * 4 + k] > src.weights[v * 4 + b]) b = k;
    const r = src.rig[src.joints[v * 4 + b]];
    count.set(r, (count.get(r) ?? 0) + 1);
  }
  const report = {};
  for (const s of [...src.own]) {
    const S = s === 'l' ? 'Left' : 'Right';
    const held = Object.fromEntries(['index', 'middle', 'ring', 'pinky', 'thumb'].map((f) => [f, [1, 2, 3].reduce((n, i) => n + (count.get(`${f}_0${i}_${s}`) ?? 0), 0)]));
    const wrist = src.posed.get(`${S}Hand`);
    const outward = ['Index', 'Middle', 'Ring', 'Pinky'].every((F) => {
      const [k, t] = [src.posed.get(`${S}Hand${F}1`), src.posed.get(`${S}Hand${F}3`)];
      return k && t && Math.hypot(...sub(t, wrist)) > Math.hypot(...sub(k, wrist));
    });
    const thin = ['index', 'middle', 'ring', 'pinky'].filter((f) => held[f] < OWN_FINGER_MIN);
    if (thin.length || !outward) {
      const why = thin.length ? `${thin.join(', ')} hold${thin.length === 1 ? 's' : ''} under ${OWN_FINGER_MIN} vertices` : 'a finger runs back into the hand';
      console.log(`  fingers: hand_${s}'s own finger weights fail the check (${why}): re-fitted`);
      src.own = src.own.filter((x) => x !== s);
      src.rig = src.rig.map((r, i) => (FINGERS[s].skin[src.names[i]] ? `hand_${s}` : r));
      report[s] = 'fit';
    } else {
      console.log(`  fingers: hand_${s} keeps the download's fingers (vertices: ${Object.entries(held).map(([f, n]) => `${f} ${n}`).join(', ')})`);
      report[s] = 'own';
    }
  }
  return report;
}

/** The first-person arms (forearms and hands) every character gets, from the same source as its body. */
const fparms = (c, src, ratio = 0.8, loose = false) => build(c, src, `${c.id}_fparms.glb`, { keep: (j) => ARM_JOINT.test(j), ratio, lod: false, firstPerson: true, loose });
for (const c of SPECS) {
  const found = only && !only.includes(c.id) ? null : findDownload(c);
  if (!found) {
    keepAsBuilt(c);
    continue;
  }
  if (found.rigged) {
    const src = await readMeshy(found.file, ual, c);
    checkOwnFingers(src);
    const from = { ...(c.meshy ? { meshy: c.meshy } : {}), ...(c.community ?? {}), ...(c.meshy ? {} : { src: basename(found.file) }), ...(src.own.length ? { fingers: `own ${src.own.join(' ')}` } : {}) };
    // A rebaked download is cut to its budget already (rebakeDownload).
    const ratio = c.surface === 'rebake' ? { ratio: 1 } : c.triangles ? { ratio: c.triangles / (src.indices.length / 3) } : {};
    lock.files.push({ role: 'meshy', id: c.id, source: c.pack, ...from, ...(await build(c, src, `${c.id}.glb`, { loose: true, ...ratio })), ...(c.surface === 'rebake' ? { surface: 'rebake' } : {}) });
    // The arms as finely as an unrigged download's (cut to its working detail first) when the rigged download is denser.
    lock.files.push({ role: 'meshy-fparms', id: `${c.id}_fparms`, source: c.pack, ...from, ...(await fparms(c, src, Math.min(0.8, (0.8 * WORK_TRIANGLES) / (src.indices.length / 3)), true)) });
    if (c.clipsFrom) {
      // Its authored clips, retargeted onto the rig (clip-set.mjs): any look on the rig can move with them (`clips`).
      const { doc, report } = await clipSet(await io.read(found.file), c.clipsFrom, rigDoc);
      const out = `${c.id}_clips.glb`;
      const glb = await writeClipSet(doc, join(OUT, out));
      for (const [as, r] of Object.entries(report)) console.log(`  ${as.padEnd(16)} ${r.from}: ${r.seconds} s, ${r.speed} m/s`);
      console.log(`${out.padEnd(28)} ${Object.keys(report).length} clips ${(glb.byteLength / 1024).toFixed(0).padStart(6)} KB`);
      lock.files.push({ role: 'meshy-clips', id: `${c.id}_clips`, source: c.pack, ...from, file: `characters/${out}`, sha256: createHash('sha256').update(glb).digest('hex').slice(0, 16), triangles: 0, bytes: glb.byteLength, clips: report });
    }
    continue;
  }
  const { src, sourceTriangles, workTriangles, landmarks } = await readUnrigged(found.file, c, ual);
  // A rebaked download is cut to its budget already (rebakeDownload).
  const built = await build(c, src, `${c.id}.glb`, { ratio: c.surface === 'rebake' ? 1 : Math.min(1, (c.triangles ?? 11000) / workTriangles) });
  const from = { ...(c.community ?? {}), src: basename(found.file), sourceTriangles, ...(landmarks === 'found' ? { landmarks } : {}) };
  lock.files.push({ role: 'meshy-autorig', id: c.id, source: c.pack, ...from, ...built, ...(c.surface === 'rebake' ? { surface: 'rebake' } : {}) });
  lock.files.push({ role: 'meshy-fparms', id: `${c.id}_fparms`, source: c.pack, ...from, ...(await fparms(c, src)) });
}
writeLock(LOCK, lock);
console.log(`wrote ${lock.files.length} files and content/meshy.lock.json`);
// New hand geometry (`fixes.hands.graft`, handgraft.mjs) goes on a built file: a character rebuilt here has its download's
// hands again until rehand-built.mjs grafts them.
const grafted = SPECS.filter((c) => c.hands?.graft && (!only || only.includes(c.id)) && findDownload(c));
if (grafted.length) console.log(`new hand geometry (fixes.hands.graft) not on these yet: ONLY=${grafted.map((c) => c.id).join(',')} node tools/content/rehand-built.mjs`);
