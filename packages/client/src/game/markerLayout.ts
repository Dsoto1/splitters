import type { ScreenMarker } from "./hud.ts";

/**
 * Objective markers laid out on a HUD (modeHud.ts; docs/GAME_MODES.md, "On the HUD"): kept below the mode's status line, and
 * their labels never piled on each other.
 *
 * A marker is its icon (22 px) over its label (a 12 px line): drawn upward from its point on screen, or, as an arrow at
 * the edge, the arrow over both, centred on it (style.css `.mode-marker`). A target you stand beside projects near the
 * top of the screen, where Breakthrough's status line and its Use hint are: it is pushed down below the line. Where
 * labels would overlap (Hostage Rescue's hostages in one room), the nearest keeps its label and the others are drawn as
 * their icon alone.
 */

/** A marker's height (px): its icon and its label. */
export const MARKER_H = 37;
/** An edge marker's (px): its arrow too (centred on its point). */
export const EDGE_MARKER_H = 53;
/** Its label's line (px). */
export const LABEL_H = 15;
/** A label character's width, about (px: 12 px display type). */
export const LABEL_CHAR_W = 6.8;
/** Space kept clear below the status line (px). */
const GAP = 4;

/** The markers laid out (new objects, in the order given): pushed below `below` (px down the view), labels uncrowded. */
export function layoutMarkers(
  list: readonly ScreenMarker[],
  o: { below: number },
): ScreenMarker[] {
  const out = list.map((m) => {
    const edge = m.edge !== undefined;
    const top = o.below + GAP + (edge ? EDGE_MARKER_H / 2 : MARKER_H);
    return m.y < top ? { ...m, y: top } : { ...m };
  });
  // Labels, nearest first (markers without a distance after, in their order): one that meets a kept label goes.
  const kept: { l: number; r: number; t: number; b: number }[] = [];
  const order = out
    .map((m, i) => ({ m, i }))
    .sort(
      (a, b) => (a.m.dist ?? Infinity) - (b.m.dist ?? Infinity) || a.i - b.i,
    );
  for (const { m } of order) {
    if (!m.label) continue;
    const half = (m.label.length * LABEL_CHAR_W) / 2;
    const bottom = m.edge !== undefined ? m.y + EDGE_MARKER_H / 2 : m.y;
    const box = {
      l: m.x - half,
      r: m.x + half,
      t: bottom - LABEL_H,
      b: bottom,
    };
    if (
      kept.some((k) => box.l < k.r && box.r > k.l && box.t < k.b && box.b > k.t)
    )
      m.label = "";
    else kept.push(box);
  }
  return out;
}
