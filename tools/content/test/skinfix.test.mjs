import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { fitHands, rigHand } from '../hands.mjs';
import { bindRigid, bodySkin, cutCovered, evenNear, fingerSkin, fixBodySkin, moveJoints } from '../skinfix.mjs';

// The real rig: its joints at rest, world space.
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, k) => a.map((x) => x * k);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qrot = (q, v) => {
  const t = scale(cross(q, v), 2);
  return add(add(v, scale(t, q[3])), cross(q, t));
};
const doc = await new NodeIO().read(join(import.meta.dirname, '../../../packages/client/public/characters/rig.glb'));
const cache = new Map();
const wr = (n) => {
  if (cache.has(n)) return cache.get(n);
  const p = n.getParentNode();
  const pw = p ? wr(p) : { q: [0, 0, 0, 1], t: [0, 0, 0] };
  const r = { q: qmul(pw.q, n.getRotation()), t: add(pw.t, qrot(pw.q, n.getTranslation())) };
  cache.set(n, r);
  return r;
};
const joints = doc.getRoot().listSkins()[0].listJoints();
const jointNames = joints.map((j) => j.getName());
const rig = new Map(joints.map((j) => [j.getName(), wr(j)]));
const ref = rigHand(rig, 'r');
const H = rig.get('hand_r');
const J = (n) => jointNames.indexOf(n);

/** A right hand made of points in the hand's frame (u along the fingers, v across, t through the palm), as a mesh in world space, all on hand_r. */
function handMesh(shape) {
  const pts = [];
  // (Each block's two faces triangulated and joined at their edges: a built mesh's surface, as fitHands reads it.)
  const tri = [];
  for (const [u0, u1, v0, v1, t0, t1] of shape) {
    const nu = Math.floor((u1 - u0) / 0.006 + 1e-6) + 1;
    const nv = Math.floor((v1 - v0) / 0.002 + 1e-6) + 1;
    const first = pts.length;
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) for (const t of [t0, t1]) pts.push([u0 + a * 0.006, v0 + b * 0.002, t]);
    const idx = (a, b, f) => first + (a * nv + b) * 2 + f;
    for (let a = 0; a + 1 < nu; a++)
      for (let b = 0; b + 1 < nv; b++) for (const f of [0, 1]) tri.push(idx(a, b, f), idx(a + 1, b, f), idx(a, b + 1, f), idx(a + 1, b, f), idx(a + 1, b + 1, f), idx(a, b + 1, f));
    for (let a = 0; a + 1 < nu; a++) for (const b of [0, nv - 1]) tri.push(idx(a, b, 0), idx(a + 1, b, 0), idx(a, b, 1), idx(a + 1, b, 0), idx(a + 1, b, 1), idx(a, b, 1));
    for (let b = 0; b + 1 < nv; b++) for (const a of [0, nu - 1]) tri.push(idx(a, b, 0), idx(a, b + 1, 0), idx(a, b, 1), idx(a, b + 1, 0), idx(a, b + 1, 1), idx(a, b, 1));
  }
  const pos = new Float32Array(pts.length * 3);
  pts.forEach(([u, v, t], i) => pos.set(add(H.t, qrot(H.q, add(add(scale(ref.along, u), scale(ref.across, v)), scale(ref.palmSide, t)))), i * 3));
  const n = pts.length;
  const Ja = new Uint16Array(n * 4).fill(0);
  const Wa = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    Ja[i * 4] = J('hand_r');
    Wa[i * 4] = 1;
  }
  return { pos, J: Ja, W: Wa, pts, idx: Uint32Array.from(tri) };
}
const palm = [0.0, 0.11, -0.04, 0.04, -0.012, 0.012];
const fingers = [0.025, 0.012, -0.012, -0.025].map((v) => [0.11, 0.2, v - 0.005, v + 0.005, -0.008, 0.008]);

const fit = (mesh, overrides, skin) => fitHands({ meshes: [mesh], jointNames, world: new Map(rig), rig, overrides, skin });
const heldBy = (mesh, i) => [0, 1, 2, 3].filter((k) => mesh.W[i * 4 + k] > 0.01).map((k) => jointNames[mesh.J[i * 4 + k]]);

const fingerOf = (mesh, i) => [...new Set(heldBy(mesh, i).filter((n) => /^(index|middle|ring|pinky)_/.test(n)).map((n) => n.split('_')[0]))];
const at = (mesh, f) => mesh.pts.findIndex(f);

describe('a look\'s own skin weights (fixes.skin)', () => {
  it('weights every hand as before without it', () => {
    const a = handMesh([palm, ...fingers]);
    const b = handMesh([palm, ...fingers]);
    fit(a);
    fit(b, {}, fingerSkin(undefined));
    expect(Array.from(b.W)).toEqual(Array.from(a.W));
    expect(Array.from(b.J)).toEqual(Array.from(a.J));
  });

  it('`tips`: a long fingertip measured out as a stray curls with its finger instead of staying on the hand', () => {
    // The middle finger runs on past the others, thin: its tip is past the stray cut-off from the hand's centre.
    const long = [0.2, 0.3, 0.007, 0.013, -0.004, 0.004];
    const plain = handMesh([palm, ...fingers, long]);
    fit(plain);
    const tip = at(plain, ([u]) => u > 0.28);
    expect(heldBy(plain, tip)).toEqual(['hand_r']);
    const fixed = handMesh([palm, ...fingers, long]);
    fit(fixed, {}, fingerSkin({ tips: 0.6 }));
    expect(heldBy(fixed, tip).some((n) => /_03_r$/.test(n))).toBe(true);
    // A strip far past the fingers still keeps its weights.
    const strap = handMesh([palm, ...fingers, [0.36, 0.48, -0.003, 0.003, -0.003, 0.003]]);
    fit(strap, {}, fingerSkin({ tips: 0.3 }));
    expect(heldBy(strap, at(strap, ([u]) => u > 0.45))).toEqual(['hand_r']);
  });

  it('`lanes`: skin on the boundary between two split fingers is shared by both', () => {
    const hard = handMesh([palm, ...fingers]);
    expect(fit(hard).data.r.fingers).toBe('split');
    const soft = handMesh([palm, ...fingers]);
    fit(soft, {}, fingerSkin({ lanes: 1 }));
    const shared = (mesh) => mesh.pts.filter(([u], i) => u > 0.13 && fingerOf(mesh, i).length > 1).length;
    expect(shared(hard)).toBe(0);
    expect(shared(soft)).toBeGreaterThan(0);
  });

  it('`fingers: lanes` / `mitten`: a solid slab is split evenly into four fingers (by default too), or bends as one', () => {
    const slab = [0.11, 0.2, -0.03, 0.03, -0.008, 0.008];
    const mitten = handMesh([palm, slab]);
    expect(fit(mitten, {}, fingerSkin({ fingers: 'mitten' })).data.r.fingers).toBe('mitten');
    expect(new Set(mitten.pts.flatMap((_, i) => fingerOf(mitten, i)))).toEqual(new Set(['middle']));
    const four = handMesh([palm, slab]);
    expect(fit(four, {}, fingerSkin({ fingers: 'lanes' })).data.r.fingers).toBe('lanes');
    const used = new Set(four.pts.flatMap((_, i) => fingerOf(four, i)));
    expect([...used].sort()).toEqual(['index', 'middle', 'pinky', 'ring']);
  });

  it('`joints`: a wider blend at each finger joint (more vertices share two joints of a finger)', () => {
    const count = (skin) => {
      const m = handMesh([palm, ...fingers]);
      fit(m, {}, fingerSkin(skin));
      return m.pts.filter((_, i) => heldBy(m, i).filter((n) => /^middle_0[123]_r$/.test(n)).length > 1).length;
    };
    expect(count({ joints: 0.25 })).toBeGreaterThan(count({}));
  });

  it('`hops` drops a far joint\'s share, `smooth` evens neighbours, and hands are left alone', () => {
    const name = (n) => jointNames.indexOf(n);
    const parentOf = new Map(joints.map((j) => [j.getName(), j.getParentNode()?.getName()]));
    // A strip of four vertices: thigh, thigh with a collarbone share (a belly vertex near the arm), then a sudden
    // switch to the other thigh; and one hand vertex with a far share.
    const pos = new Float32Array([0, 0, 0, 0.01, 0, 0, 0.02, 0, 0, 0.03, 0, 0, 0.5, 0.5, 0]);
    const Jv = new Uint16Array([name('thigh_r'), 0, 0, 0, name('thigh_r'), name('clavicle_r'), 0, 0, name('thigh_l'), 0, 0, 0, name('thigh_l'), 0, 0, 0, name('hand_r'), name('thigh_l'), 0, 0]);
    const Wv = new Float32Array([1, 0, 0, 0, 0.7, 0.3, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 0.9, 0.1, 0, 0]);
    const m = { pos, J: Jv, W: Wv, idx: new Uint32Array([0, 1, 2, 1, 2, 3]) };
    const fix = bodySkin({ hops: 2, smooth: { joints: '^thigh_', passes: 1 }, tips: 0.2 });
    expect(fix).toEqual({ hops: 2, smooth: { joints: '^thigh_', passes: 1 } });
    fixBodySkin({ meshes: [m], jointNames, parentOf, fix });
    const of = (v) => Object.fromEntries([0, 1, 2, 3].filter((k) => m.W[v * 4 + k] > 1e-4).map((k) => [jointNames[m.J[v * 4 + k]], m.W[v * 4 + k]]));
    expect(of(1).clavicle_r).toBeUndefined();
    // After smoothing, the vertices either side of the switch share both thighs.
    expect(of(1).thigh_l).toBeGreaterThan(0);
    expect(of(2).thigh_r).toBeGreaterThan(0);
    // The hand vertex is fitHands' business.
    expect(of(4)).toEqual({ hand_r: expect.closeTo(0.9, 5), thigh_l: expect.closeTo(0.1, 5) });
    expect(bodySkin({ tips: 0.2 })).toBeNull();
  });

  it('`rigid`: a hard part held whole by one joint in the download\'s pose; the skin round it eased; a part of the excepted joint left', () => {
    // Source joints (a download's) and the rig joint each goes to.
    const rigOf = ['pelvis', 'spine_02', 'spine_03', 'neck_01', 'Head'];
    // A download 1 m tall (the first two points); a pack's box behind the back at half height, eased over 0.05.
    const pts = [
      [0, 0, 0],
      [0, 1, 0],
      [0, 0.5, -0.15], // in the pack
      [0.15, 0.45, -0.12], // in the pack's second box
      [0, 0.5, -0.07], // 0.03 in front of the box: eased
      [0, 0.5, 0.1], // the chest's front: left alone
      [0, 0.55, -0.15], // in the box, but the helmet's (held most by the head): left alone
    ];
    const n = pts.length;
    const Jv = new Uint16Array(n * 4);
    const Wv = new Float32Array(n * 4);
    for (let v = 0; v < n; v++) {
      Jv.set([1, 3, 0, 0], v * 4); // half spine_02, half neck_01: pulled two ways
      Wv.set([0.5, 0.5, 0, 0], v * 4);
    }
    Jv.set([4, 3, 0, 0], 6 * 4);
    Wv.set([0.75, 0.25, 0, 0], 6 * 4);
    const report = bindRigid({ count: n, at: (v) => pts[v], J: Jv, W: Wv, rigOf, regions: [{ joint: 'spine_03', box: [[-0.2, 0.4, -0.2, 0.2, 0.6, -0.1], [0.1, 0.4, -0.2, 0.3, 0.5, -0.1]], blend: 0.05, except: '^Head$' }] });
    expect(report).toEqual([{ joint: 'spine_03', bound: 2, eased: 1 }]);
    const of = (v) => Object.fromEntries([0, 1, 2, 3].filter((k) => Wv[v * 4 + k] > 1e-6).map((k) => [rigOf[Jv[v * 4 + k]], Wv[v * 4 + k]]));
    expect(of(2)).toEqual({ spine_03: 1 });
    expect(of(3)).toEqual({ spine_03: 1 });
    const eased = of(4);
    // 0.6 of the way out: smoothstep 0.648, so 0.352 on the chest and the rest shared as before.
    expect(eased.spine_03).toBeCloseTo(0.352, 3);
    expect(eased.spine_02).toBeCloseTo(0.324, 3);
    expect(eased.neck_01).toBeCloseTo(0.324, 3);
    expect(of(5)).toEqual({ spine_02: 0.5, neck_01: 0.5 });
    expect(of(6)).toEqual({ Head: 0.75, neck_01: 0.25 });
    // A joint the download lacks says so; the body and finger parts of fixes.skin leave `rigid` to the build.
    expect(() => bindRigid({ count: 1, at: () => [0, 0, 0], J: new Uint16Array(4), W: new Float32Array([1, 0, 0, 0]), rigOf, regions: [{ joint: 'thigh_l', box: [0, 0, 0, 1, 1, 1] }] })).toThrow(/no joint for thigh_l/);
    expect(bodySkin({ rigid: [{ joint: 'spine_03', box: [0, 0, 0, 1, 1, 1] }] })).toBeNull();
    expect(fingerSkin({ rigid: [{ joint: 'spine_03', box: [0, 0, 0, 1, 1, 1] }] })).toEqual({});
  });

  it('`hinge`: a mechanical limb\'s skin rides one bone each side of the knee, ankle, toes and elbow; the hip still blends', () => {
    const parentOf = new Map(joints.map((j) => [j.getName(), j.getParentNode()?.getName()]));
    const at = (a, b, k) => rig.get(a).t.map((x, i) => x + (rig.get(b).t[i] - x) * k);
    // Vertices on the left leg and arm, each smeared over its neighbours as an auto-rig leaves a robot's plates.
    const verts = [
      [at('thigh_l', 'calf_l', 0.8), { thigh_l: 0.6, calf_l: 0.4 }], // 0 thigh, above the knee
      [at('calf_l', 'foot_l', 0.2), { thigh_l: 0.3, calf_l: 0.5, calf_r: 0.2 }], // 1 shin under the knee, the other shin pressed on
      [at('calf_l', 'foot_l', 0.7), { calf_l: 0.5, foot_l: 0.3, ball_l: 0.2 }], // 2 low shin: was bending with the foot
      [at('foot_l', 'ball_l', 0.5), { calf_l: 0.4, foot_l: 0.35, ball_l: 0.25 }], // 3 instep: strongest the shin, but below the ankle
      [at('thigh_l', 'calf_l', 0.05), { thigh_l: 0.5, pelvis: 0.3, thigh_r: 0.2 }], // 4 the hip: the pelvis and other thigh stay
      [at('upperarm_l', 'lowerarm_l', 0.3), { upperarm_l: 0.6, lowerarm_l: 0.25, clavicle_l: 0.15 }], // 5 upper arm
      [at('lowerarm_l', 'hand_l', 0.3), { upperarm_l: 0.3, lowerarm_l: 0.7 }], // 6 forearm
      [at('lowerarm_l', 'hand_l', 0.95), { lowerarm_l: 0.6, hand_l: 0.4 }], // 7 wrist: the hand's (fitHands)
    ];
    const make = () => {
      const pos = new Float32Array(verts.length * 3);
      const Jv = new Uint16Array(verts.length * 4);
      const Wv = new Float32Array(verts.length * 4);
      verts.forEach(([p, w], v) => {
        pos.set(p, v * 3);
        Object.entries(w).forEach(([n, x], k) => {
          Jv[v * 4 + k] = J(n);
          Wv[v * 4 + k] = x;
        });
      });
      return { pos, J: Jv, W: Wv, idx: new Uint32Array(0) };
    };
    const run = (hinge) => {
      const m = make();
      const report = fixBodySkin({ meshes: [m], jointNames, parentOf, fix: bodySkin({ hinge }), world: rig });
      const of = (v) => Object.fromEntries([0, 1, 2, 3].filter((k) => m.W[v * 4 + k] > 1e-4).map((k) => [jointNames[m.J[v * 4 + k]], +m.W[v * 4 + k].toFixed(3)]));
      return { report, of };
    };
    const legs = run(['legs']);
    expect(legs.of(0)).toEqual({ thigh_l: 1 });
    expect(legs.of(1)).toEqual({ calf_l: 1 });
    expect(legs.of(2)).toEqual({ calf_l: 1 });
    expect(legs.of(3)).toEqual({ foot_l: 1 });
    expect(legs.of(4)).toEqual({ thigh_l: 0.5, pelvis: 0.3, thigh_r: 0.2 });
    expect(legs.of(6)).toEqual({ upperarm_l: 0.3, lowerarm_l: 0.7 });
    expect(legs.report.hinge).toBe(4);
    const both = run(['legs', 'arms']);
    expect(both.of(5)).toEqual({ upperarm_l: 0.85, clavicle_l: 0.15 });
    expect(both.of(6)).toEqual({ lowerarm_l: 1 });
    expect(both.of(7)).toEqual({ lowerarm_l: 0.6, hand_l: 0.4 });
    expect(bodySkin({ hinge: ['legs'] })).toEqual({ hinge: ['legs'] });
  });
});

describe('fixes.rejoint (moveJoints)', () => {
  // A level arm along +x: chest at 0, clavicle out to the shoulder at 0.2, elbow at 0.3, wrist at 0.5 (a robe's
  // dropped shoulder seam, as Meshy rigged The Hollow Pilgrim). Skin every 1 cm along it, held by the joint whose
  // stretch of the arm it is on: the arm 0-5 cm round its line, the body inside the shoulder down to 0.3 below it.
  const names = ['spine_03', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l'];
  const parent = [-1, 0, 1, 2, 3];
  const make = () => {
    const rest = [[0, 1.4, 0], [0.02, 1.4, 0], [0.2, 1.4, 0], [0.3, 1.4, 0], [0.5, 1.4, 0]];
    const pts = [];
    for (let x = 0.03; x < 0.5; x += 0.01) for (const dy of x < 0.2 ? [0, -0.1, -0.3] : [0, -0.05]) pts.push([x, 1.4 + dy, 0]);
    const J = new Uint8Array(pts.length * 4);
    const W = new Float32Array(pts.length * 4);
    pts.forEach((p, v) => {
      J[v * 4] = p[0] < 0.2 ? 1 : p[0] < 0.3 ? 2 : 3;
      W[v * 4] = 1;
    });
    return { rest, pts, J, W };
  };
  it('moves the joint along its bone and hands the skin past it from the parent', () => {
    const { rest, pts, J, W } = make();
    const [r] = moveJoints({ count: pts.length, at: (v) => pts[v], J, W, rest, parent, rigOf: names, moves: { upperarm_l: 0.6 } });
    expect(r.joint).toBe('upperarm_l');
    expect(rest[2][0]).toBeCloseTo(0.02 + 0.18 * 0.6, 6);
    const share = (x, dy) => {
      const v = pts.findIndex((p) => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - 1.4 - dy) < 1e-6);
      let s = 0;
      for (let k = 0; k < 4; k++) if (J[v * 4 + k] === 2) s += W[v * 4 + k];
      return s;
    };
    // On the arm's line: past the new shoulder the upper arm holds it, well inside it the clavicle still does.
    expect(share(0.17, 0)).toBeGreaterThan(0.99);
    expect(share(0.06, 0)).toBe(0);
    // Far below the arm's line (a robe's side under the arm) stays with the body.
    expect(share(0.17, -0.3)).toBe(0);
    // Weights still sum to one; the forearm's skin is not touched.
    for (let v = 0; v < pts.length; v++) expect(W[v * 4] + W[v * 4 + 1] + W[v * 4 + 2] + W[v * 4 + 3]).toBeCloseTo(1, 5);
    expect(share(0.4, 0)).toBe(0);
  });
  it('takes a set limb radius (metres at a 1.8 m body) instead of the measured one', () => {
    const run = (move) => {
      const { rest, pts, J, W } = make();
      const [r] = moveJoints({ count: pts.length, at: (v) => pts[v], J, W, rest, parent, rigOf: names, moves: { upperarm_l: move } });
      const v = pts.findIndex((p) => Math.abs(p[0] - 0.17) < 1e-6 && Math.abs(p[1] - 1.3) < 1e-6);
      let s = 0;
      for (let k = 0; k < 4; k++) if (J[v * 4 + k] === 2) s += W[v * 4 + k];
      return { r, s };
    };
    // Measured: about the arm's 5 cm, so 10 cm below its line stays with the body.
    expect(run(0.6).s).toBe(0);
    // The model is 0.3 tall: 1.2 m at 1.8 m is 0.2 here, so that skin goes to the upper arm.
    const wide = run({ share: 0.6, radius: 1.2 });
    expect(wide.r.radius).toBeCloseTo(0.2, 6);
    expect(wide.s).toBeGreaterThan(0.99);
  });
  it('moves a joint out past its place (share over 1) and hands the skin inside it back to the parent', () => {
    // The rig's shoulder at 0.2, the upper arm's skin from 0.12 out (a vest's back under its straps, held by the arm).
    const { rest, pts, J, W } = make();
    pts.forEach((p, v) => {
      if (p[0] >= 0.12 && p[0] < 0.2) J[v * 4] = 2;
    });
    const [r] = moveJoints({ count: pts.length, at: (v) => pts[v], J, W, rest, parent, rigOf: names, moves: { upperarm_l: 1.3 } });
    expect(rest[2][0]).toBeCloseTo(0.02 + 0.18 * 1.3, 6);
    expect(r.moved).toBeGreaterThan(0);
    const share = (x, dy, j) => {
      const v = pts.findIndex((p) => Math.abs(p[0] - x) < 1e-6 && Math.abs(p[1] - 1.4 - dy) < 1e-6);
      let s = 0;
      for (let k = 0; k < 4; k++) if (J[v * 4 + k] === j) s += W[v * 4 + k];
      return s;
    };
    // Well inside the new place, at any distance from the line, the clavicle holds it again; well past it the arm.
    expect(share(0.13, 0, 1)).toBeGreaterThan(0.99);
    expect(share(0.13, -0.3, 1)).toBeGreaterThan(0.99);
    expect(share(0.29, 0, 2)).toBeGreaterThan(0.99);
    // Eased across the new place.
    const mid = share(0.25, 0, 2);
    expect(mid).toBeGreaterThan(0.2);
    expect(mid).toBeLessThan(0.8);
    for (let v = 0; v < pts.length; v++) expect(W[v * 4] + W[v * 4 + 1] + W[v * 4 + 2] + W[v * 4 + 3]).toBeCloseTo(1, 5);
  });
  it('moves both sides for a joint named without its side, and refuses a joint the rig lacks', () => {
    const { rest, pts, J, W } = make();
    expect(() => moveJoints({ count: pts.length, at: (v) => pts[v], J, W, rest, parent, rigOf: names, moves: { upperarm: 0.6 } })).toThrow(/upperarm_r/);
  });
});

// Two sheets of cloth, a cape 5 cm behind a dress, each a grid of 9 by 11 points at a 2 m tall body's back; both face back.
const sheets = () => {
  const pts = [];
  const indices = [];
  for (const z of [-0.1, -0.15]) {
    const first = pts.length;
    for (let y = 0; y <= 10; y++) for (let x = 0; x <= 8; x++) pts.push([(x - 4) * 0.05, y * 0.1, z]);
    for (let y = 0; y < 10; y++) for (let x = 0; x < 8; x++) {
      const a = first + y * 9 + x;
      indices.push(a, a + 9, a + 1, a + 1, a + 9, a + 10);
    }
  }
  pts.push([0, 2, 0]);
  return { pts, indices, dress: 99 };
};

describe('layers of cloth lying on each other', () => {
  const box = [-0.3, 0.1, -0.2, 0.3, 0.45, 0];

  it('moves them together: at one spot both sheets get nearly the same weights', () => {
    const { pts, dress } = sheets();
    // The dress is held by the shin (1), the cape by the hips (0).
    const J = Uint16Array.from(pts.flatMap((_, v) => [v < dress ? 1 : 0, 0, 0, 0]));
    const W = Float32Array.from(pts.flatMap(() => [1, 0, 0, 0]));
    const on = (v, j) => [0, 1, 2, 3].reduce((s, q) => s + (J[v * 4 + q] === j ? W[v * 4 + q] : 0), 0);
    evenNear({ count: pts.length, at: (v) => pts[v], J, W, regions: [{ box, reach: 0.06 }] });
    const mid = 5 * 9 + 4;
    expect(Math.abs(on(mid, 1) - on(dress + mid, 1))).toBeLessThan(0.1);
    // Outside the box nothing changes, and every vertex's weights still make one.
    expect(on(4, 1)).toBe(1);
    for (let v = 0; v < pts.length; v++) expect(on(v, 0) + on(v, 1)).toBeCloseTo(1, 5);
  });

  it('cuts the sheet the other one hides, but for a rim, and keeps the outer one and what faces front', () => {
    const { pts, indices, dress } = sheets();
    const lining = [];
    for (let i = 0; i < indices.length / 2; i += 3) lining.push(indices[i], indices[i + 2], indices[i + 1]);
    const all = [...indices, ...lining];
    const kept = cutCovered({ count: pts.length, at: (v) => pts[v], indices: all, regions: [{ box, cover: 0.1 }] });
    const back = (list) => {
      let n = { dress: 0, cape: 0, front: 0 };
      for (let i = 0; i < list.length; i += 3) {
        const [a, b, c] = [pts[list[i]], pts[list[i + 1]], pts[list[i + 2]]];
        const front = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0;
        n[front ? 'front' : list[i] < dress ? 'dress' : 'cape']++;
      }
      return n;
    };
    const before = back(all);
    const after = back(kept);
    expect(after.cape).toBe(before.cape);
    expect(after.front).toBe(before.front);
    expect(after.dress).toBeLessThan(before.dress * 0.6);
    expect(after.dress).toBeGreaterThan(0);
    // No reach, no cut.
    expect(cutCovered({ count: pts.length, at: (v) => pts[v], indices: all, regions: [{ box }] })).toHaveLength(all.length);
  });
});
