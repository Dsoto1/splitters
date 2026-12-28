/**
 * Labels drawn over MapMaker's view at a point of the map (a structure's "⛓ Gatehouse 2/3" tag, a problem's pin, the
 * designer's Front mark): where one may sit. The canvas runs under the side panels and the tool bar, its hint line
 * and the level strip float over it, so a label is shown only where all of it is on open view (the house
 * walkthrough, 2026-12-12: a building's tag sat over the tool bar).
 */
export interface ScreenRect {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** The panels floating over the view (editor.css `#ed-overlay`, `#ed-levels`), by element id. */
export const VIEW_COVER_IDS = ['ed-toolbar', 'ed-toolhint', 'ed-levels'] as const;

/** Whether a label's box is all inside the open part of the view (`area`) and clear of the panels over it (`covers`). */
export function labelFits(box: ScreenRect, area: ScreenRect, covers: readonly ScreenRect[] = []): boolean {
  if (box.left < area.left || box.right > area.right || box.top < area.top || box.bottom > area.bottom) return false;
  return !covers.some((c) => box.left < c.right && box.right > c.left && box.top < c.bottom && box.bottom > c.top);
}

/** How many square px of a box lie over another. */
const over = (a: ScreenRect, b: ScreenRect): number => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));

/**
 * Where a question of `w` × `h` px stands in the window (its left and top): beside the pointer, or under the control it came
 * from, and off the wall it is about, as one sees that (`wall`), so one can still look at it: next to the wall where the
 * pointer's sides are all over it (a phone's narrow window), at an edge of the window where that is as well.
 */
export function questionSpot(q: { w: number; h: number }, win: { w: number; h: number }, at: ScreenRect | { x: number; y: number }, wall: ScreenRect | null): { left: number; top: number } {
  const [m, gap] = [8, 12];
  const control = 'x' in at ? null : at;
  const [x, y] = 'x' in at ? [at.x, at.y] : [(at.left + at.right) / 2, at.top];
  const beside = control ? [[control.right - q.w, control.bottom + 4], [control.right - q.w, control.top - q.h - 4]] : [[x + gap, y + gap], [x + gap, y - q.h - gap], [x - q.w - gap, y + gap], [x - q.w - gap, y - q.h - gap]];
  const mid = x - q.w / 2;
  const spots = [...beside, ...(wall ? [[mid, wall.bottom + m], [mid, wall.top - q.h - m], [wall.right + m, y], [wall.left - q.w - m, y]] : []), [mid, win.h], [mid, 0]].map(([left, top]) => ({ left: Math.round(Math.max(m, Math.min(left!, win.w - q.w - m))), top: Math.round(Math.max(m, Math.min(top!, win.h - q.h - m))) }));
  const covers = (s: { left: number; top: number }) => [wall, control].reduce((n, r) => n + (r ? over({ ...s, right: s.left + q.w, bottom: s.top + q.h }, r) : 0), 0);
  return spots.reduce((best, s) => (covers(s) < covers(best) ? s : best));
}

/**
 * Whether a structure's copies are outlined and tagged as linked ("⛓ Gatehouse 2/3"; docs/STRUCTURE_DESIGNER.md
 * section 6): only where there is another copy to show. A building with one copy has nothing linked: its tag
 * ("⛓ Building 1/1") and a second gold frame over the selection's own said nothing (the house walkthrough).
 */
export function linkedCopiesShown(copies: number): boolean {
  return copies > 1;
}
