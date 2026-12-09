import { join } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { describe, expect, it } from 'vitest';
import { FINGERS, fitHands, rigHand } from '../hands.mjs';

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
function handMesh(shape, surface = false) {
  const pts = [];
  // (Each block's two faces triangulated, and joined at their edges, for the meshes' surface: fingerPieces, thumbByMesh.)
  const tri = [];
  for (const [u0, u1, v0, v1, t0, t1] of shape) {
    const nu = Math.floor((u1 - u0) / 0.006 + 1e-6) + 1;
    const nv = Math.floor((v1 - v0) / 0.002 + 1e-6) + 1;
    const first = pts.length;
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) for (const t of [t0, t1]) pts.push([u0 + a * 0.006, v0 + b * 0.002, t]);
    const idx = (a, b, f) => first + (a * nv + b) * 2 + f;
    for (let a = 0; a + 1 < nu; a++)
      for (let b = 0; b + 1 < nv; b++) for (const f of [0, 1]) tri.push(idx(a, b, f), idx(a + 1, b, f), idx(a, b + 1, f), idx(a + 1, b, f), idx(a + 1, b + 1, f), idx(a, b + 1, f));
    for (let a = 0; a < nu; a++) for (const b of [0, nv - 1]) if (a + 1 < nu) tri.push(idx(a, b, 0), idx(a + 1, b, 0), idx(a, b, 1), idx(a + 1, b, 0), idx(a + 1, b, 1), idx(a, b, 1));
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
  return { pos, J: Ja, W: Wa, pts, idx: surface ? Uint32Array.from(tri) : undefined };
}
const palm = [0.0, 0.11, -0.04, 0.04, -0.012, 0.012];
const fingers = [0.025, 0.012, -0.012, -0.025].map((v) => [0.11, 0.2, v - 0.005, v + 0.005, -0.008, 0.008]);

const fit = (mesh, overrides) => fitHands({ meshes: [mesh], jointNames, world: new Map(rig), rig, overrides });
const heldBy = (mesh, i) => [0, 1, 2, 3].filter((k) => mesh.W[i * 4 + k] > 0.01).map((k) => jointNames[mesh.J[i * 4 + k]]);

describe('hands', () => {
  it('splits a hand with gaps between its fingers into four, each weighted along its own chain', () => {
    const mesh = handMesh([palm, ...fingers], true);
    const { moved, data } = fit(mesh);
    expect(data.r.fingers).toBe('split');
    expect(data.r.curl).toBeGreaterThan(0.9);
    expect(data.r.length).toBeCloseTo(0.2, 1);
    expect(data.r.thickness).toBeCloseTo(0.024, 2);
    // A fingertip of each finger follows that finger's last joint; the palm stays on the hand.
    FINGERS.forEach((f, k) => {
      const tip = mesh.pts.findIndex(([u, v]) => u > 0.195 && Math.abs(v - [0.025, 0.012, -0.012, -0.025][k]) < 0.003);
      expect(heldBy(mesh, tip), f).toEqual([`${f}_03_r`]);
    });
    const inPalm = mesh.pts.findIndex(([u, v]) => Math.abs(u - 0.04) < 0.004 && Math.abs(v) < 0.003);
    expect(heldBy(mesh, inPalm)).toEqual(['hand_r']);
    // The knuckles moved onto the hand's knuckle line, and the weights still sum to one.
    expect(moved.has('index_01_r') && moved.has('thumb_02_r')).toBe(true);
    for (let i = 0; i < mesh.pts.length; i++) expect(mesh.W[i * 4] + mesh.W[i * 4 + 1] + mesh.W[i * 4 + 2] + mesh.W[i * 4 + 3]).toBeCloseTo(1, 5);
  });

  it("keeps a download's own fingers (fixes.fingers: own): measured, nothing moved or re-weighted", () => {
    const mesh = handMesh([palm, ...fingers]);
    // The download's finger weights: each fingertip on its finger's last joint.
    const tips = [0.025, 0.012, -0.012, -0.025].map((v) => mesh.pts.map(([u, w], i) => (u > 0.15 && Math.abs(w - v) < 0.006 ? i : -1)).filter((i) => i >= 0));
    tips.forEach((list, k) => list.forEach((i) => (mesh.J[i * 4] = J(`${FINGERS[k]}_03_r`))));
    const before = { J: mesh.J.slice(), W: mesh.W.slice() };
    const { moved, data } = fitHands({ meshes: [mesh], jointNames, world: new Map(rig), rig, keep: ['r'] });
    expect(data.r.fingers).toBe('own');
    expect(data.r.curl).toBeGreaterThan(0.9);
    expect(data.r.length).toBeCloseTo(0.2, 1);
    expect([...moved.keys()].filter((n) => n.endsWith('_r'))).toEqual([]);
    expect(Array.from(mesh.J)).toEqual(Array.from(before.J));
    expect(Array.from(mesh.W)).toEqual(Array.from(before.W));
  });

  it("scales a download's own hand with its finger and thumb joints, about the wrist, and writes `together` for the game", () => {
    const mesh = handMesh([palm, ...fingers]);
    const { moved, data } = fitHands({ meshes: [mesh], jointNames, world: new Map(rig), rig, keep: ['r'], overrides: { scale: 0.8, together: 1 } });
    expect(data.r.fingers).toBe('own');
    expect(data.r.length).toBeCloseTo(0.16, 1);
    expect(data.r.together).toBe(1);
    // Every finger and thumb joint of that hand moved to 0.8 of its distance from the wrist, the same way (left where
    // the download had them, the fingers curled about points past the shrunk knuckles); nothing of the other hand.
    const local = (p) => qrot([-H.q[0], -H.q[1], -H.q[2], H.q[3]], add(p, scale(H.t, -1)));
    for (const name of [...FINGERS.map((f) => `${f}_01_r`), 'middle_03_r', 'thumb_02_r']) {
      expect(moved.has(name), name).toBe(true);
      const was = local(rig.get(name).t);
      const now = local(moved.get(name));
      for (let k = 0; k < 3; k++) expect(now[k]).toBeCloseTo(was[k] * 0.8, 5);
    }
    expect([...moved.keys()].some((n) => n.endsWith('_l'))).toBe(false);
    // Unscaled, nothing moves (as before).
    expect([...fitHands({ meshes: [handMesh([palm, ...fingers])], jointNames, world: new Map(rig), rig, keep: ['r'], overrides: { together: 0.5 } }).moved.keys()]).toEqual([]);
  });

  it('bends a split hand as a mitten when the manifest says so', () => {
    const mesh = handMesh([palm, ...fingers]);
    const { data } = fit(mesh, { r: { mitten: true, curl: 1.2 } });
    expect(data.r.fingers).toBe('mitten');
    expect(data.r.curl).toBe(1.2);
  });

  it('curls a mitten as one wide finger, along the middle finger\'s three joints, when the manifest says so (fixes.skin.fingers)', () => {
    const mesh = handMesh([palm, [0.11, 0.2, -0.03, 0.03, -0.008, 0.008]]);
    const { data } = fitHands({ meshes: [mesh], jointNames, world: new Map(rig), rig, skin: { fingers: 'mitten' } });
    expect(data.r.fingers).toBe('mitten');
    expect(data.r.curl).toBeLessThanOrEqual(1);
    const tip = mesh.pts.findIndex(([u]) => u > 0.195);
    expect(heldBy(mesh, tip)).toEqual(['middle_03_r']);
    // Across the whole width: the mitten's outer edge too.
    const edge = mesh.pts.findIndex(([u, v]) => u > 0.195 && v > 0.028);
    expect(heldBy(mesh, edge)).toEqual(['middle_03_r']);
  });

  it('splits fused fingers (one surface) into four lanes, each on its own chain, shared only near the lines between them', () => {
    const mesh = handMesh([palm, [0.11, 0.2, -0.03, 0.03, -0.008, 0.008]], true);
    const { moved, data } = fit(mesh);
    expect(data.r.fingers).toBe('lanes');
    // The middle of each lane's tip follows its own finger's last joint, alone.
    FINGERS.forEach((f, k) => {
      const v = [0.0225, 0.0075, -0.0075, -0.0225][k];
      const tip = mesh.pts.findIndex(([u, vv]) => u > 0.195 && Math.abs(vv - v) < 0.0011);
      expect(heldBy(mesh, tip), f).toEqual([`${f}_03_r`]);
    });
    // On the line between two lanes, the two fingers share the skin.
    const line = mesh.pts.findIndex(([u, v]) => u > 0.195 && Math.abs(v - 0.015) < 0.0011);
    expect(heldBy(mesh, line).sort()).toEqual(['index_03_r', 'middle_03_r']);
    // Each finger's joints run down the middle of its lane, from the knuckle line to the tip.
    const local = (p) => {
      const q = qrot([-H.q[0], -H.q[1], -H.q[2], H.q[3]], [p[0] - H.t[0], p[1] - H.t[1], p[2] - H.t[2]]);
      return [q[0] * ref.along[0] + q[1] * ref.along[1] + q[2] * ref.along[2], q[0] * ref.across[0] + q[1] * ref.across[1] + q[2] * ref.across[2]];
    };
    FINGERS.forEach((f, k) => {
      for (const j of ['01', '03']) {
        const [, v] = local(moved.get(`${f}_${j}_r`));
        expect(Math.abs(v - [0.0225, 0.0075, -0.0075, -0.0225][k]), `${f}_${j}`).toBeLessThan(0.005);
      }
    });
  });

  it('weights a thumb standing out from the palm to its own chain, base to tip, and keeps it off the fingers', () => {
    // A thumb out past the index finger's side, below the knuckles, joined to the palm's edge.
    const thumb = [0.03, 0.1, 0.042, 0.054, -0.008, 0.008];
    const joint = [0.03, 0.06, 0.04, 0.042, -0.008, 0.008];
    const mesh = handMesh([palm, joint, thumb, ...fingers], true);
    const { data } = fit(mesh);
    expect(data.r.thumb).toBe('own');
    expect(data.r.fingers).toBe('split');
    const tip = mesh.pts.findIndex(([u, v]) => u > 0.095 && v > 0.05);
    expect(heldBy(mesh, tip)).toEqual(['thumb_03_r']);
    // Its skin is the thumb's alone: no finger holds any of it.
    mesh.pts.forEach(([u, v], i) => {
      if (v > 0.043 && u > 0.05) expect(heldBy(mesh, i).every((n) => n.startsWith('thumb_') || n === 'hand_r'), `${u},${v}`).toBe(true);
    });
    // The fingers still each follow their own chain.
    FINGERS.forEach((f, k) => {
      const ftip = mesh.pts.findIndex(([u, v]) => u > 0.195 && Math.abs(v - [0.025, 0.012, -0.012, -0.025][k]) < 0.003);
      expect(heldBy(mesh, ftip), f).toEqual([`${f}_03_r`]);
    });
  });

  it('leaves a dense cuff at the wrist out of the measure: the knuckle line falls on the hand past it', () => {
    // A ring 10 cm across, densely sampled, round the wrist (u 0-4 cm), and a sparse hand past it to 20 cm.
    const cuff = [];
    for (let u = 0; u <= 0.04; u += 0.004) for (let a = 0; a < 24; a++) cuff.push([u, 0.05 * Math.cos((a / 24) * 2 * Math.PI), 0.05 * Math.sin((a / 24) * 2 * Math.PI)]);
    const sparse = [];
    for (let u = 0.05; u <= 0.2; u += 0.012) for (let v = -0.04; v <= 0.04; v += 0.02) for (const t of [-0.01, 0.01]) sparse.push([u, v, t]);
    const pts = [...cuff, ...sparse];
    const pos = new Float32Array(pts.length * 3);
    pts.forEach(([u, v, t], i) => pos.set(add(H.t, qrot(H.q, add(add(scale(ref.along, u), scale(ref.across, v)), scale(ref.palmSide, t)))), i * 3));
    const mesh = { pos, J: new Uint16Array(pts.length * 4).fill(0), W: new Float32Array(pts.length * 4), pts };
    for (let i = 0; i < pts.length; i++) {
      mesh.J[i * 4] = J('hand_r');
      mesh.W[i * 4] = 1;
    }
    const lines = [];
    const { data } = fitHands({ meshes: [mesh], jointNames, world: new Map(rig), rig, log: (l) => lines.push(l) });
    expect(lines.join(' ')).toContain('a cuff at the wrist left out');
    expect(data.r.length).toBeGreaterThan(0.16);
    // The cuff stays on the hand joint (it doesn't curl with the fingers).
    expect(heldBy(mesh, 0)).toEqual(['hand_r']);
    expect(heldBy(mesh, cuff.length - 1)).toEqual(['hand_r']);
  });

  it('keeps the skin past the wrist on the hand alone with `wrist`', () => {
    const mesh = handMesh([palm, ...fingers]);
    // Half the palm eased into the forearm, as a blended paw.
    for (let i = 0; i < mesh.pts.length; i++) {
      if (mesh.pts[i][0] > 0.05) continue;
      mesh.J[i * 4 + 1] = J('lowerarm_r');
      mesh.W[i * 4] = 0.5;
      mesh.W[i * 4 + 1] = 0.5;
    }
    fit(mesh, { wrist: true });
    const heel = mesh.pts.findIndex(([u, v]) => Math.abs(u - 0.024) < 0.004 && Math.abs(v) < 0.003);
    expect(heldBy(mesh, heel)).toEqual(['hand_r']);
  });

  it('leaves a fist rigid', () => {
    const mesh = handMesh([[0.0, 0.12, -0.04, 0.04, -0.04, 0.04]]);
    const { data } = fit(mesh);
    expect(data.r.fingers).toBe('none');
    expect(data.r.curl).toBe(0);
    for (let i = 0; i < mesh.pts.length; i++) expect(heldBy(mesh, i)).toEqual(['hand_r']);
  });

  it('bends a relaxed, thick hand that is not a fist (no longer left flat)', () => {
    // 19 cm long, 9 wide, 7 thick (a Meshy hand modelled with its fingers a little bent): Hector's, Grunt's.
    const mesh = handMesh([[0.0, 0.19, -0.045, 0.045, -0.035, 0.035]], true);
    const { data } = fit(mesh);
    expect(['lanes', 'split']).toContain(data.r.fingers);
    expect(data.r.curl).toBeGreaterThan(0.75);
  });

  it('reads the palm of a hand turned a quarter on its joint from its own flat, facing the body front', () => {
    // A hand lying edge-on to the rig's: its flat is the rig's across.
    const flatAcross = handMesh([[0.0, 0.19, -0.012, 0.012, -0.045, 0.045]]);
    const { data } = fit(flatAcross);
    const front = qrot([-H.q[0], -H.q[1], -H.q[2], H.q[3]], [0, 0, 1]);
    const d = data.r.palmSide;
    expect(Math.abs(d[0] * ref.across[0] + d[1] * ref.across[1] + d[2] * ref.across[2])).toBeGreaterThan(0.95);
    expect(d[0] * front[0] + d[1] * front[1] + d[2] * front[2]).toBeGreaterThanOrEqual(0);
    expect(data.r.thickness).toBeLessThan(0.03);
  });

  it('leaves a stray strip on the hand out of the measure and off the fingers', () => {
    const mesh = handMesh([palm, ...fingers, [0.3, 0.42, -0.003, 0.003, -0.003, 0.003]]);
    const { data } = fit(mesh);
    expect(data.r.length).toBeCloseTo(0.2, 1);
    const stray = mesh.pts.findIndex(([u]) => u > 0.35);
    expect(heldBy(mesh, stray)).toEqual(['hand_r']);
  });

  it('gives the same weights when run again, and takes overrides', () => {
    const mesh = handMesh([palm, ...fingers]);
    fit(mesh);
    const once = Float32Array.from(mesh.W);
    fit(mesh);
    expect(Array.from(mesh.W).every((w, i) => Math.abs(w - once[i]) < 1e-6)).toBe(true);
    const { data } = fit(handMesh([palm, ...fingers]), { palm: [0.01, 0.05, 0], r: { curl: 0.5 } });
    expect(data.r.palm).toEqual([0.01, 0.05, 0]);
    expect(data.r.curl).toBe(0.5);
  });
});
