/**
 * What the player used last: keyboard and mouse, or a controller. Menus show
 * the matching glyphs (Esc / Q E / ↵, or B / LB RB / A): the root element
 * carries `data-input="kbm" | "pad"` and style.css hides the other set. On a touch screen it carries `data-keys` too from
 * the first Tab or arrow key on: until then nothing there is ringed as in focus (menuDesign.css).
 * A controller press also reaches `onPadPress` listeners (the main menu's
 * navigation) with the index of the pad it came from, so a menu can go by whose
 * controller it was (split screen: Player 1 picks the match); the pause menu
 * reads the pad itself each frame.
 */
import { type PadChoice } from './seatPad.ts';
import { DirRepeat, scrollStep, stickDir, type Dir } from './frontend/padNav.ts';

export type InputMode = 'kbm' | 'pad';

/** Standard-mapping gamepad buttons. */
export const PAD = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, start: 9, up: 12, down: 13, left: 14, right: 15 } as const;

const DIR_BUTTON: Record<Dir, number> = { up: PAD.up, down: PAD.down, left: PAD.left, right: PAD.right };

let mode: InputMode = 'kbm';
const scrollListeners = new Set<(px: number, pad: number) => void>();
let lastPoll = 0;
const modeListeners = new Set<(m: InputMode) => void>();
const padListeners = new Set<(button: number, pad: number) => void>();
let installed = false;
let polling = false;
/** Each connected pad's buttons last frame and its held direction, by its index in the browser's list. */
const pads = new Map<number, { prev: boolean[]; held: DirRepeat }>();
/** What the browser calls each pad seen, by the same index. */
const padIds = new Map<number, string>();
/** The pad pressed or moved last (its index), or null: none yet. */
let lastPad: number | null = null;
/** A finger was used last, not a key, a mouse or a controller (so it starts: a phone's page may never hear anything else). */
let finger = true;

export function inputMode(): InputMode {
  return mode;
}

/** The pad the first player reads in a match: 'none' while every controller is another player's (split screen). */
let firstPad: PadChoice = 'first';

/** Which pad is the first player's (the session says as the screen's other players sit down, and again as they go). */
export function setFirstPad(choice: PadChoice): void {
  firstPad = choice;
}

/** `hintMode` as a rule: what was used last, unless the first player has no controller of their own. */
export const hintModeFor = (last: InputMode, first: PadChoice): InputMode => (first === 'none' ? 'kbm' : last);

/**
 * Whose buttons the first player's in-game hints show (keyBindings.ts `hintKey`): their own device's. With the
 * keyboard and mouse theirs and the controllers other players' (split screen), another player's button press must not
 * turn the first player's key hints into a controller's. The menus still go by what was used last (`inputMode`):
 * whoever opened one is the one reading it.
 */
export function hintMode(): InputMode {
  return hintModeFor(mode, firstPad);
}

/** What the browser calls the first player's controller (`Gamepad.id`), for its buttons' names (seatPad.ts padWords); null: none used yet. */
export function hintPadId(): string | null {
  return padIds.get(typeof firstPad === 'number' ? firstPad : (lastPad ?? -1)) ?? null;
}

/**
 * Whether the first player's in-game hints may name the buttons on the screen: a finger was used last. Only means
 * something on a device that has those buttons (keyBindings.ts `touchHints`); a finger on the glass takes the hints back
 * from a controller (`mode`), a key or a mouse takes them from the finger.
 */
export function fingerLast(): boolean {
  return finger && hintMode() !== 'pad';
}

function setMode(m: InputMode): void {
  if (m === mode) return;
  mode = m;
  document.documentElement.dataset.input = m;
  for (const f of modeListeners) f(m);
}

/** Called when the mode changes; returns the unsubscribe. */
export function onInputMode(f: (m: InputMode) => void): () => void {
  modeListeners.add(f);
  return () => modeListeners.delete(f);
}

/**
 * Called each frame a right stick leans past its dead zone, with the pixels to scroll this frame (down positive) and
 * that pad's index; returns the unsubscribe.
 */
export function onPadScroll(f: (px: number, pad: number) => void): () => void {
  scrollListeners.add(f);
  return () => scrollListeners.delete(f);
}

/**
 * Called on each controller button press (edge, standard mapping) with the index of the pad it came from (its place
 * in `navigator.getGamepads()`); returns the unsubscribe. The d-pad and the left stick come as the d-pad's buttons,
 * and repeat while held: once, again after a short delay, then at a steady rate. Every connected pad is read, each
 * on its own (I02, 2026-12-15: reading only the first one, a second player's pad plugged in at a lower index took
 * the menus from the one that opened them).
 */
export function onPadPress(f: (button: number, pad: number) => void): () => void {
  padListeners.add(f);
  return () => padListeners.delete(f);
}

/** The index of the controller pressed or moved last, or null (none since the page opened). */
export function lastPadIndex(): number | null {
  return lastPad;
}

/** Each listener hears it; one that fails is reported as any error on the page, and the controllers go on being read. */
function tell(listeners: ReadonlySet<(value: number, pad: number) => void>, value: number, pad: number): void {
  for (const f of listeners) {
    try {
      f(value, pad);
    } catch (e) {
      reportError(e);
    }
  }
}

function poll(): void {
  const now = performance.now();
  const dt = Math.min(0.1, lastPoll ? (now - lastPoll) / 1000 : 0);
  lastPoll = now;
  const seen = new Set<number>();
  for (const pad of navigator.getGamepads?.() ?? []) {
    if (!pad?.connected || pad.mapping !== 'standard' || seen.has(pad.index)) continue;
    seen.add(pad.index);
    padIds.set(pad.index, pad.id);
    let st = pads.get(pad.index);
    if (!st) pads.set(pad.index, (st = { prev: [], held: new DirRepeat() }));
    const down = pad.buttons.map((b) => b.pressed);
    const moved = pad.axes.some((a) => Math.abs(a) > 0.5);
    if (moved || down.some(Boolean)) {
      setMode('pad');
      lastPad = pad.index;
    }
    const was = st.prev;
    st.prev = down;
    down.forEach((d, i) => {
      if (d && !was[i] && !(i >= PAD.up && i <= PAD.right)) tell(padListeners, i, pad.index);
    });
    // The d-pad, else the left stick: one direction, repeating while held.
    const pressed = (b: number) => !!down[b];
    const dir: Dir | null = pressed(PAD.up) ? 'up' : pressed(PAD.down) ? 'down' : pressed(PAD.left) ? 'left' : pressed(PAD.right) ? 'right' : stickDir(pad.axes[0] ?? 0, pad.axes[1] ?? 0);
    const step = st.held.update(dir, now);
    if (step) tell(padListeners, DIR_BUTTON[step], pad.index);
    // The right stick scrolls.
    const px = scrollStep(pad.axes[3] ?? 0, dt);
    if (px) tell(scrollListeners, px, pad.index);
  }
  // A pad gone forgets what it held (one back at that index starts fresh).
  for (const i of [...pads.keys()]) if (!seen.has(i)) pads.delete(i);
  if (!seen.size) {
    polling = false;
    lastPoll = 0;
    return;
  }
  requestAnimationFrame(poll);
}

function startPolling(): void {
  if (polling) return;
  polling = true;
  requestAnimationFrame(poll);
}

/** Watch the keyboard, mouse and controllers (once, at boot). */
export function installInputMode(): void {
  if (installed) return;
  installed = true;
  document.documentElement.dataset.input = mode;
  const kbm = () => setMode('kbm');
  window.addEventListener('keydown', kbm, { capture: true, passive: true });
  // (Those keys alone: the keyboard on the screen sends the others too.)
  window.addEventListener('keydown', (e) => /^(Tab|Arrow)/.test(e.key ?? '') && (document.documentElement.dataset.keys = ''), { capture: true, passive: true });
  // Whose hand it was: a pointer says so (a tap's own late `mousedown` doesn't, and the on-screen controls hold it back).
  // Typing in a field isn't playing: the keyboard on the screen sends keys too.
  window.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType !== 'touch' && e.pointerType !== 'mouse') return;
      finger = e.pointerType === 'touch';
      setMode('kbm');
    },
    { capture: true, passive: true },
  );
  window.addEventListener('keydown', (e) => void ((e.target as HTMLElement | null)?.matches?.('input, textarea, [contenteditable]') || (finger = false)), { capture: true, passive: true });
  window.addEventListener('wheel', () => void (finger = false), { capture: true, passive: true });
  window.addEventListener('mousedown', kbm, { capture: true, passive: true });
  window.addEventListener('wheel', kbm, { capture: true, passive: true });
  window.addEventListener('gamepadconnected', startPolling);
  if ([...(navigator.getGamepads?.() ?? [])].some((g) => g?.connected)) startPolling();
}

/** A key hint's glyphs: the keyboard's, and the controller's (shown by `data-input`). */
export function glyphs(key: string, pad?: string, padClass = ''): HTMLElement[] {
  const k = document.createElement('kbd');
  k.className = pad ? 'g-kbm' : 'g-any';
  k.textContent = key;
  if (!pad) return [k];
  const p = document.createElement('kbd');
  p.className = `g-pad ${padClass}`.trim();
  p.textContent = pad;
  return [k, p];
}

/**
 * Whose controller works the menus (I02, docs/SPLIT_SCREEN.md: Player 1 picks the match): undefined, anyone's (one
 * player, as it always was); while the screen's players are being set (the couch screen) or are set (the Play picker
 * and Custom match after it, with a guest in the lineup), Player 1's alone: their pad's index, or null when they are
 * on the keyboard and mouse (then no controller: the others' are their own seats', read by the couch screen itself).
 */
export function menuPadOwner(o: { couchScreen: boolean; couchP1Pad: number | null; seats: number; lineup: readonly { pad: 'none' | number }[] | null }): number | null | undefined {
  if (o.couchScreen) return o.couchP1Pad;
  if (o.seats <= 1 || !o.lineup || o.lineup.length <= 1) return undefined;
  const p1 = o.lineup[0]?.pad;
  return typeof p1 === 'number' ? p1 : null;
}

/** Whether a press on pad `pad` may work the menus, given `owner` (menuPadOwner). */
export const menuPadOk = (pad: number, owner: number | null | undefined): boolean => owner === undefined || owner === pad;
