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

/** Babylon viewports (x and y from the bottom left) of a layout's views. */
export function viewRects(n: number): Viewport[] {
  if (n === 2) return [new Viewport(0, 0.5, 1, 0.5), new Viewport(0, 0, 1, 0.5)];
  const quarters = [new Viewport(0, 0.5, 0.5, 0.5), new Viewport(0.5, 0.5, 0.5, 0.5), new Viewport(0, 0, 0.5, 0.5), new Viewport(0.5, 0, 0.5, 0.5)];
  return n <= 1 ? [new Viewport(0, 0, 1, 1)] : quarters.slice(0, n);
}

/** A view wider than this keeps this shape's side-to-side field of view (the vertical angle narrows): section 2. */
const WIDEST = 21 / 9;

export function installViewsProbe(scene: Scene, camera: Camera, n: number): void {
  if (n < 2) return;
  const rects = viewRects(n);
  let i = 0;
  let fov = camera.fov;
  scene.activeCameras = rects.map(() => camera);
  scene.onBeforeRenderObservable.add(() => (i = 0));
  scene.onBeforeCameraRenderObservable.add((cam) => {
    if (cam !== camera) return;
    camera.viewport = rects[i++ % n]!;
    fov = camera.fov;
    const aspect = scene.getEngine().getAspectRatio(camera);
    if (aspect > WIDEST) camera.fov = 2 * Math.atan((Math.tan(fov / 2) * WIDEST) / aspect);
  });
  scene.onAfterCameraRenderObservable.add((cam) => {
    if (cam === camera) camera.fov = fov;
  });
}
