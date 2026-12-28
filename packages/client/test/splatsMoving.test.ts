/**
 * Splats stay off what moves or is carried (fix batch 2026-12-08; docs/LOOK.md, "Splats"): a splat is laid in the
 * world and stays where it landed, so one on a held gun, the first-person head's shadow ball or a spinning pickup hung
 * in the air once that moved on. Those nodes are marked (`keepSplatsOff`) and everything under them is passed over.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { NO_SPLAT, keepSplatsOff, receives, underNoSplat, type ReceiverInfo } from '../src/game/splatPlace.ts';
import { Splats } from '../src/game/splatDecals.ts';
import { GameView } from '../src/game/view.ts';
import { AmmoBoxState } from '../src/game/ammoBoxState.ts';
import { SpentShots } from '../src/game/spentShots.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 5, -10), s);
  return s;
}

describe('splats stay off what moves or is carried', () => {
  it('a marked node keeps its other metadata, and everything under it is passed over', () => {
    const root = { metadata: { smallCaster: true } as unknown, parent: null };
    expect(keepSplatsOff(root)).toBe(root);
    expect(root.metadata).toEqual({ smallCaster: true, [NO_SPLAT]: true });
    const hand = { metadata: null, parent: root };
    const gun = { metadata: { weapon: 'smg' }, parent: hand };
    expect(underNoSplat(gun)).toBe(true);
    expect(underNoSplat({ metadata: null, parent: { metadata: null, parent: null } })).toBe(false);
    // The pickups' thin-instance batch is one too.
    expect(underNoSplat({ metadata: { pickupBatch: true }, parent: null })).toBe(true);
  });

  it('receives says no for a marked mesh or a pickup batch', () => {
    const base: ReceiverInfo = { name: 'map_merged_512_0', enabled: true, visible: true, drawn: true, skinned: false, alpha: 1, renderingGroupId: 0, outside: false, metadata: null };
    expect(receives(base)).toBe(true);
    expect(receives({ ...base, metadata: { [NO_SPLAT]: true } })).toBe(false);
    expect(receives({ ...base, metadata: { pickupBatch: true, smallCaster: true } })).toBe(false);
  });

  it('in a scene: the floor takes it, a held gun, a pickup and the head ball over the same spot do not', () => {
    const s = scene();
    const floor = CreateBox('map_floor', { width: 8, height: 0.2, depth: 8 }, s);
    floor.position.y = -0.1;
    floor.material = new StandardMaterial('floorMat', s);
    const splats = new Splats(s, () => null);
    // Alone over the spot (no floor): a gun held in a body's hand, a pickup's model on its node, the head's shadow ball.
    floor.setEnabled(false);
    const body = keepSplatsOff(new TransformNode('avatar_3', s));
    const hand = new TransformNode('hand', s);
    hand.parent = body;
    const gun = CreateBox('gun', { width: 0.6, height: 0.2, depth: 0.2 }, s);
    gun.parent = hand;
    gun.material = new StandardMaterial('gunMat', s);
    const pickup = keepSplatsOff(new TransformNode('pickup_1', s));
    const model = CreateBox('pickup_1_gun', { size: 0.5 }, s);
    model.parent = pickup;
    model.material = new StandardMaterial('pickupMat', s);
    const ball = CreateSphere('fpHead', { diameter: 0.3 }, s);
    const ballMat = new StandardMaterial('fpHeadMat', s);
    ballMat.disableColorWrite = true;
    ball.material = ballMat;
    // (And an unmarked box like the gun, off for now.)
    const loose = CreateBox('loose', { width: 0.6, height: 0.2, depth: 0.2 }, s);
    loose.material = new StandardMaterial('looseMat', s);
    loose.setEnabled(false);
    for (const m of [gun, model, ball, loose]) m.computeWorldMatrix(true);
    expect(splats.land('blood', { x: 0, y: 0.05, z: 0 }, { x: 0, y: 1, z: 0 }, 1, { wall: false })).toBe(0);
    // Unmarked, the same gun does take one (the test sees what it means to).
    loose.setEnabled(true);
    expect(splats.land('blood', { x: 0, y: 0.1, z: 0 }, { x: 0, y: 1, z: 0 }, 1, { wall: false })).toBeGreaterThan(0);
    loose.dispose();
    // The floor under them all takes it, and only the floor's triangles are in it.
    floor.setEnabled(true);
    floor.computeWorldMatrix(true);
    const before = splats.stats.meshes;
    expect(splats.land('blood', { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 1, { wall: false })).toBeGreaterThan(0);
    expect(splats.stats.meshes - before).toBe(1);
    splats.dispose();
  });

  it('nor do a round of any kind, a chunk thrown about, a plain blast\'s ball, or a singularity', () => {
    const s = scene();
    const view = GameView.prototype as unknown as { plainBlast(): unknown; debrisChunk(c: string, size: number): unknown; updateProjectiles(at: Map<number, unknown>): void };
    const self = Object.assign(Object.create(GameView.prototype) as object, { scene: s, plainBall: null, debrisBatch: null, projectiles: new Map(), spentShots: new SpentShots() });
    const ball = (view.plainBlast.call(self) as import('@babylonjs/core/Meshes/mesh').Mesh).clone('boom');
    view.debrisChunk.call(self, '#ff0000', 0.2);
    expect(underNoSplat(ball)).toBe(true);
    expect(underNoSplat(s.getMeshByName('debris'))).toBe(true);
    // (A round's shapes and its model hang from the node its maker gives: each maker's is marked where it is taken.)
    const node = new TransformNode('proj_7', s);
    Object.assign(self, { createProjectile: () => node });
    try {
      view.updateProjectiles.call(self, new Map([[7, [0, 1, 0, 0, 0, 0, 1]]]));
    } catch {
      // (The rest of the frame wants a whole view; the round is made and marked first.)
    }
    expect(underNoSplat(node)).toBe(true);
    // An ammo box: gone once it is emptied.
    const boxes = new AmmoBoxState(s, { createBox: () => ({}), commit: () => {} } as never, { instantiate: () => new Promise(() => {}) } as never);
    boxes.apply([[4, 0, 0, 0, 0, 0, 3, 1]]);
    expect(underNoSplat(s.getTransformNodeByName('ammobox_4'))).toBe(true);
    // The singularity's ball, over a floor: the floor alone takes the scorch.
    const floor = CreateBox('map_floor', { width: 8, height: 0.2, depth: 8 }, s);
    floor.position.y = -0.1;
    const zone = new TransformNode('zone_singularity', s);
    const core = CreateSphere('singularity', { diameter: 1.2 }, s);
    core.parent = zone;
    for (const m of [floor, core]) {
      m.material = new StandardMaterial(`${m.name}Mat`, s);
      m.computeWorldMatrix(true);
    }
    const splats = new Splats(s, () => null);
    const before = splats.stats.meshes;
    expect(splats.land('scorch', { x: 0, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, 2, { wall: false })).toBeGreaterThan(0);
    expect(splats.stats.meshes - before).toBe(1);
    splats.dispose();
  });
});
