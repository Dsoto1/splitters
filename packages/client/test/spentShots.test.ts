import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { Animation } from '@babylonjs/core/Animations/animation';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import '@babylonjs/core/Animations/animatable';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { Scene } from '@babylonjs/core/scene';
import { STREAM_VISUALS } from '@tiletrigger/shared';
import { ARSENAL_LOOKS, animateArsenalProjectile, createArsenalProjectile } from '../src/game/arsenalVisuals.ts';
import { NO_SPLAT, noMarks } from '../src/game/splatPlace.ts';
import { SPENT_KEPT, SpentShots } from '../src/game/spentShots.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});
const newScene = () => {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
};
const looks = [...ARSENAL_LOOKS].filter((l) => STREAM_VISUALS.has(l) && !['slime', 'spear', 'pulse', 'pulseWide'].includes(l));
type Shot = ReturnType<typeof createArsenalProjectile>;
const drawn = (node: Shot) =>
  node.getChildMeshes(false).map((m) => {
    node.computeWorldMatrix(true);
    for (let p = m.parent; p; p = p.parent) p.computeWorldMatrix(true);
    return { at: [...m.computeWorldMatrix(true).asArray()], on: m.isEnabled(), look: m.material?.name, seen: m.visibility };
  });
/** One shot's life: two samples in flight, the second with a heading. */
const fly = (node: Shot, look: (typeof looks)[number], way: Vector3, born: number) => {
  const pictures = [];
  for (let i = 0; i < 3; i++) {
    const moved = i ? way : Vector3.Zero();
    node.position.addInPlace(moved);
    animateArsenalProjectile(node, look, born + i * 50, moved, born);
    pictures.push(drawn(node));
  }
  return pictures;
};

describe('the bodies of ended shots (spentShots.ts)', () => {
  it('take no mark when they go out again (splatPlace.ts noMarks)', () => {
    const spent = new SpentShots();
    const node = noMarks(createArsenalProjectile(newScene(), 1, looks[0]!));
    spent.keep(looks[0]!, node);
    const again = spent.take(looks[0]!, 2)!;
    expect(again).toBe(node);
    expect((again.metadata as Record<string, unknown>)[NO_SPLAT]).toBe(true);
  });

  it('go out again as the next shot, drawn picture for picture as one just built', () => {
    for (const look of looks) {
      const [one, two] = [newScene(), newScene()];
      const spent = new SpentShots();
      const first = createArsenalProjectile(one, 1, look);
      fly(first, look, new Vector3(3, -1, 2), 1000);
      expect(spent.keep(look, first), look).toBe(true);
      expect(first.isEnabled(), look).toBe(false);
      const meshes = one.meshes.length;
      const again = spent.take(look, 2)!;
      expect(again, look).toBe(first);
      expect(again.name).toBe('proj_2');
      again.position.set(7, 1, 7);
      const fresh = createArsenalProjectile(two, 2, look);
      fresh.position.set(7, 1, 7);
      expect(fly(again, look, new Vector3(-1, 0.5, 4), 5000), look).toEqual(fly(fresh, look, new Vector3(-1, 0.5, 4), 5000));
      expect(one.meshes.length, look).toBe(meshes);
    }
  });

  it("the Swarm Launcher's and the Bamboo Rockets' never come back as each other's: one look to the match, two bodies", () => {
    const scene = newScene();
    const launcher = (id: number) => Object.assign(createArsenalProjectile(scene, id, 'swarm', true), { metadata: { launched: true } });
    const flames = (n: Shot | null) => n?.getChildMeshes().filter((m) => m.name.startsWith('swarmFlame_')).length;
    // A bamboo rocket ends, then the launcher fires.
    const spent = new SpentShots();
    const bamboo = createArsenalProjectile(scene, 1, 'swarm');
    expect(flames(bamboo)).toBeGreaterThan(0);
    expect(spent.keep('swarm', bamboo)).toBe(true);
    expect(spent.take('swarm', 2, true)).toBeNull();
    // And the reverse, with a bamboo rocket on its own shelf beside it.
    const rocket = launcher(3);
    expect(flames(rocket)).toBe(0);
    expect(spent.keep('swarm', rocket)).toBe(true);
    expect(spent.take('swarm', 4, false)).toBe(bamboo);
    expect(spent.take('swarm', 5, false)).toBeNull();
    const again = spent.take('swarm', 6, true)!;
    expect(again).toBe(rocket);
    expect((again.metadata as { launched?: boolean }).launched).toBe(true);
    // Each shelf has the whole limit.
    for (let k = 0; k < SPENT_KEPT; k++) expect(spent.keep('swarm', launcher(100 + k))).toBe(true);
    expect(spent.keep('swarm', launcher(200))).toBe(false);
    expect(spent.keep('swarm', createArsenalProjectile(scene, 201, 'swarm'))).toBe(true);
  });

  it('are kept up to a limit for each look, and never two shots in one body', () => {
    const scene = newScene();
    const spent = new SpentShots();
    const shots = Array.from({ length: SPENT_KEPT + 3 }, (_, i) => createArsenalProjectile(scene, i, 'nail'));
    expect(shots.filter((s) => spent.keep('nail', s)).length).toBe(SPENT_KEPT);
    const out = Array.from({ length: SPENT_KEPT + 3 }, (_, i) => spent.take('nail', 100 + i));
    expect(new Set(out.filter(Boolean)).size).toBe(SPENT_KEPT);
    expect(out.filter((s) => !s).length).toBe(3);
    expect(spent.take('stinger', 1)).toBeNull();
  });

  it('are not kept of what is thrown, sticks or changes, nor once gone', () => {
    const scene = newScene();
    const spent = new SpentShots();
    for (const look of ['spear', 'slime', 'sticky', 'molotov', 'mine', 'rewind', 'inverter'] as const) expect(spent.keep(look, createArsenalProjectile(scene, 1, 'nail')), look).toBe(false);
    const nail = createArsenalProjectile(scene, 1, 'nail');
    spent.keep('nail', nail);
    nail.dispose();
    expect(spent.take('nail', 2)).toBeNull();
  });

  it('keep a sheep whole: its walk rests while it is kept, and starts again from its first step', () => {
    const scene = newScene();
    const spent = new SpentShots();
    const sheep = createArsenalProjectile(scene, 1, 'sheep');
    const model = new TransformNode('thrown_1', scene);
    model.parent = sheep;
    const walk = new Animation('walk', 'position.y', 30, Animation.ANIMATIONTYPE_FLOAT);
    walk.setKeys([{ frame: 0, value: 0.25 }, { frame: 30, value: 1.25 }]);
    const clip = new AnimationGroup('walk', scene);
    clip.addTargetedAnimation(walk, model);
    model.metadata = { clips: [clip] };
    animateArsenalProjectile(sheep, 'sheep', 0, new Vector3(1, 0, 0), 0);
    expect(clip.isPlaying).toBe(true);
    clip.goToFrame(20);
    expect(model.position.y).toBeGreaterThan(0.5);
    expect(spent.keep('sheep', sheep)).toBe(true);
    expect(clip.isPlaying).toBe(false);
    expect(scene.animatables.length).toBe(0);
    expect(spent.take('sheep', 2)).toBe(sheep);
    expect(model.position.y).toBeCloseTo(0.25);
    expect(clip.isPlaying).toBe(false);
    animateArsenalProjectile(sheep, 'sheep', 0, new Vector3(1, 0, 0), 0);
    expect(clip.isPlaying).toBe(true);
  });

  it('a sheep that stopped walks on in the same playback, from the step it stood in', () => {
    const scene = newScene();
    const sheep = createArsenalProjectile(scene, 1, 'sheep');
    const model = new TransformNode('thrown_1', scene);
    model.parent = sheep;
    const walk = new Animation('walk', 'position.y', 30, Animation.ANIMATIONTYPE_FLOAT);
    walk.setKeys([{ frame: 0, value: 0 }, { frame: 30, value: 1 }]);
    const clip = new AnimationGroup('walk', scene);
    clip.addTargetedAnimation(walk, model);
    model.metadata = { clips: [clip] };
    const go = (x: number) => animateArsenalProjectile(sheep, 'sheep', 0, new Vector3(x, 0, 0), 0);
    go(1);
    const playback = clip.animatables[0];
    expect(playback).toBeDefined();
    for (let i = 0; i < 5; i++) {
      go(0);
      expect(clip.isPlaying).toBe(false);
      go(1);
      expect(clip.isPlaying).toBe(true);
      expect(clip.animatables[0]).toBe(playback);
    }
    expect(scene.animatables.length).toBe(1);
  });

  it("are where the view gets its shots, and where it puts the ended ones", () => {
    const view = readFileSync(new URL('../src/game/view.ts', import.meta.url), 'utf8');
    expect(view).toContain('this.spentShots.take(visual, id, launched) ?? this.createProjectile(id, visual, launched)');
    expect(view).toMatch(/if \(!this\.spentShots\.keep\([^\n]+p\.node\)\) p\.node\.dispose\(\);/);
  });
});
