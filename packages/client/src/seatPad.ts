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

/** Makers by USB vendor id, for a controller the browser names only by its numbers. */
const PAD_MAKERS: Record<string, string> = { '045e': 'Xbox controller', '054c': 'PlayStation controller', '057e': 'Nintendo controller', '046d': 'Logitech controller', '2dc8': '8BitDo controller', '0f0d': 'Hori controller', '0e6f': 'PDP controller', '24c6': 'PowerA controller', '28de': 'Steam controller' };

/**
 * A controller's name for a person (the couch screen's cards), from the browser's `Gamepad.id`: Chromium's
 * "Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)", Firefox's "045e-0b13-Xbox Wireless
 * Controller", Safari's plain name. The name without the numbers and "STANDARD GAMEPAD"; where none is left, the maker
 * by its vendor id; else null (the card then says "Controller 2" alone).
 */
export function padName(id: string | null | undefined): string | null {
  if (!id) return null;
  const vendor = /Vendor:\s*([0-9a-f]{4})/i.exec(id)?.[1] ?? /^([0-9a-f]{4})-[0-9a-f]{4}-/i.exec(id)?.[1] ?? null;
  let name = id
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^[0-9a-f]{4}-[0-9a-f]{4}-/i, '')
    .replace(/STANDARD GAMEPAD/gi, ' ')
    .replace(/\b(vendor|product)\s*:?\s*[0-9a-f]{4}\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Names that say nothing about the controller.
  if (/^(unknown|usb|generic|wireless|xinput|hid)?\s*(gamepad|controller|device)?$/i.test(name)) name = '';
  if (name.length > 32) name = `${name.slice(0, 31).trimEnd()}…`;
  return name || (vendor ? (PAD_MAKERS[vendor.toLowerCase()] ?? null) : null);
}

/** The name of the browser's controller at `index` now (padName), or null. */
export function padNameAt(index: number): string | null {
  try {
    return padName(navigator.getGamepads?.()[index]?.id);
  } catch {
    return null;
  }
}

/** Whose names the buttons carry: Xbox's, which the game's own hints are written in, PlayStation's or Nintendo's. */
export type PadLayout = 'xbox' | 'playstation' | 'nintendo';

/** The layout of a controller by the browser's `Gamepad.id` (its maker's number, else its name); Xbox's for any other. */
export function padLayout(id: string | null | undefined): PadLayout {
  const vendor = (/Vendor:\s*([0-9a-f]{4})/i.exec(id ?? '')?.[1] ?? /^([0-9a-f]{4})-[0-9a-f]{4}-/i.exec(id ?? '')?.[1])?.toLowerCase();
  if (vendor === '054c' || /dualsense|dualshock|playstation/i.test(id ?? '')) return 'playstation';
  if (vendor === '057e' || /nintendo|joy-con|switch pro|^pro controller/i.test(id ?? '')) return 'nintendo';
  return 'xbox';
}

/** Each button by its place on the controller. (Nintendo's A and B, and X and Y, stand the other way round.) */
const PAD_WORDS: Record<Exclude<PadLayout, 'xbox'>, Readonly<Record<string, string>>> = {
  playstation: { A: 'Cross', B: 'Circle', X: 'Square', Y: 'Triangle', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', View: 'Share', Menu: 'Options' },
  nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', View: '−', Menu: '+' },
};

/** A hint's button in the words of the controller `id` ("LT + B" on a PlayStation controller: "L2 + Circle"). `hint` holds buttons only, no sentence. */
export function padWords(hint: string, id: string | null | undefined): string {
  const layout = padLayout(id);
  if (layout === 'xbox') return hint;
  // (The DualSense calls the same button Create.)
  const words = layout === 'playstation' && /dualsense|0ce6|0df2/i.test(id ?? '') ? { ...PAD_WORDS.playstation, View: 'Create' } : PAD_WORDS[layout];
  return hint.replace(/\b(LB|RB|LT|RT|View|Menu|[ABXY])\b/g, (b) => words[b] ?? b);
}
