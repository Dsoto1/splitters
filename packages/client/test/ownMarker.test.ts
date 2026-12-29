/**
 * No view draws the marker over the fighter it plays or watches (close behind them, in third person or watching, it
 * filled the middle of the picture); every other view does. The real updateAvatars and setTag on a bare view.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { Mesh } from '@babylonjs/core/Meshes/mesh';
import { GameView } from '../src/game/view.ts';
import { DEFAULT_MASK, cameraMask, drawnBy, markerMask } from '../src/game/viewSeats.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

const DONE = new Error('the marker is set: the rest of the frame is not this test\'s');

/** Fighter 3 standing there, `n` views; `seen`: whom each view plays or watches. Which views draw the marker. */
function views(n: number, seen: number[], crowd = false): boolean[] {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const a: Record<string, unknown> = { slot: 3, root: new TransformNode('avatar', scene), mat: new PBRMaterial('capsule', scene), placeholder: { setEnabled: () => undefined }, specKey: '{}', wasAlive: true, vel: { x: 0, z: 0 }, last: { x: 0, y: 0, z: 0 } };
  const seats = Array.from({ length: n }, (_, index) => ({ index, camera: new FreeCamera(`seat${index}`, new Vector3(0, 2, -4), scene) }));
  const view = Object.create(GameView.prototype) as GameView;
  Object.assign(view, {
    scene, seat: seats[0], seats, seatSlots: seats.map(() => -1), avatars: new Map([[3, a]]), lyingDead: new Set(), corpses: [], nearInView: [], nearPoints: [], eyePoints: [], seatCuts: [], cutScratch: [], budget: { castersPerView: 6 }, avatarFrame: 0, mostPoses: 0, tagBatches: new Map(), fightersSeen: () => seen,
    atmosphere: { castsShadows: false, shadowless: new Set() }, retiring: { run: () => undefined }, lasting: { want: () => undefined }, statusFx: { worn: () => false, ask: () => undefined, flush: () => undefined },
    deathsToStart: () => new Set(), ziplines: [], ladders: [], smoke: [], floating: new Map(), leaderSlots: new Set(), rankUps: new Map(), poseCheckAt: Infinity,
    ...Object.fromEntries(['setAvatarWeapon', 'setAvatarPair', 'setAvatarShield', 'sharpenNear', 'buildFpArms', 'bodyArrived'].map((k) => [k, () => undefined])),
  });
  const setTag = (view as unknown as { setTag(...x: unknown[]): void }).setTag;
  Object.assign(view, { setTag(this: GameView, ...x: unknown[]) { setTag.apply(this, x); throw DONE; } });
  // (A crowd: more behind them, whom this test never gets to.)
  const poses = Array.from({ length: crowd ? 64 : 1 }, (_, i) => ({ slot: 3 + i, x: 0, y: 0, z: i, yaw: 0, pitch: 0, alive: true, grounded: true, weapon: 0, status: 0, powerups: 0 }));
  expect(() => view.updateAvatars(poses as never, -1, () => ({}) as never, false, () => '#3ad1ff')).toThrow(DONE);
  const tag = (a.tag as { node: Mesh } | undefined)?.node;
  return seats.map((s) => !!tag && (crowd || drawnBy(tag.layerMask, cameraMask(s.index, n))));
}

describe('the marker over a fighter', () => {
  it('is left out of the view that plays them in third person, or watches them', () => {
    expect(views(1, [3])).toEqual([false]);
    expect(views(1, [5])).toEqual([true]);
    expect(views(1, [-1])).toEqual([true]);
  });

  it('is drawn by every other view of a split screen', () => {
    expect(views(2, [0, 3])).toEqual([true, false]);
    expect(views(2, [3, 3])).toEqual([false, false]);
    expect(views(3, [3, 3, 7])).toEqual([false, false, true]);
    expect(views(4, [3, 1, 3, -1])).toEqual([false, true, false, true]);
  });

  it('in a crowd, one batch for all views: out only where no view needs it', () => {
    expect(views(1, [3], true)).toEqual([false]);
    expect(views(2, [3, 3], true)).toEqual([false, false]);
    expect(views(2, [3, 5], true)).toEqual([true, true]);
  });

  it("nobody's fighter: the mask it always had", () => {
    for (let n = 1; n <= 4; n++) expect(markerMask(n, 3, [0, 1, 2, -1])).toBe(DEFAULT_MASK);
  });
});
