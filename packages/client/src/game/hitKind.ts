import { SHIELD_ZONE, type GameEvent } from '@tiletrigger/shared';

/**
 * What your hit met (GUNPLAY_SPEC §21): the body, a head, armour, or a shield that took all of it. One rule for the
 * crosshair's marker (session.ts hitFeedback) and the hit's sound (sessionAudio.ts), so the two never disagree.
 */
export type HitKind = 'body' | 'head' | 'armor' | 'shield';

/**
 * One shot's hits as one kind; null when it hit nobody. `hits`: whom each pellet struck (null: nobody, or not yet),
 * `zones`: where (parallel to `hits`; absent: the body), `armor`: a pellet of it met armour, `guarded`: who is under
 * spawn protection now.
 *
 * A pellet is a shield's when its target is under spawn protection, or when it landed on a raised shield's face (zone 4,
 * docs/GUNPLAY_SPEC.md "Shields that block": that one may let a little through). Only when every pellet is, the shot is a
 * shield hit; else the pellets that got past say what it was: a head before armour before the body.
 */
export function hitKind(hits: readonly (number | null | undefined)[], zones: readonly number[] | undefined, armor: boolean, guarded: (slot: number) => boolean): HitKind | null {
  let struck = false;
  let past = false;
  let head = false;
  for (let i = 0; i < hits.length; i++) {
    const h = hits[i];
    if (h === null || h === undefined) continue;
    struck = true;
    if (tookByShield(h, zones?.[i], guarded)) continue;
    past = true;
    if (zones?.[i] === 1) head = true;
  }
  if (!struck) return null;
  if (!past) return 'shield';
  return head ? 'head' : armor ? 'armor' : 'body';
}

/** A blow's kind (a blade, a fist, a foot): `blocked` when the match says it met the face of a raised shield (`bl`). */
export const blowKind = (slot: number, blocked: boolean, guarded: (slot: number) => boolean): HitKind => (blocked || guarded(slot) ? 'shield' : 'body');

/** Whether a shield took this one pellet: its target's spawn protection, or the face of the shield they hold up. */
export const tookByShield = (slot: number, zone: number | undefined, guarded: (slot: number) => boolean): boolean => zone === SHIELD_ZONE || guarded(slot);

/**
 * A bolt, an arrow or a nail that landed (the `land` event): what it met, told to its shooter as a round's is; null when
 * it hurt nobody (no `z`: a wall, a heal, a frost; an older host says none).
 */
export const landKind = (ev: Extract<GameEvent, { e: 'land' }>, guarded: (slot: number) => boolean): HitKind | null => (ev.z === undefined || ev.hit === ev.s ? null : hitKind([ev.hit], [ev.z], !!ev.ar, guarded));

/** Which shot a landed projectile is of, for what is said once a shot: below every input number a round goes by (`q`). */
export const landShot = (ev: Extract<GameEvent, { e: 'land' }>): number | undefined => (ev.n === undefined ? undefined : -1 - ev.n);
