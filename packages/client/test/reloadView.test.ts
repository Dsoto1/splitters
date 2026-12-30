import { beforeAll, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { WEAPON_ATTACHMENTS } from '@tiletrigger/shared/attachments';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { CORE_WEAPONS, beginReload, gunplayOf, stepReload, type ReloadRun, type WeaponDefinition } from '@tiletrigger/shared';
import { ReloadMotion, reloadPose, reloadShape, type ReloadPose } from '../src/game/reloadView.ts';
import { cutMagazineAhead, freeMagazine, freeMagazineSoon, magazineOf, magazineWork } from '../src/game/magazinePart.ts';
import { loadWeaponTable } from '../src/weaponTableLoader.ts';

/**
 * RELOAD-FEEL (owner, 2026-12-29): your own gun's motion through a reload, drawn from the reload's own ticks and
 * stages (sim/gunplay.ts), which it never changes.
 */
beforeAll(async () => {
  await loadWeaponTable();
});

const guns = () => Object.values(CORE_WEAPONS).filter((d) => reloadShape(d));

/** Every tick of a whole reload as the match runs it, with its pose. */
function played(def: WeaponDefinition, mag: number, unchambered = false): { run: ReloadRun; pose: ReloadPose }[] {
  const box = { mag, reserve: 500, unchambered };
  const out: { run: ReloadRun; pose: ReloadPose }[] = [];
  let run = beginReload(def, box);
  while (run && out.length < 5000) {
    out.push({ run: { ...run }, pose: reloadPose(reloadShape(def)!, run) });
    run = stepReload(def, box, run);
  }
  return out;
}

describe('the reload you see', () => {
  it('every gun starts and ends it as held, moves smoothly through it, and stays in view', () => {
    expect(guns().length).toBeGreaterThan(55);
    for (const def of guns()) {
      for (const mag of [0, Math.max(0, def.magazine - 1)]) {
        const all = played(def, mag);
        expect(all.length, def.id).toBeGreaterThan(5);
        const [first, last] = [all[0]!.pose, all.at(-1)!.pose];
        for (const p of [first, last]) {
          expect(p.magOut, def.id).toBe(false);
          expect(p.drop, def.id).toBeCloseTo(0, 1);
        }
        expect(first.away, def.id).toBe(0);
        for (const { pose, run } of all) {
          for (const v of [pose.drop, pose.back, pose.inward, pose.pitch, pose.roll, pose.yaw, pose.away, pose.mag, ...pose.hand]) expect(Number.isFinite(v), `${def.id} t ${run.t}`).toBe(true);
          expect(Math.abs(pose.drop), `${def.id} t ${run.t}`).toBeLessThan(0.13);
          expect(Math.abs(pose.roll), `${def.id} t ${run.t}`).toBeLessThan(0.6);
        }
      }
    }
  });

  it("a magazine is out exactly while the reload has it out, and an empty gun is chambered after", () => {
    const def = CORE_WEAPONS['core.rifle']!;
    const r = gunplayOf(def).reload;
    if (r.type !== 'magazine') throw new Error('a rifle with a magazine');
    for (const mag of [0, 10]) {
      const all = played(def, mag);
      for (const { run, pose } of all) {
        if (run.stage === 0) expect(pose.magOut).toBe(false);
        if (run.stage === 1 && run.t < run.total * 0.84) expect(pose.magOut).toBe(true);
        if (run.stage === 2) expect(pose.magOut).toBe(false);
      }
      expect(all.some((x) => x.pose.mag > 0.3)).toBe(true);
    }
    // Emptied, and broken off before its round was chambered: only the bolt is worked.
    const bolt = played(def, 30, true);
    expect(bolt[0]!.run.kind).toBe('chamber');
    expect(bolt.every((x) => !x.pose.magOut && x.pose.mag === 0)).toBe(true);
    expect(bolt.some((x) => x.pose.away > 0.9)).toBe(true);
  });

  it('as drawn, the new magazine is under the gun before it counts, home with the count, and the hand is back when the gun can fire', () => {
    for (const def of guns()) {
      const shape = reloadShape(def)!;
      if (shape.spec.type !== 'magazine') continue;
      for (const mag of [0, Math.max(1, def.magazine - 1)]) {
        const all = played(def, mag);
        if (all.length < 40) continue;
        const motion = new ReloadMotion();
        const drawn = all.map(({ run }) => {
          motion.step(1 / 60, shape, run);
          return { t: run.t, stage: run.stage, mag: motion.pose.mag, away: motion.pose.away };
        });
        expect(drawn.at(-1)!.away, `${def.id} the hand at the end`).toBeLessThan(0.25);
        const total = all[0]!.run.total;
        const home = Math.round(total * shape.spec.in);
        const early = drawn.find((x) => x.t === Math.min(home, total) - 4);
        if (early) expect(early.mag, `${def.id} up in time`).toBeLessThan(0.12);
        const after = drawn.find((x) => x.t === home + 2);
        if (after) expect(after.mag, `${def.id} home`).toBeLessThan(0.02);
      }
    }
  });

  it('a shotgun takes one shell after another, the hand at the port as each goes in', () => {
    const def = CORE_WEAPONS['core.shotgun']!;
    const shape = reloadShape(def)!;
    const all = played(def, 0);
    const loaded = all.filter((x, i) => i > 0 && x.run.stage > all[i - 1]!.run.stage);
    expect(loaded.length).toBe(def.magazine);
    for (const x of loaded.slice(0, -1)) {
      const before = all[all.indexOf(x) - 1]!.pose;
      expect(Math.hypot(...before.hand.map((v, i) => v - shape.port[i]!))).toBeLessThan(0.02);
    }
  });

  it("a long gun's shells go in near the trigger, well short of where the hand holds it, so the shoulder stays out of view", () => {
    const long = guns().filter((d) => d.view.hold?.style === 'long' && d.view.hold.support && gunplayOf(d).reload.type === 'shell');
    expect(long.length).toBeGreaterThan(2);
    for (const d of long) {
      const { grip, support } = d.view.hold!;
      expect(reloadShape(d)!.port[2], d.id).toBeLessThanOrEqual(Math.max(0.08, support![2] - grip[2]) * 0.4);
    }
  });

  it('a heavy gun moves more slowly than a light one, and a broken-off reload lets go without a jump', () => {
    const shapes = guns().map((d) => reloadShape(d)!);
    expect(Math.max(...shapes.map((s) => s.weight))).toBeGreaterThan(0.5);
    const base = reloadShape(CORE_WEAPONS['core.rifle']!)!;
    const run = { kind: 'tactical', t: 30, total: 84, stage: 0 } as const;
    const [light, heavy] = [new ReloadMotion(), new ReloadMotion()];
    light.step(1 / 60, { ...base, weight: 0 }, run);
    heavy.step(1 / 60, { ...base, weight: 1 }, run);
    expect(heavy.pose.away).toBeLessThan(light.pose.away);
    for (let i = 0; i < 60; i++) light.step(1 / 60, base, run);
    const was = { ...light.pose };
    light.step(1 / 60, base, null);
    expect(light.active).toBe(true);
    expect(Math.abs(light.pose.roll - was.roll)).toBeLessThan(0.2);
    for (let i = 0; i < 90; i++) light.step(1 / 60, base, null);
    expect(light.active).toBe(false);
    expect(light.pose.away).toBe(0);
  });

  it("the rifle's own magazine comes out of its model and goes home, with nothing drawn twice", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const def = CORE_WEAPONS['core.rifle']!;
    const file = await LoadAssetContainerAsync(new Uint8Array(readFileSync(new URL(`../public/models/${def.view.model}`, import.meta.url))), scene, { pluginExtension: '.glb' });
    file.addAllToScene();
    const gun = new TransformNode('gun', scene);
    for (const n of file.rootNodes) (n as TransformNode).parent = gun;
    const meshes = gun.getChildMeshes(false).filter((m) => m.getTotalVertices()) as Mesh[];
    const drawn = () => gun.getChildMeshes(false).filter((m) => m.isEnabled() && m.getTotalVertices()).reduce((a, m) => a + m.subMeshes.reduce((b, s) => b + s.indexCount, 0), 0);
    const whole = drawn();
    const points = meshes.map((m) => m.geometry!.getVertexBuffer('position')!.effectiveBuffer);
    freeMagazine(gun, def.id);
    const mag = magazineOf(gun)!;
    expect(mag).toBeDefined();
    expect(drawn()).toBe(whole);
    expect(gun.getChildMeshes(false).filter((m) => m.isEnabled() && m.getTotalVertices()).length).toBe(meshes.length);
    // The gun's own points are those of its file still, not a copy of them for each gun drawn.
    expect(meshes.map((m) => m.geometry!.getVertexBuffer('position')!.effectiveBuffer)).toEqual(points);
    mag.move(0.2);
    // Out: the gun's triangles and the magazine's, those across the cut divided and both ends closed.
    expect(drawn()).toBeGreaterThan(whole);
    expect(drawn()).toBeLessThan(whole * 1.2);
    const loose = gun.getChildMeshes(false).filter((m) => /_magazine$/.test(m.name) && m.isEnabled());
    expect(loose.length).toBeGreaterThan(0);
    // Cut clean: nothing of the magazine stands above the cut, nothing of the gun below it there.
    const { y, from: near, to: far } = WEAPON_ATTACHMENTS[def.id]!.magazine!.stretch!;
    mag.move(0.0001);
    for (const m of gun.getChildMeshes(false) as Mesh[]) {
      if (!m.getTotalVertices() || !m.isEnabled()) continue;
      m.computeWorldMatrix(true);
      const [pos, idx, part] = [m.getVerticesData('position')!, m.getIndices()!, m.subMeshes[0]!];
      for (let i = part.indexStart; i < part.indexStart + part.indexCount; i += 3) {
        const t = [0, 1, 2].map((k) => Vector3.TransformCoordinates(Vector3.FromArray(pos, idx[i + k]! * 3), m.getWorldMatrix()));
        if (/_magazine$/.test(m.name)) expect(Math.max(...t.map((v) => v.y))).toBeLessThan(y + 0.001);
        else if (t.every((v) => v.z >= near && v.z <= far)) expect(Math.min(...t.map((v) => v.y))).toBeGreaterThan(y - 0.001);
      }
    }
    mag.move(0.2);
    // It stands where it was on the gun, 0.2 lower.
    gun.computeWorldMatrix(true);
    const [out, from] = [loose[0]!, meshes.find((m) => `${m.name}_magazine` === loose[0]!.name)!];
    out.computeWorldMatrix(true);
    from.computeWorldMatrix(true);
    const at = (m: typeof out) => m.getWorldMatrix().getTranslation();
    expect(at(out).subtract(at(from)).asArray().map((v) => Math.round(v * 1000) / 1000 + 0)).toEqual([0, -0.2, 0]);
    mag.move(0);
    expect(drawn()).toBe(whole);
    scene.dispose();
    engine.dispose();
  }, 60000);

  it("a magazine's cut is made once a model: a second player's copy takes it, and one made ahead over several pictures", async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const def = CORE_WEAPONS['core.rifle']!;
    const file = await LoadAssetContainerAsync(new Uint8Array(readFileSync(new URL(`../public/models/${def.view.model}`, import.meta.url))), scene, { pluginExtension: '.glb' });
    const copy = (turned: number): TransformNode => {
      const gun = new TransformNode('gun', scene);
      // (Somewhere else in the world, looking another way: where the cut goes comes out as 0 for one, -0 for another.)
      gun.position.set(turned * 3, 1.5, -turned * 7);
      gun.rotation.set(turned * 0.3, turned, 0);
      for (const n of file.instantiateModelsToScene(undefined, false, { doNotInstantiate: true }).rootNodes) (n as TransformNode).parent = gun;
      return gun;
    };
    const before = magazineWork.cuts;
    await cutMagazineAhead(copy(0), def.id, () => false);
    const first = magazineWork.cuts;
    expect(first).toBeGreaterThan(before);
    for (const turned of [0, 0.7, -2.1, 3.1]) {
      const gun = copy(turned);
      freeMagazine(gun, def.id);
      expect(magazineOf(gun)).toBeDefined();
      expect(magazineWork.cuts, `turned ${turned}`).toBe(first);
    }
    scene.dispose();
    engine.dispose();
  }, 60000);

  it('a gun picked up is drawn whole at once, its magazine cut over the next pictures; one whose cut is known has it at once', async () => {
    const engine = new NullEngine();
    const scene = new Scene(engine);
    const def = CORE_WEAPONS['core.rifle']!;
    const file = await LoadAssetContainerAsync(new Uint8Array(readFileSync(new URL(`../public/models/${def.view.model}`, import.meta.url))), scene, { pluginExtension: '.glb' });
    const copy = (): TransformNode => {
      const gun = new TransformNode('gun', scene);
      for (const n of file.instantiateModelsToScene(undefined, false, { doNotInstantiate: true }).rootNodes) (n as TransformNode).parent = gun;
      return gun;
    };
    const [first, dropped] = [copy(), copy()];
    let gone = false;
    freeMagazineSoon(first, def.id, () => false);
    freeMagazineSoon(dropped, def.id, () => gone);
    gone = true;
    expect(magazineOf(first)).toBeUndefined();
    await vi.waitFor(() => expect(magazineOf(first)).toBeDefined(), { timeout: 20000 });
    expect(magazineOf(dropped)).toBeUndefined();
    const next = copy();
    freeMagazineSoon(next, def.id, () => false);
    expect(magazineOf(next)).toBeDefined();
    scene.dispose();
    engine.dispose();
  }, 60000);
});
