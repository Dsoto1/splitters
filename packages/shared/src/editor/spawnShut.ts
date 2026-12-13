import { boxesOverlap, type WorldBox } from '../map/geometry.ts';
import type { MapDocument } from '../map/schema.ts';

/**
 * The box a spawn point's player needs clear: this far above its feet, this half-size. The validator's
 * `spawn.blocked` check (nav/index.ts, validateNavigation) tests the same box against the level's colliders.
 */
export const SPAWN_BODY = { up: 1, half: { x: 0.25, y: 0.5, z: 0.25 } } as const;

/**
 * The spawn points (their ids) a build would shut inside something solid (the house walkthrough, 2026-12-12: a wall
 * drawn through a spawn said nothing until Validation did). `boxes`: what the build adds, as played.
 *
 * Only upright boxes are looked at: a ramp or a pitched roof is a tilted box, a round column a turned one, and their
 * bounds would warn about a spawn that only stands beside or under them. Validation, which tests the real shapes,
 * still names those.
 */
export function spawnsShutIn(doc: Pick<MapDocument, 'entities'>, boxes: readonly WorldBox[]): string[] {
  const upright = boxes.filter((b) => !b.yaw && !b.pitch && !b.roll);
  if (!upright.length) return [];
  const { up, half } = SPAWN_BODY;
  return doc.entities.filter((e) => e.kind === 'spawn' && boxesOverlap(upright, { x: e.position[0], y: e.position[1] + up, z: e.position[2] }, half)).map((e) => e.id);
}

/** Names as a short list: "Spawn 1", "Spawn 1 and Spawn 2", "Spawn 1, Spawn 2 and 3 more". */
export function shortList(names: readonly string[], most = 2): string {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= most) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, most).join(', ')} and ${names.length - most} more`;
}
