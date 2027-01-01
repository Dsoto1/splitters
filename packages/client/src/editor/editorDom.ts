
/** MapMaker's tiny DOM helpers (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */

/**
 * MapMaker's page set aside while a Test plays (parkEditor): its ~23,000 elements out of the document (the hidden
 * #editor stays, empty), so the match's style passes, document-wide lookups and the pointer-lock change's forced style
 * pass don't walk them (fix batch 2026-12-05h, "MapMaker playtest runs at 30 fps"). `$` still finds them there.
 */
let parked: { el: HTMLElement; holder: HTMLElement } | null = null;

export const $ = <T extends HTMLElement = HTMLElement>(id: string) => {
  const found = document.getElementById(id);
  if (found || !parked) return found as T;
  return parked.holder.querySelector(`#${CSS.escape(id)}`) as T;
};

/** Take what MapMaker's page (`el`, the hidden #editor) holds out of the document while a Test plays. */
export function parkEditor(el: HTMLElement | null): void {
  if (parked || !el) return;
  const holder = document.createElement('div');
  holder.append(...el.childNodes);
  parked = { el, holder };
}

/** Put MapMaker's page back (before it shows again). */
export function unparkEditor(): void {
  if (!parked) return;
  const { el, holder } = parked;
  parked = null;
  el.append(...holder.childNodes);
}

/** Whether MapMaker's page is set aside (a Test plays). */
export const editorParked = (): boolean => parked !== null;

// ---------------------------------------------------------------- tiny DOM helpers

export function isTyping(): boolean {
  const el = document.activeElement;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') && (el as HTMLInputElement).type !== 'checkbox';
}

export function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

export function h2(t: string): HTMLElement {
  const e = document.createElement('h2');
  e.textContent = t;
  return e;
}

export function text(t: string): HTMLElement {
  const e = document.createElement('span');
  e.textContent = t;
  return e;
}

export function small(t: string): HTMLElement {
  const e = document.createElement('small');
  e.style.color = 'var(--muted)';
  e.textContent = t;
  return e;
}

/** What a thing's card ends with: its ID, on a line of its own. */
export function idLine(id: string): HTMLElement {
  const e = small(`ID ${id}`);
  e.className = 'ed-id';
  return e;
}

/** "1 prop", "2 props", "2 entities" (`many`: where the word doesn't just take an s). */
export const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-GB')} ${n === 1 ? one : many}`;

export function row(label: string, control: HTMLElement): HTMLElement {
  const r = document.createElement('div');
  r.className = 'row';
  r.append(text(label), control);
  return r;
}

/** A long drop-down's choices, in the list's order: each group's label and its [label, value] pairs. */
export type ChoiceGroups = [string, [string, string][]][];

/** How wide each name is drawn in the inspector's font (worked out once a name: only which are the longest is asked). */
const labelWidths = new Map<string, number>();
let labelFont: CanvasRenderingContext2D | null | undefined;

/** The few longest of these names: a closed list is as wide as its longest choice. */
function widestChoices(options: [string, string][]): [string, string][] {
  if (labelFont === undefined) {
    labelFont = document.createElement('canvas').getContext('2d');
    if (labelFont) labelFont.font = getComputedStyle($('ed-inspector')).font;
  }
  const width = (label: string) => {
    let w = labelWidths.get(label);
    if (w === undefined) labelWidths.set(label, (w = labelFont ? labelFont.measureText(label).width : label.length));
    return w;
  };
  const longest: [string, string][] = [];
  for (const o of options) {
    const at = longest.findIndex((q) => width(q[0]) < width(o[0]));
    if (at >= 0) longest.splice(at, 0, o);
    else if (longest.length < 3) longest.push(o);
    if (longest.length > 3) longest.pop();
  }
  return longest;
}

/**
 * An inspector list of very many choices (every prop: some 1,900), the one of value `selected` chosen. The list is
 * filled when it is first reached for (a press, the focus, a key), not each time the inspector is built: every prop
 * selected and every edit of one built them all again, and the browser then styled and laid out every one (60 to
 * 110 ms of each selection and each edit on a big map). Until then it holds what a closed list shows: the choice it
 * is on (or else the first) and the longest names, which give it its width. (Code that sets its `value` must reach
 * for it first: `focus()`.)
 */
export function fillWhenOpened(select: HTMLSelectElement, groups: ChoiceGroups, selected: string | undefined): void {
  const optgroup = (label: string, options: [string, string][]) => {
    const g = document.createElement('optgroup');
    g.label = label;
    for (const [name, value] of options) g.append(new Option(name, value, false, value === selected));
    return g;
  };
  let filled = false;
  const fill = () => {
    if (filled) return;
    filled = true;
    select.replaceChildren(...groups.map(([label, options]) => optgroup(label, options)));
  };
  const all = groups.flatMap(([, options]) => options);
  const first = (selected !== undefined ? all.filter(([, value]) => value === selected).at(-1) : undefined) ?? all[0];
  if (!first) return fill();
  const on = optgroup('', [first]);
  (on.firstChild as HTMLOptionElement).selected = true;
  select.append(on, optgroup('', widestChoices(all).filter(([, value]) => value !== first[1])));
  for (const reached of ['pointerdown', 'mousedown', 'touchstart', 'focus', 'keydown']) select.addEventListener(reached, fill, { passive: true });
}

/**
 * A number field: Enter, Tab or a click away commits (`change`), Esc puts back the value it had and lets go of the
 * focus without an edit (MapMaker UI spec §8). An empty or unreadable value is put back too, and a value the same as
 * before commits nothing (no empty undo step).
 */
export function numberInput(value: number, step: number, onCommit: (v: number) => void): HTMLInputElement {
  const i = document.createElement('input');
  i.type = 'number';
  i.step = String(step);
  i.value = String(value);
  // What it shows for the map (as built, or last committed): not read on focus, since a rebuilt inspector puts the
  // value being typed back into a new field and then focuses it (inspectorKeep.ts).
  let was = i.value;
  i.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    i.value = was;
    i.blur();
  });
  i.addEventListener('change', () => {
    const v = Number(i.value);
    if (i.value.trim() === '' || !Number.isFinite(v)) {
      i.value = was;
      return;
    }
    if (v === Number(was)) return;
    was = i.value;
    onCommit(v);
  });
  return i;
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * A list in `panel` is as wide as its row lets it be and cuts what it is on (editor.css): pointed at, its title says
 * that in full, before what the list is for.
 */
export function listsSayAll(panel: HTMLElement): void {
  const own = new WeakMap<HTMLSelectElement, { about: string; title: string }>();
  panel.addEventListener('pointerover', (e) => {
    const list = (e.target as Element).closest('select');
    const chosen = list?.selectedOptions[0]?.text;
    if (!list || !chosen) return;
    const last = own.get(list);
    const about = last?.title === list.title ? last.about : list.title;
    list.title = !about ? chosen : about.includes(chosen) ? about : `${chosen} · ${about}`;
    own.set(list, { about, title: list.title });
  });
}
