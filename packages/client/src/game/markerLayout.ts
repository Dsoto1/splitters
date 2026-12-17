import type { ScreenMarker } from './hud.ts';

/**
 * Objective markers laid out on a HUD (modeHud.ts; docs/GAME_MODES.md, "On the HUD"): kept below the mode's status
 * line, and never piled on each other.
 *
 * A marker is its icon (22 px) over its label (a 12 px line): drawn upward from its point on screen, or, as an arrow at
 * the edge, the arrow over both, centred on it (style.css `.mode-marker`). A target you stand beside projects near the
 * top of the screen, where Breakthrough's status line and its Use hint are: it is pushed down below the line. Where
 * markers meet (Hostage Rescue's hostages in one room), the nearer wins: a farther one's label that would meet a nearer
 * one's label or icon goes (its icon stays), and a farther one whose icon would sit on a nearer one's label is not
 * drawn (the nearer stands for both). Edge arrows always stay: each points its own way.
 */

/** A marker's height (px): its icon and its label. */
export const MARKER_H = 37;
/** An edge marker's (px): its arrow too (centred on its point). */
export const EDGE_MARKER_H = 53;
/** Its label's line (px). */
export const LABEL_H = 15;
/** Its icon's (px), and about its width. */
const ICON_H = 22;
const ICON_W = 22;
/** A label character's width, about (px: 12 px display type). */
export const LABEL_CHAR_W = 6.8;
/** Space kept clear below the status line (px). */
const GAP = 4;

interface Box {
  l: number;
  r: number;
  t: number;
  b: number;
}
const meets = (a: Box, list: readonly Box[]) => list.some((k) => a.l < k.r && a.r > k.l && a.t < k.b && a.b > k.t);

/** The markers laid out (new objects, in the order given): pushed below `below` (px down the view), uncrowded. */
export function layoutMarkers(list: readonly ScreenMarker[], o: { below: number }): ScreenMarker[] {
  const out = list.map((m) => {
    const edge = m.edge !== undefined;
    const top = o.below + GAP + (edge ? EDGE_MARKER_H / 2 : MARKER_H);
    return m.y < top ? { ...m, y: top } : { ...m };
  });
  // Nearest first (markers without a distance after, in their order).
  const labels: Box[] = [];
  const icons: Box[] = [];
  const order = out.map((m, i) => ({ m, i })).sort((a, b) => (a.m.dist ?? Infinity) - (b.m.dist ?? Infinity) || a.i - b.i);
  for (const { m } of order) {
    const edge = m.edge !== undefined;
    const bottom = edge ? m.y + EDGE_MARKER_H / 2 : m.y;
    const icon = { l: m.x - ICON_W / 2, r: m.x + ICON_W / 2, t: bottom - LABEL_H - ICON_H, b: bottom - LABEL_H };
    if (!edge && m.icon && meets(icon, labels)) {
      m.icon = '';
      m.label = '';
      continue;
    }
    // (Its own label is checked against the nearer markers' icons only.)
    const nearer = icons.slice();
    if (m.icon) icons.push(icon);
    if (!m.label) continue;
    const half = (m.label.length * LABEL_CHAR_W) / 2;
    const label = { l: m.x - half, r: m.x + half, t: bottom - LABEL_H, b: bottom };
    if (meets(label, labels) || meets(label, nearer)) m.label = '';
    else labels.push(label);
  }
  return out;
}
