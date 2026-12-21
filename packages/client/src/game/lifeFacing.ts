/**
 * A new life's facing (N03, docs/perf/2026-12-15-gpt-arch-review.md): when a snapshot shows a life the view hasn't taken
 * the facing of yet, the view looks where the host put the fresh body, and prediction then echoes that life's ID with
 * every input (PlayerInput `lf`), so the host takes the player's facing again from there.
 *
 * The life is told by its ID (PrivateState `lf`), not by an alive edge the page saw: when several snapshots are merged
 * (a stall as long as the respawn delay: a hidden tab, a load hitch), the page can see alive, then alive again in a new
 * life, never the death between. Going by the edge, the view kept the old life's look while prediction took the new
 * ID, and the host turned the fresh body to where the player last looked.
 *
 * The first player's session and each further seat (seatPlayer.ts) ask the same question here.
 */

/** What the view keeps of where its player looks. */
export interface Facing {
  yaw: number;
  pitch: number;
}

/** The snapshot's own player, as far as their facing goes. */
export interface LifeShown {
  /** 1 alive, 0 not (PlayerSnapshot `alive`). */
  alive: number;
  yaw: number;
  pitch: number;
}

/**
 * Whether this snapshot starts a life the view hasn't taken the facing of: the body alive and its life ID (`lf`)
 * not the one prediction last took (`lifeSeen`, -1 before the first). Without an ID (an older host), the alive edge
 * the page saw (`wasAlive` false), as before.
 */
export function isNewLife(shown: LifeShown, lf: number | undefined, lifeSeen: number, wasAlive: boolean): boolean {
  if (shown.alive !== 1) return false;
  return lf === undefined ? !wasAlive : lf !== lifeSeen;
}

/**
 * The view takes a new life's facing: the host's yaw; the first life its pitch too (MapMaker's Play from here: up or
 * down as the camera looked), every later one level. True when it did (the caller then clears what the last life asked).
 */
export function takeLifeFacing(view: Facing, shown: LifeShown, lf: number | undefined, lifeSeen: number, wasAlive: boolean, livedBefore: boolean): boolean {
  if (!isNewLife(shown, lf, lifeSeen, wasAlive)) return false;
  view.yaw = shown.yaw;
  view.pitch = livedBefore ? 0 : shown.pitch;
  return true;
}
