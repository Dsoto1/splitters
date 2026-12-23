/**
 * The respawn key under fire (owner, 2026-12-23: it does nothing for five seconds after an enemy's hit, "display the
 * remaining time"). Being hit says nothing; pressing the key while it waits says how long, counting down, until it works
 * again or the player dies. One per player on this screen, from their own snapshot (`me.rw`).
 */

/** A press this long before the host's word that the key waits is still answered (ms). */
const ASK_MS = 500;

export class RespawnWait {
  private askedAt = -Infinity;
  private on = false;

  /** Each frame: `asked`: the key was pressed since the last one; `left`: whole seconds the key still waits (0: it works). */
  text(asked: boolean, left: number, alive: boolean, now: number): string | null {
    if (asked) this.askedAt = now;
    if (!alive) this.askedAt = -Infinity;
    if (!alive || !left) {
      this.on = false;
      return null;
    }
    if (now - this.askedAt < ASK_MS) this.on = true;
    return this.on ? `Under fire: respawn in ${left} s` : null;
  }
}
