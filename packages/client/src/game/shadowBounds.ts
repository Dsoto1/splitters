import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

/** The still casters' box is worked out again at least this often (frames), besides whenever the casters' list changes. */
export const STILL_BOUNDS_FRAMES = 60;

/** What a cascaded shadow generator keeps for its casters' box (Babylon's own fields). */
interface CasterBoxOwner {
  _shadowMap: RenderTargetTexture | null;
  _scbiMin: Vector3;
  _scbiMax: Vector3;
  _shadowCastersBoundingInfo: BoundingInfo;
  _computeShadowCastersBoundingInfo(): void;
}

/**
 * A caster whose box never changes: a frozen world matrix on one mesh (thin instances' boxes follow their copies), or a
 * mesh made never to change (the shadow proxies, the trees' static shadow sets, never-changing batches: `shadowProxy`,
 * `staticCaster`, `staticThin`). The every-STILL_BOUNDS_FRAMES refresh catches a batch that gains copies.
 */
export function stillCaster(m: AbstractMesh): boolean {
  const meta = m.metadata as { shadowProxy?: boolean; staticCaster?: boolean; staticThin?: boolean } | null;
  if (meta?.shadowProxy || meta?.staticCaster || meta?.staticThin) return true;
  return m.isWorldMatrixFrozen && !m.hasThinInstances && !m.skeleton;
}

/**
 * Whether a caster draws at all just now: one that is switched off (a body or a held gun nobody can see, a level a prop isn't
 * at) casts nothing. Babylon finds that out last, after the caster was measured, sorted and asked whether its shader is ready.
 * An instances' source is left to it: Babylon notes the picture on it even when it is off itself.
 */
export function canCast(m: AbstractMesh): boolean {
  return m.isEnabled() || (m as { hasInstances?: boolean }).hasInstances === true;
}

/**
 * The cascades fit their depth range to a box round every shadow caster (`_computeShadowCastersBoundingInfo`), which
 * Babylon works out afresh every frame from every caster on the map: 1.5 % of a 63-player St. Jasper's frame on the owner's
 * M1 (docs/PERF_DRAWS_2026-11-23.md), nearly all of it the level and the props, which never move. Here the still casters'
 * box is kept (worked out again when the list changes and every STILL_BOUNDS_FRAMES frames) and only the moving ones that are
 * switched on are added each frame. `?perfoff=casterbounds` leaves Babylon's.
 *
 * `casters` is where the casters come from: the map's own list, or (a further seat's cascades, whose own list is only a
 * placeholder) the first map's. Babylon would fit that seat's depth to the placeholder's empty box, and with depth
 * clamping every caster was flattened onto it: High's second view half as bright on sunlit walls (AS-B6 gap 3).
 */
export function keepStillCasterBounds(
  generator: unknown,
  scene: Scene,
  casters: () => readonly (AbstractMesh | null | undefined)[] | null | undefined = () => (generator as CasterBoxOwner)._shadowMap?.renderList,
): void {
  const g = generator as CasterBoxOwner;
  const stillMin = new Vector3();
  const stillMax = new Vector3();
  // Kept at its longest (V8 lets go of an array's store when its length is set to 0, and every frame a caster came or
  // went grew a new one: big battles step 4); `movingN` say how many are this frame's.
  const moving: (AbstractMesh | undefined)[] = [];
  let movingN = 0;
  let seen: readonly (AbstractMesh | null | undefined)[] | null = null;
  let seenLength = -1;
  let seenFrame = -1;
  g._computeShadowCastersBoundingInfo = () => {
    g._scbiMin.copyFromFloats(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE);
    g._scbiMax.copyFromFloats(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE);
    const list = casters();
    if (list) {
      const frame = scene.getFrameId();
      if (list !== seen || list.length !== seenLength || frame - seenFrame >= STILL_BOUNDS_FRAMES) {
        seen = list;
        seenLength = list.length;
        seenFrame = frame;
        const was = movingN;
        movingN = 0;
        stillMin.copyFromFloats(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE);
        stillMax.copyFromFloats(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE);
        for (const m of list) {
          if (!m) continue;
          if (!stillCaster(m)) {
            moving[movingN++] = m;
            continue;
          }
          const box = m.getBoundingInfo().boundingBox;
          stillMin.minimizeInPlace(box.minimumWorld);
          stillMax.maximizeInPlace(box.maximumWorld);
        }
        // (The slots past this frame's let go of last frame's meshes.)
        for (let i = movingN; i < was; i++) moving[i] = undefined;
      }
      g._scbiMin.copyFrom(stillMin);
      g._scbiMax.copyFrom(stillMax);
      for (let i = 0; i < movingN; i++) {
        const m = moving[i]!;
        if (m.isDisposed() || !canCast(m)) continue;
        const box = m.getBoundingInfo().boundingBox;
        g._scbiMin.minimizeInPlace(box.minimumWorld);
        g._scbiMax.maximizeInPlace(box.maximumWorld);
      }
    }
    g._shadowCastersBoundingInfo.reConstruct(g._scbiMin, g._scbiMax);
  };
}
