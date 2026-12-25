/**
 * Two players on one screen: one view above the other, or side by side (docs/SPLIT_SCREEN.md, section 2; owner,
 * 2026-12-23: "stacked (default) and side by side both stay"). Options → Display writes the choice; the match reads it
 * as it splits the screen, and again when the choice or the window's size changes (session.ts).
 */
import { readSetting, writeSetting } from './graphicsSettings.ts';

export const TWO_LAYOUTS = ['auto', 'stacked', 'side'] as const;
export type TwoLayout = (typeof TWO_LAYOUTS)[number];
export const TWO_LAYOUT_LABELS: Record<TwoLayout, string> = { auto: 'Automatic', stacked: 'Top and bottom', side: 'Side by side' };

const KEY = 'tiletrigger.twoLayout';
/** Fired on the window when the choice changes: a match under way lays its views out again. */
export const TWO_LAYOUT_EVENT = 'tiletrigger:two-layout';

export function loadTwoLayout(): TwoLayout {
  const v = readSetting(KEY);
  return TWO_LAYOUTS.find((l) => l === v) ?? 'auto';
}

/** True when stored; false when it lasts for this visit only (graphicsSettings.ts writeSetting). */
export function saveTwoLayout(l: TwoLayout): boolean {
  const stored = writeSetting(KEY, l);
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(TWO_LAYOUT_EVENT));
  return stored;
}

/** A window wider than this for its height puts two players side by side by itself: each half is still wide. */
const WIDE = 2;

/** Lower than this, one above the other has no room for a touch player's stick and buttons (style.css: a tablet's places from here). */
const TOUCH_STACKED = 700;

/** Whether the first plays by touch on a screen that low (a phone): Options says what top and bottom costs there. */
export const phoneTouch = (touch: boolean, w: number, h: number): boolean => touch && Math.min(w, h) < TOUCH_STACKED;

/** Whether `n` players on a `w` x `h` window stand side by side (only two ever do). `touch`: the first plays by touch. */
export function sideBySide(n: number, choice: TwoLayout, w: number, h: number, touch = false): boolean {
  if (n !== 2 || choice === 'stacked') return false;
  return choice === 'side' || w > h * WIDE || (touch && h < TOUCH_STACKED);
}
