import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Material } from '@babylonjs/core/Materials/material';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';
import { arsenalMaterial } from '../src/game/arsenalVisuals.ts';
import { opticBodyMaterial } from '../src/game/opticHousing.ts';
import { pickupMaterial } from '../src/game/pickupVisuals.ts';
import { shieldInsideMaterial } from '../src/game/shieldView.ts';

// WARM-CLOUD-2 (docs/QUEUE.md), batch (a), the weapons' materials made mid-match (a throwable's look, a sight's housing,
// a dropped pickup's colour, a shield's inside): the cloud-shadow plugin at once, with the define names a material made
// before the watch has, as WARM-CLOUD (c) did for the puff and the splats.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const plugins = (m: Material) => ((m.pluginManager as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);
const names = (m: Material) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {});

function watched() {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  const std = new StandardMaterial('earlyStd', s);
  const pbr = new PBRMaterial('earlyPbr', s);
  watchCloudShadows(s);
  return { s, std, pbr };
}

describe("the weapons' materials made mid-match have the cloud shadow at once", () => {
  it.each([
    ['arsenalVisuals mat (a throwable look)', (s: Scene) => arsenalMaterial(s, '#556b2f', 0.4)],
    ['arsenalVisuals mat, see-through', (s: Scene) => arsenalMaterial(s, '#b0b0b0', 0, 0.5)],
    ['opticHousing bodyMaterial', (s: Scene) => opticBodyMaterial(s)],
    ['pickupVisuals mat', (s: Scene) => pickupMaterial(s, '#ffcc00', 0.6)],
    ['shieldView insideMaterial (flat)', (s: Scene) => shieldInsideMaterial(null, 'inside', new Color3(0.2, 0.2, 0.2), s)],
  ])('%s', (_label, make) => {
    const { s, std } = watched();
    const m = make(s);
    expect(plugins(m)).toContain('CloudShadow');
    expect(names(m)).toEqual(names(std));
  });
  it('shieldView insideMaterial (PBR, as the shield)', () => {
    const { s, pbr } = watched();
    const source = new PBRMaterial('shield', s);
    const m = shieldInsideMaterial(source, 'inside', new Color3(0.2, 0.2, 0.2), s);
    expect(plugins(m)).toContain('CloudShadow');
    expect(names(m)).toEqual(names(pbr));
  });
});
