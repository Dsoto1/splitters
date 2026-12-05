/**
 * The first-person pistol hold's finger close (characterAnimator `wrapClose`, docs/CHARACTERS.md "A pistol in first
 * person"): owner, 2026-12-05, George S. Patton's sidearm floated over a flat hand. A long or thick hand's fingers
 * reached past the grip's far side straight out ahead of it with a hair of close; they now close until the tip is
 * round the far side and no further ahead than the front strap. Plus the hold's shape: the trigger finger along the
 * frame, the hand high on the grip and its knuckles near the grip's side.
 */
import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { PISTOL, wrapClose } from '../src/game/characterAnimator.ts';

// The gun's axes: right +x, up +y, ahead +z; the grip's middle at the origin, its far side past x = -0.022, its
// front strap at z = 0.03. The knuckle line runs up the grip (the fingers turn about +y).
const CURL = [0.9, 1.1, 0.7];
const across = new Vector3(0, 1, 0);
const farSide = { at: new Vector3(-0.022, 0, 0), out: new Vector3(-1, 0, 0) };
const front = { at: new Vector3(0, 0, 0.03), dir: new Vector3(0, 0, 1) };

/** A finger from `knuckle`, its segments `lengths` long, laid out straight toward `dir`. */
function finger(knuckle: Vector3, dir: Vector3, lengths: number[]): Vector3[] {
  const out = [knuckle];
  for (const l of lengths) out.push(out[out.length - 1]!.add(dir.normalizeToNew().scale(l)));
  return out;
}

/** Where the tip ends after closing (wrapClose's own turn, joint by joint). */
function tipAfter(joints: Vector3[], s: number, t: number): Vector3 {
  const last = joints[joints.length - 1]!.subtract(joints[joints.length - 2]!);
  const p = [...joints, joints[joints.length - 1]!.add(last.scale(0.8))].map((v) => v.clone());
  for (let i = 0; i < Math.min(CURL.length, p.length - 1); i++) {
    const q = Quaternion.RotationAxis(across, s * CURL[i]! * t);
    for (let k = i + 1; k < p.length; k++) p[k] = p[i]!.add(p[k]!.subtract(p[i]!).applyRotationQuaternion(q));
  }
  return p[p.length - 1]!;
}

describe('first-person pistol: fingers round the grip', () => {
  // A long finger from a knuckle at the front strap, already pointing ahead and across to the left (the clips' bend):
  // its tip is past the far side, but well ahead of the grip (flat under the gun).
  const long = finger(new Vector3(0.03, 0, 0.032), new Vector3(-1.1, 0, 1), [0.03, 0.025]);

  it('by the far side alone, a long finger reaching across ahead of the grip counted as round it (the bug)', () => {
    const r = wrapClose(long, across, CURL, { ...farSide, front: null }, 1, 1);
    expect(r.t).toBe(0);
    expect(tipAfter(long, r.s, r.t).z).toBeGreaterThan(0.05);
  });

  it('closes until the tip is round the far side and behind the front strap', () => {
    const r = wrapClose(long, across, CURL, { ...farSide, front }, 1, 1);
    expect(r.t).toBeGreaterThan(0.2);
    expect(r.e).toBe(0);
    const tip = tipAfter(long, r.s, r.t);
    expect(tip.x).toBeLessThanOrEqual(-0.022 + 1e-6);
    expect(tip.z).toBeLessThanOrEqual(0.03 + 1e-6);
  });

  it('a finger already round the grip is left as it is', () => {
    // Knuckle at the front strap's right corner, the finger across the front and back along the far side.
    const round = [new Vector3(0.02, 0, 0.03), new Vector3(-0.01, 0, 0.035), new Vector3(-0.03, 0, 0.015)];
    const r = wrapClose(round, across, CURL, { ...farSide, front }, 1, 1);
    expect(r.t).toBe(0);
  });

  it('a finger too short to get round closes as near as it comes, not fully into the palm', () => {
    const short = finger(new Vector3(0.04, 0, 0.032), new Vector3(0, 0, 1), [0.012, 0.01]);
    const r = wrapClose(short, across, CURL, { ...farSide, front }, 1, 1);
    expect(r.e).toBeGreaterThan(0);
    expect(r.t).toBeGreaterThan(0);
  });
});

describe('first-person pistol hold shape (PISTOL)', () => {
  it('lays the trigger finger along the frame, ahead and a little down', () => {
    const [x, y, z] = PISTOL.triggerFinger;
    expect(z!).toBeGreaterThan(0.9);
    expect(y!).toBeLessThan(0);
    expect(Math.abs(x!)).toBeLessThan(0.3);
  });

  it('sets the hand high on the grip and its knuckles near the grip\'s side', () => {
    // The web of the thumb under the slide: the knuckle line's middle above the grip point.
    expect(PISTOL.knuckles[1]!).toBeGreaterThan(0.01);
    // Half a grip (1.5 cm) and half a finger: a thick hand's palm offset left them 3.4 cm out.
    expect(PISTOL.knucklesOut).toBeGreaterThan(0.015);
    expect(PISTOL.knucklesOut).toBeLessThan(0.03);
    // The support hand close round the shooting hand, not low under it.
    expect(PISTOL.supportKnuckles[1]!).toBeGreaterThanOrEqual(0);
  });

  it('stops round the front strap: the front is ahead of the grip point, within a grip\'s depth', () => {
    expect(PISTOL.wrapFront[2]!).toBeGreaterThan(0.015);
    expect(PISTOL.wrapFront[2]!).toBeLessThan(0.05);
  });
});
