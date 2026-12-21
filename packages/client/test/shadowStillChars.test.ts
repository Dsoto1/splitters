import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { clearNeverStill, markNeverStill, stillable } from '../src/game/shadowCache.ts';

/**
 * R03-DRAW item 2 (docs/perf/2026-12-21-r03-draw-shadow-copy.md): every frame that drew every static caster again on
 * St. Jasper's came from a movable caster joining the static shadow cache after 60 still frames, or leaving it when it
 * moved: your own head's shadow stand-in, and a character's rigid parts (head, held gun, gear). Each join or leave redraws
 * all three cascades. A character's parts move whenever it does: they are never cached, a node marked `neverStill`
 * (a character's root, the head's stand-in) keeps itself and everything under it out.
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function scene(): Scene {
  const engine = new NullEngine();
  engines.push(engine);
  return new Scene(engine);
}

describe("characters' parts and the static shadow cache", () => {
  it('a rigid mesh anywhere under a character is never a still caster', () => {
    const s = scene();
    const root = new TransformNode('char_3', s);
    root.metadata = { neverStill: true };
    const joint = new TransformNode('hand_r', s);
    joint.parent = root;
    const gun = CreateBox('gun', { size: 0.3 }, s);
    gun.parent = joint;
    const helmet = CreateBox('helmet', { size: 0.3 }, s);
    helmet.parent = root;
    expect(stillable(gun)).toBe(false);
    expect(stillable(helmet)).toBe(false);
  });

  it("your own head's shadow stand-in is never a still caster", () => {
    const s = scene();
    const ball = CreateSphere('char_0_fpHead', { diameter: 1 }, s);
    ball.metadata = { neverStill: true };
    expect(stillable(ball)).toBe(false);
  });

  it('a door or a parked vehicle part, unmarked, still is (one join a stop is what the cache is for)', () => {
    const s = scene();
    const hinge = new TransformNode('door_hinge', s);
    const plank = CreateBox('plank', { size: 1 }, s);
    plank.parent = hinge;
    const wheel = CreateBox('mount_1_wheel', { size: 0.6 }, s);
    expect(stillable(plank)).toBe(true);
    expect(stillable(wheel)).toBe(true);
  });
  it("a corpse's parts may cache again once it lies still; the mark is back for the next body", () => {
    const s = scene();
    const root = markNeverStill(new TransformNode('avatar_5', s));
    const hat = CreateBox('hat', { size: 0.3 }, s);
    hat.parent = root;
    expect(stillable(hat)).toBe(false);
    clearNeverStill(root);
    expect(stillable(hat)).toBe(true);
    markNeverStill(root);
    expect(stillable(hat)).toBe(false);
  });
});
