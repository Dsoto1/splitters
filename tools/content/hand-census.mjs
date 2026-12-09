// The hands of every built character, classified (docs/CHARACTERS.md, "The hands census"): for each hand, whether
// each finger's skin follows its own finger chain, the fingers are merged onto one chain, the thumb is skinned rigid to
// the hand, and the finger joints lie off the skin.
//
//   node tools/content/hand-census.mjs                 every character with a manifest: a summary and one line per hand
//   ONLY=<ids> node tools/content/hand-census.mjs      just those
//   DIR=<dir> ...                                      read the files from <dir> (a trial's OUT) instead of the shipped ones
//   JSON=<file> ...                                    also write every hand's numbers there
//
// Read only; changes nothing. Measured on each body's full mesh (not its far level of detail), in the hand joint's
// frame the build wrote on it (`extras.hand`: dir, across, palmSide).

import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { readManifests } from './character-manifests.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

export const FINGER_NAMES = ['index', 'middle', 'ring', 'pinky'];
/** A finger chain holding less than this share of the finger skin isn't counted as used. */
export const USED = 0.05;
/** A thumb chain holding less than this many vertices' worth of weight is rigid (the thumb rides the hand). */
export const THUMB_RIGID = 3;
/** A finger whose joint line lies further than this from the middle of the skin it holds has its joints off its skin (m). */
export const OFF = 0.015;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
const qrot = (q, v) => {
  const t = scale(cross(q, v), 2);
  return add(add(v, scale(t, q[3])), cross(q, t));
};
const mulPoint = (m, v) => [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[1] * v[0] + m[5] * v[1] + m[9] * v[2] + m[13], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]];
function mat4Mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

/**
 * One hand's census from its vertices and joints, all in the hand joint's own space. `verts`: { p, w } with `w` a map
 * of joint name to weight (this side's hand chain only); `joints`: name to place; `frame`: { dir, across, palmSide }.
 */
export function handCensus({ verts, joints, frame, mode, side }) {
  const chainOf = (name) => name.replace(/_(0\d|04_leaf)_[lr]$/, '').replace(/_[lr]$/, '');
  const total = { index: 0, middle: 0, ring: 0, pinky: 0, thumb: 0, hand: 0 };
  for (const v of verts) for (const [n, w] of v.w) total[chainOf(n)] = (total[chainOf(n)] ?? 0) + w;
  const fingerSum = FINGER_NAMES.reduce((s, f) => s + total[f], 0);
  const used = FINGER_NAMES.filter((f) => fingerSum > 0 && total[f] / fingerSum >= USED);
  // Each used finger's joints against its own skin: how far, square to the finger's joint line (its knuckle to its
  // end joint), the middle of the skin its middle and end joints hold most lies from that line (a finger's joints run
  // down the middle of its skin, thin or thick).
  const off = {};
  for (const f of used) {
    const a = joints.get(`${f}_01_${side}`);
    const b = joints.get(`${f}_04_leaf_${side}`) ?? joints.get(`${f}_03_${side}`);
    if (!a || !b) continue;
    const mine = verts.filter((v) => [...v.w].some(([n, w]) => (n === `${f}_02_${side}` || n === `${f}_03_${side}`) && w >= 0.5)).map((v) => v.p);
    if (mine.length < 3) continue;
    const c = scale(mine.reduce((x, p) => add(x, p), [0, 0, 0]), 1 / mine.length);
    const d = sub(b, a);
    const k = Math.max(0, Math.min(1, dot(sub(c, a), d) / Math.max(1e-9, dot(d, d))));
    off[f] = Math.hypot(...sub(c, add(a, scale(d, k))));
  }
  const worst = Math.max(0, ...Object.values(off));
  // Where each used finger's skin starts against its first joint, along the hand: skin starting well before its joint
  // (in the palm) bends about a point past it.
  const u = (p) => dot(p, frame.dir);
  const early = {};
  for (const f of used) {
    const mine = verts.filter((v) => [...v.w].some(([n, w]) => chainOf(n) === f && w >= 0.5)).map((v) => u(v.p)).sort((a, b) => a - b);
    const j = joints.get(`${f}_01_${side}`);
    if (mine.length >= 3 && j) early[f] = u(j) - mine[Math.floor(mine.length * 0.05)];
  }
  const before = Math.max(0, ...Object.values(early));
  const thumbRigid = total.thumb < THUMB_RIGID;
  const fingers = mode === 'none' ? 'fist' : mode === 'own' ? 'own' : used.length >= 4 ? 'split' : used.length <= 1 ? 'merged' : `${used.length} chains`;
  return { fingers, mode, used, share: Object.fromEntries(FINGER_NAMES.map((f) => [f, round(fingerSum ? total[f] / fingerSum : 0)])), thumb: round(total.thumb), thumbRigid, off: round(worst), offBy: Object.fromEntries(Object.entries(off).map(([k, v]) => [k, round(v)])), before: round(before), jointsOff: worst > OFF || before > OFF, verts: verts.length };
}
const round = (x) => Math.round(x * 1000) / 1000;

/** The census of one built file's hands. */
export async function censusOf(io, path) {
  const doc = await io.read(path);
  const skin = doc.getRoot().listSkins()[0];
  if (!skin) return null;
  const joints = skin.listJoints();
  const names = joints.map((j) => j.getName());
  const ibm = skin.getInverseBindMatrices().getArray();
  const out = {};
  for (const s of ['l', 'r']) {
    const hj = joints.find((j) => j.getName() === `hand_${s}`);
    const frame0 = hj?.getExtras()?.hand;
    if (!hj || !frame0) continue;
    const hi = names.indexOf(`hand_${s}`);
    const Wh = hj.getWorldMatrix();
    const Q = mat4Mul(Wh, Array.from(ibm.slice(hi * 16, hi * 16 + 16)));
    const t = hj.getWorldTranslation();
    const q = hj.getWorldRotation();
    const local = (p) => qrot(qinv(q), sub(p, t));
    const chain = new RegExp(`^(hand|index|middle|ring|pinky|thumb)(_0\\d|_04_leaf)?_${s}$`);
    const verts = [];
    for (const node of doc.getRoot().listNodes()) {
      if (!node.getMesh() || node.getSkin() !== skin || /_lod$/.test(node.getName())) continue;
      for (const prim of node.getMesh().listPrimitives()) {
        const P = prim.getAttribute('POSITION');
        const J = prim.getAttribute('JOINTS_0');
        const W = prim.getAttribute('WEIGHTS_0');
        const a = [0, 0, 0, 0];
        const b = [0, 0, 0, 0];
        const e = [0, 0, 0];
        for (let v = 0; v < P.getCount(); v++) {
          J.getElement(v, a);
          W.getElement(v, b);
          const w = new Map();
          let held = 0;
          for (let k = 0; k < 4; k++) {
            if (!(b[k] > 0) || !chain.test(names[a[k]])) continue;
            w.set(names[a[k]], (w.get(names[a[k]]) ?? 0) + b[k]);
            held += b[k];
          }
          if (held < 0.5) continue;
          verts.push({ p: local(mulPoint(Q, P.getElement(v, e))), w });
        }
      }
    }
    const jl = new Map(joints.filter((j) => chain.test(j.getName())).map((j) => [j.getName(), local(j.getWorldTranslation())]));
    out[s] = handCensus({ verts, joints: jl, frame: { dir: frame0.dir, across: frame0.across, palmSide: frame0.palmSide }, mode: frame0.fingers, side: s });
  }
  return out;
}

/** The census's summary lines: counts per class over every hand. */
export function summary(rows) {
  const hands = rows.flatMap((r) => ['l', 'r'].filter((s) => r.hands[s]).map((s) => ({ id: r.id, s, ...r.hands[s] })));
  const count = (f) => hands.filter(f).length;
  const chars = (f) => rows.filter((r) => ['l', 'r'].some((s) => r.hands[s] && f(r.hands[s]))).length;
  return {
    characters: rows.length,
    hands: hands.length,
    split: count((h) => h.fingers === 'split'),
    merged: count((h) => h.fingers === 'merged'),
    partial: count((h) => /chains/.test(h.fingers)),
    fist: count((h) => h.fingers === 'fist'),
    own: count((h) => h.fingers === 'own'),
    thumbRigid: count((h) => h.thumbRigid),
    jointsOff: count((h) => h.jointsOff),
    good: count((h) => (h.fingers === 'split' || h.fingers === 'own') && !h.thumbRigid && !h.jointsOff),
    charactersGood: rows.filter((r) => ['l', 'r'].every((s) => !r.hands[s] || ((r.hands[s].fingers === 'split' || r.hands[s].fingers === 'own') && !r.hands[s].thumbRigid && !r.hands[s].jointsOff))).length,
    charactersMerged: chars((h) => h.fingers === 'merged'),
    charactersThumbRigid: chars((h) => h.thumbRigid),
    charactersJointsOff: chars((h) => h.jointsOff),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const dir = process.env.DIR ? resolve(process.env.DIR) : join(ROOT, 'packages/client/public/characters');
  const only = process.env.ONLY?.split(',').filter(Boolean);
  const rows = [];
  for (const m of readManifests({ ready: true })) {
    if (only && !only.includes(m.id)) continue;
    const path = join(dir, `${m.id}.glb`);
    if (!existsSync(path)) continue;
    const hands = await censusOf(io, path);
    if (!hands) continue;
    rows.push({ id: m.id, name: m.name, hands });
    const line = (s) => {
      const h = hands[s];
      if (!h) return `${s}: -`;
      return `${s}: ${h.fingers.padEnd(8)} thumb ${h.thumbRigid ? 'rigid' : 'own  '} joints ${h.jointsOff ? `off ${(h.off * 100).toFixed(1)}/${(h.before * 100).toFixed(1)} cm` : 'in'}`;
    };
    console.log(`${m.id.padEnd(28)} ${line('r').padEnd(52)} ${line('l')}`);
  }
  const sum = summary(rows);
  console.log(JSON.stringify(sum));
  if (process.env.JSON) writeFileSync(resolve(process.env.JSON), `${JSON.stringify({ summary: sum, rows }, null, 1)}\n`);
}
