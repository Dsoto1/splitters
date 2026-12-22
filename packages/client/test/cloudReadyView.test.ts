import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';
import { glassShardMaterial, solid } from '../src/game/view.ts';

// WARM-CLOUD-2 (docs/QUEUE.md), view.ts first: materials the view makes mid-match (solid(): a late avatar, a projectile,
// a blast, debris; a broken pane's shards) take the cloud-shadow plugin at once, as WARM-CLOUD (c) did for the puff and
// the splats. Without it, one drawn the frame it is made compiles once without the plugin and again with it.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const plugins = (m: { pluginManager?: unknown }) => ((m.pluginManager as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);
const names = (m: { pluginManager?: unknown }) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {});

describe('view materials made mid-match have the cloud shadow at once', () => {
  const watched = () => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const early = new StandardMaterial('early', s);
    watchCloudShadows(s);
    return { s, early };
  };
  it('solid() (avatars, projectiles, blasts, debris)', () => {
    const { s, early } = watched();
    const m = solid(s, 'debrisMat', '#ffffff');
    expect(plugins(m)).toContain('CloudShadow');
    expect(names(m)).toEqual(names(early));
  });
  it("a broken pane's shards: at once, and the watch's own loop a task later adds nothing", async () => {
    const { s } = watched();
    const m = glassShardMaterial(s, '#9fc8e0');
    expect(plugins(m)).toContain('CloudShadow');
    await new Promise((r) => setTimeout(r, 0));
    expect(plugins(m).filter((p) => p === 'CloudShadow')).toHaveLength(1);
  });
});
