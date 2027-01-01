import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS, getMountDef, weaponCode } from '@tiletrigger/shared';
import type { ClientMount } from '../src/game/mountState.ts';
import { mountMuzzle } from '../src/game/mountVisuals.ts';
import { GameView } from '../src/game/view.ts';

/**
 * A mounted gun's flash and rounds start at its own drawn barrel (MOUNT-FLASH, 2026-12-24), not at the hand gun its
 * gunner still holds: the MG turret's, which turns with the aim, and the Gun Buggy's, which is part of its body.
 */
let engine: NullEngine;
let scene: Scene;
beforeAll(() => {
  engine = new NullEngine();
  scene = new Scene(engine);
});
afterAll(() => {
  scene.dispose();
  engine.dispose();
});

const MG = CORE_WEAPONS['core.mount_mg']!;
const HAND = { x: 9, y: 1.5, z: 9 };

/** `model` standing at (10, 0, 20) turned `yaw`, its gunner's seat `seat` taken by slot 4, who aims `aim` from its nose; a hand gun in their hands at HAND. */
function manned(model: string, seat: number, yaw: number, aim: number) {
  const def = getMountDef(model)!;
  const root = new TransformNode(model, scene);
  root.position.set(10, 0, 20);
  root.rotation.y = yaw;
  const gun = new TransformNode(`${model}_gun`, scene);
  gun.parent = root;
  if (def.kind === 'turret') gun.rotation.y = aim;
  const hand = new TransformNode('hand', scene);
  hand.position.set(HAND.x, HAND.y, HAND.z);
  const flash = { position: new Vector3(), scaling: { setAll: () => {} }, rotation: {}, material: {}, setEnabled: () => {} };
  const lights: Vector3[] = [];
  const body = { slot: 4, weaponSlot: weaponCode(CORE_WEAPONS['core.pistol']!), root: { name: 'body', position: new Vector3() }, muzzle: { node: hand, local: Vector3.Zero() }, mounted: null, flash };
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    avatars: new Map([[4, body]]), remotePairFlashes: { left: 0, right: 0, skipped: 0 }, muzzleScratch: new Vector3(), nearEye: () => ({ x: 500, y: 0, z: 0 }),
    flashLights: { muzzle: (_: string, at: Vector3) => void lights.push(at.clone()) },
  });
  const seats = def.seats.map((_, i) => (i === seat ? 4 : -1));
  const m = { index: 0, def, seats, alive: true, shown: { pos: { x: 10, y: 0, z: 20 }, yaw, aimYaw: yaw + aim, aimPitch: 0 } } as unknown as ClientMount;
  const inside = view as unknown as { manGuns(m: ClientMount, node: TransformNode): void; followFlash(a: unknown, now: number): void };
  inside.manGuns(m, root);
  return { view, root, flash, lights, shoot: () => (view.remoteFlash(4, MG), inside.followFlash(body, performance.now())) };
}

/** The point `along` m ahead of (10, 20) looking `yaw`, `up` m high. */
const ahead = (yaw: number, along: number, up: number) => ({ x: 10 + Math.sin(yaw) * along, y: up, z: 20 + Math.cos(yaw) * along });
const near = (p: { x: number; y: number; z: number } | null, q: { x: number; y: number; z: number }) => {
  expect(p).not.toBeNull();
  for (const k of ['x', 'y', 'z'] as const) expect(p![k], k).toBeCloseTo(q[k], 3);
};

describe("a mounted gun fires from its own barrel", () => {
  it('the MG turret: round and flash at the end of its barrel, the light just inside it, wherever it is turned', () => {
    for (const [yaw, aim] of [[0, 0], [0.4, 1.2], [2.5, -1.4]] as const) {
      const g = manned('turret_mg', 0, yaw, aim);
      const end = ahead(yaw + aim, 2.16, 1.14);
      near(g.view.muzzleOf(4), end);
      g.shoot();
      near(g.flash.position, end);
      // (A hand's breadth inside the barrel: at its mouth it burnt the metal white.)
      near(g.lights[0]!, ahead(yaw + aim, 2.01, 1.14));
    }
  });

  it("the Gun Buggy: the roof gun's barrel while they aim along it, their hands where the fixed gun can't have fired", () => {
    near(manned('gun_jeep', 1, 0.3, 0).view.muzzleOf(4), ahead(0.3, 0.83, 2.33));
    near(manned('gun_jeep', 1, 0.3, -0.5).view.muzzleOf(4), ahead(0.3, 0.83, 2.33));
    for (const aim of [0.7, -1.5, 3]) near(manned('gun_jeep', 1, 0.3, aim).view.muzzleOf(4), HAND);
  });

  it('a gun no model draws, a hidden mount, a driver: the hands, as before', () => {
    for (const [model, seat] of [['tank', 2], ['armored_rover', 2], ['dropship', 1], ['gunship', 1], ['gun_jeep', 0]] as const) near(manned(model, seat, 0, 0).view.muzzleOf(4), HAND);
    const { root } = manned('turret_mg', 0, 0, 0);
    root.setEnabled(false);
    expect(mountMuzzle(root, getMountDef('turret_mg')!, 0, 0)).toBeNull();
  });

  it('every seat that names a barrel has a gun that shows a flash there', () => {
    for (const id of ['turret_mg', 'gun_jeep']) expect(getMountDef(id)!.seats.some((s) => s.muzzle && CORE_WEAPONS[s.weapon!]!.kind === 'hitscan')).toBe(true);
  });
});
