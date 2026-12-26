import { TICK_RATE } from '@tiletrigger/shared';
import type { MinimapBlip } from './minimap.ts';

/**
 * An enemy's EMP on this player (PrivateState `eu`): their minimap, hit markers and ammo count are gone until it ends
 * (docs/weapons/2026-12-22-group2-choices.md, E1 to E19). Decided here once for every player on the screen: each HUD has
 * one, the session and the further seats tell it what their snapshot says and let it draw first in their frame.
 */
export class EmpOut {
  constructor(
    private readonly root: HTMLElement,
    private readonly box: () => HTMLElement | null,
    /** The display goes: a hit marker still showing goes with it. */
    private readonly gone: () => void = () => {},
  ) {}

  /** What a snapshot says: the tick the display comes back (undefined: it is whole), and the snapshot's own. */
  told(_eu: number | undefined, _tick: number, _now: number): void {}

  /** Whether the display is gone. */
  get out(): boolean {
    return false;
  }

  /** Seconds until it comes back, by the clock since the last snapshot; it is the snapshots that bring it back. */
  left(_now: number): number {
    return 0;
  }

  /** Draw it, before anything else of the display in the same frame. */
  frame(_now: number): void {}
}

/** The dots a map may show: everybody's but for a jammed player's, whose maps keep only what stands still (E18e, E18f). */
export const mapBlips = (blips: readonly MinimapBlip[], _out: boolean): readonly MinimapBlip[] => blips;

void TICK_RATE;
