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

/**
 * Whether a structure's copies are outlined and tagged as linked ("⛓ Gatehouse 2/3"; docs/STRUCTURE_DESIGNER.md
 * section 6): only where there is another copy to show. A building with one copy has nothing linked: its tag
 * ("⛓ Building 1/1") and a second gold frame over the selection's own said nothing (the house walkthrough).
 */
export function linkedCopiesShown(copies: number): boolean {
  return copies > 1;
}
