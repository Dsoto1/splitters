import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { cloudReady, watchCloudShadows } from '../src/game/cloudShadows.ts';

// WARM-CLOUD (c): a material made mid-match takes the plugin at once, with the same define names (so the same programs)
// as one made before the watch, which the watch's own loop gave it.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const plugins = (m: { pluginManager?: unknown }) => ((m.pluginManager as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);
const names = (m: { pluginManager?: unknown }) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {});

describe('cloudReady', () => {
  it('a puff made mid-match has the plugin before its first frame, its define names as a material made before the watch', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const early = new StandardMaterial('impactDustMat', s);
    watchCloudShadows(s);
    const puff = new StandardMaterial('puff_#6f6b48', s);
    puff.diffuseColor = Color3.FromHexString('#6f6b48');
    cloudReady(puff);
    expect(plugins(puff)).toContain('CloudShadow');
    expect(names(puff)).toEqual(names(early));
  });

  it('leaves an unlit material and an unwatched scene alone (as the watch does)', () => {
    const engine = new NullEngine();
    engines.push(engine);
    const watched = new Scene(engine);
    watchCloudShadows(watched);
    const glow = new StandardMaterial('splatGlow', watched);
    glow.disableLighting = true;
    cloudReady(glow);
    expect(plugins(glow)).not.toContain('CloudShadow');
    const menu = new Scene(engine);
    const m = new StandardMaterial('menu', menu);
    cloudReady(m);
    expect(plugins(m)).not.toContain('CloudShadow');
  });
  it("a mid-match clone of a lit material that has the plugin carries it at once (view.ts _charred, _cockpit, _ghost; propVisuals' tints)", () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    watchCloudShadows(s);
    const src = new StandardMaterial('truck_paint', s);
    cloudReady(src);
    const copy = src.clone('truck_paint_charred');
    expect(plugins(copy)).toContain('CloudShadow');
    expect(plugins(copy).filter((p) => p === 'CloudShadow')).toHaveLength(1);
    expect(names(copy)).toEqual(names(src));
  });
});
