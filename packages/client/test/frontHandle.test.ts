/**
 * The support hand on a long gun's front handle (owner, 2026-12-30: it cupped the handguard behind a fitted foregrip, by
 * the magazine): a fist round the handle in every attachment kind that is one, and round a gun's own (the Submachine Gun's).
 * A rig of plain joints (no measured frame), the gun placed where the arms reach.
 */
import { describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { getWeapon, type WeaponHold } from '@tiletrigger/shared';
import { ATTACHMENT_KINDS } from '@tiletrigger/shared/attachments';
import { CharacterAnimator, SkeletonSpace, fistToward, holdWith as holdGun, palmWorld, type Arm } from '../src/game/characterAnimator.ts';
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
function held(hold: WeaponHold, where: [number, number, number] = [0.05, 1.3, 0.24], pose?: (joints: Map<string, TransformNode>) => void) {
  const b = body();
  pose?.(b.joints);
  const gun = new TransformNode('gun', b.scene);
  gun.position.set(...where);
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

  /** The wrist's bend: the hand's line (wrist to the middle knuckle) off the forearm's, degrees. */
  const bend = (at: (n: string) => Vector3) => {
    const along = (from: string, to: string) => at(to).subtract(at(from)).normalize();
    return (Math.acos(Vector3.Dot(along('lowerarm_l', 'hand_l'), along('hand_l', 'middle_01_l'))) * 180) / Math.PI;
  };

  it('a wrist the fist would break is let off by turning the fist round the handle and tipping it, its knuckles still on it', () => {
    for (const [name, hold] of HANDLES.filter(([n]) => !/rockets|swarm|flak/.test(n))) {
      // The gun close in to the chest and above the shoulder: the forearm comes up to it from below and outside.
      const { at, palm, middle, down } = held(hold, [0.05, 1.5, hold.support![2] > 0.2 ? -0.08 : 0.05]);
      expect(bend(at), name).toBeLessThan(62);
      expect(Vector3.Distance(palm, middle), name).toBeLessThan(0.06 + hold.foregrip!.half[1]);
      expect(Vector3.Dot(at('pinky_01_l').subtract(at('index_01_l')).normalize(), down), name).toBeGreaterThan(0.8);
    }
  });

  it('a wrist that is easy leaves the fist square, and the turn has its ends', () => {
    const gun = { right: Vector3.Right(), up: Vector3.Up(), ahead: Vector3.Forward() };
    const ahead = new Vector3(0, 0, 1);
    expect(fistToward(ahead, new Vector3(0.5, 0, 0.8), gun)).toEqual({ spin: 0, tip: 0 });
    const across = fistToward(ahead, new Vector3(1, 0, 0), gun);
    expect(across.spin).toBeCloseTo(Math.PI / 2 - 0.85, 5);
    expect(across.tip).toBeCloseTo(0, 5);
    expect(fistToward(ahead, new Vector3(0, 1, 0), gun).tip).toBeCloseTo(0.5, 5);
    // Never past its ends, however the arm comes.
    const back = fistToward(ahead, new Vector3(0.1, 0, -1), gun);
    expect(back.spin).toBeLessThanOrEqual(1.05);
  });

  it('the fist keeps its turn from pose to pose: a forearm that jumps does not jerk the hand on the handle', () => {
    const hold = getWeapon('core.smg').view.hold;
    const b = body();
    const gun = new TransformNode('gun', b.scene);
    const arms = (b.anim as unknown as { arms: { r: Arm; l: Arm } }).arms;
    const pose = (x: number, y: number, z: number) => {
      gun.position.set(x, y, z);
      holdGun(new SkeletonSpace(b.root), arms, gun, hold, 1, 1);
      for (const n of b.joints.values()) n.computeWorldMatrix(true);
      return b.joints.get('hand_l')!.absoluteRotationQuaternion.clone();
    };
    const turned = (p: Quaternion, q: Quaternion) => (2 * Math.acos(Math.min(1, Math.abs(Quaternion.Dot(p, q)))) * 180) / Math.PI;
    let now = 1000;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    let last = pose(0.05, 1.2, 0.24);
    let most = 0;
    for (let i = 0; i < 60; i++) {
      now += 1000 / 60;
      const next = pose(0.05, 1.55, 0.05);
      most = Math.max(most, turned(last, next));
      last = next;
    }
    clock.mockRestore();
    expect(most).toBeLessThan(2);
    // ...and it gets there: as far turned as a fist that has just taken hold.
    expect(arms.l.fist!.tip + arms.l.fist!.spin).toBeCloseTo(arms.l.fist!.next.tip + arms.l.fist!.next.spin, 2);
    expect(Math.abs(arms.l.fist!.tip) + Math.abs(arms.l.fist!.spin)).toBeGreaterThan(0.1);
  });

  it('fingers a rig bends sideways are levelled round the handle, not left hanging down it', () => {
    const splay = (joints: Map<string, TransformNode>) => {
      for (const [f, a] of [['ring', 0.8], ['pinky', 1.1]] as const) joints.get(`${f}_01_l`)!.rotationQuaternion = Quaternion.RotationAxis(Vector3.Up(), a);
    };
    const { at, down } = held(fitted('foregrip'), undefined, splay);
    for (const f of ['index', 'middle', 'ring', 'pinky']) {
      const way = at(`${f}_03_l`).subtract(at(`${f}_01_l`)).normalize();
      expect(Math.abs((Math.asin(Vector3.Dot(way, down)) * 180) / Math.PI), f).toBeLessThan(21);
    }
  });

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
