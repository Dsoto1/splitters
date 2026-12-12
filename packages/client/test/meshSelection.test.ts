import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { freezeStaticMaterials, neverChangesMaterial, selectLiveCandidates } from '../src/game/meshSelection.ts';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Skeleton } from '@babylonjs/core/Bones/skeleton';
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

describe('materials frozen', () => {
  it('are the level, props, trees, foliage, paths and merged backdrop; not skinned, the sky, characters, guns, glass or fixtures', () => {
    const scene = new Scene(new NullEngine());
    const mesh = (name: string, frozen = false, under?: string) => {
      const m = new Mesh(name, scene);
      if (under) m.parent = new TransformNode(under, scene);
      if (frozen) m.freezeWorldMatrix();
      return m;
    };
    for (const n of ['env_broadleaf.oak.summer_l0_p1_0:0', 'env_tpl_env.oak.glb_0_0', 'envshadow_broadleaf.oak.summer_l1_p0_0:0', 'foliage_env.grass.clump_0_x', 'path_osm_3_0', 'backdrop_merged_0_kit_stone_0:0', 'backdrop_fade_3_kit/wall.glb_l1_p0', 'backdrop_batch_near_2_kit/seat.glb_p0']) expect(neverChangesMaterial(mesh(n)), n).toBe(true);
    expect(neverChangesMaterial(mesh('map_merged_1_0:0', true))).toBe(true);
    expect(neverChangesMaterial(mesh('lod0', true, 'static_guns/ak.glb'))).toBe(true);
    // The level's and props' own rule is unchanged: only with a frozen world matrix.
    expect(neverChangesMaterial(mesh('map_merged_1_0:0'))).toBe(false);
    for (const n of ['backdrop_sky', 'backdrop_ground', 'cloud_layer', 'meshy_dale', 'held_3_static_guns/ak.glb_0', 'glass_panes_2', 'sc_fixtures_scmat_1', 'pickupBatch_0_pickupShape_1']) expect(neverChangesMaterial(mesh(n, true)), n).toBe(false);
    const sky = mesh('backdrop_merged_sky');
    sky.infiniteDistance = true;
    expect(neverChangesMaterial(sky)).toBe(false);
    const skinned = mesh('env_flag');
    skinned.skeleton = new Skeleton('s', 's', scene);
    expect(neverChangesMaterial(skinned)).toBe(false);
    scene.dispose();
  });

  it('a tree material freezes once its meshes have settled, stays live while a character shares it, and thaws for a new batch', async () => {
    const scene = new Scene(new NullEngine());
    const stop = freezeStaticMaterials(scene, neverChangesMaterial);
    const leaf = new StandardMaterial('env_leaf', scene);
    const shared = new StandardMaterial('shared', scene);
    const a = new Mesh('env_oak_l0_p1_0:0', scene);
    a.material = leaf;
    const b = new Mesh('foliage_grass_0', scene);
    b.material = shared;
    const body = new Mesh('meshy_dale', scene);
    body.material = shared;
    const frames = (n: number) => {
      for (let i = 0; i < n; i++) {
        (scene as unknown as { _frameId: number })._frameId++;
        scene.onAfterRenderObservable.notifyObservers(null as never);
      }
    };
    // (Babylon tells of a new mesh a moment after it is made.)
    const told = () => new Promise((r) => setTimeout(r, 20));
    await told();
    frames(60);
    expect(leaf.isFrozen).toBe(false);
    frames(180);
    expect(leaf.isFrozen).toBe(true);
    expect(shared.isFrozen).toBe(false);
    // A new batch of the same trees (made as the camera walks): the material is worked out for it, then frozen again.
    const c = new Mesh('env_oak_l1_p1_1:0', scene);
    c.material = leaf;
    await told();
    expect(leaf.isFrozen).toBe(false);
    frames(240);
    expect(leaf.isFrozen).toBe(true);
    stop();
    expect(leaf.isFrozen).toBe(false);
    scene.dispose();
  });
});
