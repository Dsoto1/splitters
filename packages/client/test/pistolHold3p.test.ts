/**
 * A two-handed pistol or revolver in third person and on Character Select (characterAnimator `holdPistol3p`,
 * docs/CHARACTERS.md "A pistol in third person"): owner, 2026-12-08, Patton's Heavy Revolver and the pirate's pistol
 * on Character Select, both hands clasped under the gun, the grip not in the right palm, the gun above and ahead of
 * the hands. Third person kept the clips' hold: the shooting hand turned with its fingers straight ahead along the
 * barrel and the gun set on its palm. It is now held as first person holds it (gripPlaced): the knuckle line down the
 * raked grip, the palm on the grip's right side, the fingers round its far side, the index along the frame, the
 * support hand on the left round the shooting hand. A rig of plain joints (the rig's own hands: no measured frame).
 */
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { ModelPoint, WeaponHold } from '@tiletrigger/shared';
import { CharacterAnimator, SkeletonSpace, palmWorld, type Arm } from '../src/game/characterAnimator.ts';
import type { CharacterInstance } from '../src/content/characters.ts';

/** A body of plain joints facing +z (right +x, up +y), its arms forward in the clips' aim: hands ahead, fingers straight ahead. */
function body() {
  const scene = new Scene(new NullEngine());
  new FreeCamera('cam', new Vector3(0, 1.5, 3), scene);
  const joints = new Map<string, TransformNode>();
  const joint = (name: string, parent: TransformNode | null, at: [number, number, number]) => {
    const n = new TransformNode(name, scene);
    n.parent = parent;
    n.position.set(...at);
    n.rotationQuaternion = Quaternion.Identity();
    joints.set(name, n);
    return n;
  };
  const root = joint('root', null, [0, 0, 0]);
  const spine = joint('spine_03', root, [0, 1.4, 0]);
  for (const side of ['r', 'l'] as const) {
    const s = side === 'r' ? 1 : -1;
    const clav = joint(`clavicle_${side}`, spine, [s * 0.03, 0.05, 0]);
    const upper = joint(`upperarm_${side}`, clav, [s * 0.15, 0, 0]);
    const lower = joint(`lowerarm_${side}`, upper, [-s * 0.05, -0.08, 0.26]);
    const hand = joint(`hand_${side}`, lower, [-s * 0.05, 0, 0.24]);
    // A flat hand under the gun (the old hold as the owner saw it): fingers straight ahead, the palm down.
    const knuckles: Record<string, [number, number, number]> = { index: [-s * 0.03, 0, 0.09], middle: [-s * 0.01, 0, 0.095], ring: [s * 0.01, 0, 0.09], pinky: [s * 0.03, 0, 0.08] };
    for (const [f, k] of Object.entries(knuckles)) {
      let p = joint(`${f}_01_${side}`, hand, k);
      p = joint(`${f}_02_${side}`, p, [0, 0, 0.04]);
      joint(`${f}_03_${side}`, p, [0, 0, 0.025]);
    }
    let t = joint(`thumb_01_${side}`, hand, [-s * 0.025, -0.02, 0.03]);
    t = joint(`thumb_02_${side}`, t, [-s * 0.01, -0.012, 0.03]);
    joint(`thumb_03_${side}`, t, [0, 0, 0.025]);
  }
  const ch: CharacterInstance = { root, joints, clips: new Map(), meshes: [], body: 'male', hands: {}, dispose: () => scene.dispose() };
  return { anim: new CharacterAnimator(scene, ch), joints, root };
}

const at = (j: Map<string, TransformNode>, n: string) => {
  const t = j.get(n)!;
  t.computeWorldMatrix(true);
  return t.getAbsolutePosition().clone();
};

// The Heavy Revolver's hold (content/weapons/revolver.json): a long grip raked 26 degrees.
const REVOLVER: WeaponHold = { style: 'pistol', grip: [0, -0.042, -0.133], support: [-0.02, -0.052, -0.123], rake: 26 };

function hold(grip: WeaponHold) {
  const b = body();
  const arms = (b.anim as unknown as { arms: { r: Arm; l: Arm } }).arms;
  const space = new SkeletonSpace(b.root);
  // The gun level along the aim, its grip point where the clips' shooting palm is (placeWeapon).
  const gripped = { rot: Quaternion.Identity(), pos: palmWorld(arms.r).subtract(new Vector3(...grip.grip)) };
  (b.anim as unknown as { holdPistol3p: (...a: unknown[]) => void }).holdPistol3p(space, arms, grip, gripped, grip.grip, grip.support as ModelPoint, 1, 1);
  for (const n of b.joints.values()) n.computeWorldMatrix(true);
  const point = (p: readonly number[]) => gripped.pos.add(new Vector3(p[0], p[1], p[2]));
  return { j: b.joints, arms, g: point(grip.grip), s: point(grip.support!) };
}

describe('third-person pistol: held as first person holds it', () => {
  const { j, arms, g, s } = hold(REVOLVER);
  const ahead = new Vector3(0, 0, 1);

  it('runs the shooting hand\'s knuckle line down the raked grip (not along the barrel)', () => {
    const line = at(j, 'pinky_01_r').subtract(at(j, 'index_01_r')).normalize();
    const a = (26 * Math.PI) / 180;
    const raked = new Vector3(0, -Math.cos(a), -Math.sin(a));
    expect(Vector3.Dot(line, raked)).toBeGreaterThan(0.85);
  });

  it('seats the grip in the shooting palm: the palm on the grip\'s right side, beside it', () => {
    const palm = palmWorld(arms.r).subtract(g);
    expect(palm.x).toBeGreaterThan(0.005);
    expect(palm.x).toBeLessThan(0.06);
    expect(Math.abs(palm.y)).toBeLessThan(0.04);
    expect(Math.abs(palm.z)).toBeLessThan(0.05);
  });

  it('closes the fingers round the grip to its far side, not straight out ahead under the gun', () => {
    const base = at(j, 'middle_01_r');
    const tip = at(j, 'middle_03_r');
    expect(tip.x).toBeLessThan(g.x);
    expect(Vector3.Dot(at(j, 'middle_02_r').subtract(base).normalize(), ahead)).toBeLessThan(0.7);
  });

  it('lays the index along the frame as a trigger finger', () => {
    const dir = at(j, 'index_03_r').subtract(at(j, 'index_01_r')).normalize();
    expect(Vector3.Dot(dir, ahead)).toBeGreaterThan(0.8);
  });

  it('puts the support hand on the grip\'s left, round the shooting hand', () => {
    const palm = palmWorld(arms.l);
    expect(palm.x).toBeLessThan(g.x);
    expect(Vector3.Distance(palm, s)).toBeLessThan(0.06);
  });
});
