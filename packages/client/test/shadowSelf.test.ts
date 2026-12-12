import { describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { shadowOnly, shadowOnlyEnd, wantsShadowSelf } from '../src/game/shadowSelf.ts';

function world() {
  const scene = new Scene(new NullEngine());
  const camera = new FreeCamera('cam', new Vector3(0, 1.6, -4), scene);
  camera.setTarget(new Vector3(0, 1, 0));
  const sun = new DirectionalLight('sun', new Vector3(-0.3, -1, 0.4), scene);
  const shadows = new ShadowGenerator(256, sun);
  const root = new TransformNode('avatar_0', scene);
  const body = CreateBox('body', { width: 0.5, height: 1.8, depth: 0.3 }, scene);
  body.parent = root;
  body.position.y = 0.9;
  const hat = CreateBox('hat', { size: 0.3 }, scene);
  hat.parent = body;
  hat.layerMask = 0x2;
  shadows.addShadowCaster(body, true);
  return { scene, camera, shadows, root, body, hat };
}

/** The meshes the shadow map takes to draw in a render (its renderer's active meshes, after the layer mask test). */
function drawnInShadowMap(shadows: ShadowGenerator): Set<AbstractMesh> {
  const map = shadows.getShadowMap()!;
  map.render();
  const active = (map as unknown as { _objectRenderer: { _activeMeshes: { data: AbstractMesh[]; length: number } } })._objectRenderer._activeMeshes;
  return new Set(active.data.slice(0, active.length));
}

describe('your hidden body casts its shadow (shadowSelf)', () => {
  it('shadow-only: the camera draws none of it, the shadow map draws it all', () => {
    const { scene, shadows, root, body, hat } = world();
    shadowOnly(root);
    expect(body.layerMask).toBe(0);
    expect(hat.layerMask).toBe(0);
    scene.render();
    const active = scene.getActiveMeshes();
    expect(active.data.slice(0, active.length)).not.toContain(body);
    const drawn = drawnInShadowMap(shadows);
    expect(drawn.has(body)).toBe(true);
    expect(drawn.has(hat)).toBe(true);
  });

  it('a gun put in its hands later is masked on the next frame', () => {
    const { scene, root, body } = world();
    shadowOnly(root);
    const gun = CreateBox('held_3', { size: 0.1 }, scene);
    gun.parent = body;
    expect(gun.layerMask).not.toBe(0);
    shadowOnly(root);
    expect(gun.layerMask).toBe(0);
  });

  it('seen again (third person, full body): every mesh back on its own mask, drawn by the camera', () => {
    const { scene, root, body, hat } = world();
    shadowOnly(root);
    shadowOnly(root);
    shadowOnlyEnd(root);
    expect(body.layerMask).toBe(0x0fffffff);
    expect(hat.layerMask).toBe(0x2);
    scene.render();
    const active = scene.getActiveMeshes();
    expect(active.data.slice(0, active.length)).toContain(body);
  });

  it('a mesh that was shadow-only before (a proxy) stays so', () => {
    const { scene, root, body } = world();
    const proxy = CreateBox('proxy', { size: 0.1 }, scene);
    proxy.parent = body;
    proxy.layerMask = 0;
    shadowOnly(root);
    shadowOnlyEnd(root);
    expect(proxy.layerMask).toBe(0);
  });

  it('a body put away shadow-only (into the body pool, by its character root) is drawn again by the next avatar that takes it', () => {
    // view.ts keepBody gets the character's own root, under the avatar's: a bot that took your pooled body was drawn
    // without it (only its gun, rail light and marker), its meshes still on mask 0 (2026-12-12).
    const { scene, root, body, hat } = world();
    const ch = new TransformNode('char_0', scene);
    ch.parent = root;
    body.parent = ch;
    shadowOnly(root);
    shadowOnlyEnd(ch);
    ch.parent = null;
    const bot = new TransformNode('avatar_1', scene);
    ch.parent = bot;
    shadowOnlyEnd(ch);
    expect(body.layerMask).toBe(0x0fffffff);
    expect(hat.layerMask).toBe(0x2);
    scene.render();
    const active = scene.getActiveMeshes();
    expect(active.data.slice(0, active.length)).toContain(body);
  });

  it('only when the world has shadows and the switch is on (Low: hidden as before)', () => {
    expect(wantsShadowSelf({ shadows: true, switchOn: true })).toBe(true);
    expect(wantsShadowSelf({ shadows: false, switchOn: true })).toBe(false);
    expect(wantsShadowSelf({ shadows: true, switchOn: false })).toBe(false);
  });
});
