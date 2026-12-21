import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { cloudShadowMaterials, watchCloudShadows } from '../src/game/cloudShadows.ts';

/**
 * WARM-CLOUD (docs/QUEUE.md, warmvariants2's puff): Babylon announces a new material a task later (Scene.addMaterial:
 * TimingTools.SetImmediate), so a lit material made and drawn in the same frame (a fight's first puff of a colour, a
 * splat) compiled once without the cloud-shadow plugin, then again with it: a program built mid-match. A material made
 * after the scene is watched carries the plugin from its constructor on, its defines the same from its first draw.
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const plugins = (m: { pluginManager?: unknown }) => ((m.pluginManager as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);

describe('cloud shadows on a material made mid-match', () => {
  it('a lit material made after the scene is watched has the plugin at once, before any frame', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    watchCloudShadows(s);
    const puff = new StandardMaterial('puff_#6f6b48', s);
    const pbr = new PBRMaterial('splat_x', s);
    expect(plugins(puff)).toContain('CloudShadow');
    expect(plugins(pbr)).toContain('CloudShadow');
    expect(cloudShadowMaterials(s)).toBeGreaterThanOrEqual(2);
  });

  it('a scene not watched (Low, MapMaker previews) gets no plugin', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const m = new StandardMaterial('plain', s);
    expect(plugins(m)).not.toContain('CloudShadow');
  });
  it('an unlit material carries the plugin whether it was made before the watch or after (its programs the same both ways)', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const before = new StandardMaterial('muzzleFlashMat', s);
    before.disableLighting = true;
    watchCloudShadows(s);
    const after = new StandardMaterial('prewarm_star_flashMat', s);
    after.disableLighting = true;
    expect(plugins(before).includes('CloudShadow')).toBe(plugins(after).includes('CloudShadow'));
  });
  it("a material made before the watch and one made after carry the same plugin define names (Babylon keeps only the newest plugin's main define)", () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const names = (m: { pluginManager?: unknown }) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {}).sort();
    const before = new StandardMaterial('muzzleFlashMat', s);
    watchCloudShadows(s);
    const after = new StandardMaterial('prewarm_star_flashMat', s);
    expect(names(after)).toEqual(names(before));
  });
});
