import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import type { Material } from '@babylonjs/core/Materials/material';
import { ModelLibrary } from '../src/content/models.ts';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';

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
const clouded = (m: Material) => !!(m as { pluginManager?: { getPlugin(name: string): unknown } }).pluginManager?.getPlugin('CloudShadow');

describe('a loaded model in a scene with cloud shadows', () => {
  it('has the plugin on every material as soon as it is loaded, and one copy of it', async () => {
    const s = scene();
    watchCloudShadows(s);
    const lib = new ModelLibrary(s);
    const c = await lib.load('procedural/spear');
    expect(c.materials.length).toBeGreaterThan(0);
    expect(c.materials.filter((m) => !clouded(m)).map((m) => m.name)).toEqual([]);
    await lib.instantiate('procedural/spear', 'held');
    await new Promise((r) => setTimeout(r, 20));
    for (const m of c.materials) expect((m as unknown as { pluginManager: { _plugins: { name: string }[] } }).pluginManager._plugins.filter((p) => p.name === 'CloudShadow')).toHaveLength(1);
  });

  it('leaves the models of a scene without them alone (the menu)', async () => {
    const s = scene();
    const c = await new ModelLibrary(s).load('procedural/spear');
    expect(c.materials.some(clouded)).toBe(false);
  });
});
