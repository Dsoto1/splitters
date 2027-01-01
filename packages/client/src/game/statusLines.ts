import { CLASS_DEFS, CLASS_IDS, DISC_POWERS, DISC_POWER_LABELS } from '@tiletrigger/shared';

export interface StatusLine {
  text: string;
  color: string;
}

const className = (index: number | undefined): string => CLASS_DEFS[CLASS_IDS[index ?? -1] ?? 'rocketeer'].name.toUpperCase();

/** Whether the ability's button ends a running cloak now, an airstrike in hand or not (`cls`: PrivateState.cl; the host's rule, shared sim/classes.ts useAbility). */
export const endsCloak = (cls: readonly number[] | null): boolean => !!cls && cls[3] === 1 && CLASS_DEFS[CLASS_IDS[cls[0]!] ?? 'rocketeer'].ability === 'cloak';

/**
 * What a power disc and a class say on the status line, for every player on the screen their own: the disc's kind and the
 * throws left of it (Disc Arena); the class, its ability (how far it is, ready or running, and the button that starts it)
 * and the class asked for next. `disc` and `cls` are the snapshot's own words for the player (PrivateState.dp and .cl),
 * `sentryUp` is whether the sentry they built stands, `airstrike` whether they hold one (a kill streak's: the ability's
 * button calls it in first, but ends a running cloak before that), `key` names an action's button on what they play with.
 */
export function statusLines(o: { disc: readonly number[] | null; cls: readonly number[] | null; sentryUp: boolean; airstrike?: boolean; key: (action: string) => string }): StatusLine[] {
  const out: StatusLine[] = [];
  if (o.disc) out.push({ text: `${DISC_POWER_LABELS[DISC_POWERS[o.disc[0]!] ?? 'fast'].toUpperCase()} ×${o.disc[1]}`, color: '#5ff2ff' });
  const cl = o.cls;
  if (!cl) return out;
  const { ability } = CLASS_DEFS[CLASS_IDS[cl[0]!] ?? 'rocketeer'];
  const pct = cl[2]!;
  const active = cl[3] === 1;
  // (On a phone the ability has a button that says what it does: no key named, `key` gives ''.)
  const name = o.key('throw');
  const button = name && ` (${name})`;
  const key = o.airstrike ? '' : button;
  const uncloak = !!o.airstrike && endsCloak(cl);
  let says = '';
  if (ability === 'sentry') says = o.sentryUp ? 'SENTRY UP' : pct >= 100 ? `SENTRY READY${key}` : `SENTRY ${pct}%`;
  else if (ability === 'overcharge') says = active ? 'OVERCHARGED' : pct >= 100 ? `OVERCHARGE READY${key}` : `OVERCHARGE ${pct}%`;
  else if (ability === 'cloak') says = active ? `CLOAKED ${pct}%` : `CLOAK ${pct}%${key}`;
  if (ability && o.airstrike) says += uncloak ? ` · UNCLOAK${button}, THEN AIRSTRIKE` : ` · AIRSTRIKE${button}`;
  const next = cl[1] !== cl[0] ? ` → ${className(cl[1])} NEXT` : '';
  out.push({ text: `${className(cl[0])}${says ? ` · ${says}` : ''}${next}`, color: active ? '#ffd24a' : '#cfe8ff' });
  return out;
}

/**
 * Touch's Throw button for a class with an ability (touchControls.ts): what it does in a word, how far it is as the line
 * above says it, and whether a tap does it now (the host's own rule, shared sim/classes.ts useAbility); null for a class
 * without one. The cloak ends with the same tap. An airstrike in hand (`airstrike`) is what the tap calls in first,
 * but for a running cloak: that ends, and the next tap calls it.
 */
export function abilityButton(cls: readonly number[] | null, sentryUp: boolean, airstrike = false): { word: string; state: string; ready: boolean } | null {
  if (!cls) return null;
  if (airstrike && !endsCloak(cls) && CLASS_DEFS[CLASS_IDS[cls[0]!] ?? 'rocketeer'].ability) return { word: 'Airstrike', state: 'ready', ready: true };
  const pct = cls[2]!;
  const active = cls[3] === 1;
  const charge = pct >= 100 ? 'ready' : `${pct}%`;
  switch (CLASS_DEFS[CLASS_IDS[cls[0]!] ?? 'rocketeer'].ability) {
    case 'sentry':
      return { word: 'Sentry', state: sentryUp ? 'up' : charge, ready: pct >= 100 && !sentryUp };
    case 'overcharge':
      return { word: 'Overcharge', state: active ? 'on' : charge, ready: pct >= 100 };
    case 'cloak':
      return { word: active ? 'Uncloak' : 'Cloak', state: `${pct}%`, ready: active || pct > 20 };
    default:
      return null;
  }
}
