import { afterEach, describe, expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { waterInView } from '../src/game/waterVisuals.ts';

const engines: NullEngine[] = [];
afterEach(() => {
  for (const e of engines.splice(0)) e.dispose();
});

/** A 20 m pond 50 m in front of a camera at the origin (looking down +z), and the camera. */
function setup() {
  const engine = new NullEngine();
  engines.push(engine);
  const scene = new Scene(engine);
  const cam = new FreeCamera('cam', new Vector3(0, 2, 0), scene);
  cam.setTarget(new Vector3(0, 2, 10));
  const pond = CreateGround('pond', { width: 20, height: 20 }, scene);
  pond.position.set(0, 0, 50);
  pond.computeWorldMatrix(true);
  scene.render();
  return { scene, cam, pond };
}

describe('waterInView (the water mirror is drawn only while its water is in view)', () => {
  it('is true facing the water and false with your back to it', () => {
    const { cam, pond } = setup();
    expect(waterInView([pond], [cam])).toBe(true);
    // Turned round, with no render in between: the view is read as it is now, not as last drawn.
    cam.setTarget(new Vector3(0, 2, -10));
    expect(waterInView([pond], [cam])).toBe(false);
    cam.setTarget(new Vector3(0, 2, 10));
    expect(waterInView([pond], [cam])).toBe(true);
  });

  it('counts any camera (split screen), and not water that is switched off or gone', () => {
    const { scene, cam, pond } = setup();
    cam.setTarget(new Vector3(0, 2, -10));
    const other = new FreeCamera('other', new Vector3(30, 2, 0), scene);
    other.setTarget(new Vector3(0, 0, 50));
    expect(waterInView([pond], [cam, other])).toBe(true);
    pond.setEnabled(false);
    expect(waterInView([pond], [cam, other])).toBe(false);
    pond.setEnabled(true);
    pond.dispose();
    expect(waterInView([pond], [cam, other])).toBe(false);
    expect(waterInView([], [cam, other])).toBe(false);
  });

  it('lets a far pool go: past six of its sides (and 80 m) its mirror is not drawn', () => {
    const { cam, pond } = setup();
    // 20 m across: 120 m of reach. Its near edge is 40 m off: drawn.
    expect(waterInView([pond], [cam])).toBe(true);
    pond.position.z = 125;
    pond.computeWorldMatrix(true);
    expect(waterInView([pond], [cam])).toBe(true);
    pond.position.z = 140;
    pond.computeWorldMatrix(true);
    expect(waterInView([pond], [cam])).toBe(false);
    // A lake 200 m across at the same place still shows it.
    pond.scaling.set(10, 1, 10);
    pond.computeWorldMatrix(true);
    expect(waterInView([pond], [cam])).toBe(true);
  });
});
