import type { Camera } from '@babylonjs/core/Cameras/camera.js';
import { Viewport } from '@babylonjs/core/Maths/math.viewport.js';
import type { Scene } from '@babylonjs/core/scene.js';

/**
 * `?views=N` (2 to 4): a measuring switch for split screen, not a feature (docs/SPLIT_SCREEN.md, section 8).
 * The match's one camera is drawn N times a frame, each into its own part of the canvas, and nothing else changes:
 * one HUD, one input, the same quality. It tells what a view costs (draws, mesh evaluation, shadow passes, post
 * effects) before split screen is built. Two views split top and bottom, three and four are quarters (three leave
 * the fourth empty).
 */
export function measuredViews(): number {
  try {
    const n = Number(new URLSearchParams(location.search).get('views'));
    return n >= 2 && n <= 4 ? Math.floor(n) : 1;
  } catch {
    return 1;
  }
}

/** Babylon viewports (x and y from the bottom left) of a layout's views; `side`: two stand side by side (twoLayout.ts). */
export function viewRects(n: number, side = false): Viewport[] {
  if (n === 2 && side) return [new Viewport(0, 0, 0.5, 1), new Viewport(0.5, 0, 0.5, 1)];
  if (n === 2) return [new Viewport(0, 0.5, 1, 0.5), new Viewport(0, 0, 1, 0.5)];
  const quarters = [new Viewport(0, 0.5, 0.5, 0.5), new Viewport(0.5, 0.5, 0.5, 0.5), new Viewport(0, 0, 0.5, 0.5), new Viewport(0.5, 0, 0.5, 0.5)];
  return n <= 1 ? [new Viewport(0, 0, 1, 1)] : quarters.slice(0, n);
}

/** A view wider than this keeps this shape's side-to-side field of view (the vertical angle narrows): section 2. */
const WIDEST = 21 / 9;

/** The vertical field of view a view of this shape (width over height) is drawn with, for a player's own `fov`. */
export function viewFov(fov: number, aspect: number): number {
  return aspect > WIDEST ? 2 * Math.atan((Math.tan(fov / 2) * WIDEST) / aspect) : fov;
}

/** The tangent of half the angle a view of this shape shows across its shorter side, drawn for a player's own `fov` (a scope's marks: holdover.ts). */
export function shorterHalfTan(fov: number, aspect: number): number {
  return Math.tan(viewFov(fov, aspect) / 2) * Math.min(1, aspect);
}

/**
 * How much nearer a view of this shape draws things, up and down, than a player's own `fov` would (the ratio of the
 * two half-angles' tangents): 1 up to 21:9. A camera that frames something stands this much further back to keep it
 * where it was in the frame (the chase camera: vehicleCamera.ts).
 */
export function viewZoom(aspect: number): number {
  return aspect > WIDEST ? aspect / WIDEST : 1;
}

/** `on`: asked each frame; while it says no the camera is drawn once over the whole canvas, by whoever set it up. */
export function installViewsProbe(scene: Scene, camera: Camera, n: number, on: () => boolean = () => true): void {
  if (n < 2) return;
  const rects = viewRects(n);
  let i = 0;
  let fov = camera.fov;
  let drawing = false;
  scene.activeCameras = rects.map(() => camera);
  scene.onBeforeRenderObservable.add(() => (i = 0));
  scene.onBeforeCameraRenderObservable.add((cam) => {
    drawing = cam === camera && on();
    if (!drawing) return;
    camera.viewport = rects[i++ % n]!;
    fov = camera.fov;
    camera.fov = viewFov(fov, scene.getEngine().getAspectRatio(camera));
  });
  scene.onAfterCameraRenderObservable.add((cam) => {
    if (cam === camera && drawing) camera.fov = fov;
  });
}
