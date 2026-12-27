import { SHIELD_ZONE } from '@tiletrigger/shared';
import { blowKind, tookByShield } from './hitKind.ts';

/**
 * What a hit is drawn as (GUNPLAY_SPEC §21; PROTECTED-HIT, 2026-12-27), by the rule the marker and the ping go by
 * (hitKind.ts): somebody under spawn protection is struck as a raised shield is, a strike and no blood. The match's events
 * say the ordinary zone, so ask as a message is read, with the protected of that message: a round is drawn as it lands,
 * up to a second later, and by then they may no longer be protected, or only just.
 */
export const drawnZone = (victim: number | null, zone: number, guarded: (slot: number) => boolean): number => (victim !== null && tookByShield(victim, zone, guarded) ? SHIELD_ZONE : zone);

/** Whether a blow draws blood: a blade's (`u`: a fist, a foot) that met neither a shield nor protection. */
export const cuts = (ev: { hit: number | null; u?: number; bl?: number }, guarded: (slot: number) => boolean): boolean => ev.hit !== null && !ev.u && blowKind(ev.hit, !!ev.bl, guarded) !== 'shield';
