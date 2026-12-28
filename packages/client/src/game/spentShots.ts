import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { STREAM_VISUALS, type ProjectileVisual } from '@tiletrigger/shared';
import { perfOn } from './perfSwitches.ts';

/** Bodies of ended shots kept for each look: as many as a big fight has in the air at once, no more. */
export const SPENT_KEPT = 24;

/** The Heart Taser's slime and a thrown spear change as they stick, an EMP's orb is a build of its own: made anew. */
const ANEW: ReadonlySet<ProjectileVisual> = new Set<ProjectileVisual>(['slime', 'spear', 'pulse', 'pulseWide']);

/**
 * The bodies of shots that have ended, for the next ones of the same look (docs/perf/2026-12-28-stj-garbage). Every
 * nail, dart and rocket was built when fired and thrown away when it hit: several meshes, their bounds, and a set of
 * shader settings for each, all of it garbage a second later, and long-lived enough to wait for a big clean-up. Now it is
 * hidden and goes out again as the next one, as it was built: at rest, unturned, with no heading yet. Only what guns fire
 * in streams; what is thrown lies about and changes. They go with the scene. `?perfoff=spentshots`: built for every shot.
 */
export class SpentShots {
  private readonly byLook = new Map<ProjectileVisual, TransformNode[]>();
  private readonly on = perfOn('spentshots');

  /** The body of an ended shot of this look, as if just built, or null: build one. */
  take(look: ProjectileVisual, id: number): TransformNode | null {
    const node = this.byLook.get(look)?.pop();
    if (!node || node.isDisposed()) return null;
    node.name = `proj_${id}`;
    node.position.setAll(0);
    node.rotationQuaternion = null;
    node.rotation.setAll(0);
    node.scaling.setAll(1);
    const md = node.metadata as { aimed?: boolean; from?: unknown } | null;
    if (md) {
      md.aimed = undefined;
      md.from = undefined;
    }
    node.setEnabled(true);
    return node;
  }

  /** Keep the body of a shot that has ended; false: not one to keep, the caller disposes of it. */
  keep(look: ProjectileVisual, node: TransformNode): boolean {
    if (!this.on || !STREAM_VISUALS.has(look) || ANEW.has(look)) return false;
    let kept = this.byLook.get(look);
    if (!kept) this.byLook.set(look, (kept = []));
    if (kept.length >= SPENT_KEPT) return false;
    node.setEnabled(false);
    kept.push(node);
    return true;
  }
}
