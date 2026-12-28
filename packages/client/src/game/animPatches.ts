import type { Scene } from '@babylonjs/core/scene';
import { Animatable } from '@babylonjs/core/Animations/animatable';
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
import { Scene as SceneClass } from '@babylonjs/core/scene';

/**
 * Four of Babylon's animation bookkeeping costs that grow with the number of running animations, which in a
 * 48-player match is some 8,000 (one per animated joint of every started clip; docs/PERF_96.md, "Performance
 * round 2"):
 *
 * - Stopping a clip (AnimationGroup.stop) looked each of its ~70 joint animations up in the scene's list of running
 *   ones (an indexOf each: half a million comparisons per stop), only to leave the removal to the group, which then
 *   sweeps the list once. Its animations are disposed and the group's sweep removes them, as before; the lookups go.
 * - That sweep walks all of them to take a clip's own 23 to 57 out, and starting a clip sorts all of them by a play order
 *   no clip here has: in a fight of 64 at St. Jasper's (some 10,000 running) 0.3 to 1 ms each, 4 ms in a picture where
 *   several bodies change clips. A clip's own were put on the list one after the other, so they are cut out as one piece,
 *   and new ones at its end are in order already (docs/perf/2026-12-28-pose-garbage).
 * - Disposing any mesh or node (an effect's emitters every few frames) asked the scene to stop its animations, which
 *   walks all 8,000. A node nothing ever animated (in a scene marked with `trackAnimatedTargets`) skips the walk.
 */

let installed = false;
const animated = new WeakSet<object>();
const tracked = new WeakSet<Scene>();

/** Scenes where a clip has a play order of its own (none in this game): there the list is sorted as Babylon does. */
const ordered = new WeakSet<Scene>();

type Running = { playOrder: number }[];
interface SceneInternals {
  _activeAnimatables: Running;
  sortActiveAnimatables(): void;
  stopAnimation(target: unknown, animationName?: string, targetMask?: unknown): void;
}
interface GroupInternals {
  _scene: SceneInternals;
  _animatables: Running;
  _isStarted: boolean;
  stop(skipOnAnimationEnd?: boolean): unknown;
}

/** Whether `own` stand on the list one after the other from `at` on. */
function inOnePiece(list: Running, at: number, own: Running): boolean {
  for (let i = 0; i < own.length; i++) if (list[at + i] !== own[i]) return false;
  return true;
}

interface AnimatableInternals {
  _runtimeAnimations: { dispose(): void }[];
  _raiseOnAnimationEnd(): void;
  appendAnimations(target: unknown, animations: unknown[]): void;
  stop(animationName?: string, targetMask?: (target: unknown) => boolean, useGlobalSplice?: boolean, skipOnAnimationEnd?: boolean): void;
}

/** Install the patches (once; before the match scene is made, so every animation in it is seen starting). */
export function installAnimationPatches(): void {
  if (installed) return;
  installed = true;
  const proto = Animatable.prototype as unknown as AnimatableInternals;
  const stop = proto.stop;
  proto.stop = function (this: AnimatableInternals, animationName, targetMask, useGlobalSplice = false, skipOnAnimationEnd = false): void {
    // Only an AnimationGroup's own stop (and the scene's stopAllAnimations) pass useGlobalSplice: they sweep the list.
    // The animatables a group holds are running ones (one that ends is taken out of the group as it ends).
    if (useGlobalSplice && !animationName && !targetMask) {
      const runtime = this._runtimeAnimations;
      if (!runtime.length) return;
      for (let i = 0; i < runtime.length; i++) runtime[i]!.dispose();
      runtime.length = 0;
      if (!skipOnAnimationEnd) this._raiseOnAnimationEnd();
      return;
    }
    return stop.call(this, animationName, targetMask, useGlobalSplice, skipOnAnimationEnd);
  };
  const append = proto.appendAnimations;
  proto.appendAnimations = function (this: AnimatableInternals, target: unknown, animations: unknown[]): void {
    if (target && typeof target === 'object') animated.add(target);
    return append.call(this, target, animations);
  };
  const groupProto = AnimationGroup.prototype as unknown as GroupInternals;
  const stopGroup = groupProto.stop;
  groupProto.stop = function (this: GroupInternals, skipOnAnimationEnd = false): unknown {
    const scene = this._scene;
    const own = this._animatables;
    const at = this._isStarted && own.length && tracked.has(scene as unknown as Scene) ? scene._activeAnimatables.indexOf(own[0]!) : -1;
    // (Not on the list: a sleeping body's clip, characterAnimator.ts park. In pieces: one of its joints ended by itself.)
    if (at < 0 || !inOnePiece(scene._activeAnimatables, at, own)) return stopGroup.call(this, skipOnAnimationEnd);
    const list = scene._activeAnimatables;
    list.splice(at, own.length);
    // The engine's own stop, its sweep over the clip's own alone. (What a listener starts meanwhile goes on the list after it.)
    const few = (scene._activeAnimatables = own.slice());
    try {
      return stopGroup.call(this, skipOnAnimationEnd);
    } finally {
      scene._activeAnimatables = list;
      for (const a of few) list.push(a);
    }
  };
  const playOrder = Object.getOwnPropertyDescriptor(AnimationGroup.prototype, 'playOrder')!;
  Object.defineProperty(AnimationGroup.prototype, 'playOrder', {
    ...playOrder,
    set(this: GroupInternals, v: number) {
      if (v) ordered.add(this._scene as unknown as Scene);
      playOrder.set!.call(this, v);
    },
  });
  const sceneProto = SceneClass.prototype as unknown as SceneInternals;
  const sort = sceneProto.sortActiveAnimatables;
  sceneProto.sortActiveAnimatables = function (this: SceneInternals): void {
    const scene = this as unknown as Scene;
    if (this._activeAnimatables.at(-1)?.playOrder) ordered.add(scene);
    if (ordered.has(scene) || !tracked.has(scene)) sort.call(this);
  };
  const stopAnimation = sceneProto.stopAnimation;
  sceneProto.stopAnimation = function (this: Scene, target: unknown, animationName?: string, targetMask?: unknown): void {
    if (tracked.has(this) && target && typeof target === 'object' && !animated.has(target)) return;
    return stopAnimation.call(this, target, animationName, targetMask);
  };
}

/** `scene` was made after installAnimationPatches: every animated target in it is known, so others skip the stop walk. */
export function trackAnimatedTargets(scene: Scene): void {
  if (installed) tracked.add(scene);
}
