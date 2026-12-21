import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Viewport } from '@babylonjs/core/Maths/math.viewport';
import { DEFAULT_MASK, EyesMoved, MAX_SEATS, cameraMask, drawnBy, hideMask, nearestDist, nearestEye, nearestFlat2, ownMask, projectInView, seatBoxes, seatCountFor, sharedShadowBox } from '../src/game/viewSeats.ts';
import { viewFov, viewRects, viewZoom } from '../src/game/viewsProbe.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

describe('seats (split screen)', () => {
  it('gives 1 to 4 seats for any request', () => {
    expect([0, 1, 2, 3, 4, 5, 2.9, -3, Number.NaN].map(seatCountFor)).toEqual([1, 1, 2, 3, 4, 4, 2, 1, 1]);
  });

  it('one seat: the camera keeps the default mask (nothing changes)', () => {
    expect(cameraMask(0, 1)).toBe(DEFAULT_MASK);
  });

  it('a seat\'s own things are drawn by its own camera only', () => {
    for (let n = 2; n <= MAX_SEATS; n++) {
      for (let own = 0; own < n; own++) {
        for (let cam = 0; cam < n; cam++) expect(drawnBy(ownMask(own), cameraMask(cam, n)), `${n} seats: seat ${own}'s gun in seat ${cam}'s view`).toBe(own === cam);
      }
    }
  });

  it('a seat\'s character is drawn by every camera but its own', () => {
    for (let n = 2; n <= MAX_SEATS; n++) {
      for (let who = 0; who < n; who++) {
        for (let cam = 0; cam < n; cam++) expect(drawnBy(hideMask(who), cameraMask(cam, n)), `${n} seats: seat ${who}'s body in seat ${cam}'s view`).toBe(who !== cam);
      }
    }
  });

  it('the world (default mask) is drawn by every seat\'s camera, and a shadow-only mesh (mask 0) by none', () => {
    for (let n = 1; n <= MAX_SEATS; n++) {
      for (let cam = 0; cam < n; cam++) {
        expect(drawnBy(DEFAULT_MASK, cameraMask(cam, n))).toBe(true);
        expect(drawnBy(0, cameraMask(cam, n))).toBe(false);
      }
    }
  });

  it('another camera with the default mask (a photo camera) draws every character and no seat\'s gun', () => {
    for (let i = 0; i < MAX_SEATS; i++) {
      expect(drawnBy(hideMask(i), DEFAULT_MASK)).toBe(true);
      expect(drawnBy(ownMask(i), DEFAULT_MASK)).toBe(false);
    }
  });

  it('every seat has its own bits', () => {
    const bits = [0, 1, 2, 3].flatMap((i) => [ownMask(i), hideMask(i)]);
    expect(new Set(bits).size).toBe(8);
    for (const b of bits) expect(b).not.toBe(0);
  });

  it('lays two seats top and bottom and three or four in quarters', () => {
    expect(seatBoxes(1)).toEqual([{ x: 0, y: 0, w: 1, h: 1 }]);
    expect(seatBoxes(2)).toEqual([{ x: 0, y: 0, w: 1, h: 0.5 }, { x: 0, y: 0.5, w: 1, h: 0.5 }]);
    expect(seatBoxes(3)).toEqual([{ x: 0, y: 0, w: 0.5, h: 0.5 }, { x: 0.5, y: 0, w: 0.5, h: 0.5 }, { x: 0, y: 0.5, w: 0.5, h: 0.5 }]);
    expect(seatBoxes(4)).toHaveLength(4);
    expect(seatBoxes(4)[3]).toEqual({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 });
    // Babylon's own rectangles count from the bottom: seat 0 is the top one.
    expect(viewRects(2)[0]!.y).toBe(0.5);
  });

  it('a view wider than 21:9 keeps that shape\'s side-to-side field of view', () => {
    const fov = 1.35;
    expect(viewFov(fov, 16 / 9)).toBe(fov);
    expect(viewFov(fov, 21 / 9)).toBe(fov);
    const wide = viewFov(fov, 32 / 9);
    expect(wide).toBeLessThan(fov);
    const sideways = (v: number, aspect: number) => 2 * Math.atan(Math.tan(v / 2) * aspect);
    expect(sideways(wide, 32 / 9)).toBeCloseTo(sideways(fov, 21 / 9), 10);
  });

  it('says how much nearer such a view draws things, for a camera that frames something', () => {
    const fov = 1.35;
    expect(viewZoom(16 / 9)).toBe(1);
    expect(viewZoom(21 / 9)).toBe(1);
    // A half-height 16:9 screen: its up-and-down angle is narrower by this much (in tangents).
    expect(viewZoom(32 / 9)).toBeCloseTo(32 / 21, 10);
    expect(Math.tan(fov / 2) / Math.tan(viewFov(fov, 32 / 9) / 2)).toBeCloseTo(viewZoom(32 / 9), 10);
  });

  it('finds the nearest eye', () => {
    const eyes = [{ x: 0, y: 0, z: 0 }, { x: 100, y: 0, z: 0 }, { x: 0, y: 50, z: 0 }];
    expect(nearestEye(eyes, 90, 0, 0)).toBe(1);
    expect(nearestEye(eyes, 1, 2, 3)).toBe(0);
    expect(nearestEye(eyes, 0, 40, 0)).toBe(2);
    expect(nearestEye([], 1, 1, 1)).toBe(0);
    expect(nearestDist(eyes, 90, 0, 0)).toBe(10);
    // On the ground the eye overhead counts as there.
    expect(nearestFlat2(eyes, 3, 4)).toBe(25);
    expect(nearestFlat2([], 3, 4)).toBe(Infinity);
  });

  it('tells when any eye has moved', () => {
    const a = { x: 0, y: 0, z: 0 };
    const b = { x: 10, y: 0, z: 0 };
    const moved = new EyesMoved();
    expect(moved.moved([a, b])).toBe(true);
    expect(moved.moved([a, b])).toBe(false);
    b.z = 0.5;
    expect(moved.moved([a, b])).toBe(false);
    b.z = 1.5;
    expect(moved.moved([a, b])).toBe(true);
    expect(moved.moved([a, b])).toBe(false);
    // Another number of eyes is a move.
    expect(moved.moved([a])).toBe(true);
    moved.reset();
    expect(moved.moved([a])).toBe(true);
  });

  it('one shadow box over the seats while they are near enough, else the first seat\'s', () => {
    const one = sharedShadowBox([{ x: 5, y: 1, z: -3 }], 45, 135);
    expect(one).toEqual({ x: 5, y: 1, z: -3, half: 45 });
    const two = sharedShadowBox([{ x: 0, y: 0, z: 0 }, { x: 60, y: 0, z: 0 }], 45, 135);
    expect(two).toEqual({ x: 30, y: 0, z: 0, half: 75 });
    // Every seat's own box (45 m about its centre) is inside it.
    for (const c of [0, 60]) expect(Math.abs(c - two.x) + 45).toBeLessThanOrEqual(two.half);
    const far = sharedShadowBox([{ x: 0, y: 0, z: 0 }, { x: 400, y: 0, z: 0 }], 45, 135);
    expect(far).toEqual({ x: 0, y: 0, z: 0, half: 45 });
    const four = sharedShadowBox([{ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }, { x: 0, y: 0, z: 20 }, { x: 20, y: 4, z: 20 }], 45, 135);
    expect(four.x).toBe(10);
    expect(four.z).toBe(10);
    expect(four.half).toBeGreaterThan(45);
    expect(four.half).toBeLessThan(65);
  });

  it('projects a point into a view\'s own box as Babylon projects it into that viewport', () => {
    const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 1 });
    engines.push(engine);
    const scene = new Scene(engine);
    const camera = new FreeCamera('c', new Vector3(3, 2, -8), scene);
    camera.rotation.set(0.1, 0.4, 0);
    camera.minZ = 0.1;
    camera.maxZ = 4000;
    camera.fov = viewFov(1.35, 1280 / 360);
    // The bottom half of a 1280 by 720 screen.
    camera.viewport = new Viewport(0, 0, 1, 0.5);
    const m = camera.getViewMatrix(true).multiply(camera.getProjectionMatrix(true));
    for (const p of [new Vector3(4, 1.5, 6), new Vector3(-10, 0, 30), new Vector3(8, 6, 2)]) {
      // Babylon's own, into a 1280 by 360 rectangle at the origin.
      const want = Vector3.Project(p, Matrix.Identity(), m, new Viewport(0, 0, 1280, 360));
      const got = projectInView(p, m.m, 1280, 360);
      expect(got).not.toBeNull();
      expect(got!.x).toBeCloseTo(want.x, 3);
      expect(got!.y).toBeCloseTo(want.y, 3);
    }
    // Behind the camera: nothing.
    const back = camera.position.add(camera.getDirection(Vector3.Backward()).scale(5));
    expect(projectInView(back, m.m, 1280, 360)).toBeNull();
    // Straight ahead: the middle of the view's own box.
    const ahead = camera.position.add(camera.getDirection(Vector3.Forward()).scale(5));
    const mid = projectInView(ahead, m.m, 1280, 360)!;
    expect(mid.x).toBeCloseTo(640, 3);
    expect(mid.y).toBeCloseTo(180, 3);
  });
});
