/**
 * A reload's sounds at its real stages (docs/AUDIO.md, "A reload, stage by stage"), read off the prediction's one source
 * (LocalPlayer.reloadNow): no timer of its own, so they come sooner with a quicker reload. Your own guns only; nobody
 * hears anybody else's reload.
 */
import type { ReloadNow, WeaponDefinition } from '@tiletrigger/shared';
import type { SoundId } from '../audio/audio.ts';

export interface ReloadCue {
  id: SoundId;
  hand: 'main' | 'off';
  gain?: number;
  rate?: number;
  /** Seconds into the recording to start from. */
  offset?: number;
}

/** How a weapon's reload sounds: `magazine` out, in and chambered; `shells` one by one; `one`, a start and a finish. */
export type ReloadVoice = 'magazine' | 'shells' | 'one';

/** Loaded in stages, but not by a magazine and a bolt: four barrels, and energy or shards in place of rounds. */
const NO_BOLT: ReadonlySet<string> = new Set(['core.volley_carbine', 'core.nova6', 'core.obsidian_rifle']);

export function reloadVoice(def: WeaponDefinition): ReloadVoice {
  if (def.reload?.type === 'shell' || (def.magazine === 0 && def.alt?.reload)) return 'shells';
  // (Without stages of its own a weapon is ready the moment its load is in: that is its finish.)
  return def.reload?.type === 'magazine' && def.reload.in < 1 && !NO_BOLT.has(def.id) ? 'magazine' : 'one';
}

/** Pistols and small automatics have a slide's quick clack, the others a bolt. */
const SLIDE: ReadonlySet<string> = new Set(['pistol', 'machine_pistol', 'smg']);
/** Into its chambering (0..1) before the bolt moves: the magazine's click is over by then, at any pace. */
const CHAMBER_AT = 0.28;
/** One recording of a shell going in, so each a touch higher or lower than the last. */
const SHELL_RATES = [1, 0.96, 1.04, 0.98] as const;

/** Every sound the stages use beside the weapon's own start sound (they load with the game's). */
export const RELOAD_SOUNDS = { in: 'reload.end', bolt: 'reload.bolt', slide: 'reload.tt33', shell: 'reload.shell', cocked: 'reload.end.b', settled: 'foley.25' } as const satisfies Record<string, SoundId>;

/** One player's reload as last heard. */
export class ReloadEars {
  private last: Pick<ReloadNow, 'hand' | 'kind' | 'stage' | 'done' | 'loaded'> | null = null;
  private bolted = false;
  private done: [number, number] | null = null;
  private readonly cues: ReloadCue[] = [];

  /**
   * What there is to hear since the last frame. `now`: where the reload is; `done`: how many ran to their end, for each
   * hand (a finish is heard once, by that alone, so never for one broken off or a gun that gave up its turn). The list
   * is the same one each time: play it at once.
   */
  step(def: WeaponDefinition | undefined, now: ReloadNow | null, done: readonly [number, number]): ReloadCue[] {
    const cues = this.cues;
    cues.length = 0;
    if (!def) return cues;
    const voice = reloadVoice(def);
    for (const h of [0, 1] as const) {
      if (this.done && done[h] !== this.done[h]) cues.push(this.finish(voice, h === 0 ? 'main' : 'off'));
    }
    this.done ??= [0, 0];
    this.done[0] = done[0];
    this.done[1] = done[1];
    const last = this.last;
    if (now) {
      const { hand } = now;
      const begins = !last || last.hand !== hand || now.done < last.done;
      if (begins) this.bolted = false;
      // (With only the chambering left there is no magazine to hear.)
      if (begins && !(voice === 'magazine' && now.kind === 'chamber')) cues.push({ id: (def.view.reloadSound ?? 'reload.start') as SoundId, hand });
      if (voice === 'magazine') {
        if (!begins && (last!.stage === 'out' || last!.stage === 'in') && (now.stage === 'settle' || now.stage === 'chamber')) cues.push({ id: RELOAD_SOUNDS.in, hand });
        if (now.stage === 'chamber' && now.at >= CHAMBER_AT && !this.bolted) {
          this.bolted = true;
          // (The bolt's recording opens with a quarter second of nothing.)
          cues.push(SLIDE.has(def.family ?? '') ? { id: RELOAD_SOUNDS.slide, hand } : { id: RELOAD_SOUNDS.bolt, hand, offset: 0.15 });
        }
      }
      if (voice === 'shells' && now.loaded > (begins ? 0 : last!.loaded)) cues.push({ id: RELOAD_SOUNDS.shell, hand, rate: SHELL_RATES[now.loaded % SHELL_RATES.length]! });
    }
    this.last = now;
    return cues;
  }

  private finish(voice: ReloadVoice, hand: 'main' | 'off'): ReloadCue {
    if (voice !== 'magazine') return { id: RELOAD_SOUNDS.in, hand };
    // Rounds stayed chambered: nothing to cock, only the hands settling, quieter than the rest.
    if (this.last?.kind === 'tactical') return { id: RELOAD_SOUNDS.settled, hand, gain: 0.45 };
    // (Its recording is a touch louder than the magazine's: brought down to it.)
    return { id: RELOAD_SOUNDS.cocked, hand, gain: 0.85 };
  }

  /** Dead, or no longer theirs: nothing is under way. */
  clear(done: readonly [number, number]): void {
    this.last = null;
    this.done ??= [0, 0];
    this.done[0] = done[0];
    this.done[1] = done[1];
  }
}
