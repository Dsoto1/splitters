/**
 * The markers over the players' heads stay out of the water's depth map (MARKERS-IN-WATER): they are drawn over the
 * picture, nothing the water should foam round, and each cost a draw there. Everything else near the water stays in.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import type { DepthRenderer } from '@babylonjs/core/Rendering/depthRenderer';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { MapEntity, WaterEntity } from '@tiletrigger/shared';
import { WaterVisuals } from '../src/game/waterVisuals.ts';
import { GameView } from '../src/game/view.ts';
import { markWholeSceneDepth } from '../src/game/sceneDepth.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function pool() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const eye = new FreeCamera('camera', new Vector3(-10, 3, -6), scene);
  eye.setTarget(new Vector3(0, 0, 15));
  scene.activeCamera = eye;
  const water = new WaterVisuals(scene, 'high');
  water.surface('basin', { id: 'basin', kind: 'water', position: [0, -2, 15], size: [40, 2.5, 30], liquid: 'water' } as unknown as WaterEntity & MapEntity, '#2e5a66');
  const depth = Object.values((scene as unknown as { _depthRenderer: Record<string, DepthRenderer> })._depthRenderer)[0]!;
  // As the game view makes them: a player's own disc, a crowd's one disc for all of a colour, a leader's star.
  const view = Object.assign(Object.create(GameView.prototype), { scene, tagBatches: new Map() }) as {
    tagDisc(name: string, color: string): Mesh;
    tagBatch(color: string, ins: null): { mesh: Mesh };
    createCrown(root: TransformNode): Mesh;
  };
  const markers = [view.tagDisc('avatar_1_tag', '#3a8fe0'), view.tagBatch('#3a8fe0', null).mesh, view.createCrown(new TransformNode('avatar_1', scene))];
  const wader = CreateBox('wader', { size: 1 }, scene);
  // A thing of the map that is only called like a marker, and one that casts no shadow, as pickups may.
  const post = CreateBox('tag_post', { size: 1 }, scene);
  const crate = CreateBox('crate', { size: 1 }, scene);
  crate.metadata = { castsNoShadow: true };
  const things: AbstractMesh[] = [...markers, wader, post, crate];
  for (const m of things) {
    m.unfreezeWorldMatrix();
    m.position.set(0, 0.5, 15);
    m.computeWorldMatrix(true);
  }
  const list = depth.getDepthMap().getCustomRenderList!;
  return { depth, markers, drawn: () => list(0, things, things.length)?.map((m) => m.name) };
}

describe("the water's depth map", () => {
  it('leaves the markers over heads out, and nothing else that stands in the water', () => {
    expect(pool().drawn()).toEqual(['wader', 'tag_post', 'crate']);
  });

  it('is left whole where the height fog reads it too', () => {
    const p = pool();
    markWholeSceneDepth(p.depth);
    expect(p.drawn()).toBeUndefined();
  });

  it("a crowd's marker still casts no shadow", () => {
    expect((pool().markers[1]!.metadata as { castsNoShadow?: boolean }).castsNoShadow).toBe(true);
  });
});
