import { beforeAll, describe, expect, it } from 'vitest';
import { EffectsWorld, initPhysics, quickRemovals, removeBodyQuick, SPARE_DEBRIS_MAX, type EffectsWorldOptions, type WorldBox } from '../src/index.ts';

beforeAll(() => initPhysics());

/** A floor and a few hundred level boxes, as a map has (the walk over them is what the direct step leaves out). */
function world(options: EffectsWorldOptions = {}): EffectsWorld {
  const boxes: WorldBox[] = [{ min: [-50, -1, -50], max: [50, 0, 50], kind: 'solid', sourceId: 'floor' } as WorldBox];
  for (let i = 0; i < 300; i++) boxes.push({ min: [60 + i, 0, 60], max: [60.5 + i, 1, 60.5], kind: 'solid', sourceId: `b${i}` } as WorldBox);
  return new EffectsWorld(boxes, null, [], options);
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
    const w = world({ spares: false });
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

/** A fight's coming and going, the same whenever it is played: chunks and cases thrown and gone, ragdolls' parts with joints, sizes of all sorts. */
function fight(w: EffectsWorld, steps: number, onStep: (paths: number[]) => void): void {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const q = { x: 0, y: 0, z: 0, w: 1 };
  type Body = ReturnType<EffectsWorld['addBody']>;
  let chunks: { b: Body; until: number }[] = [];
  let dolls: { parts: { key: string; b: Body }[]; joints: ReturnType<EffectsWorld['ballJoint']>[]; until: number }[] = [];
  for (let n = 0; n < steps; n++) {
    if (n % 40 === 0)
      for (let k = 0; k < 12; k++) {
        const s = 0.05 + rnd() * 0.2;
        const b = w.addBody({ kind: 'box', half: { x: s, y: s * (0.5 + rnd()), z: s } }, { x: rnd() * 20 - 10, y: 1 + rnd() * 2, z: rnd() * 20 - 10 }, q, 'debris', { vel: { x: rnd() * 6 - 3, y: rnd() * 4, z: rnd() * 6 - 3 }, spin: { x: rnd() * 8, y: rnd() * 8, z: 0 }, density: 0.4 + rnd() });
        chunks.push({ b, until: n + 60 + Math.floor(rnd() * 200) });
      }
    if (n % 70 === 0) {
      const at = { x: rnd() * 20 - 10, z: rnd() * 20 - 10 };
      const parts = ['a', 'b', 'c'].map((key, i) => ({ key, b: w.takeRagdollBody(key, { kind: 'capsule', halfHeight: 0.12 + rnd() * 0.06, radius: 0.08 }, { x: at.x, y: 1 + i * 0.45, z: at.z }, q, { vel: { x: rnd() * 2, y: 0, z: rnd() * 2 }, density: 0.9 }) }));
      const joints = parts.slice(1).map((p, i) => w.ballJoint(parts[i]!.b, p.b, { x: 0, y: 0.22, z: 0 }, { x: 0, y: -0.22, z: 0 }));
      dolls.push({ parts, joints, until: n + 100 });
    }
    chunks = chunks.filter((c) => c.until > n || (w.remove(c.b), false));
    dolls = dolls.filter((d) => {
      if (d.until > n) return true;
      for (const j of d.joints) w.removeJoint(j);
      for (const p of d.parts) w.parkRagdollBody(p.key, p.b);
      return false;
    });
    w.step(1 / 60 + 1e-9);
    onStep([...chunks.map((c) => c.b), ...dolls.flatMap((d) => d.parts.map((p) => p.b))].flatMap((b) => { const t = b.translation(); return [t.x, t.y, t.z]; }));
  }
}

describe('spare bodies stay in the world, out of the way (STJ-BODIES)', () => {
  it('fly, fall and lie as new ones do', () => {
    const q = { x: 0, y: 0, z: 0, w: 1 };
    // Each alone, so that nothing but its own past could tell them apart: a used body of quite another size, spun and thrown before.
    const lone = (used: boolean): number[] => {
      const w = world({ spares: used });
      const out: number[] = [];
      if (used) {
        const old = w.addBody({ kind: 'box', half: { x: 0.4, y: 0.05, z: 0.3 } }, { x: -9, y: 4, z: 3 }, { x: 0.5, y: 0.5, z: 0.5, w: 0.5 }, 'debris', { vel: { x: 9, y: 3, z: 1 }, spin: { x: 9, y: 1, z: 4 }, density: 3 });
        const parts = ['a', 'b'].map((k) => w.takeRagdollBody(k, { kind: 'capsule', halfHeight: 0.3, radius: 0.2 }, { x: 5, y: 2, z: 5 }, q, { vel: { x: 4, y: 4, z: 0 }, density: 2 }));
        for (const p of parts) p.setLinearDamping(3);
        for (let i = 0; i < 30; i++) w.step(1 / 60 + 1e-9);
        w.remove(old);
        parts.forEach((p, i) => w.parkRagdollBody('ab'[i]!, p));
        for (let i = 0; i < 10; i++) w.step(1 / 60 + 1e-9);
      }
      const bodies = w.world.bodies.len();
      const c = w.addBody({ kind: 'box', half: { x: 0.1, y: 0.15, z: 0.12 } }, { x: 0, y: 2, z: 0 }, q, 'debris', { vel: { x: 2, y: 3, z: 1 }, spin: { x: 5, y: 3, z: 7 }, density: 0.6 });
      const [a, b] = ['a', 'b'].map((k, i) => w.takeRagdollBody(k, { kind: 'capsule', halfHeight: 0.15, radius: 0.08 }, { x: 10, y: 1 + i * 0.5, z: 0 }, q, { vel: { x: 1, y: 0, z: 0.5 }, spin: { x: 0, y: 0, z: 1 }, density: 0.9 }));
      w.ballJoint(a!, b!, { x: 0, y: 0.25, z: 0 }, { x: 0, y: -0.25, z: 0 });
      expect(w.world.bodies.len()).toBe(used ? bodies : bodies + 3);
      for (let i = 0; i < 240; i++) {
        w.step(1 / 60 + 1e-9);
        for (const x of [c, a!, b!]) out.push(x.translation().x, x.translation().y, x.translation().z, x.rotation().w);
      }
      w.free();
      return out;
    };
    const fresh = lone(false);
    const worst = lone(true).reduce((m, v, i) => Math.max(m, Math.abs(v - fresh[i]!)), 0);
    expect(worst).toBeLessThan(0.002);
  });

  it('a whole fight comes out the same, but where chunks bump into each other', () => {
    const [kept, fresh] = [true, false].map((spares) => {
      const w = world({ spares });
      const l: number[][] = [];
      fight(w, 400, (p) => l.push(p));
      w.free();
      return l;
    });
    // (Rapier takes bodies that meet in the order they were made, and they part a little differently.)
    let far = 0;
    let all = 0;
    kept!.forEach((p, n) => {
      expect(p.length).toBe(fresh![n]!.length);
      p.forEach((v, i) => (all++, Math.abs(v - fresh![n]![i]!) > 0.02 && far++));
    });
    expect(all).toBeGreaterThan(20000);
    expect(far / all).toBeLessThan(0.1);
  });

  it('are used again, never made without end, and nothing meets them', () => {
    const w = world();
    let most = 0;
    fight(w, 200, () => {});
    const n = w.world.bodies.len();
    fight(w, 1200, (p) => (most = Math.max(most, p.length / 3)));
    expect(w.world.bodies.len()).toBeLessThan(n + most + 24);
    const part = w.takeRagdollBody('torso', { kind: 'capsule', halfHeight: 0.3, radius: 0.15 }, { x: 40, y: 1, z: 0 }, { x: 0, y: 0, z: 0, w: 1 });
    w.step(1 / 30);
    expect(w.raycastRagdoll({ x: 40, y: part.translation().y, z: -3 }, { x: 0, y: 0, z: 1 }, 10)?.body).toBe(part);
    // Given back, and before the next step has told the ray query so.
    const y = part.translation().y;
    w.parkRagdollBody('torso', part);
    expect(w.raycastRagdoll({ x: 40, y, z: -3 }, { x: 0, y: 0, z: 1 }, 10)).toBeNull();
    for (let i = 0; i < 60; i++) w.step(1 / 60);
    expect(part.isSleeping()).toBe(true);
    expect(part.translation().y).toBeLessThan(-900);
    w.free();
  });

  it('given up twice, one is still only one spare', () => {
    const w = world();
    const q = { x: 0, y: 0, z: 0, w: 1 };
    const box = { kind: 'box', half: { x: 0.1, y: 0.1, z: 0.1 } } as const;
    const cap = { kind: 'capsule', halfHeight: 0.2, radius: 0.1 } as const;
    const a = w.addBody(box, { x: 0, y: 1, z: 0 }, q, 'debris');
    w.remove(a);
    w.remove(a);
    expect(w.addBody(box, { x: 0, y: 1, z: 0 }, q, 'debris')).toBe(a);
    expect(w.addBody(box, { x: 2, y: 1, z: 0 }, q, 'debris')).not.toBe(a);
    const p = w.takeRagdollBody('k', cap, { x: 4, y: 1, z: 0 }, q);
    w.parkRagdollBody('k', p);
    w.parkRagdollBody('k', p);
    expect(w.pooledOut).toBe(0);
    expect(w.takeRagdollBody('k', cap, { x: 4, y: 1, z: 0 }, q)).toBe(p);
    expect(w.takeRagdollBody('k', cap, { x: 6, y: 1, z: 0 }, q)).not.toBe(p);
    // In play again, it can be given up again.
    w.remove(a);
    w.step(1 / 60);
    expect(a.translation().y).toBeLessThan(-900);
    w.free();
  });

  it('are kept up to a number', () => {
    const w = world();
    const n = w.world.bodies.len();
    const l = Array.from({ length: SPARE_DEBRIS_MAX + 40 }, (_, i) => w.addBody({ kind: 'box', half: { x: 0.1, y: 0.1, z: 0.1 } }, { x: (i % 20) * 0.5, y: 1 + Math.floor(i / 20) * 0.4, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, 'debris'));
    for (const b of l) w.remove(b);
    w.step(1 / 60);
    expect(w.world.bodies.len()).toBe(n + SPARE_DEBRIS_MAX);
    w.free();
  });

  it("the page's lists of what is in the world never drift from Rapier's own, without the walk that puts them right", () => {
    for (const spares of [true, false]) {
      const w = world({ spares });
      fight(w, 1500, () => {});
      const of = (set: { getAll(): { handle: number }[] }) => set.getAll().map((x) => x.handle).sort((a, b) => a - b);
      const raw = (each: (f: (x: { handle: number }) => void) => void) => { const l: number[] = []; each((h) => l.push(h.handle)); return l.sort((a, b) => a - b); };
      const sets = w.world as unknown as Record<'bodies' | 'colliders' | 'impulseJoints', { getAll(): { handle: number }[]; raw: Record<string, (f: (h: number) => void) => void> }>;
      const own = { bodies: 'forEachRigidBodyHandle', colliders: 'forEachColliderHandle', impulseJoints: 'forEachJointHandle' } as const;
      for (const k of ['bodies', 'colliders', 'impulseJoints'] as const) expect(of(sets[k]), `${k}, spares ${spares}`).toEqual(raw((f) => sets[k].raw[own[k]]!((h) => f({ handle: h }))));
      expect(of(sets.colliders).length).toBeGreaterThan(300);
      w.free();
    }
  });
});
