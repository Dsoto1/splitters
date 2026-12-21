import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { WeaponDefinition } from '@tiletrigger/shared';
import { WEAPON_ATTACHMENTS, attachmentKey, attachmentsOn } from '@tiletrigger/shared/attachments';
import { attachAttachments } from '../src/game/attachments.ts';

/**
 * A gun's attachment models load after it is built, and the gun can be gone by then (a higher-resolution swap, an
 * avatar handed off, a match left mid-load; audit M02). Babylon clears a disposed node's metadata, where the count of
 * models still loading was kept: both of the load's continuations then threw (two unhandled rejections on entering
 * St. Jasper's in split screen) and a late model stayed in the scene with no parent. Each request settles once, a late
 * model goes with its gun, and a model for a live gun, hidden or not, is put on it.
 */

type Load = { path: string; resolve: (n: TransformNode) => void; reject: (e: unknown) => void; result?: TransformNode };

describe('late attachment model loads', () => {
  let engine: NullEngine;
  let scene: Scene;
  let unhandled: unknown[];
  const onUnhandled = (e: unknown) => unhandled.push(e);
  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    unhandled = [];
    process.on('unhandledRejection', onUnhandled);
  });
  afterEach(() => {
    process.off('unhandledRejection', onUnhandled);
    scene.dispose();
    engine.dispose();
  });

  /** Microtasks run, then the process's rejection check (it reports after the microtask queue drains). */
  const flush = async () => {
    for (let i = 0; i < 3; i++) await new Promise((r) => setTimeout(r, 0));
  };

  const disposals = new Map<TransformNode, number>();
  /** A model as the library gives one: a new root with a mesh under it; its disposals counted. */
  const model = (name: string): TransformNode => {
    const n = new TransformNode(name, scene);
    new Mesh(`${name}_mesh`, scene).parent = n;
    disposals.set(n, 0);
    n.onDisposeObservable.add(() => disposals.set(n, disposals.get(n)! + 1));
    return n;
  };

  /** A rifle with two models on it (or a bipod gun: the folded bipod and its hidden deployed legs), loads held. */
  const build = (bipod = false) => {
    const weapon = bipod
      ? Object.keys(WEAPON_ATTACHMENTS).find((w) => WEAPON_ATTACHMENTS[w]?.underbarrel?.allowed.includes('bipod'))!
      : 'core.rifle';
    expect(weapon).toBeTruthy();
    const picks = bipod ? { [attachmentKey(weapon, 'underbarrel')]: 'bipod' } : { [attachmentKey(weapon, 'muzzle')]: 'suppressor', [attachmentKey(weapon, 'underbarrel')]: 'foregrip' };
    const carried = attachmentsOn(weapon, picks);
    const gun = new TransformNode('gun', scene);
    const loads: Load[] = [];
    const root = attachAttachments(gun, { id: weapon } as WeaponDefinition, true, carried, (path) => new Promise<TransformNode>((resolve, reject) => loads.push({ path, resolve, reject })))!;
    expect(root).toBeTruthy();
    expect(loads).toHaveLength(2);
    // The count as its readers see it (the sight sheet waits on it), kept here past the root's disposal.
    const count = root.metadata as { pending: number };
    expect(count.pending).toBe(2);
    const fulfil = (l: Load) => l.resolve((l.result = model(l.path)));
    return { gun, root, loads, count, fulfil };
  };

  /** Every result is either on a live holder (a descendant of the live root) or disposed exactly once. */
  const settledCleanly = (root: TransformNode, loads: Load[]) => {
    expect(unhandled).toEqual([]);
    for (const l of loads) {
      if (!l.result) continue;
      const r = l.result;
      if (r.isDisposed()) expect(disposals.get(r)).toBe(1);
      else {
        expect(root.isDisposed()).toBe(false);
        expect(r.parent && !r.parent.isDisposed() && r.isDescendantOf(root)).toBe(true);
      }
    }
  };
  const liveDetached = (loads: Load[]) => loads.filter((l) => l.result && !l.result.isDisposed() && (!l.result.parent || l.result.parent.isDisposed())).length;

  it('gun disposed, then both models arrive: both disposed, nothing thrown', async () => {
    const { gun, root, loads, count, fulfil } = build();
    gun.dispose();
    loads.forEach(fulfil);
    await flush();
    settledCleanly(root, loads);
    expect(liveDetached(loads)).toBe(0);
    expect(loads.every((l) => l.result!.isDisposed())).toBe(true);
    expect(count.pending).toBe(0);
  });

  it('both models arrive and the gun is disposed before their callbacks run', async () => {
    const { gun, root, loads, count, fulfil } = build();
    loads.forEach(fulfil);
    gun.dispose();
    await flush();
    settledCleanly(root, loads);
    expect(liveDetached(loads)).toBe(0);
    expect(loads.every((l) => l.result!.isDisposed())).toBe(true);
    expect(count.pending).toBe(0);
  });

  it('gun disposed, then both loads fail', async () => {
    const { gun, root, loads, count } = build();
    gun.dispose();
    for (const l of loads) l.reject(new Error('no model'));
    await flush();
    settledCleanly(root, loads);
    expect(count.pending).toBe(0);
  });

  it('gun disposed, then one load fails and one arrives', async () => {
    const { gun, root, loads, count, fulfil } = build();
    gun.dispose();
    loads[0]!.reject(new Error('no model'));
    fulfil(loads[1]!);
    await flush();
    settledCleanly(root, loads);
    expect(liveDetached(loads)).toBe(0);
    expect(loads[1]!.result!.isDisposed()).toBe(true);
    expect(count.pending).toBe(0);
  });

  it('a live gun gets both models, the count going down as each arrives', async () => {
    const { root, loads, count, fulfil } = build();
    fulfil(loads[0]!);
    await flush();
    expect(root.metadata.pending).toBe(1);
    fulfil(loads[1]!);
    await flush();
    settledCleanly(root, loads);
    expect(root.metadata.pending).toBe(0);
    expect(count.pending).toBe(0);
    for (const l of loads) {
      expect(l.result!.isDisposed()).toBe(false);
      expect(l.result!.parent?.name).toMatch(/^attachment_/);
      for (const m of l.result!.getChildMeshes()) {
        expect(m.isPickable).toBe(false);
        expect(m.renderingGroupId).toBe(1);
      }
    }
  });

  it('a hidden but live holder still gets its model (the bipod`s deployed legs, a hidden gun)', async () => {
    const { gun, root, loads, count, fulfil } = build(true);
    gun.setEnabled(false);
    loads.forEach(fulfil);
    await flush();
    settledCleanly(root, loads);
    expect(count.pending).toBe(0);
    const parents = loads.map((l) => l.result!.parent?.name).sort();
    expect(parents).toEqual(['attachment_deployed', 'attachment_underbarrel']);
    expect(loads.every((l) => !l.result!.isDisposed())).toBe(true);
  });

  it('only one holder disposed: its model goes, the other is put on', async () => {
    const { root, loads, count, fulfil } = build();
    const muzzle = root.getChildTransformNodes(true).find((n) => n.name === 'attachment_muzzle')!;
    muzzle.dispose();
    loads.forEach(fulfil);
    await flush();
    settledCleanly(root, loads);
    expect(count.pending).toBe(0);
    const byParent = loads.map((l) => [l.path, l.result!.isDisposed()]);
    expect(byParent).toEqual([
      [loads[0]!.path, true],
      [loads[1]!.path, false],
    ]);
    expect(loads[1]!.result!.parent?.name).toBe('attachment_underbarrel');
  });

  it('gun disposed after the models are on: they go with it', async () => {
    const { gun, root, loads, count, fulfil } = build();
    loads.forEach(fulfil);
    await flush();
    expect(count.pending).toBe(0);
    gun.dispose();
    await flush();
    expect(unhandled).toEqual([]);
    expect(liveDetached(loads)).toBe(0);
    for (const l of loads) expect(disposals.get(l.result!)).toBe(1);
    expect(root.isDisposed()).toBe(true);
  });
});
