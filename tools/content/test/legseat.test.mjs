import { describe, expect, it } from 'vitest';
import { ANKLE_AT, seatLegs } from '../legseat.mjs';

// A synthetic body 1.8 m tall: a box of a torso and two legs as rings of points (thigh, shin, a foot block), each
// skinned to its own joint, with a blend band at the ankle. `hipX` is where the hip joints sit out from the middle,
// `ankleY` how high the ankle joints sit; the legs' skin is the same either way (the joints alone differ).
const RIG = ['pelvis', 'thigh_l', 'calf_l', 'foot_l', 'ball_l', 'thigh_r', 'calf_r', 'foot_r', 'ball_r'];
const PARENT = [-1, 0, 1, 2, 3, 0, 5, 6, 7];

function body({ hipX, ankleY }) {
  const P = [];
  const J = [];
  const W = [];
  const put = (p, js, ws) => {
    P.push(p);
    J.push(...js, ...Array(4 - js.length).fill(0));
    W.push(...ws, ...Array(4 - ws.length).fill(0));
  };
  // Torso: 0.95-1.8 m, on the pelvis.
  for (let y = 0.95; y <= 1.8; y += 0.05) for (let a = 0; a < 12; a++) put([0.16 * Math.cos((a * Math.PI) / 6), y, 0.1 * Math.sin((a * Math.PI) / 6)], [0], [1]);
  for (const [s, side] of [[1, 1], [-1, 5]]) {
    const [thigh, calf, foot, ball] = [side, side + 1, side + 2, side + 3];
    const cx = s * 0.1;
    // Legs straight down at x = ±0.1 (the thigh's middle), rings of radius 0.06 (thigh) to 0.045 (shin), shin centre at z = -0.02.
    for (let y = 0.95; y >= 0.06; y -= 0.01) {
      const r = y > 0.5 ? 0.06 : 0.045;
      for (let a = 0; a < 16; a++) {
        const p = [cx + r * Math.cos((a * Math.PI) / 8), y, -0.02 + r * Math.sin((a * Math.PI) / 8)];
        // Meshy's ankle blend: the foot holds the shin up to 0.2 m, more of it lower down.
        if (y > 0.5) put(p, [thigh], [1]);
        else if (y > 0.2) put(p, [calf], [1]);
        else {
          const f = Math.min(1, (0.2 - y) / 0.06);
          put(p, [calf, foot], [1 - f, f]);
        }
      }
    }
    // The foot: a block 0-0.06 m high reaching forward to z = 0.16, the front on the toes.
    for (let y = 0; y <= 0.06; y += 0.02) for (let z = -0.07; z <= 0.16; z += 0.02) for (const dx of [-0.045, 0.045]) put([cx + dx, y, z], z > 0.08 ? [ball] : [foot], [1]);
  }
  const rest = [
    [0, 1, 0],
    [hipX, 0.95, 0],
    [0.1, 0.5, 0],
    [0.1, ankleY, 0.02],
    [0.1, 0.03, 0.1],
    [-hipX, 0.95, 0],
    [-0.1, 0.5, 0],
    [-0.1, ankleY, 0.02],
    [-0.1, 0.03, 0.1],
  ];
  return { P, J: Uint16Array.from(J), W: Float32Array.from(W), rest };
}

/** Linear-blend skinning, each joint a rotation q about its rest place (bind = rest, so the bind matrices are the joints' inverses). */
function skinned({ P, J, W, rest }, turns = {}) {
  const rot = (q, v) => {
    const [x, y, z, w] = q;
    const t = [2 * (y * v[2] - z * v[1]), 2 * (z * v[0] - x * v[2]), 2 * (x * v[1] - y * v[0])];
    return [v[0] + w * t[0] + (y * t[2] - z * t[1]), v[1] + w * t[1] + (z * t[0] - x * t[2]), v[2] + w * t[2] + (x * t[1] - y * t[0])];
  };
  const place = (j, p) => {
    // Apply turns from the root down: each ancestor's turn about its own place.
    const chain = [];
    for (let k = j; k >= 0; k = PARENT[k]) chain.unshift(k);
    let q = p;
    for (const k of chain.reverse()) {
      const t = turns[RIG[k]];
      if (!t) continue;
      const c = rest[k];
      const r = rot(t, [q[0] - c[0], q[1] - c[1], q[2] - c[2]]);
      q = [r[0] + c[0], r[1] + c[1], r[2] + c[2]];
    }
    return q;
  };
  return P.map((p, v) => {
    const out = [0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const w = W[v * 4 + k];
      if (!w) continue;
      const q = place(J[v * 4 + k], p);
      for (let i = 0; i < 3; i++) out[i] += q[i] * w;
    }
    return out;
  });
}

const seat = (b, opts) => seatLegs({ count: b.P.length, at: (v) => b.P[v], J: b.J, W: b.W, rest: b.rest, rigOf: RIG, opts });
const tipToes = (a) => [Math.sin(a / 2), 0, 0, Math.cos(a / 2)];

describe('leg joints re-seated from the skin (legseat.mjs)', () => {
  it('moves wide hips in and a high ankle down into the shin', () => {
    const b = body({ hipX: 0.13, ankleY: 0.17 });
    const { moved, measured, height } = seat(b);
    expect(measured.hips).toBeGreaterThan(0.25);
    expect(moved.map((m) => m.joint).sort()).toEqual(['foot_l', 'foot_r', 'thigh_l', 'thigh_r']);
    // In toward the middle, no further than a share of the way across the thigh (its inside at 0.04).
    for (const s of [1, 5]) {
      expect(Math.abs(b.rest[s][0])).toBeLessThan(0.13);
      expect(Math.abs(b.rest[s][0])).toBeGreaterThan(0.06);
      expect(b.rest[s][1]).toBeCloseTo(0.95, 6);
    }
    // The ankle: at ANKLE_AT of the height above the sole (its sole at 0), in the shin's middle.
    for (const f of [3, 7]) {
      expect(b.rest[f][1]).toBeCloseTo(ANKLE_AT * height, 6);
      expect(Math.abs(b.rest[f][0])).toBeCloseTo(0.1, 2);
      expect(b.rest[f][2]).toBeCloseTo(-0.02, 2);
    }
  });

  it('leaves the skin where it was at rest, and the shin still when the foot turns', () => {
    const b = body({ hipX: 0.13, ankleY: 0.17 });
    const before = skinned(b);
    seat(b);
    const after = skinned(b);
    let worst = 0;
    before.forEach((p, v) => (worst = Math.max(worst, Math.hypot(p[0] - after[v][0], p[1] - after[v][1], p[2] - after[v][2]))));
    expect(worst).toBeLessThan(1e-5);
    // Toes down 30°: the shin above the new ankle (plus its band) stays put; it swung with the foot before.
    const turned = skinned(b, { foot_l: tipToes(0.5) });
    let shin = 0;
    b.P.forEach((p, v) => {
      if (p[1] > 0.14 && p[1] < 0.5 && p[0] > 0) shin = Math.max(shin, Math.hypot(...[0, 1, 2].map((i) => turned[v][i] - after[v][i])));
    });
    expect(shin).toBeLessThan(1e-6);
  });

  it('leaves a human-like skeleton (narrow hips, low ankles) as it is', () => {
    const b = body({ hipX: 0.07, ankleY: 0.105 });
    const [J, W, rest] = [b.J.slice(), b.W.slice(), b.rest.map((p) => [...p])];
    const { moved } = seat(b);
    expect(moved).toEqual([]);
    expect(b.J).toEqual(J);
    expect(b.W).toEqual(W);
    expect(b.rest).toEqual(rest);
  });

  it('skips the hips or the ankles when the manifest says so', () => {
    const b = body({ hipX: 0.13, ankleY: 0.17 });
    expect(seat(b, { hips: false }).moved.map((m) => m.joint).sort()).toEqual(['foot_l', 'foot_r']);
    const c = body({ hipX: 0.13, ankleY: 0.17 });
    expect(seat(c, { ankles: false }).moved.map((m) => m.joint).sort()).toEqual(['thigh_l', 'thigh_r']);
  });
});
