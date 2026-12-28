import type { Scene } from '@babylonjs/core/scene';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo';
import type { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';

/** Which casters stand still is looked at again this often (frames), and their box worked out again with it. */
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
  return !m.isDisposed() && (m.isEnabled() || (m as { hasInstances?: boolean }).hasInstances === true);
}

/**
 * A shadow map's casters by what they do: those that stand still, still clutter (it casts only near the camera) and those that
 * move. The whole list is looked at once every STILL_BOUNDS_FRAMES pictures. One that comes in between goes with the moving
 * ones until then, and one that is gone says so itself (`canCast`): in a fight of 64 the list changed in 107 of 120 pictures, and
 * each time all 2,300 were looked at again, twice.
 */
export class CasterKinds {
  readonly still: AbstractMesh[] = [];
  readonly clutter: AbstractMesh[] = [];
  readonly moving: AbstractMesh[] = [];
  /** Goes up when the whole list was looked at. */
  version = 0;
  private known = new WeakSet<AbstractMesh>();
  private list: readonly (AbstractMesh | null | undefined)[] | null = null;
  private frame = 0;

  look(list: readonly (AbstractMesh | null | undefined)[], frame: number): void {
    const { known, moving } = this;
    if (list === this.list && frame - this.frame < STILL_BOUNDS_FRAMES) {
      // Who comes in is put at the end of the list (atmosphere.ts addCaster).
      for (let i = list.length - 1; i >= 0; i--) {
        const m = list[i];
        if (!m) continue;
        if (known.has(m)) break;
        known.add(m);
        moving.push(m);
      }
      return;
    }
    this.list = list;
    this.frame = frame;
    this.version++;
    // (Written over from the front: an emptied list lets go of its store.)
    let stillN = 0, clutterN = 0, movingN = 0;
    for (const m of list) {
      if (!m) continue;
      known.add(m);
      if (!stillCaster(m)) moving[movingN++] = m;
      else if ((m.metadata as { smallCaster?: boolean } | null)?.smallCaster) this.clutter[clutterN++] = m;
      else this.still[stillN++] = m;
    }
    this.still.length = stillN;
    this.clutter.length = clutterN;
    moving.length = movingN;
  }
}

/**
 * The cascades fit their depth range to a box round every shadow caster (`_computeShadowCastersBoundingInfo`), which
 * Babylon works out afresh every frame from every caster on the map: 1.5 % of a 63-player St. Jasper's frame on the owner's
 * M1 (docs/PERF_DRAWS_2026-11-23.md), nearly all of it the level and the props, which never move. Here the still casters'
 * box is kept (worked out again every STILL_BOUNDS_FRAMES frames) and only the moving ones that are
 * switched on are added each frame. `?perfoff=casterbounds` leaves Babylon's.
 *
 * `casters` is where the casters come from: the map's own list, or (a further seat's cascades, whose own list is only a
 * placeholder) the first map's. Babylon would fit that seat's depth to the placeholder's empty box, and with depth
 * clamping every caster was flattened onto it: High's second view half as bright on sunlit walls (AS-B6 gap 3).
 * `kinds`: those casters by what they do, shared by all who ask about the same list.
 */
export function keepStillCasterBounds(
  generator: unknown,
  scene: Scene,
  casters: () => readonly (AbstractMesh | null | undefined)[] | null | undefined = () => (generator as CasterBoxOwner)._shadowMap?.renderList,
  kinds = new CasterKinds(),
): void {
  const g = generator as CasterBoxOwner;
  const stillMin = new Vector3();
  const stillMax = new Vector3();
  let seen = -1;
  const add = (m: AbstractMesh, min: Vector3, max: Vector3) => {
    const box = m.getBoundingInfo().boundingBox;
    min.minimizeInPlace(box.minimumWorld);
    max.maximizeInPlace(box.maximumWorld);
  };
  g._computeShadowCastersBoundingInfo = () => {
    g._scbiMin.copyFromFloats(Number.MAX_VALUE, Number.MAX_VALUE, Number.MAX_VALUE);
    g._scbiMax.copyFromFloats(-Number.MAX_VALUE, -Number.MAX_VALUE, -Number.MAX_VALUE);
    const list = casters();
    if (list) {
      kinds.look(list, scene.getFrameId());
      if (kinds.version !== seen) {
        seen = kinds.version;
        stillMin.copyFrom(g._scbiMin);
        stillMax.copyFrom(g._scbiMax);
        for (const m of kinds.still) add(m, stillMin, stillMax);
        for (const m of kinds.clutter) add(m, stillMin, stillMax);
      }
      g._scbiMin.copyFrom(stillMin);
      g._scbiMax.copyFrom(stillMax);
      for (const m of kinds.moving) if (canCast(m)) add(m, g._scbiMin, g._scbiMax);
    }
    g._shadowCastersBoundingInfo.reConstruct(g._scbiMin, g._scbiMax);
  };
}
