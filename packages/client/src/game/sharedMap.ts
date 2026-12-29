/**
 * The map three players share (docs/SPLIT_SCREEN.md, "Three players"; docs/design/2026-12-24-hud-three.md): only what a
 * player of either side sees marked in their own view (modeHud.ts), as the three may be on both. Never a teammate, a
 * ping or a contact, nor what one side alone is shown: a hostage being led, a bomb carried or dropped.
 */
import { BOMB_PLANTED, BT_OBJ_ACTIVE, BT_OBJ_PLANTED, FLAG_HOME, HOSTAGE_WAITING, type MapDocument, type ModeSnapshot } from '@tiletrigger/shared';
import type { MinimapBlip } from './minimap.ts';
import { BT_COLORS } from './flagVisuals.ts';

export interface SharedMapInput {
  md: ModeSnapshot | undefined;
  map: MapDocument;
  /** The teams' colours, in the match's order. */
  colors: readonly string[];
  /** Where each team's flag stands at home ([x, z] by team). */
  flagHomes: ReadonlyMap<number, readonly [number, number]>;
}

/** The match's public objectives, in the colours and signs of the markers in the views. */
export function sharedMarks({ md, map, colors, flagHomes }: SharedMapInput): MinimapBlip[] {
  if (!md) return [];
  const out: MinimapBlip[] = [];
  const add = (x: number, z: number, color: string, label: string) => out.push({ x, z, color, label });
  for (const h of md.hg ?? []) if (h[4] === HOSTAGE_WAITING) add(h[0], h[2], '#e8d8a0', 'H');
  if (md.bm) {
    if (md.bm[0] === BOMB_PLANTED) add(md.bm[1], md.bm[3], '#ff4a3a', '✱');
    else for (const e of map.entities) if (e.kind === 'bombsite') add(e.position[0], e.position[2], '#ff7a2a', e.label);
  }
  const hill = md.hl && map.entities[md.hl[0]];
  if (md.hl && hill) add(hill.position[0], hill.position[2], colors[md.hl[1]] ?? (md.hl[1] === -2 ? '#ffb03b' : '#f2f2f2'), '▲');
  for (const [ti, [x, z]] of md.fl ? flagHomes : []) add(x, z, colors[ti] ?? '#f2f2f2', '⌂');
  for (const [ti, state, x, , z] of md.fl ?? []) if (state !== FLAG_HOME) add(x, z, colors[ti] ?? '#f2f2f2', '⚑');
  for (const [i, state] of md.bo ?? []) {
    const e = map.entities[i];
    if (e?.kind === 'objective' && (state === BT_OBJ_ACTIVE || state === BT_OBJ_PLANTED)) add(e.position[0], e.position[2], state === BT_OBJ_PLANTED ? '#ff4a3a' : BT_COLORS[e.objective], e.label);
  }
  return out;
}

/**
 * Points moved apart until no two are closer than `gap`, each no further than that takes (players at one spawn: every
 * number stays readable). In place, the same for the same points.
 */
export function spreadApart(points: { x: number; y: number }[], gap: number): void {
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (let i = 0; i < points.length; i++) {
      for (let j = i + 1; j < points.length; j++) {
        const [a, b] = [points[i]!, points[j]!];
        let dx = b.x - a.x;
        const dy = b.y - a.y;
        let d = Math.hypot(dx, dy);
        if (d >= gap - 0.01) continue;
        // (On the very same spot: side by side.)
        if (d < 0.01) [dx, d] = [1, 1];
        const push = (gap - (Math.hypot(b.x - a.x, dy) < 0.01 ? 0 : d)) / 2;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
        moved = true;
      }
    }
    if (!moved) return;
  }
}

/** Where a mark goes so that no arrow hides it: its own place, or the nearest of eight round the arrows on it that is free. */
export function clearOf(mark: { x: number; y: number }, arrows: readonly { x: number; y: number }[], gap: number): { x: number; y: number } {
  const free = (x: number, y: number) => arrows.every((a) => Math.hypot(a.x - x, a.y - y) >= gap - 0.01);
  if (free(mark.x, mark.y)) return mark;
  let best = mark;
  let least = Infinity;
  for (const a of arrows) {
    for (let i = 0; i < 8; i++) {
      // (Above first.)
      const [x, y] = [a.x + Math.sin((i * Math.PI) / 4) * gap, a.y - Math.cos((i * Math.PI) / 4) * gap];
      const d = Math.hypot(x - mark.x, y - mark.y);
      if (d < least - 0.01 && free(x, y)) [best, least] = [{ x, y }, d];
    }
  }
  return best;
}
