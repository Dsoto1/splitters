import { glyphs } from '../../inputMode.ts';
import { el, inert, stepper as todaysStepper, type ChoiceOption, type SetupKit, type StepperOptions } from '../setupControls.ts';
import './menuDesign.css';

/**
 * The shared parts of the menus' design (docs/design/MENU_REDESIGN.md): header, footer, headings, tabs, rows and their
 * controls, the box, the main button, a map's card. Here is what a part is made of and how it reads aloud; how it looks is
 * menuDesign.css; what it does comes from the screen it stands on.
 */

/** The small line signs (our own drawings), each in its own box. */
const SIGNS = {
  back: ['0 0 17 16', 'M16 8H1.5M8 1.5 1.5 8 8 14.5'],
  on: ['0 0 17 16', 'M1 8h14.5M9 1.5 15.5 8 9 14.5'],
  go: ['0 0 22 19', 'M2 1.5 10 9.5 2 17.5M12 1.5 20 9.5 12 17.5'],
  pin: ['0 0 13 16', 'M6.5 15C3 11 1.2 8.6 1.2 6.2a5.3 5.3 0 0 1 10.6 0C11.8 8.6 10 11 6.5 15zM8.3 6.2a1.8 1.8 0 1 1-3.6 0 1.8 1.8 0 0 1 3.6 0z'],
  grid: ['0 0 15 15', 'M1 1h5v5H1zM9 1h5v5H9zM1 9h5v5H1zM9 9h5v5H9z'],
  copy: ['0 0 23.4 23.4', 'M1.9 14.7H1V1h13.7v1.9M7.5 7.5h14.9v14.9H7.5z'],
  lock: ['0 0 16 16', 'M3 7h10v8H3zM5 7V4.5a3 3 0 0 1 6 0V7M8 10v2'],
  unlocked: ['0 0 16 16', 'M3 7h10v8H3zM5 7V4.5a3 3 0 0 1 5.6-1.5M8 10v2'],
  // (Laurel round an hourglass: Icons of History.)
  laurel: ['0 0 32 28', 'M12 7.5h8M12 20.5h8M13 7.5c0 4 6 4.5 6 6.5s-6 2.5-6 6.5M19 7.500c0 4-6 4.5-6 6.5s6 2.5 6 6.5M12.5 26.300C6 24.5 2.5 19 3 12.5M19.500 26.300C26 24.5 29.500 19 29 12.5M3.200 16C1.200 15 .8 13 1.200 11.200 3 12 3.700 14 3.200 16zM4 11.500C2.800 9.700 3.200 7.700 4.5 6.300 5.600 8 5.400 10 4 11.500zM5 20.500c-2.200-.2-3.300-1.600-3.700-3.300 2 0 3.300 1.300 3.700 3.300zM8 24c-2 .5-3.600-.4-4.600-1.900 2-.6 3.700.2 4.600 1.900zM28.800 16c2-1 2.400-3 2-4.800-1.800.8-2.5 2.800-2 4.800zM28 11.500c1.200-1.800.8-3.800-.5-5.200-1.100 1.700-.9 3.700.5 5.200zM27 20.500c2.200-.2 3.300-1.600 3.700-3.300-2 0-3.300 1.300-3.700 3.300zM24 24c2 .5 3.600-.4 4.600-1.900-2-.6-3.700.2-4.600 1.900z'],
  star: ['0 0 16 16', 'M8 1.6l2 4.2 4.6.6-3.4 3.2.9 4.5L8 11.9l-4.1 2.2.9-4.5L1.4 6.4 6 5.8z'],
  search: ['0 0 16 16', 'M10.8 10.8 15 15M12.3 6.9a5.4 5.4 0 1 1-10.8 0 5.4 5.4 0 0 1 10.8 0z'],
  filter: ['0 0 16 16', 'M1 2h14L9.8 8.4v6L6.2 12.6V8.4z'],
  info: ['0 0 16 16', 'M8 7.2V13M8 3v.1'],
  close: ['0 0 16 16', 'M3 3l10 10M13 3 3 13'],
  dice: ['0 0 16 16', 'M1.5 1.5h13v13h-13zM5 5h.1M11 5h.1M8 8h.1M5 11h.1M11 11h.1'],
  swap: ['0 0 18 16', 'M1.5 4.5H16M12.5 1 16 4.5 12.5 8M16.5 11.5H2M5.5 8 2 11.5 5.5 15'],
  down: ['0 0 14 9', 'M1.5 1.5 7 7l5.5-5.5'],
  check: ['0 0 18 14', 'M1.6 7.4 6.6 12.2 16.4 1.8'],
  compass: ['0 0 30 30', 'M15 1.6 28.4 15 15 28.4 1.6 15zM20.4 9.6l-3.2 7.6-7.6 3.2 3.2-7.6z'],
  log: ['0 0 18 17', 'M1 1h16v15H1zM5 1v15M8.6 5.6h4.8M8.6 9h4.8'],
  layers: ['0 0 22 21', 'M11 1.2 20.6 6 11 10.8 1.4 6zM1.4 10.6l9.6 4.8 9.6-4.8M1.4 15l9.6 4.8 9.6-4.8'],
  prev: ['0 0 10 17', 'M8.5 1.5 1.5 8.5l7 7'],
  next: ['0 0 10 17', 'M1.5 1.5l7 7-7 7'],
  expand: ['0 0 24 24', 'M2 8V2h6M16 2h6v6M22 16v6h-6M8 22H2v-6'],
  people: ['0 0 30 26', 'M15.500 7a5.500 5.500 0 1 1-11 0 5.500 5.500 0 0 1 11 0zM1.500 24.500v-2c0-4.500 3.500-7.500 8.500-7.500s8.500 3 8.500 7.500v2M19.500 2a5.500 5.500 0 0 1 0 10M22.500 15.500c3.700.9 6 3.500 6 7v2'],
  robot: ['0 0 30 26', 'M5.500 8h19v15.500h-19zM15 8V3M11.500 1.500h7M11 14v2.500M19 14v2.500M1.500 12.500v6.500M28.500 12.500v6.500'],
  shield: ['0 0 26 28', 'M13 1.500 24.500 5v8c0 6.500-4.500 10.500-11.500 13.500C6 23.500 1.500 19.500 1.500 13V5zM13 9v9M8.500 13.500h9'],
  crest: ['0 0 64 70', 'M32 3 60 12v22c0 16-12 26-28 33C16 60 4 50 4 34V12z'],
  play: ['0 0 19 23', 'M0 0 19 11.5 0 23z'],
  sun: ['0 0 34 34', 'M24.6 17a7.6 7.6 0 1 1-15.2 0 7.6 7.6 0 0 1 15.2 0zM17 1v3M17 30v3M1 17h3M30 17h3M5.7 5.7l2.1 2.1M26.2 26.2l2.1 2.1M28.3 5.7l-2.1 2.1M7.8 26.2l-2.1 2.1'],
  moon: ['0 0 34 34', 'M28.4 21.6A12.8 12.8 0 0 1 12.4 5.6a12.8 12.8 0 1 0 16 16z'],
  sliders: ['0 0 30 28', 'M1.5 4.5H8.6M8.6 4.5a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0-6.8 0M15.4 4.5H28.5M1.5 14H17M17 14a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0-6.8 0M23.8 14H28.5M1.5 23.5H6.4M6.4 23.5a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0-6.8 0M13.2 23.5H28.5'],
  halves: ['0 0 30 24', 'M1.2 1.2h27.6v21.6H1.2zM15 1.2v21.6M5 12h6M8 9v6M19.5 13h.1M24 10.5h.1'],
  globe: ['0 0 30 30', 'M28.4 15A13.4 13.4 0 1 1 1.6 15a13.4 13.4 0 0 1 26.8 0zM1.6 15h26.8M15 1.6c3.8 3.6 5.8 8.2 5.8 13.4s-2 9.8-5.8 13.4c-3.8-3.6-5.8-8.2-5.8-13.4S11.2 5.2 15 1.6z'],
  again: ['0 0 24 24', 'M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3 9M3 4v5h5M12 7.5V12l3.5 2'],
  cog: ['0 0 24 24', 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z M10.3 3h3.4l.5 2.4 1.7.9 2.3-.9 1.7 2.9-1.8 1.6v2.2l1.8 1.6-1.7 2.9-2.3-.9-1.7.9-.5 2.4h-3.4l-.5-2.4-1.7-.9-2.3.9-1.7-2.9 1.8-1.6v-2.2L3.9 8.3l1.7-2.9 2.3.9 1.7-.9Z'],
} as const satisfies Record<string, readonly [box: string, path: string]>;
export type Sign = keyof typeof SIGNS;

const SVG = 'http://www.w3.org/2000/svg';
export function sign(name: Sign): SVGSVGElement {
  const [box, d] = SIGNS[name];
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', box);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

/** Fetch the design's lettering ahead (the main menu does, while idle), so no screen of it waits for its words. */
export function loadDesignFonts(): Promise<unknown> {
  return Promise.all(["700 20px 'Barlow Condensed'", "italic 900 20px 'Barlow Condensed'", "600 20px 'IBM Plex Mono'", "600 20px 'Barlow'"].map((f) => document.fonts.load(f)));
}

// ------------------------------------------------------------------ the page's frame

/** A character's picture, shown once it is there; `or`: another in its place when its file doesn't come. */
export function portrait(src: Promise<string>, or?: Promise<string>): HTMLImageElement {
  const img = el('img', { alt: '' });
  const show = (it: Promise<string>) => void it.then((s) => (img.src = s), () => undefined);
  show(src);
  if (or) img.addEventListener('error', () => show(or), { once: true });
  return img;
}

/** Who plays, at the header's end: their picture, name and level. Opens their Profile. */
export interface PlayerOptions {
  name: string;
  level: number;
  picture: Promise<string>;
  /** Their picture when that one's file doesn't come. */
  or?: Promise<string>;
  open(): void;
}
export function playerButton({ name, level, picture, or, open }: PlayerOptions, id = 'screen-player'): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'd-who', id, title: `Profile: ${name}, level ${level}` }, el('span', { class: 'd-pic' }, portrait(picture, or)), el('span', {}, el('b', { textContent: name }), el('small', { textContent: `Level ${String(level).padStart(2, '0')}` })));
  b.addEventListener('click', () => open());
  return b;
}

export interface HeaderOptions {
  home(): void;
  back: { label: string; tip: string; go(): void };
  player: PlayerOptions;
  /** What its ids begin with; a page over another one has its own. */
  id?: string;
}
/** The header: the game's mark (home), the way back, who plays. */
export function header(o: HeaderOptions): HTMLElement {
  const id = o.id ?? 'screen';
  const mark = el('button', { type: 'button', class: 'd-mark', id: `${id}-mark`, title: 'Main menu' }, el('img', { src: `${import.meta.env.BASE_URL}icons/icon-192.png`, alt: 'Tile Trigger' }));
  mark.addEventListener('click', () => o.home());
  const back = el('button', { type: 'button', class: 'd-back', id: `${id}-back`, title: o.back.tip }, sign('back'), o.back.label);
  back.addEventListener('click', () => o.back.go());
  return el('header', { class: 'd-head' }, el('div', { class: 'd-inner' }, mark, el('i', { class: 'd-sep' }), back, playerButton(o.player, `${id}-player`)));
}

/** A main key, what it is on a controller, and what it does. */
export type FootKey = readonly [key: string, pad: string, does: string];
const footKeys = (keys: readonly FootKey[]): HTMLElement[] => keys.map(([key, pad, does]) => el('span', {}, ...glyphs(key, pad), does));
/** The footer: where one is (a line the screen keeps up to date, a sign before it) and what the main keys do here. */
export function footer(place: HTMLElement, keys: readonly FootKey[], mark: Sign = 'grid'): HTMLElement {
  return el('footer', { class: 'd-footer' }, el('div', { class: 'd-inner' }, el('span', { class: 'd-place' }, sign(mark), place), el('span', { class: 'd-keys' }, ...footKeys(keys))));
}
/** Other keys in it, where they do something else for a while. */
export const setFootKeys = (foot: HTMLElement, keys: readonly FootKey[]): void => foot.querySelector('.d-keys')!.replaceChildren(...footKeys(keys));

/** The small amber line over a title, and the title. */
export const kicker = (text: string): HTMLElement => el('p', { class: 'd-kicker', textContent: text });
export const title = (text: string): HTMLElement => el('h2', { class: 'd-title', textContent: text });

/** A section's heading: amber, a thin line, at its end how much there is or something to press (`end`); `tip`: what it is about, on its words. */
export function heading(text: string, end?: string | HTMLElement, o: { cls?: string; tip?: string } = {}): HTMLElement {
  return el('h4', { class: `d-sec${o.cls ? ` ${o.cls}` : ''}` }, o.tip ? explained(el('span', { textContent: text }), text, o.tip) : text, ...(end === undefined ? [] : [typeof end === 'string' ? el('small', { textContent: end }) : end]));
}

/** What a name stands for, on the name itself (hover, focus, a tap); no sign of its own. */
function explained(name: HTMLElement, text: string, tip: string): HTMLElement {
  name.dataset.tip = tip;
  name.tabIndex = 0;
  name.setAttribute('role', 'note');
  name.setAttribute('aria-label', `${text}: ${tip}`);
  return name;
}

/** A sentence in which every number stays on one line with what it counts ("15 min", "4–16 players"). */
export const counted = (text: string): (string | HTMLElement)[] =>
  text.split(/(\d[\d.,:–]* [\p{L}%]+)/u).flatMap((t, i) => (!t ? [] : [i % 2 ? el('span', { class: 'd-one', textContent: t }) : t]));
/** A line of quiet text. */
export const note = (text: string): HTMLElement => el('p', { class: 'd-note' }, ...counted(text));
/** A line made elsewhere, as one: its buttons are links. */
export function asNote(line: HTMLElement): HTMLElement {
  line.className = 'd-note';
  for (const b of line.querySelectorAll('button')) asLink(b);
  return line;
}

/** Something small to press, in cyan capitals, a sign before them if it has one. */
export function link(label: string, press: () => void, o: { id: string; tip?: string; sign?: Sign }): HTMLButtonElement {
  const b = asLink(el('button', { type: 'button', id: o.id, textContent: label, ...(o.tip ? { title: o.tip } : {}) }), o.sign);
  b.addEventListener('click', press);
  return b;
}
/** A button made elsewhere, as a link (what it says and does stays its own). */
export function asLink<T extends HTMLElement>(b: T, mark?: Sign): T {
  b.className = 'd-link';
  b.querySelector('svg')?.remove();
  if (mark) b.prepend(sign(mark));
  return b;
}

/** Tabs over a panel. A tab: its id, name, the pane it opens and how many are changed in it (0: nothing said). */
export function tabBar(tabs: readonly { id: string; label: string; pane: string; on: boolean; changed?: number; open(): void }[], o: { id: string; label: string }): HTMLElement {
  const bar = el('div', { class: 'd-tabs', id: o.id, role: 'tablist' }, ...tabs.map((t) => {
    const b = el('button', { type: 'button', class: `d-tab${t.on ? ' on' : ''}`, id: `${o.id.replace(/s$/, '')}-${t.id}`, role: 'tab' }, t.label, ...(t.changed ? [el('small', { textContent: String(t.changed), title: `${t.changed} changed from the standard` })] : []));
    b.dataset.tab = t.id;
    b.setAttribute('aria-selected', String(t.on));
    b.setAttribute('aria-controls', t.pane);
    b.addEventListener('click', () => t.open());
    return b;
  }));
  bar.setAttribute('aria-label', o.label);
  return bar;
}

// ------------------------------------------------------------------ rows and their controls

export interface RowOptions {
  /** What the setting does: on its name (hover, focus, a tap); no sign of its own. */
  tip?: string | null;
  /** Why it can't be used here (its control says so too). */
  disabled?: string | null;
  /** The control's id, when it has none of its own; its choices get `<id>-<value>`, so a redraw keeps the focus. */
  id?: string;
}

/** A setting: its name at the left, its control at the right. */
export function row(label: string, control: HTMLElement, o: RowOptions = {}): HTMLElement {
  const name = el('span', { class: 'd-label', textContent: label });
  const tip = [o.tip, o.disabled].filter(Boolean).join('\n\n');
  if (tip) explained(name, label, tip);
  if (o.id && !control.id) control.id = o.id;
  if (control.id) for (const b of control.querySelectorAll<HTMLElement>(':scope > button[data-value]:not([id])')) b.id = `${control.id}-${b.dataset.value}`;
  if (!control.hasAttribute('role')) control.setAttribute('role', 'group');
  if (!control.hasAttribute('aria-label')) control.setAttribute('aria-label', label);
  if (o.disabled) {
    // Out of use here: every button stays in reach, says why, and does nothing.
    for (const b of control.querySelectorAll<HTMLElement>('button')) inert(b, o.disabled);
    control.addEventListener('click', (e) => e.stopImmediatePropagation(), { capture: true });
  }
  return el('div', { class: `d-row${o.disabled ? ' off' : ''}` }, name, control);
}

/** − number +: today's (setupControls.ts stepper: typed or stepped, the same ids), in the design's look. */
export function stepper(o: StepperOptions): HTMLElement {
  return asStep(todaysStepper(o));
}
/** A stepper made elsewhere, in the design's look. `full`: the map, the mode or this device takes no more: + looks used up, and pressed it still says whose limit that is. */
export function asStep(box: HTMLElement, full = false): HTMLElement {
  box.classList.add('d-step');
  box.lastElementChild!.classList.toggle('full', full);
  return box;
}

/** One of a few: chips, the chosen one lit. One that can't be picked stays, and says why. Buttons carry data-value. */
export function chips<T extends string>(options: readonly ChoiceOption<T>[], value: T, onChange: (v: T) => void, id?: string, disabled?: string | null): HTMLElement {
  return el('div', { class: `d-chips${disabled ? ' off' : ''}`, role: 'group', ...(id ? { id } : {}) }, ...options.map(([v, label, off]) => {
    const why = off || disabled || null;
    const b = el('button', { type: 'button', class: `d-chip${v === value ? ' on' : ''}`, textContent: label, ...(id ? { id: `${id}-${v}` } : {}) });
    b.dataset.value = v;
    b.setAttribute('aria-pressed', String(v === value));
    inert(b, why);
    b.addEventListener('click', () => !why && v !== value && onChange(v));
    return b;
  }));
}

/** Chips made elsewhere (setupControls.ts choice; powerupSwitches, which turn on and off by themselves), in the design's look. */
export function asChips(tabs: HTMLElement): HTMLElement {
  tabs.className = 'd-chips';
  for (const b of tabs.querySelectorAll('button')) {
    const on = b.classList.contains('on');
    b.className = `d-chip${on ? ' on' : ''}`;
    b.setAttribute('aria-pressed', String(on));
  }
  return tabs;
}

/** A setting made elsewhere as today's row (setupControls.ts settingRow), as one of the design's: its name, its tip and its control stay its own. */
export function asRow(r: HTMLElement): HTMLElement {
  const name = r.querySelector<HTMLElement>('.row-label')!;
  const control = r.lastElementChild as HTMLElement;
  const box = control.querySelector<HTMLInputElement>('input[type="checkbox"]');
  // (A switch becomes Off and On; pressing one works the switch.)
  const flip = (on: boolean) => ((box!.checked = on), box!.dispatchEvent(new Event('change')));
  const drawn = box ? onOff(box.checked, flip, box.id) : control.classList.contains('stepper') ? asStep(control) : asChips(control);
  return row(name.firstChild?.textContent ?? '', drawn, { tip: name.querySelector<HTMLElement>('.info')?.dataset.tip });
}

/** Boxes to tick made elsewhere (a label round each: setupControls.ts botTypePicker), in the design's look. */
export function asChecks(boxes: HTMLElement): HTMLElement {
  boxes.className = 'd-checks';
  for (const l of boxes.querySelectorAll('label')) l.className = 'd-check';
  return boxes;
}

/** On or off, as two chips. */
export function onOff(on: boolean, onToggle: (on: boolean) => void, id?: string, disabled?: string | null): HTMLElement {
  return chips([['off', 'Off'], ['on', 'On']], on ? 'on' : 'off', (v) => onToggle(v === 'on'), id, disabled);
}

/** Today's settings (frontEnd.ts setupParts) with the design's controls. */
export const DESIGN_KIT: SetupKit = {
  stepper,
  choice: chips,
  ruleSwitch: (id, label, on, onToggle, disabled) => {
    const box = onOff(on, onToggle, id, disabled);
    box.setAttribute('aria-label', label);
    return box;
  },
};

/** A box to tick, its name after it. `off`: why it can't be ticked here. */
export function box(label: string, on: boolean, onToggle: (on: boolean) => void, o: { id: string; tip?: string; off?: string | null }): HTMLElement {
  const b = el('button', { type: 'button', class: `d-tick${on ? ' on' : ''}`, id: o.id, role: 'checkbox', textContent: label });
  b.setAttribute('aria-checked', String(on));
  if (o.tip) b.dataset.tip = o.tip;
  inert(b, o.off);
  b.addEventListener('click', () => !o.off && onToggle(!on));
  return b;
}

/** The one main button of a screen: what it does, and on what (`about`). */
export function mainButton(label: string, about: HTMLElement, press: () => void, o: { id: string; tip: string }): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'd-start', id: o.id, title: o.tip }, el('i', {}), el('b', { textContent: label }), about, sign('go'));
  b.addEventListener('click', press);
  return b;
}

/**
 * A slim bar at the window's lower edge with the page's main button once more, while the real one is out of view (a phone, where
 * the page is long: menuDesign.css). For a finger or a mouse; the keys and a screen reader have the real one.
 */
export function lowBar(id: string): { el: HTMLElement; show(again: HTMLElement, real: Element): void; none(): void } {
  const bar = el('div', { class: 'd-bar', id, hidden: true, ariaHidden: 'true' });
  const inView = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((seen) => (bar.hidden = seen.at(-1)!.intersectionRatio >= 0.9), { threshold: 0.9 });
  return {
    el: el('div', { class: 'd-low' }, bar),
    show(again, real) {
      again.tabIndex = -1;
      bar.replaceChildren(again);
      inView?.disconnect();
      inView?.observe(real);
    },
    none() {
      inView?.disconnect();
      bar.hidden = true;
      bar.replaceChildren();
    },
  };
}

/** Something to type into, made elsewhere, in the design's look. */
export function asField(i: HTMLInputElement): HTMLInputElement {
  i.className = 'd-field';
  return i;
}

/** Settings under a heading of their own that opens and closes them; `count`: how many are changed among them. */
export function fold(o: { id: string; title: string; count: string; open: boolean; toggled(open: boolean): void }, ...children: HTMLElement[]): HTMLElement {
  const d = el('details', { class: 'd-fold', id: o.id, open: o.open }, el('summary', { class: 'd-sec' }, el('span', { textContent: o.title }), el('small', { textContent: o.count }), sign('down')), ...children);
  d.addEventListener('toggle', () => o.toggled(d.open));
  return d;
}

/** A small sign to press. Its name is read out and is its tooltip. */
export function signButton(name: Sign, label: string, press: () => void, id: string): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'd-icon', id, title: label }, sign(name));
  b.setAttribute('aria-label', label);
  b.addEventListener('click', press);
  return b;
}

// ------------------------------------------------------------------ a window over the page

/**
 * A window over the page: Escape, a press beside it, a controller's B and its ✕ close it, and the focus goes back to
 * what opened it. It stands inside the screen it belongs to (`host`), so it has the design's look and goes with it.
 * What a control in it does is said in words there: the tooltips (tooltip.ts) lie under every window.
 */
export function openWindow(o: { id: string; cls: string; label: string; host: HTMLElement; closed?(): void }, ...children: HTMLElement[]): HTMLDialogElement {
  const w = el('dialog', { class: `d-window ${o.cls}`, id: o.id }, ...children, signButton('close', 'Close', () => w.close(), `${o.id}-close`));
  w.setAttribute('aria-label', o.label);
  w.addEventListener('click', (e) => e.target === w && w.close());
  w.addEventListener('close', () => {
    w.remove();
    o.closed?.();
  });
  o.host.append(w);
  w.showModal();
  return w;
}

/** A sheet from `top` (px of the window) down to its foot at most, clear of a phone's clock and of its home bar (menuDesign.css, the app on the Home Screen). */
export function sheetFrom(sheet: HTMLElement, top: number): void {
  const at = `max(${top}px, 8px + env(safe-area-inset-top))`;
  sheet.style.top = at;
  sheet.style.maxHeight = `calc(${innerHeight}px - ${at} - max(8px, env(safe-area-inset-bottom)))`;
}

// ------------------------------------------------------------------ a map's card

export interface MapTileOptions {
  key: string;
  name: string;
  /** Its picture, or (a map without one) its plan. */
  picture: HTMLElement;
  on: boolean;
  /** Whose map it is ("Community map"), over the picture. */
  badge?: string;
  /** What else is known of it, in its tooltip ("Featured"). */
  note?: string;
  /** It can't be hosted: why, and in a few words how it opens. */
  lock?: { why: string; how: string } | null;
  favourite: { on: boolean; flip(): void };
  pick(tile: HTMLButtonElement): void;
}

/** A map to pick: its picture, its name, a tick in the corner when it is the one; a star, a lock, whose it is. */
export function mapTile(o: MapTileOptions): HTMLButtonElement {
  // (A span: buttons can't hold buttons.)
  const star = el('span', { class: `card-fav${o.favourite.on ? ' on' : ''}`, role: 'button', tabIndex: 0, title: 'Favourite' }, sign('star'));
  star.setAttribute('aria-label', `Favourite: ${o.name}`);
  star.setAttribute('aria-pressed', String(o.favourite.on));
  const flip = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
    o.favourite.flip();
  };
  star.addEventListener('click', flip);
  star.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && flip(e));
  const signs = el('span', { class: 'd-signs' }, star, ...(o.lock ? [el('span', { class: 'd-lock' }, sign('lock'))] : []));
  const tile = el(
    'button',
    { type: 'button', class: `d-card map-card${o.on ? ' on' : ''}${o.lock ? ' locked' : ''}`, title: o.lock ? `${o.name}. ${o.lock.why} You can still join a match on it.` : `${o.name}${o.note ? ` (${o.note})` : ''}` },
    o.picture,
    ...(o.badge ? [el('span', { class: 'd-badge', textContent: o.badge })] : []),
    ...(o.lock ? [el('span', { class: 'd-over lock-hint', textContent: o.lock.how })] : []),
    el('b', { textContent: o.name }),
    el('i', {}),
    signs,
  );
  // (Read out: the name and what is known of it, not the star's words.)
  tile.setAttribute('aria-label', [o.name, o.badge, o.note, o.lock ? `locked: ${o.lock.how}` : ''].filter(Boolean).join(', '));
  tile.dataset.map = o.key;
  if (o.lock) tile.dataset.lock = o.lock.why;
  tile.setAttribute('aria-pressed', String(o.on));
  tile.addEventListener('click', () => o.pick(tile));
  return tile;
}

/** A map's stars (on its card, on the big picture): set, or not. */
export function lightStar(star: Element | null, on: boolean): void {
  star?.classList.toggle('on', on);
  star?.setAttribute('aria-pressed', String(on));
}

/** Light `tile` as the one picked, in its grid; `show`: and bring it to the middle of what is in view there (the page stays). */
export function lightTile(grid: HTMLElement, tile: HTMLElement | null, show = false): void {
  for (const t of grid.querySelectorAll<HTMLElement>('.map-card')) {
    t.classList.toggle('on', t === tile);
    t.setAttribute('aria-pressed', String(t === tile));
  }
  if (show && tile) grid.scrollTop += tile.getBoundingClientRect().top - grid.getBoundingClientRect().top - (grid.clientHeight - tile.offsetHeight) / 2;
}
