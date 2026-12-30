import type { AnimationGroup } from '@babylonjs/core/Animations/animationGroup';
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
 * in streams, and the sheep, which brings a skeleton and its clips; what else is thrown lies about and changes. They go with the scene. `?perfoff=spentshots`: built for every shot.
 */
export class SpentShots {
  /** (The Swarm Launcher's rockets on a shelf of their own: the Bamboo Rockets share their look, not their body; view.ts swarmProjectile.) */
  private readonly byLook = new Map<string, TransformNode[]>();

  /** The body of an ended shot of this look, as if just built, or null: build one. `launched`: the Swarm Launcher's. */
  take(look: ProjectileVisual, id: number, launched = false): TransformNode | null {
    const node = perfOn('spentshots') ? this.byLook.get(shelf(look, launched))?.pop() : null;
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
    // (A walk starts from its clip's first moment, as in a copy just made: models.ts instantiate.)
    const first = clipsOf(node)[0];
    if (first) {
      first.start(false, 1, first.from, first.to);
      first.goToFrame(first.from);
      first.stop();
    }
    node.setEnabled(true);
    return node;
  }

  /** Keep the body of a shot that has ended; false: not one to keep, the caller disposes of it. */
  keep(look: ProjectileVisual, node: TransformNode): boolean {
    if (!perfOn('spentshots') || !(STREAM_VISUALS.has(look) || look === 'sheep') || ANEW.has(look)) return false;
    const key = shelf(look, !!(node.metadata as { launched?: boolean } | null)?.launched);
    let kept = this.byLook.get(key);
    if (!kept) this.byLook.set(key, (kept = []));
    if (kept.length >= SPENT_KEPT) return false;
    for (const g of clipsOf(node)) g.stop();
    node.setEnabled(false);
    kept.push(node);
    return true;
  }
}

const shelf = (look: ProjectileVisual, launched: boolean): string => (launched ? `${look}, launched` : look);

/** The clips of the model a shot is drawn with (models.ts keeps them on the model's root). */
const clipsOf = (node: TransformNode): AnimationGroup[] => (node.getChildren((c) => !!(c.metadata as { clips?: unknown } | null)?.clips, true)[0]?.metadata as { clips: AnimationGroup[] } | undefined)?.clips ?? [];
