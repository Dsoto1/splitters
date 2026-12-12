/**
 * Which controller a seat reads (split screen, docs/SPLIT_SCREEN.md section 3: one device, one seat).
 * `'first'`: the first connected pad with the standard layout, as the game has always read it (one seat).
 * A number: that pad's index in the browser's list, once seats are bound to their own pads.
 * `'none'`: no pad (the keyboard and mouse's seat while the pads are other seats').
 */
export type PadChoice = 'first' | 'none' | number;

/** A seat's pad now, or null: connected and with the standard layout. */
export function seatPad(choice: PadChoice = 'first'): Gamepad | null {
  if (choice === 'none') return null;
  const pads = navigator.getGamepads?.() ?? [];
  if (choice !== 'first') {
    const g = pads[choice];
    return g?.connected && g.mapping === 'standard' ? g : null;
  }
  for (const g of pads) if (g?.connected && g.mapping === 'standard') return g;
  return null;
}

/**
 * Which device each of `n` seats reads when nobody has chosen (split screen, step 2): with fewer pads than seats the
 * first seat is the keyboard and mouse and the pads go to the others in order; with a pad for everyone, seat 1's is
 * the first pad and so on (the first seat keeps the keyboard and mouse as well).
 */
export function defaultPads(n: number, pads: readonly number[]): PadChoice[] {
  if (n <= 1) return ['first'];
  const keys = pads.length < n;
  return Array.from({ length: n }, (_, i) => (keys ? (i === 0 ? 'none' : (pads[i - 1] ?? 'none')) : pads[i]!));
}

/** The connected standard pads' indices, in the browser's order. */
export function standardPads(): number[] {
  const out: number[] = [];
  for (const g of navigator.getGamepads?.() ?? []) if (g?.connected && g.mapping === 'standard') out.push(g.index);
  return out;
}

/**
 * Whether this device offers split screen (the menu's Split screen and Match setup's Players tab): a TV or a
 * computer always; a phone or tablet (touch only) only while a controller is connected, as a seat after the first
 * needs one (owner, 2026-12-11: an iPad with a pad can use it). `touch`: isTouchDevice(); `pads`: standardPads().length.
 */
export function splitScreenOffered(touch: boolean, pads: number): boolean {
  return !touch || pads > 0;
}
