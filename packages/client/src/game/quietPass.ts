import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { PostProcess } from '@babylonjs/core/PostProcesses/postProcess';
import { perfOn } from './perfSwitches.ts';

/**
 * A screen pass that comes and goes in play (the heat haze), put on a camera or taken off without a stutter.
 *
 * On High the ambient occlusion has Babylon draw the scene into several pictures at once (its pre-pass). Each time any
 * pass is attached or detached there, Babylon works out from nothing whether it still needs them, and has every material of
 * the scene ask again what its shader must be: 35 to 45 ms in one picture on St. Jasper's, at every start and end of the
 * haze (STJ-FIGHT; docs/perf/2026-12-28-stj-fight). A pass that only reads the finished picture changes nothing about that:
 * who draws after the scene is looked up afresh each picture anyway. So its question isn't asked (`?perfoff=quietpass`: it is).
 *
 * Only for a pass that needs nothing of the pre-pass itself (depth, normals).
 */
export function quietly(camera: Camera, change: () => void): void {
  const pre = perfOn('quietpass') ? (camera.getScene().prePassRenderer as unknown as { _isDirty: boolean } | null | undefined) : null;
  const was = pre?._isDirty;
  change();
  if (pre) pre._isDirty = was!;
}

/** `pass` on `camera`, last of all or in the place `at` it left free. */
export function attachQuietly(camera: Camera, pass: PostProcess, at: number | null = null): void {
  quietly(camera, () => camera.attachPostProcess(pass, at));
}

/**
 * `pass` on `camera` after all the others, in the place it had before (`place`) if that is still free and last: Babylon leaves an empty
 * place behind each pass taken off and adds a new one for each put on, so the list grew by one at every start of the haze.
 * Gives back its place.
 */
export function attachLast(camera: Camera, pass: PostProcess, place: number): number {
  const chain = (camera as unknown as { _postProcesses: (PostProcess | null)[] })._postProcesses;
  const free = place >= 0 && place < chain.length && chain.every((p, i) => i < place || p === null);
  attachQuietly(camera, pass, free ? place : null);
  return chain.indexOf(pass);
}

export function detachQuietly(camera: Camera, pass: PostProcess): void {
  quietly(camera, () => camera.detachPostProcess(pass));
}
