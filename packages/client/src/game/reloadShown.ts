/**
 * What the ammo panel shows of a reload (docs/GUNPLAY_SPEC.md, "Reload stages"): which counts are orange, since that
 * gun can't fire what is in it yet, and the thin bar under them. Read from the prediction's one source (reloadNow).
 */
import { chamberFrom } from '@tiletrigger/shared';
import type { LocalPlayer } from './prediction.ts';

export interface ReloadShown {
  /** The gun you hold, and a pair's second: being reloaded, or with a magazine in and nothing chambered. */
  main: boolean;
  off: boolean;
  /** How far the bar is filled (0..1), and where on it the chambering begins (1: this reload has none). */
  fill: number;
  mark: number;
}

const shown: ReloadShown = { main: false, off: false, fill: 0, mark: 1 };

/** The reload to show, or null; the one object is filled again each time (read it at once). */
export function reloadShown(local: Pick<LocalPlayer, 'reloadNow' | 'notChambered' | 'weapon' | 'paired'>): ReloadShown | null {
  const now = local.reloadNow();
  const [main, off] = local.notChambered;
  if (!now && !main && !off) return null;
  const def = local.weapon;
  if (!def) return null;
  shown.main = main || now?.hand === 'main';
  shown.off = off || now?.hand === 'off';
  const from = chamberFrom(def, local.paired);
  shown.mark = !now || now.kind === 'empty' || now.kind === 'chamber' ? from : 1;
  // Broken off with only the chambering left, the bar stands at its mark; taken up again, it goes on from there.
  shown.fill = !now ? from : now.kind === 'chamber' ? from + (1 - from) * now.done : now.done;
  return shown;
}
