import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Scene } from '@babylonjs/core/scene';
import { afterEach, describe, expect, it } from 'vitest';
import { GameView } from '../src/game/view.ts';

/**
 * AXIS-VIEW-SLIVER: starts stand on whole metres and look exactly along an axis, and so do the corners of the ground and the
 * walls. A corner exactly beside the picture is what a software renderer draws wrongly (docs/LOOK.md, "The sky's shape").
 */
const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

function placed(eye: { x: number; y: number; z: number }, yaw: number) {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const camera = new FreeCamera('eye', Vector3.Zero(), scene);
  const view = Object.create(GameView.prototype) as GameView;
  const steadyEye = { pos: new Vector3(), yaw: 0, pitch: 0 };
  for (const [k, value] of Object.entries({ scene, camera, steadyEye, seat: { camera, hitKickState: null }, currentShake: (): number => 0, updateUnderwater: () => {}, updateSmokeFog: () => {}, seats: [{ camera }] })) Object.defineProperty(view, k, { value, writable: true });
  view.setCamera(eye, yaw, 0, 1.35);
  return { camera, steadyEye };
}

describe('the eye and the corners of the map', () => {
  for (let k = 0; k < 8; k++) {
    it(`no corner lies exactly beside the picture, looking ${k * 45} degrees`, () => {
      const { camera } = placed({ x: 56, y: 1.62, z: 68 }, (k * Math.PI) / 4);
      const m = camera.getViewMatrix(true).m;
      // How far before the eye a corner lies: every corner 60 m to each side that stands on a whole millimetre beside it.
      const before = [[0, 60], [60, 0], [60, 60], [60, -60], [0, 0.001], [0.001, 0], [60.001, 60], [60, 60.001]].flatMap(([x, z]) => [1, -1].map((s) => Math.abs((56 + s * x!) * m[2]! + (68 + s * z!) * m[10]! + m[14]!)));
      expect(Math.min(...before)).toBeGreaterThan(5e-5);
    });
  }

  it('is a fraction of a millimetre, and the aim keeps its own place', () => {
    const { camera, steadyEye } = placed({ x: 56, y: 1.62, z: 68 }, 0);
    expect(Math.hypot(camera.position.x - 56, camera.position.z - 68)).toBeLessThan(0.0005);
    expect(camera.position.y).toBe(1.62);
    expect([steadyEye.pos.x, steadyEye.pos.z]).toEqual([56, 68]);
  });
});
