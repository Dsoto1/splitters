import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader';
import type { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import '../src/content/gltf.ts';
import { CreatureLibrary, type CreatureInstance } from '../src/content/creatures.ts';
import { creatureGlowOf } from '../src/content/creatureGlow.ts';
import { CreatureAnimator } from '../src/game/creatureAnimator.ts';
import { GameView } from '../src/game/view.ts';

/**
 * CREATURE-GLOW: a fighter in a creature's skin showed neither a power-up's colour nor the spawn shield's blue on the
 * body. Real creature files through the real library, lit by the real GameView.glowBody.
 */
describe("a glow on a creature's body", () => {
  let engine: NullEngine;
  let scene: Scene;
  let lib: CreatureLibrary;
  const GOLD = Color3.FromHexString('#ffc83a').scale(0.4);

  beforeEach(() => {
    engine = new NullEngine();
    scene = new Scene(engine);
    lib = new CreatureLibrary(scene);
    vi.spyOn(lib as unknown as { load(kind: string): Promise<unknown> }, 'load').mockImplementation(FILES);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    scene.dispose();
    engine.dispose();
  });

  const loaded = new Map<string, Promise<unknown>>();
  function FILES(kind: string): Promise<unknown> {
    let p = loaded.get(kind);
    if (!p) {
      const bytes = readFileSync(new URL(`../public/creatures/${kind}.glb`, import.meta.url));
      p = LoadAssetContainerAsync(`data:model/gltf-binary;base64,${bytes.toString('base64')}`, scene, { pluginExtension: '.glb' });
      loaded.set(kind, p);
    }
    return p;
  }
  beforeEach(() => loaded.clear());

  const mats = (ch: CreatureInstance) => [...new Set(ch.meshes.map((m) => m.material).filter((m) => !!m))] as PBRMaterial[];
  const light = (ch: CreatureInstance, glow: Color3) => {
    const anim = Object.create(CreatureAnimator.prototype) as CreatureAnimator;
    Object.assign(anim, { ch });
    (Object.create(GameView.prototype) as unknown as { glowBody(a: object, c: Color3): void }).glowBody({ anim }, glow);
  };
  const shown = (ch: CreatureInstance) => mats(ch).map((m) => creatureGlowOf(m)?.asArray() ?? null);

  for (const kind of ['imp', 'puglin', 'cyclops', 'oculus', 'scolitex', 'zombie'] as const) {
    it(`${kind}: lights the fighter that has it alone, and its own shine stays`, async () => {
      const [mine, other, wild] = [await lib.create(kind, 'a', { glows: true }), await lib.create(kind, 'b', { glows: true }), await lib.create(kind, 'c')];
      const eyes = mats(mine).map((m) => m.emissiveColor.asArray());
      light(mine, GOLD);
      light(wild, GOLD);
      expect(shown(mine)).toEqual(mats(mine).map(() => GOLD.asArray()));
      expect(shown(other)).toEqual(mats(other).map(() => [0, 0, 0]));
      expect(shown(wild)).toEqual(mats(wild).map(() => null));
      expect(mats(mine).map((m) => m.emissiveColor.asArray())).toEqual(eyes);
      light(mine, Color3.Black());
      expect(shown(mine)).toEqual(mats(mine).map(() => [0, 0, 0]));
      expect(mats(mine).map((m) => m.emissiveColor.asArray())).toEqual(eyes);
    });
  }

  it('reaches the see-through copy, made while it glows', async () => {
    const [mat] = mats(await lib.create('imp', 'a', { glows: true }));
    light({ meshes: [{ material: mat }] } as unknown as CreatureInstance, GOLD);
    expect(creatureGlowOf(mat!.clone('ghost'))!.asArray()).toEqual(GOLD.asArray());
  });

  it('takes its materials with it, and leaves the ones its kind shares', async () => {
    const first = await lib.create('imp', 'a');
    const count = () => [scene.materials.length, scene.textures.length];
    const before = count();
    const own = await lib.create('imp', 'b', { glows: true });
    expect(count()[0]).toBe(before[0]! + 1);
    own.dispose();
    expect(count()).toEqual(before);
    expect(mats(first)[0]!.albedoTexture).toBeTruthy();
  });
});
