/**
 * HUD writes that skip a value already shown (docs/perf/2026-12-13-split-baseline.md, quick win 1). Setting an
 * element's text to the text it already has still replaces its text node, and the page then restyles and lays out
 * that part of the HUD again; every frame, for every seat's HUD. A changed value is written at once, so no feedback
 * is ever late.
 */

import { perfOn } from './perfSwitches.ts';

/** Anything with a text (an element, or a stand-in in tests). */
interface HasText {
  textContent: string | null;
  firstChild?: unknown;
  lastChild?: unknown;
}

/** Anything with an inline style (an element, or a stand-in in tests). */
interface HasStyle {
  style: { getPropertyValue(name: string): string; setProperty(name: string, value: string): void };
}

/**
 * `el`'s text set to `text`, unless it already is. Written into the text node that is there: a node put in or taken
 * out anywhere in the HUD has the page work out its `:has()` rules again and restyle the whole HUD (some 215
 * elements), at once if a canvas then draws text (the minimap's signs, every picture of a match with bases). A text
 * coming up or going out is still put in or taken out (`:empty` rules go by it).
 */
export function setText(el: HasText, text: string): void {
  if (el.textContent === text) return;
  const node = el.firstChild as { nodeType: number; data: string } | null | undefined;
  if (text && node?.nodeType === 3 && node === el.lastChild && perfOn('hudtext')) node.data = text;
  else el.textContent = text;
}

/** `el` hidden or shown, unless it already is (setting `hidden` to what it is still writes the attribute). */
export function setHidden(el: { hidden: boolean }, hidden: boolean): void {
  if (el.hidden !== hidden) el.hidden = hidden;
}

/** `el`'s tooltip set to `title`, unless it already is. */
export function setTitle(el: { title: string }, title: string): void {
  if (el.title !== title) el.title = title;
}

/** `el`'s inline style property `name` (CSS name: `width`, `opacity`) set to `value`, unless it already is. */
export function setStyle(el: HasStyle, name: string, value: string): void {
  if (el.style.getPropertyValue(name) !== value) el.style.setProperty(name, value);
}

/**
 * An opacity as the page writes it back (three decimals at most, no trailing zeros), so comparing with what is set
 * works: the browser keeps an inline opacity to about six places, and a fade's 0.33333333 never read back equal.
 * A thousandth of opacity can't be seen.
 */
export function opacityText(o: number): string {
  return String(Math.round(Math.max(0, Math.min(1, o)) * 1000) / 1000);
}
