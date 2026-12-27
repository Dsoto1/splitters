import { BREATH_SECONDS, TICK_RATE } from '@tiletrigger/shared';

/**
 * One player's head under water, as their own screen and ears have it (owner, 2026-12-27; docs/AUDIO.md, "Under water"):
 * the air left, shown only while under; a dark edge that comes in slowly as it runs low; bubbles that come closer
 * together, a throat that strains more often; and up again after a long one a gasp and a few breaths that calm down.
 *
 * Plain numbers in, plain numbers out: the HUD draws them (hud.ts setAir), SessionAudio plays the cues. Nothing here blinks
 * or jumps: with "Reduce flashing" on or off it is the same.
 */
export const DIVE = {
  /** Seconds of air left at which it is low: the meter turns, the edge begins. */
  low: 5,
  /** And at which it is the last of it (red). */
  last: 2,
  /** Seconds used at which the throat begins to strain. */
  strain: 7,
  /** Seconds used after which coming up is a gasp, and after which it is a breath. */
  gasp: 8,
  breath: 3.5,
  /** The meter stays this long (s) after the head is out, so that treading water doesn't make it flicker. */
  hold: 0.5,
  /** The head is out only after this long (s): a wave over the eyes is no dive, a hop out of it no breath. */
  out: 0.15,
  /** The dark edge at its worst, and how fast it comes and goes (a second). */
  edge: 0.6,
  comes: 0.5,
  goes: 1,
  /** Seconds between two clutches of bubbles, and between two strains: at first, and with no air left. */
  bubbles: [2.4, 0.8],
  strains: [2.8, 1],
  /** The breaths after a gasp: when (s) and how loud. */
  calm: [[1.15, 0.8], [2.45, 0.55], [3.9, 0.35]],
} as const;

export type DiveSound = 'dive.bubbles' | 'dive.strain' | 'dive.gasp' | 'dive.breath';
export interface DiveCue {
  id: DiveSound;
  gain: number;
}

const between = ([a, b]: readonly [number, number], k: number): number => a + (b - a) * Math.max(0, Math.min(1, k));

export class Dive {
  /** Whether the meter shows. */
  shown = false;
  /** Seconds of air left (0 when it is gone). */
  left: number = BREATH_SECONDS;
  /** The dark edge now, 0 to DIVE.edge. */
  edge = 0;
  /** Whether what they hear is under water. */
  muffled = false;
  private dry = Infinity;
  private bubbleIn = 0;
  private strainIn = 0;
  private breaths: { in: number; gain: number }[] = [];
  private readonly cues: DiveCue[] = [];

  /**
   * A frame of `dt` seconds. `under`: their eyes are under water; `used`: the ticks of air used (LocalPlayer.breath; null
   * where the host doesn't say: then it only sounds muffled). What is heard now comes back (reused: read it at once).
   */
  step(dt: number, me: { alive: boolean; under: boolean; used: number | null }): readonly DiveCue[] {
    this.cues.length = 0;
    const under = me.alive && me.under;
    const used = me.alive ? (me.used ?? 0) / TICK_RATE : 0;
    const was = this.muffled;
    this.dry = under ? 0 : this.dry + dt;
    this.muffled = under || (me.alive && was && this.dry < DIVE.out);
    this.left = Math.max(0, BREATH_SECONDS - used);
    this.shown = me.alive && me.used !== null && this.dry < DIVE.hold;
    const want = under && me.used !== null ? DIVE.edge * Math.max(0, Math.min(1, 1 - this.left / DIVE.low)) : 0;
    this.edge = want > this.edge ? Math.min(want, this.edge + DIVE.comes * dt) : Math.max(want, this.edge - DIVE.goes * dt);
    if (!me.alive || me.used === null) {
      this.breaths.length = 0;
      return this.cues;
    }
    if (this.muffled) {
      if (!was) {
        this.breaths.length = 0;
        this.bubbleIn = 0.35;
        this.strainIn = 0;
      }
      const k = used / BREATH_SECONDS;
      if (under && (this.bubbleIn -= dt) <= 0) {
        this.bubbleIn = between(DIVE.bubbles, k);
        this.say('dive.bubbles', 0.55 + 0.45 * k);
      }
      if (under && used >= DIVE.strain && (this.strainIn -= dt) <= 0) {
        const s = (used - DIVE.strain) / (BREATH_SECONDS - DIVE.strain);
        this.strainIn = between(DIVE.strains, s);
        this.say('dive.strain', between([0.45, 1], s));
      }
    } else if (was) {
      // Up: what the lungs lacked as the head came out (they have been filling since: DIVE.out).
      if (used >= DIVE.gasp - 1) {
        this.say('dive.gasp', between([0.7, 1], (used - DIVE.gasp) / (BREATH_SECONDS - DIVE.gasp)));
        for (const [at, gain] of DIVE.calm) this.breaths.push({ in: at, gain });
      } else if (used >= DIVE.breath - 1) this.say('dive.breath', 0.5);
    }
    if (this.breaths.length) {
      for (const b of this.breaths) if ((b.in -= dt) <= 0) this.say('dive.breath', b.gain);
      this.breaths = this.breaths.filter((b) => b.in > 0);
    }
    return this.cues;
  }

  private say(id: DiveSound, gain: number): void {
    this.cues.push({ id, gain });
  }
}
