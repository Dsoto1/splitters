/**
 * The support hand on a long gun's front handle (owner, 2026-12-30: it cupped the handguard behind a fitted foregrip, by
 * the magazine): a fist round the handle in every attachment kind that is one, and round a gun's own (the Submachine Gun's).
 * A rig of plain joints (no measured frame), the gun placed where the arms reach.
 */
import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { getWeapon, type WeaponHold } from '@tiletrigger/shared';
import { ATTACHMENT_KINDS } from '@tiletrigger/shared/attachments';
import { CharacterAnimator, SkeletonSpace, holdWith as holdGun, palmWorld, type Arm } from '../src/game/characterAnimator.ts';
import type { CharacterInstance } from '../src/content/characters.ts';
import { holdWith } from '../src/game/attachments.ts';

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
  return { scene, anim: new CharacterAnimator(scene, ch), joints, root };
}

/** The gun `ahead` of the body, held; joints by name, the handle's middle and the way down it. */
function held(hold: WeaponHold) {
  const b = body();
  const gun = new TransformNode('gun', b.scene);
  gun.position.set(0.05, 1.3, 0.24);
  const arms = (b.anim as unknown as { arms: { r: Arm; l: Arm } }).arms;
  holdGun(new SkeletonSpace(b.root), arms, gun, hold, 1, 1);
  for (const n of b.joints.values()) n.computeWorldMatrix(true);
  const at = (n: string) => b.joints.get(n)!.getAbsolutePosition().clone();
  const a = ((hold.foregrip?.lean ?? 0) * Math.PI) / 180;
  return { at, palm: palmWorld(arms.l), middle: gun.position.add(new Vector3(...hold.support!)), down: new Vector3(0, -Math.cos(a), -Math.sin(a)) };
}

const rifle = getWeapon('core.rifle');
const fitted = (id: string) => holdWith(rifle, rifle.view.hold, undefined, { underbarrel: { ...ATTACHMENT_KINDS[id]!, id } });
const HANDLES: [string, WeaponHold][] = [...['foregrip', 'titangrip', 'angledgrip'].map((id): [string, WeaponHold] => [id, fitted(id)]), ...['smg', 'rockets', 'swarm', 'flak'].map((id): [string, WeaponHold] => [`the ${id}'s own`, getWeapon(`core.${id}`).view.hold])];

describe('the support hand on a front handle', () => {
  for (const [name, hold] of HANDLES) {
    it(`${name}: a fist round it, the knuckles down it, the fingers across its front to its right side`, () => {
      const { at, palm, middle, down } = held(hold);
      expect(hold.foregrip).toBeDefined();
      expect(Vector3.Dot(at('pinky_01_l').subtract(at('index_01_l')).normalize(), down)).toBeGreaterThan(0.85);
      // The palm on the handle's left, at its height.
      expect(palm.x).toBeLessThan(middle.x);
      expect(Vector3.Distance(palm, middle)).toBeLessThan(0.055 + hold.foregrip!.half[1]);
      expect(Math.abs(Vector3.Dot(palm.subtract(middle), down))).toBeLessThan(0.03);
      // The fingers go on ahead of it, then round to its right.
      expect(at('middle_02_l').z).toBeGreaterThan(middle.z);
      expect(at('middle_03_l').x).toBeGreaterThan(at('middle_01_l').x);
    });
  }

  it('a bare rifle is cupped from below as before, and a pick is the seat\'s own', () => {
    expect(rifle.view.hold.foregrip).toBeUndefined();
    expect(holdWith(rifle, rifle.view.hold, undefined, {})).toBe(rifle.view.hold);
    const { palm, middle } = held(rifle.view.hold);
    expect(palm.y).toBeLessThan(middle.y);
    // One hold a kind, kept: what is measured for a hold (the handguard, a first draw's fit) is found again.
    expect(fitted('foregrip')).toBe(fitted('foregrip'));
    expect(fitted('foregrip')).not.toBe(fitted('titangrip'));
  });
});
