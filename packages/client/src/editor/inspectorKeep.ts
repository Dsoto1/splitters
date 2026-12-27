/**
 * A panel of MapMaker built again without losing what you are doing in it (MapMaker fixes 2, item 7; TAB-NEXT-FIELD).
 *
 * A panel is rebuilt whenever the map changes (EditorApp.refresh, a frame after the edit) and whenever the selection
 * does, and its text and number fields commit on `change` (Enter, Tab or a click away). So it is built again under your
 * hands: a frame after a placement (a value typed into the first build went with it), on an undo or the bot test's
 * results, and every time a typed value is saved, when Tab or the pointer is already at the next field or button.
 *
 * `rebuildKeepingEdit` builds it and puts the focus back: into the field being typed in, with what was typed and the
 * caret, provided the rebuilt field still shows the value the typing started from (if the map changed that very value,
 * the new one wins; the edit then commits as usual, against the rebuilt panel's (current) thing); and into the field
 * you had just gone to. A value saved with Enter lets the focus go, so the map's keys (Delete, Ctrl+Z) work on the map
 * again. `keepPresses` does the same for a press on a button or a list, and keeps a slider's panel until it is let go.
 * An open list keeps its panel until it is shut.
 */

/** What each field showed when the panel was built. */
const shown = new WeakMap<Element, string>();

type Field = HTMLInputElement | HTMLTextAreaElement;
const TYPED = new Set(['text', 'number', 'search', '']);
const isTyped = (el: EventTarget | null | undefined): el is Field => (el instanceof HTMLInputElement && TYPED.has(el.type)) || el instanceof HTMLTextAreaElement;

/** The focus is in no field with something typed in it (not yet saved): Ctrl+Z is the map's. */
export function nothingTyped(): boolean {
  const el = document.activeElement;
  return !isTyped(el) || shown.get(el) === el.value;
}

/** What tells controls without an id apart: their kind, the thing their row is for, and the words on them (a field's or a list's: beside it). */
function nameOf(el: HTMLElement): string {
  const field = el.matches('input, select, textarea');
  const words = [...((field ? el.closest('label, .row') : el)?.childNodes ?? [])].filter((n) => !field || !n.contains(el)).map((n) => n.textContent);
  return [el.tagName, (el as HTMLInputElement).type, el.closest<HTMLElement>('[data-id]')?.dataset.id, words.join('') || el.title].join('|');
}

/** A way to the control standing where `el` stands now, after its panel was built again: by its id, or the same one of those with its name in the nearest place with an id. */
function twinOf(el: HTMLElement): () => HTMLElement | null {
  const { id } = el;
  if (id) return () => document.getElementById(id);
  const name = nameOf(el);
  const like = (home: Element) => [...home.querySelectorAll<HTMLElement>(el.tagName)].filter((x) => nameOf(x) === name);
  const homes: { id: string; at: number }[] = [];
  for (let home = el.parentElement; home; home = home.parentElement) if (home.id) homes.push({ id: home.id, at: like(home).indexOf(el) });
  return () => {
    for (const { id, at } of homes) {
      const home = document.getElementById(id);
      if (home) return like(home)[at] ?? null;
    }
    return null;
  };
}

/** The slider held down or the list that is open, as it was, and the panels to be built again once it is let go or shut. */
let held: { el: HTMLInputElement | HTMLSelectElement; from: string; twin: () => HTMLElement | null } | null = null;
const waiting = new Map<HTMLElement, () => void>();

/** Is it a list, and open? (No in a browser that can't tell.) */
function isOpenList(el: Element | null | undefined): el is HTMLSelectElement {
  try {
    return el instanceof HTMLSelectElement && el.isConnected && el.matches(':open');
  } catch {
    return false;
  }
}

/** A list is open as its panel is to be built again: held until it is shut. */
function holdOpen(list: HTMLSelectElement): void {
  held = { el: list, from: list.value, twin: twinOf(list) };
  // (What is picked is saved by the list standing there afterwards: letGo.)
  list.addEventListener('change', (e) => e.stopImmediatePropagation(), true);
  const look = () => {
    if (held?.el !== list) return;
    if (isOpenList(list)) requestAnimationFrame(look);
    else letGo();
  };
  requestAnimationFrame(look);
}

export function rebuildKeepingEdit(panel: HTMLElement, build: () => void): void {
  const active = document.activeElement;
  if (!held && isOpenList(active) && panel.contains(active)) holdOpen(active);
  // (A slider taken out of the page no longer follows the hand that holds it, and a list shuts.)
  if (held && panel.contains(held.el)) return void waiting.set(panel, build);
  // Asked for by a field that saves its value as it is left: the focus is still on its way to the next one. A frame later, then.
  const left = window.event?.type === 'change' ? window.event.target : null;
  if (isTyped(left) && left !== active && panel.contains(left)) return void requestAnimationFrame(() => rebuildKeepingEdit(panel, build));
  let carry: { twin: () => HTMLElement | null; value: string; from: string | undefined; start: number | null; end: number | null; all: boolean } | null = null;
  let keyed: (() => HTMLElement | null) | null = null;
  const hush = (e: Event) => e.stopImmediatePropagation();
  if (isTyped(active) && panel.contains(active)) {
    // (Number fields have no caret to read, only whether all of it is marked. An empty one: what the map puts there is typed over.)
    const { value, selectionStart: start, selectionEnd: end } = active;
    carry = { twin: twinOf(active), value, from: shown.get(active), start, end, all: !value || (start === null && !!document.getSelection()?.toString()) };
    // A field taken out of the page half typed says `change` as it goes: "1" was saved of a "12".
    active.addEventListener('change', hush, true);
  } else if (active instanceof HTMLElement && panel.contains(active) && active.matches(':focus-visible')) keyed = twinOf(active);
  build();
  active?.removeEventListener('change', hush, true);
  for (const f of panel.querySelectorAll<Field>('input, textarea')) shown.set(f, f.value);
  // (A button, a list or a tick box keeps the focus only where the keyboard is: after a click the map's keys are wanted.)
  keyed?.()?.focus({ preventScroll: true });
  if (!carry || carry.from === undefined) return;
  const f = carry.twin();
  const typed = carry.value !== carry.from;
  // Typed and committed (Enter: the field now shows it), or the map changed the very value: the focus goes, and what was typed.
  if (!isTyped(f) || (typed && f.value !== carry.from)) return;
  f.focus({ preventScroll: true });
  // (Typed again, not set: leaving a field commits only what was typed into it by hand.)
  if (typed) {
    f.select();
    if (!document.execCommand(carry.value ? 'insertText' : 'delete', false, carry.value)) f.value = carry.value;
  }
  if (carry.all) f.select();
  else if (carry.start !== null) f.setSelectionRange(carry.start, carry.end);
}

/** The held slider is let go, or the open list shut: the panels that waited are built, and the one now standing in its place is set to where it was left. */
function letGo(): void {
  const s = held;
  if (isOpenList(s?.el)) return;
  held = null;
  if (!s || !waiting.size) return;
  // (What it would save itself goes by the map as it was when its panel was built.)
  s.el.addEventListener('change', (e) => e.stopImmediatePropagation(), true);
  requestAnimationFrame(() => {
    const builds = [...waiting];
    waiting.clear();
    for (const [panel, build] of builds) rebuildKeepingEdit(panel, build);
    const now = s.twin();
    if (s.el.value === s.from || !(now instanceof HTMLInputElement || now instanceof HTMLSelectElement) || now.disabled || now.value === s.el.value) return;
    // (A long list is filled when it is reached for: fillWhenOpened.)
    if (now instanceof HTMLSelectElement) now.dispatchEvent(new Event('focus'));
    const was = now.value;
    now.value = s.el.value;
    if (now instanceof HTMLSelectElement && now.selectedIndex < 0) return void (now.value = was);
    for (const type of ['input', 'change']) now.dispatchEvent(new Event(type, { bubbles: true }));
  });
}

/**
 * A press on a button or a list right after typing counts although its panel is built again before it is let go. The
 * press takes the focus, the typed value is saved, and a frame later another button stands there: held for a tenth of a
 * second, as a hand does, the first click did nothing (a browser sends no click for a button that is gone), and a list
 * closed as it opened. Let go where it was pressed, its twin in the new panel gets the click. A slider is held on to: its
 * panel waits.
 */
export function keepPresses(): void {
  for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, letGo);
  let press: { el: HTMLElement; twin: () => HTMLElement | null; at: DOMRect } | null = null;
  window.addEventListener(
    'pointerdown',
    (e) => {
      letGo();
      const slider = e.button === 0 && e.target instanceof HTMLInputElement && e.target.type === 'range' && e.target.closest('#editor') ? e.target : null;
      if (slider) held = { el: slider, from: slider.value, twin: twinOf(slider) };
      press = null;
      const el = e.button === 0 && e.target instanceof Element ? e.target.closest<HTMLElement>('#editor :is(button, select, summary, label, input, [role=treeitem])') : null;
      if (el && !isTyped(el) && !nothingTyped()) press = { el, twin: twinOf(el), at: el.getBoundingClientRect() };
    },
    true,
  );
  window.addEventListener(
    'pointerup',
    (e) => {
      const p = press;
      press = null;
      if (!p || p.el.isConnected || e.clientX < p.at.left || e.clientX > p.at.right || e.clientY < p.at.top || e.clientY > p.at.bottom) return;
      const el = p.twin();
      if (!el || el.matches(':disabled')) return;
      if (!(el instanceof HTMLSelectElement)) return void el.dispatchEvent(new MouseEvent('click', e));
      // (A list opened by code as the button goes up shuts again: a moment later.)
      setTimeout(() => {
        el.focus({ preventScroll: true });
        try {
          el.showPicker();
        } catch {
          // An older browser: the list has the focus, the next click opens it.
        }
      }, 50);
    },
    true,
  );
}
