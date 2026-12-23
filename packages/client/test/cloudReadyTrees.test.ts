import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { ENV_TIERS, EnvMaterials } from '../src/environment/envMaterials.ts';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';

// MapMaker makes a forest border's trees anew with every stroke on the edge, their materials too: they take the clouds'
// shade before their first picture (game/cloudShadows.ts, cloudReady), with the define names (so the programs) the
// watch's own loop gives materials made before it.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const scene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};
const names = (m: { pluginManager?: unknown }) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {});

describe("a border's trees have the clouds' shade in their first picture", () => {
  it.each(['env.leaf', 'env.bark', 'env.rock', 'env.grass'])('%s', (name) => {
    const s = scene();
    watchCloudShadows(s);
    const late = new EnvMaterials(s, ENV_TIERS['medium']!).get(name);
    expect(late.pluginManager?.getPlugin('CloudShadow')).toBeTruthy();
    const other = scene();
    const early = new EnvMaterials(other, ENV_TIERS['medium']!).get(name);
    watchCloudShadows(other);
    expect(names(late)).toEqual(names(early));
  });
});
