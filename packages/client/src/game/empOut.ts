import { TICK_RATE } from '@tiletrigger/shared';
import type { MinimapBlip } from './minimap.ts';

/** The tag's sign: a ring broken in two (the one on whatever an EMP has switched off). */
const BROKEN_RING = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4.6 15.8A8.3 8.3 0 0 1 14 3.9M19.4 8.2A8.3 8.3 0 0 1 10 20.1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';

/**
 * An enemy's EMP on this player (PrivateState `eu`): their minimap, hit markers and ammo count are gone until it ends
 * (docs/weapons/2026-12-22-group2-choices.md, E1 to E19). Decided here once for every player on the screen: each HUD has
 * one, the session and the further seats tell it what their snapshot says and let it draw first in their frame.
 *
 * All of it goes and returns with one class on the HUD's box (style.css `#hud.emp`), in the frame that draws the still
 * JAMMED tag and its countdown where the rounds were: no static, no flicker, the same with Reduce flashing on or off.
 * What is hidden goes on being written underneath, so what comes back is what holds then.
 */
export class EmpOut {
  /** The tick it comes back (0: whole). */
  private until = 0;
  /** Seconds left at the last snapshot, and when that was; the seconds it had when it began or began anew. */
  private had = 0;
  private at = 0;
  private full = 0;
  private count: HTMLElement | null = null;
  private bar: HTMLElement | null = null;

  constructor(
    private readonly root: HTMLElement,
    private readonly box: () => HTMLElement | null,
    /** The display goes: a hit marker still showing goes with it. */
    private readonly gone: () => void = () => {},
  ) {}

  /** What a snapshot says: the tick the display comes back (undefined: it is whole), and the snapshot's own. */
  told(eu: number | undefined, tick: number, now: number): void {
    if (eu === undefined || eu <= tick) {
      this.until = 0;
      return;
    }
    this.had = (eu - tick) / TICK_RATE;
    this.at = now;
    if (eu !== this.until) this.full = this.had;
    if (!this.until) this.gone();
    this.until = eu;
  }

  /** Whether the display is gone. */
  get out(): boolean {
    return this.until > 0;
  }

  /** Seconds until it comes back, by the clock since the last snapshot; it is the snapshots that bring it back. */
  left(now: number): number {
    return this.out ? Math.max(0, this.had - Math.max(0, now - this.at) / 1000) : 0;
  }

  /** Draw it, before anything else of the display in the same frame. */
  frame(now: number): void {
    const out = this.out;
    if (this.root.classList.contains('emp') !== out) this.root.classList.toggle('emp', out);
    if (!out) return;
    if (!this.count) this.make();
    const left = this.left(now);
    const secs = String(Math.max(1, Math.ceil(left)));
    if (this.count!.textContent !== secs) this.count!.textContent = secs;
    // (In sixtieths: a still page isn't written to.)
    const width = `${Math.round((60 * left) / (this.full || 1)) / 0.6}%`;
    if (this.bar!.style.width !== width) this.bar!.style.width = width;
  }

  private make(): void {
    const part = (tag: string, cls: string, text = ''): HTMLElement => {
      const e = document.createElement(tag);
      e.className = cls;
      e.textContent = text;
      return e;
    };
    const el = part('div', 'emp-tag');
    const sign = part('span', 'emp-sign');
    sign.innerHTML = BROKEN_RING;
    this.count = part('span', 'emp-left');
    const bar = part('i', 'emp-bar');
    this.bar = part('b', '');
    bar.append(this.bar);
    el.append(sign, part('b', 'emp-word', 'JAMMED'), this.count, bar);
    this.box()?.append(el);
  }
}

/** The dots a map may show: everybody's but for a jammed player's, whose maps keep only what stands still (E18e, E18f). */
export const mapBlips = (blips: readonly MinimapBlip[], out: boolean): readonly MinimapBlip[] => (out ? blips.filter((b) => !b.live) : blips);
