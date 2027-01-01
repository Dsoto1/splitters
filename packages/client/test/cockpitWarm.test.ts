// COCKPIT-WARM: the first vehicle you got into made its cockpit and built its surfaces' shader in a frame of play.
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { MountDef } from '@tiletrigger/shared';
import { CockpitInterior } from '../src/game/cockpitInterior.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const setUp = () => {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const stage = new TransformNode('stage', scene);
  const mount = new TransformNode('mount_1', scene);
  const body = new TransformNode('mount_1_gun', scene);
  body.parent = mount;
  return { scene, stage, mount, body, cockpit: new CockpitInterior(scene) };
};
const buggy = { id: 'troop_buggy' } as MountDef;

describe('a cockpit behind the loading screen', () => {
  it('is made and drawn there, for the vehicles on the map that have one, and the first ride makes nothing', () => {
    const { scene, stage, mount, body, cockpit } = setUp();
    const end = cockpit.warmDraw(['troop_buggy', 'troop_buggy', 'mg_nest'], stage);
    const made = stage.getChildMeshes();
    expect(made.length).toBeGreaterThan(3);
    expect(made.every((m) => m.isEnabled())).toBe(true);
    expect(stage.getChildTransformNodes(true).length).toBe(1);
    for (const m of made) m.alwaysSelectAsActiveMesh = true; // (as the warm-up sets on all of its stage)
    end();
    stage.dispose();
    expect(made.some((m) => m.isDisposed() || m.isEnabled() || m.alwaysSelectAsActiveMesh)).toBe(false);
    const [meshes, materials] = [scene.meshes.length, scene.materials.length];
    cockpit.update(1, mount, buggy);
    expect([scene.meshes.length, scene.materials.length]).toEqual([meshes, materials]);
    expect(cockpit.isShown()).toBe(true);
    expect(body.getChildMeshes().length).toBe(made.length);
  });

  it('makes nothing on a map without such a vehicle', () => {
    const { scene, stage, cockpit } = setUp();
    cockpit.warmDraw(['mg_nest'], stage)();
    expect([scene.meshes.length, scene.materials.length]).toEqual([0, 0]);
  });

  it('somebody gets in before it is over: they keep theirs', () => {
    const { stage, mount, body, cockpit } = setUp();
    const end = cockpit.warmDraw(['troop_buggy'], stage);
    cockpit.update(1, mount, buggy);
    end();
    stage.dispose();
    expect(cockpit.isShown()).toBe(true);
    expect(body.getChildMeshes().length).toBeGreaterThan(3);
    // Riding already as the warm-up begins (a rejoin): it isn't taken away.
    const again = new TransformNode('stage2', stage.getScene());
    cockpit.warmDraw(['troop_buggy'], again)();
    expect([cockpit.isShown(), again.getChildMeshes().length]).toEqual([true, 0]);
  });
});
