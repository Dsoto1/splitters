import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CORE_WEAPONS } from '@tiletrigger/shared';
import { GameView } from '../src/game/view.ts';
import { createRocketFlame, plants, warmRocketFlame } from '../src/game/stretchedWarm.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 2, -6), s);
  return s;
}

const riot = CORE_WEAPONS['core.riot_shield'] ?? Object.values(CORE_WEAPONS).find((w) => w.deploy)!;

/** A model file's materials and what its pieces carry: what decides its programs. */
function look(model: string): string {
  const b = readFileSync(new URL(`../public/models/${model}`, import.meta.url));
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()) as { materials: unknown[]; meshes: { primitives: { attributes: object; material: number }[] }[] };
  return JSON.stringify([j.materials, [...new Set(j.meshes.flatMap((m) => m.primitives.map((p) => JSON.stringify([Object.keys(p.attributes), p.material]))))].sort()]);
}

describe('the loading gate warms what play draws stretched', () => {
  it("a rocket's flame: longer than it is wide, a speck, its material kept, gone at the end", () => {
    const s = scene();
    const stage = new TransformNode('stage', s);
    const mat = new StandardMaterial('rocketFlameMat', s);
    const flame = createRocketFlame(s, 'rocketFlame_1', mat);
    flame.computeWorldMatrix(true);
    expect(flame.nonUniformScaling).toBe(true);
    const end = warmRocketFlame(s, stage, mat);
    const warm = s.getMeshByName('prewarm_rocketFlame') as Mesh;
    warm.computeWorldMatrix(true);
    expect(warm.parent).toBe(stage);
    expect(warm.nonUniformScaling).toBe(true);
    expect(warm.material).toBe(mat);
    expect(warm.alwaysSelectAsActiveMesh).toBe(true);
    expect(Math.max(...warm.getBoundingInfo().boundingBox.extendSizeWorld.asArray())).toBeLessThan(0.01);
    end();
    expect(s.getMeshByName('prewarm_rocketFlame')).toBeNull();
    expect(s.materials).toContain(mat);
  });

  it('a planted shield wears the held one\'s materials, so the held one stretched builds its programs', () => {
    expect(plants(riot.view.model)).toBe(true);
    expect(plants('guns/ak47_modular.glb')).toBe(false);
    expect(look(riot.deploy!.model)).toBe(look(riot.view.model));
  });

  it('a gun that plants gets one more copy on the stage, stretched; another gun does not', async () => {
    const s = scene();
    const made: string[] = [];
    const copy = async (path: string, name: string) => {
      const node = new TransformNode(name, s);
      CreateBox(`${name}_mesh`, { size: 1 }, s).parent = node;
      made.push(`${path} ${name}`);
      return node;
    };
    const v = { scene: s, models: { instantiate: copy, instantiateWhole: copy }, viewRoot: new TransformNode('view', s) };
    const stage = new TransformNode('stage', s);
    const nodes = await Promise.all((GameView.prototype as unknown as { warmGuns(g: readonly string[], stage: TransformNode, spot: () => void): Promise<TransformNode | undefined>[] }).warmGuns.call(v, ['guns/ak47_modular.glb', riot.view.model], stage, vi.fn()));
    const uneven = nodes.filter((n) => n && (n.computeWorldMatrix(true), n.nonUniformScaling));
    expect(uneven.length).toBe(1);
    expect(uneven[0]!.parent).toBe(stage);
    expect(made.filter((m) => m.startsWith('guns/ak47')).length).toBe(3);
    expect(made.filter((m) => m.startsWith(riot.view.model)).length).toBe(4);
  });
});
