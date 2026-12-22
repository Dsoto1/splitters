import type { ModeHost } from './types.ts';

/**
 * A new round (or Fort Wars phase): everyone back at their own spawns, as at the match's start. All leave the field
 * before the first comes back: a squad spawn puts a player beside a teammate still standing, and until their own turn
 * last round's survivors stood where they finished (docs/GAME_MODES.md, "A new round").
 */
export function respawnEveryone(host: ModeHost): void {
  const all = host.combatants();
  for (const c of all) c.alive = false;
  for (const c of all) host.respawn(c);
}
