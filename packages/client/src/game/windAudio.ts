import type { Vec3, WeaponDefinition } from '@tiletrigger/shared';
import type { LoopHandle, PlayOptions } from '../audio/audio.ts';

/**
 * Wind-up and charge sounds (group 1 sound pass, docs/AUDIO.md "Group 1's own sounds"): a gun whose `view.wind` names
 * one is heard while its trigger winds up or charges: the Hyper Lumen's hum climbing as it charges (a loop, pitched
 * with the charge, cut the moment it fires or is let go), the Repulsion Cannon's rising wail before each blast (a
 * one-shot as the wind-up starts). Yours from your prediction, everyone else's from their snapshot (`wu`).
 */
export interface WindPlayer {
  play(id: string, opts?: PlayOptions): void;
  loop(id: string, opts?: { at?: Vec3; gain?: number; rate?: number; fadeIn?: number }): LoopHandle | null;
}

/** One gun winding this frame: whose (`key`), the gun, how far (0..1), and where (absent: your own, centred). */
export interface Winder {
  key: string;
  def: WeaponDefinition | undefined;
  f: number;
  at?: Vec3;
  by?: number;
  /** Your own on a shared screen (PlayOptions `from`): where it rings. */
  extra?: PlayOptions;
}

/** A loop's fade out when the gun fires or is let go (s): short, so the shot is heard clean. */
export const WIND_STOP_FADE = 0.06;

export class WindAudio {
  private on = new Map<string, { sound: string; f: number; loop: LoopHandle | null }>();

  constructor(private readonly audio: WindPlayer) {}

  /** This frame's winding guns: starts, moves, pitches and stops their sounds. */
  update(winders: readonly Winder[]): void {
    const seen = new Set<string>();
    for (const w of winders) {
      const wind = w.def?.view.wind;
      if (!wind || !(w.f > 0)) continue;
      seen.add(w.key);
      let s = this.on.get(w.key);
      if (s && s.sound !== wind.sound) {
        s.loop?.stop(WIND_STOP_FADE);
        this.on.delete(w.key);
        s = undefined;
      }
      const rate = wind.rate ? wind.rate[0] + (wind.rate[1] - wind.rate[0]) * Math.min(1, w.f) : 1;
      if (wind.loop) {
        if (!s) this.on.set(w.key, (s = { sound: wind.sound, f: w.f, loop: null }));
        // (Null while it can't play yet: the audio locked or the sound still loading; tried again next frame.)
        if (!s.loop || s.loop.stopped) s.loop = this.audio.loop(wind.sound, { ...(w.at ? { at: w.at } : {}), gain: wind.gain ?? 1, rate, fadeIn: 0.05 });
        else s.loop.set({ ...(w.at ? { at: w.at } : {}), rate });
      } else {
        // A one-shot as the wind-up starts, and again when it starts over (it fell back: a shot, or let go).
        if (!s || w.f < s.f) this.audio.play(wind.sound, { ...(w.at ? { at: w.at } : {}), gain: wind.gain ?? 1, rate, ...(w.by !== undefined ? { by: w.by } : {}), ...w.extra });
        if (!s) this.on.set(w.key, (s = { sound: wind.sound, f: w.f, loop: null }));
      }
      s.f = w.f;
    }
    for (const [key, s] of this.on) {
      if (seen.has(key)) continue;
      s.loop?.stop(WIND_STOP_FADE);
      this.on.delete(key);
    }
  }

  /** Everything quiet (the match ended, or you left it). */
  stop(): void {
    this.update([]);
  }
}
