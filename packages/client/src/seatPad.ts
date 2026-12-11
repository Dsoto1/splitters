/**
 * Which controller a seat reads (split screen, docs/SPLIT_SCREEN.md section 3: one device, one seat).
 * `'first'`: the first connected pad with the standard layout, as the game has always read it (one seat).
 * A number: that pad's index in the browser's list, once seats are bound to their own pads.
 */
export type PadChoice = 'first' | number;

/** A seat's pad now, or null: connected and with the standard layout. */
export function seatPad(choice: PadChoice = 'first'): Gamepad | null {
  const pads = navigator.getGamepads?.() ?? [];
  if (choice !== 'first') {
    const g = pads[choice];
    return g?.connected && g.mapping === 'standard' ? g : null;
  }
  for (const g of pads) if (g?.connected && g.mapping === 'standard') return g;
  return null;
}
