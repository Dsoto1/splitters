import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import type { Material } from '@babylonjs/core/Materials/material';
import { watchCloudShadows } from '../src/game/cloudShadows.ts';
import { modeMaterial } from '../src/game/flagVisuals.ts';
import { sandbagMaterial } from '../src/game/coverState.ts';
import { puckMaterials } from '../src/game/foamPucks.ts';
import { foamMaterial } from '../src/game/foamWall.ts';
import { iceMaterial } from '../src/game/iceBlocks.ts';
import { fortMaterial } from '../src/game/fortsClient.ts';

// WARM-CLOUD-2 (docs/QUEUE.md), batch (b), the modes' materials made mid-match (a flag or zone colour, sandbags, ice
// blocks, Fort Wars' pieces, team strips, barrier and ghost): the cloud-shadow plugin at once, with the define names a
// material made before the watch has, as WARM-CLOUD (c) did for the puff and the splats.
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const plugins = (m: Material) => ((m.pluginManager as { _plugins?: { name: string }[] } | undefined)?._plugins ?? []).map((p) => p.name);
const names = (m: Material) => Object.keys((m.pluginManager as { _defineNamesFromPlugins?: object } | undefined)?._defineNamesFromPlugins ?? {});

describe("the modes' materials made mid-match have the cloud shadow at once", () => {
  it.each([
    ['flagVisuals mat (a flag, a zone)', (s: Scene) => modeMaterial(s, '#3366ff', 0.3)],
    ['flagVisuals mat, see-through', (s: Scene) => modeMaterial(s, '#3366ff', 0.3, 0.5)],
    ['coverState sandbags', (s: Scene) => sandbagMaterial(s)],
    ['foamWall smooth', (s: Scene) => foamMaterial(s, 'smooth')],
    ['foamWall crazed', (s: Scene) => foamMaterial(s, 'crazed')],
    ['foamWall seam', (s: Scene) => foamMaterial(s, 'seam')],
    ['foamPucks', (s: Scene) => puckMaterials(s).foam],
    ['iceBlocks ice', (s: Scene) => iceMaterial(s)],
    ['fortsClient piece', (s: Scene) => fortMaterial(s, 'fort_wood_0', { diffuseColor: new Color3(0.5, 0.4, 0.3), specularColor: new Color3(0.05, 0.05, 0.05) })],
    ['fortsClient team strip', (s: Scene) => fortMaterial(s, 'fort_team_1', { diffuseColor: new Color3(1, 0, 0), emissiveColor: new Color3(0.35, 0, 0) })],
    ['fortsClient barrier', (s: Scene) => fortMaterial(s, 'fort_barrier', { alpha: 0.16, backFaceCulling: false })],
  ])('%s', (_label, make) => {
    const engine = new NullEngine();
    engines.push(engine);
    const s = new Scene(engine);
    const early = new StandardMaterial('early', s);
    watchCloudShadows(s);
    const m = make(s);
    expect(plugins(m)).toContain('CloudShadow');
    expect(names(m)).toEqual(names(early));
  });
  it('fortMaterial keeps the look it is given', () => {
    const s = new Scene(new NullEngine());
    const m = fortMaterial(s, 'fort_ghost_ok', { diffuseColor: new Color3(0.3, 1, 0.5), emissiveColor: new Color3(0.2, 1, 0.5), alpha: 0.4 });
    expect([m.name, m.alpha, m.diffuseColor.g, m.emissiveColor.r, m.backFaceCulling]).toEqual(['fort_ghost_ok', 0.4, 1, 0.2, true]);
    s.getEngine().dispose();
  });
});
