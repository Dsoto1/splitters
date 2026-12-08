import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { selectLiveCandidates } from '../src/game/meshSelection.ts';
import { parkSource } from '../src/content/parked.ts';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import '@babylonjs/core/Meshes/instancedMesh';

describe('active-mesh candidates', () => {
  it('are the switched-on meshes, less frozen ones no camera draws', () => {
    const scene = new Scene(new NullEngine());
    const on = new Mesh('on', scene);
    const off = new Mesh('off', scene);
    off.setEnabled(false);
    const parent = new TransformNode('parent', scene);
    const underOff = new Mesh('underOff', scene);
    underOff.parent = parent;
    parent.setEnabled(false);
    const proxy = new Mesh('proxy', scene);
    proxy.layerMask = 0;
    proxy.freezeWorldMatrix();
    const moving = new Mesh('movingHidden', scene);
    moving.layerMask = 0;
    selectLiveCandidates(scene);
    const names = () => {
      const c = scene.getActiveMeshCandidates();
      return c.data.slice(0, c.length).map((m) => m.name);
    };
    expect(names()).toEqual(['on', 'movingHidden']);
    // Worked out once a frame: a change shows on the next frame.
    off.setEnabled(true);
    parent.setEnabled(true);
    (scene as unknown as { _frameId: number })._frameId++;
    expect(names()).toEqual(['on', 'off', 'underOff', 'movingHidden']);
    scene.dispose();
  });

  it('leave parked instance sources out, and their instances still draw them', () => {
    const scene = new Scene(new NullEngine());
    const camera = new FreeCamera('cam', new Vector3(0, 0, -10), scene);
    camera.setTarget(Vector3.Zero());
    const source = CreateBox('static_kit/wall', { size: 1 }, scene);
    source.position.y = -10000;
    source.freezeWorldMatrix();
    parkSource(source);
    const copy = source.createInstance('wall_copy');
    copy.position.set(0, 0, 0);
    const plain = CreateBox('plain', { size: 1 }, scene);
    plain.position.x = 2;
    selectLiveCandidates(scene, true);
    const c = scene.getActiveMeshCandidates();
    expect(c.data.slice(0, c.length).map((m) => m.name)).toEqual(['wall_copy', 'plain']);
    scene.render();
    const active = scene.getActiveMeshes();
    expect(active.data.slice(0, active.length).map((m) => m.name)).toEqual(['wall_copy', 'plain']);
    // The instance activated its parked source, which draws it (as when the source was a candidate out of view).
    expect((source as unknown as { _internalAbstractMeshDataInfo: { _onlyForInstances: boolean } })._internalAbstractMeshDataInfo._onlyForInstances).toBe(true);
    // Without the switch, the source is a candidate (and found out of view).
    const scene2 = new Scene(new NullEngine());
    const parked = new Mesh('parked', scene2);
    parkSource(parked);
    selectLiveCandidates(scene2, false);
    expect(scene2.getActiveMeshCandidates().length).toBe(1);
    scene.dispose();
    scene2.dispose();
  });
});
