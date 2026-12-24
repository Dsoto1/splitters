/**
 * How many lines the kill feed keeps. Desktop and tall screens: 5. A phone sideways (touch, at most SHORT_SCREEN
 * CSS px tall): 3, so the feed never reaches the Weapons button or the ammo panel above Reload (docs/MOBILE_AUDIT.md,
 * proposal 12). A window narrower than NARROW_WINDOW without touch: 3 as well, beside the score and above the mode's line
 * (style.css, "A small window").
 */
export const FEED_LINES = 5;
export const SHORT_FEED_LINES = 3;
export const SHORT_SCREEN = 480;
export const NARROW_WINDOW = 1200;

export function feedLines(touch: boolean, height: number, width = Infinity): number {
  return (touch ? height <= SHORT_SCREEN : width < NARROW_WINDOW) ? SHORT_FEED_LINES : FEED_LINES;
}
