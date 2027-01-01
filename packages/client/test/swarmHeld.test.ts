import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SWARM_HELD, SwarmHeld, swarmLights, swarmShove, type SwarmHeldNow } from '../src/game/swarmHeld.ts';

describe('the Swarm Launcher in your own hands (swarmHeld.ts)', () => {
  let scene: Scene;
  let root: TransformNode;
  let gun: TransformNode;
  let held: SwarmHeld;
  let at = 0;
  const now = (o: Partial<SwarmHeldNow> = {}): SwarmHeldNow => ({ rounds: 4, magazine: 4, done: null, kick: 0, share: 1, calm: false, seen: true, at, ...o });
  const step = (o: Partial<SwarmHeldNow> = {}, dt = 1 / 60): void => {
    root.position.setAll(0);
    root.rotation.setAll(0);
    at += dt * 1000;
    held.step(dt, root, gun, now(o));
  };
  beforeEach(() => {
    scene = new Scene(new NullEngine());
    root = new TransformNode('root', scene);
    gun = new TransformNode('gun', scene);
    gun.parent = root;
    const body = CreateBox('body', {}, scene);
    body.parent = gun;
    body.layerMask = 0x20;
    held = new SwarmHeld();
  });
  afterEach(() => scene.getEngine().dispose());

  it('one light for each volley in it; a reload fills the spent ones from where they were', () => {
    expect(swarmLights(4, 4, null)).toEqual([1, 1, 1, 1]);
    expect(swarmLights(3, 4, null)).toEqual([1, 1, 1, 0]);
    expect(swarmLights(0, 4, null)).toEqual([0, 0, 0, 0]);
    expect(swarmLights(2, 4, 0)).toEqual([1, 1, 0, 0]);
    expect(swarmLights(2, 4, 0.25)).toEqual([1, 1, 0.5, 0]);
    expect(swarmLights(2, 4, 1)).toEqual([1, 1, 1, 1]);
  });

  it('a full launcher draws nothing; a spent volley dims one light over several pictures, never at once', () => {
    step();
    expect(held.shown()).toEqual({ lit: [1, 1, 1, 1], drawn: false });
    let last = 1;
    let pictures = 0;
    while (last > 0 && pictures < 100) {
      step({ rounds: 3 });
      const l = held.shown().lit[3]!;
      expect(last - l).toBeLessThanOrEqual(SWARM_HELD.rate / 60 + 1e-9);
      last = l;
      pictures++;
    }
    expect(pictures).toBeGreaterThanOrEqual(10);
    expect(held.shown()).toEqual({ lit: [1, 1, 1, 0], drawn: true });
  });

  it('with Reduce flashing on they change at two fifths of that pace', () => {
    step();
    step({ rounds: 3, calm: true });
    expect(1 - held.shown().lit[3]!).toBeCloseTo(SWARM_HELD.calmRate / 60, 6);
  });

  it('a reload broken off leaves the lights at the volleys in the gun', () => {
    step({ rounds: 1 });
    for (let k = 0; k <= 30; k++) step({ rounds: 1, done: k / 60 });
    expect(held.shown().lit[1]).toBeGreaterThan(0.9);
    for (let k = 0; k < 60; k++) step({ rounds: 1 });
    expect(held.shown().lit).toEqual([1, 0, 0, 0]);
  });

  it('taken in hand again, or in a new life, it shows the true count at once, not what it showed last', () => {
    step({ rounds: 4 });
    // Another gun for two seconds (no step), then this one with a volley left.
    at += 2000;
    step({ rounds: 1 });
    expect(held.shown().lit).toEqual([1, 0, 0, 0]);
    // Dead (still called, not in view), then alive with a full one.
    for (let k = 0; k < 30; k++) step({ rounds: 1, seen: false });
    step({ rounds: 4 });
    expect(held.shown()).toEqual({ lit: [1, 1, 1, 1], drawn: false });
    // One slow picture is no new gun: a volley spent meanwhile still dims.
    step({ rounds: 3 }, 0.08);
    expect(held.shown().lit[3]).toBeGreaterThan(0);
  });

  it('one mesh, one material, however often it fires; its colours go to the card only when a light changes', () => {
    step();
    const meshes = scene.meshes.length;
    const mats = scene.materials.length;
    for (let k = 0; k < 40; k++) step({ rounds: 2 });
    const mesh = scene.getMeshByName('swarmLights')!;
    let sent = 0;
    const was = mesh.updateVerticesData.bind(mesh);
    mesh.updateVerticesData = (...a) => (sent++, was(...a));
    for (let k = 0; k < 40; k++) step({ rounds: 2 });
    expect(sent).toBe(0);
    step({ rounds: 1 });
    expect(sent).toBe(1);
    expect(scene.meshes.length).toBe(meshes);
    expect(scene.materials.length).toBe(mats);
    // Two bars dark, one going, and it is drawn for the same cameras as the gun.
    const a = mesh.getVerticesData(VertexBuffer.ColorKind)!;
    expect([0, 1, 2, 3].map((k) => a[k * 8 * 4 + 3]! > 0)).toEqual([false, true, true, true]);
    expect(mesh.layerMask).toBe(0x20);
  });

  it("the gun's sharper copy takes the lights over as they are", () => {
    step({ rounds: 1 });
    const sharper = new TransformNode('sharper', scene);
    gun.dispose();
    gun = sharper;
    step({ rounds: 1 });
    expect(held.shown()).toEqual({ lit: [1, 0, 0, 0], drawn: true });
    expect(scene.getMeshByName('swarmLights')!.parent).toBe(sharper);
    // Swapped in the very picture a volley leaves: the light still dims, it doesn't snap.
    gun = new TransformNode('sharpest', scene);
    step({ rounds: 0 });
    expect(held.shown().lit[0]).toBeCloseTo(1 - SWARM_HELD.rate / 60, 6);
  });

  it('the gun dropped and taken again ten times leaves no material behind, and one that goes takes its own with it', () => {
    step({ rounds: 1 });
    const mats = scene.materials.length;
    for (let k = 0; k < 10; k++) {
      // (As view.ts dropViewmodel: the gun goes with its children, their materials stay.)
      gun.dispose();
      gun = new TransformNode('gun', scene);
      gun.parent = root;
      at += 2000;
      step({ rounds: 1 });
      expect(held.shown()).toEqual({ lit: [1, 0, 0, 0], drawn: true });
    }
    expect(scene.materials.length).toBe(mats);
    expect(scene.meshes.filter((m) => m.name === 'swarmLights').length).toBe(1);
    // (Dropped, then the seat itself goes.)
    gun.dispose();
    held.dispose();
    expect(scene.getMaterialByName('swarmLights')).toBeNull();
  });

  it('a volley shoves the gun back and a little up, once, and it comes to rest where it was', () => {
    expect(swarmShove(-1)).toBe(0);
    expect(swarmShove(SWARM_HELD.inS)).toBeCloseTo(1, 6);
    expect(swarmShove(1)).toBe(0);
    step();
    let most = 0;
    let moved = 0;
    let kick = 1;
    for (let k = 0; k < 60; k++) {
      step({ kick });
      kick = Math.max(0, kick - 0.1);
      most = Math.min(most, root.position.z);
      if (root.position.z !== 0) moved++;
      expect(root.rotation.x).toBeLessThanOrEqual(0);
      expect([root.position.x, root.position.y, root.rotation.y, root.rotation.z]).toEqual([0, 0, 0, 0]);
    }
    expect(most).toBeLessThan(-0.8 * SWARM_HELD.back);
    expect(most).toBeGreaterThanOrEqual(-SWARM_HELD.back);
    expect(moved).toBeLessThanOrEqual(19);
    expect(root.position.z).toBe(0);
  });
});
