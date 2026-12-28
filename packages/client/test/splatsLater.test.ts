/**
 * A kill's pool is built in a later frame when this one's splat time is spent (owner's St. Jasper's recording,
 * 2026-12-08: a burst of kills round the camera built every pool in one frame, 40-50 ms of effects a frame). It is
 * never skipped: one or more waiting pools are built each frame, oldest first, and a long queue builds its oldest at once.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { SPLATS_WAITING_MAX, Splats } from '../src/game/splatDecals.ts';
import { SplatBudget } from '../src/game/splatPlace.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function setup(): { splats: Splats; spend: (ms: number) => void } {
  const engine = new NullEngine();
  engines.push(engine);
  const s = new Scene(engine);
  new FreeCamera('cam', new Vector3(0, 5, -10), s);
  const floor = CreateBox('map_floor', { width: 40, height: 0.2, depth: 40 }, s);
  floor.position.y = -0.1;
  floor.material = new StandardMaterial('floorMat', s);
  floor.computeWorldMatrix(true);
  const splats = new Splats(s, () => null);
  const budget = (splats as unknown as { budget: SplatBudget }).budget;
  return { splats, spend: (ms) => budget.spent(ms, false) };
}

const UP = { x: 0, y: 1, z: 0 };

describe('a kill\'s pool in a later frame', () => {
  it('the frame\'s splat time has room until spent', () => {
    const b = new SplatBudget({ perSecond: 8, burst: 3, frameMs: 1.5, reach: 30 });
    b.frame(1);
    expect(b.room()).toBe(true);
    b.spent(2, false);
    expect(b.room()).toBe(false);
    b.frame(0.04);
    expect(b.room()).toBe(true);
  });

  it('is built at once while the frame has room, and waits once it is spent', () => {
    const { splats, spend } = setup();
    expect(splats.land('blood', { x: 0, y: 0, z: 0 }, UP, 1, { wall: false, later: true })).toBeGreaterThan(0);
    spend(5);
    expect(splats.land('blood', { x: 3, y: 0, z: 0 }, UP, 1, { wall: false, later: true })).toBe(0);
    expect(splats.land('blood', { x: 6, y: 0, z: 0 }, UP, 1, { wall: false, later: true })).toBe(0);
    expect(splats.waitingCount).toBe(2);
    expect(splats.count).toBe(1);
    // A pool not marked `later` (and a hazard's pinned patch) is still built now.
    expect(splats.land('blood', { x: 9, y: 0, z: 0 }, UP, 1, { wall: false })).toBeGreaterThan(0);
    // The next frames build what waited (at least one a frame), none dropped.
    for (let f = 0; f < 3; f++) splats.update();
    expect(splats.waitingCount).toBe(0);
    expect(splats.count).toBe(4);
    expect(splats.stats.waited).toBe(2);
    splats.dispose();
  });

  it('nothing waits long: six blasts in one picture all lie four pictures on, though each picture has time for none', () => {
    const { splats, spend } = setup();
    const budget = (splats as unknown as { budget: SplatBudget }).budget;
    // (A slow machine: the time is gone before the first.)
    budget.room = () => false;
    spend(5);
    for (let i = 0; i < 6; i++) splats.land('scorch', { x: -10 + i * 4, y: 0, z: 0 }, UP, 3, { wall: false, later: true });
    expect(splats.count).toBe(0);
    const laid: number[] = [];
    for (let f = 0; f < 4; f++) laid.push((splats.update(), splats.count));
    expect(laid).toEqual([2, 4, 5, 6]);
    splats.dispose();
  });

  it('a long queue builds its oldest at once, and a new round drops what waits', () => {
    const { splats, spend } = setup();
    spend(5);
    for (let i = 0; i <= SPLATS_WAITING_MAX; i++) splats.land('blood', { x: -15 + i, y: 0, z: 0 }, UP, 0.5, { wall: false, later: true });
    expect(splats.waitingCount).toBe(SPLATS_WAITING_MAX);
    expect(splats.count).toBe(1);
    splats.clear();
    expect(splats.waitingCount).toBe(0);
    splats.dispose();
  });
});
