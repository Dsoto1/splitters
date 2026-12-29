import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase';
import { ModelLibrary } from '../src/content/models.ts';
import { enterMaterials } from '../src/content/loadedMaterials.ts';
import { dressNewMaterials, watchCloudShadows } from '../src/game/cloudShadows.ts';
import { withPropFade } from '../src/game/propFade.ts';

// WARM-GUN-CLOUD: a loaded model's materials carry the cloud-shadow plugin before its first copy is made, so the frame
// that copy is first drawn in builds the programs play uses. Babylon tells the watch of them a task later.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const scene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};
type Plugins = { pluginManager?: { _plugins: { name: string }[]; _defineNamesFromPlugins: object } };
const plugins = (m: Material) => ((m as unknown as Plugins).pluginManager?._plugins ?? []).map((p) => p.name);
/** Without Babylon's own detail maps, which every lit material has. */
const added = (m: Material) => plugins(m).filter((p) => p !== 'DetailMap');
const defines = (m: Material) => Object.keys((m as unknown as Plugins).pluginManager?._defineNamesFromPlugins ?? {});
const task = () => new Promise((r) => setTimeout(r, 20));

describe('a loaded model in a scene with cloud shadows', () => {
  it('has the plugin on every material as its first copy is made, in the same task, and one of it', async () => {
    const s = scene();
    watchCloudShadows(s);
    const lib = new ModelLibrary(s);
    const c = await lib.load('procedural/spear');
    expect(c.materials.length).toBeGreaterThan(0);
    let first: string[][] | null = null;
    // The scene is told of each mesh's material as the copy enters it: read there, before anything can draw.
    const add = s.addMesh.bind(s);
    s.addMesh = (m, r) => {
      first ??= c.materials.map(added);
      return add(m, r);
    };
    await lib.instantiate('procedural/spear', 'held');
    expect(first).toEqual(c.materials.map(() => ['CloudShadow']));
    await task();
    expect(c.materials.map(added)).toEqual(c.materials.map(() => ['CloudShadow']));
  });

  it('has it too when the clouds came after the file (the graphics quality raised in a match)', async () => {
    const s = scene();
    const lib = new ModelLibrary(s);
    const c = await lib.load('procedural/spear');
    watchCloudShadows(s);
    const made = lib.instantiate('procedural/spear', 'held');
    let seen: string[][] | null = null;
    const add = s.addMesh.bind(s);
    s.addMesh = (m, r) => {
      seen ??= c.materials.map(added);
      return add(m, r);
    };
    await made;
    expect(seen).toEqual(c.materials.map(() => ['CloudShadow']));
  });

  it('leaves the models of a scene without them alone (the menu, Low)', async () => {
    const s = scene();
    const lib = new ModelLibrary(s);
    const c = await lib.load('procedural/spear');
    await lib.instantiate('procedural/spear', 'held');
    await task();
    expect(c.materials.map(added)).toEqual(c.materials.map(() => []));
  });

  it("keeps the plugins' order and their defines' order as when a frame drawn next gave them the clouds'", async () => {
    // A loaded material's own plugins come first (kit wear 160, an environment material's 150-220), then the clouds
    // (300), then a prop's fade (195) when it first fades.
    class Wear extends MaterialPluginBase {
      constructor(m: Material) {
        super(m, 'WearStub', 160, { WEARSTUB: false });
        this._enable(true);
      }
      override getClassName(): string {
        return 'WearStub';
      }
      override isCompatible(): boolean {
        return true;
      }
    }
    const steps = async (early: boolean) => {
      const s = scene();
      watchCloudShadows(s);
      const mine = new StandardMaterial('prop', s);
      s.removeMaterial(mine);
      const seen: string[][] = [];
      const note = () => seen.push(plugins(mine), defines(mine));
      new Wear(mine);
      note();
      if (early) enterMaterials(s, [mine]);
      s.addMaterial(mine);
      await task();
      // (As before every frame: cloudShadows.ts.)
      dressNewMaterials(s);
      note();
      withPropFade(mine);
      note();
      return seen;
    };
    const [before, after] = [await steps(false), await steps(true)];
    expect(after).toEqual(before);
    expect(after[4]).toEqual(['DetailMap', 'WearStub', 'PropFade', 'CloudShadow']);
  });
});
