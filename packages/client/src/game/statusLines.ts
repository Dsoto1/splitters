import { CLASS_DEFS, CLASS_IDS, DISC_POWERS, DISC_POWER_LABELS } from '@tiletrigger/shared';

export interface StatusLine {
  text: string;
  color: string;
}

const className = (index: number | undefined): string => CLASS_DEFS[CLASS_IDS[index ?? -1] ?? 'rocketeer'].name.toUpperCase();

/**
 * What a power disc and a class say on the status line, for every player on the screen their own: the disc's kind and the
 * throws left of it (Disc Arena); the class, its ability (how far it is, ready or running, and the button that starts it)
 * and the class asked for next. `disc` and `cls` are the snapshot's own words for the player (PrivateState.dp and .cl),
 * `sentryUp` is whether the sentry they built stands, `key` names an action's button on what they play with.
 */
export function statusLines(o: { disc: readonly number[] | null; cls: readonly number[] | null; sentryUp: boolean; key: (action: string) => string }): StatusLine[] {
  const out: StatusLine[] = [];
  if (o.disc) out.push({ text: `${DISC_POWER_LABELS[DISC_POWERS[o.disc[0]!] ?? 'fast'].toUpperCase()} ×${o.disc[1]}`, color: '#5ff2ff' });
  const cl = o.cls;
  if (!cl) return out;
  const { ability } = CLASS_DEFS[CLASS_IDS[cl[0]!] ?? 'rocketeer'];
  const pct = cl[2]!;
  const active = cl[3] === 1;
  const key = o.key('throw');
  let says = '';
  if (ability === 'sentry') says = o.sentryUp ? 'SENTRY UP' : pct >= 100 ? `SENTRY READY (${key})` : `SENTRY ${pct}%`;
  else if (ability === 'overcharge') says = active ? 'OVERCHARGED' : pct >= 100 ? `OVERCHARGE READY (${key})` : `OVERCHARGE ${pct}%`;
  else if (ability === 'cloak') says = active ? `CLOAKED ${pct}%` : `CLOAK ${pct}% (${key})`;
  const next = cl[1] !== cl[0] ? ` → ${className(cl[1])} NEXT` : '';
  out.push({ text: `${className(cl[0])}${says ? ` · ${says}` : ''}${next}`, color: active ? '#ffd24a' : '#cfe8ff' });
  return out;
}
