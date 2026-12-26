import { NPC_ID_BASE } from '@tiletrigger/shared';
import type { MinimapBlip } from './minimap.ts';

/** The most enemy dots a UAV sweep puts on one minimap: the nearest ones when there are more (a horde's). */
export const UAV_MAX_ENEMIES = 64;

/**
 * A UAV sweep's dots (items.ts: every enemy and hostile NPC, alive, on the minimap) for the player in `slot`
 * (HU03, docs/audits/gpt/HUD.md). Until 2026-12-15 the sweep stopped once the minimap's whole list (teammates, the
 * squad's, objectives, pings) passed 64, in pose order, so in a big match it could leave out the enemy two metres away;
 * now the cap counts enemies alone and keeps the nearest to the player (their pose; without one, pose order).
 */
export function uavEnemyBlips(
  slot: number,
  poses: readonly { slot: number; x: number; z: number; alive: boolean }[],
  isAlly: (slot: number) => boolean,
  teamIndex: (slot: number) => number,
): MinimapBlip[] {
  const enemies = poses.filter((p) => p.slot !== slot && p.alive && !(p.slot < NPC_ID_BASE && isAlly(p.slot)));
  if (enemies.length > UAV_MAX_ENEMIES) {
    const me = poses.find((p) => p.slot === slot);
    if (me) {
      const d = (p: { x: number; z: number }) => (p.x - me.x) ** 2 + (p.z - me.z) ** 2;
      enemies.sort((a, b) => d(a) - d(b));
    }
    enemies.length = UAV_MAX_ENEMIES;
  }
  return enemies.map((p) => {
    const sym = p.slot < NPC_ID_BASE ? teamIndex(p.slot) : -1;
    return { x: p.x, z: p.z, color: '#ff3b3b', live: true, ...(sym >= 0 ? { sym } : {}) };
  });
}
