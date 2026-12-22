import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import type { Material } from '@babylonjs/core/Materials/material';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';
import { cockpitMaterial } from '../src/game/cockpitInterior.ts';

// WARM-CLOUD-2 (docs/QUEUE.md), batch (c): a cockpit's surfaces, made the first time a match shows one (mid-match), take
// the cloud-shadow plugin at once, with the define names a PBR material made before the watch has.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const plugins = (m: Material) => ((m.pluginManager as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);
const names = (m: Material) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {});

describe('cockpit surfaces made mid-match have the cloud shadow at once', () => {
  it.each([['paint', 0.62, 0.1], ['fabric', 1, 0], ['plastic', 0.78, 0], ['metal', 0.45, 0.85]] as const)('%s', (name, roughness, metallic) => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const early = new PBRMaterial('early', s);
    watchCloudShadows(s);
    const m = cockpitMaterial(s, name, roughness, metallic, null);
    expect([m.roughness, m.metallic]).toEqual([roughness, metallic]);
    expect(plugins(m)).toContain('CloudShadow');
    expect(names(m)).toEqual(names(early));
  });
});
