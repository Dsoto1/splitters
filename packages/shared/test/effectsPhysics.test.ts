import { beforeAll, describe, expect, it } from 'vitest';
import { EffectsWorld, initPhysics, quickRemovals, removeBodyQuick, type WorldBox } from '../src/index.ts';

beforeAll(() => initPhysics());

/** A floor and a few hundred level boxes, as a map has (the walk over them is what the direct step leaves out). */
function world(): EffectsWorld {
  const boxes: WorldBox[] = [{ min: [-50, -1, -50], max: [50, 0, 50], kind: 'solid', sourceId: 'floor' } as WorldBox];
  for (let i = 0; i < 300; i++) boxes.push({ min: [60 + i, 0, 60], max: [60.5 + i, 1, 60.5], kind: 'solid', sourceId: `b${i}` } as WorldBox);
  return new EffectsWorld(boxes);
}

describe('effects physics, stepped without the per-step handle walk (performance round 4)', () => {
  it('drops bodies made between steps onto the floor, and removes them', () => {
    const w = world();
    w.step(1 / 60);
    const a = w.addBody({ kind: 'ball', radius: 0.2 }, { x: 0, y: 3, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'debris');
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    const b = w.addBody({ kind: 'box', half: { x: 0.1, y: 0.1, z: 0.1 } }, { x: 2, y: 3, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'debris');
    for (let i = 0; i < 120; i++) w.step(1 / 60);
    expect(a.translation().y).toBeGreaterThan(0.1);
    expect(a.translation().y).toBeLessThan(0.4);
    expect(b.translation().y).toBeLessThan(0.3);
    const bodies = w.world.bodies.len();
    w.remove(a);
    w.step(1 / 60);
    expect(w.world.bodies.len()).toBe(bodies - 1);
    expect(w.world.bodies.get(b.handle)).toBe(b);
    w.free();
  });

  it('finds a ragdoll part made after the world with a ray, through its JS objects', () => {
    const w = world();
    w.step(1 / 60);
    const body = w.takeRagdollBody('torso', { kind: 'capsule', halfHeight: 0.3, radius: 0.15 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 0, w: 1 });
    w.step(1 / 60);
    const hit = w.raycastRagdoll({ x: 0, y: 1, z: -3 }, { x: 0, y: 0, z: 1 }, 10);
    expect(hit?.body).toBe(body);
    w.free();
  });
});

describe("removing a body without Rapier's walk over every collider (big battles step 4)", () => {
  it('leaves the colliders the same as a plain removal, and never copies the world\'s collider list', () => {
    const w = world();
    w.step(1 / 60);
    const set = w.world.colliders as unknown as { getAll(): unknown[]; len(): number; get(h: number): unknown };
    const all = set.getAll.bind(set);
    let copies = 0;
    set.getAll = () => (copies++, all());
    const before = set.len();
    const bodies = [];
    for (let i = 0; i < 20; i++) bodies.push(w.addBody({ kind: 'box', half: { x: 0.1, y: 0.1, z: 0.1 } }, { x: i * 0.5, y: 2, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'debris'));
    for (let i = 0; i < 10; i++) w.step(1 / 60);
    expect(set.len()).toBe(before + 20);
    const n0 = quickRemovals.count;
    const gone = bodies.splice(0, 12);
    const goneColliders = gone.map((b) => b.collider(0).handle);
    for (const b of gone) w.remove(b);
    expect(quickRemovals.count - n0).toBe(12);
    expect(copies).toBe(0);
    // The JS map agrees with the world: the removed bodies' colliders are gone, every other one is still there.
    expect(set.len()).toBe(before + 8);
    for (const h of goneColliders) expect(set.get(h) ?? null).toBeNull();
    for (const b of bodies) expect(set.get(b.collider(0).handle)).toBe(b.collider(0));
    let raw = 0;
    w.world.forEachCollider(() => raw++);
    expect(raw).toBe(set.len());
    // The patch is gone after each removal: Rapier's own removals still walk.
    expect(Object.prototype.hasOwnProperty.call(set, 'unmapRemovedColliders')).toBe(false);
    for (let i = 0; i < 30; i++) w.step(1 / 60);
    for (const b of bodies) expect(b.translation().y).toBeLessThan(0.3);
    // A body with joints and two colliders, removed the quick way, leaves nothing behind either.
    const a = w.addBody({ kind: 'ball', radius: 0.2 }, { x: 0, y: 3, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'debris');
    const c = w.addBody({ kind: 'ball', radius: 0.2 }, { x: 0, y: 3.5, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'debris');
    const j = w.ballJoint(a, c, { x: 0, y: 0.25, z: 0 }, { x: 0, y: -0.25, z: 0 });
    expect(w.world.impulseJoints.get(j.handle)).toBeTruthy();
    removeBodyQuick(w.world, a);
    w.step(1 / 60);
    expect(w.world.impulseJoints.get(j.handle) ?? null).toBeNull();
    expect(set.len()).toBe(before + 9);
    w.free();
  });
});
