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
  copy: ['0 0 15 15', 'M4.5 4.5h9.5v9H4.5zM1 10V1h10'],
  lock: ['0 0 16 16', 'M3 7h10v8H3zM5 7V4.5a3 3 0 0 1 6 0V7M8 10v2'],
  star: ['0 0 16 16', 'M8 1.6l2 4.2 4.6.6-3.4 3.2.9 4.5L8 11.9l-4.1 2.2.9-4.5L1.4 6.4 6 5.8z'],
  search: ['0 0 16 16', 'M10.8 10.8 15 15M12.3 6.9a5.4 5.4 0 1 1-10.8 0 5.4 5.4 0 0 1 10.8 0z'],
  filter: ['0 0 16 16', 'M1 2h14L9.8 8.4v6L6.2 12.6V8.4z'],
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

/** A character's picture, shown once it is there. */
export function portrait(src: Promise<string>): HTMLImageElement {
  const img = el('img', { alt: '' });
  void src.then((s) => (img.src = s), () => undefined);
  return img;
}

/** Who plays, at the header's end: their picture, name and level. Opens their Profile. */
export interface PlayerOptions {
  name: string;
  level: number;
  picture: Promise<string>;
  open(): void;
}
export function playerButton({ name, level, picture, open }: PlayerOptions): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'd-who', id: 'screen-player', title: `Profile: ${name}, level ${level}` }, el('span', { class: 'd-pic' }, portrait(picture)), el('span', {}, el('b', { textContent: name }), el('small', { textContent: `Level ${String(level).padStart(2, '0')}` })));
  b.addEventListener('click', () => open());
  return b;
}

export interface HeaderOptions {
  home(): void;
  back: { label: string; tip: string; go(): void };
  player: PlayerOptions;
}
/** The header: the game's mark (home), the way back, who plays. */
export function header(o: HeaderOptions): HTMLElement {
  const mark = el('button', { type: 'button', class: 'd-mark', id: 'screen-mark', title: 'Main menu' }, el('img', { src: `${import.meta.env.BASE_URL}icons/icon-192.png`, alt: 'Tile Trigger' }));
  mark.addEventListener('click', () => o.home());
  const back = el('button', { type: 'button', class: 'd-back', id: 'screen-back', title: o.back.tip }, sign('back'), o.back.label);
  back.addEventListener('click', () => o.back.go());
  return el('header', { class: 'd-head' }, el('div', { class: 'd-inner' }, mark, el('i', { class: 'd-sep' }), back, playerButton(o.player)));
}

/** The footer: where one is (a line the screen keeps up to date) and what the main keys do here. */
export function footer(place: HTMLElement, keys: readonly (readonly [key: string, pad: string, does: string])[]): HTMLElement {
  return el('footer', { class: 'd-footer' }, el('div', { class: 'd-inner' }, el('span', { class: 'd-place' }, sign('grid'), place), el('span', { class: 'd-keys' }, ...keys.map(([key, pad, does]) => el('span', {}, ...glyphs(key, pad), does)))));
}

/** The small amber line over a title, and the title. */
export const kicker = (text: string): HTMLElement => el('p', { class: 'd-kicker', textContent: text });
export const title = (text: string): HTMLElement => el('h2', { class: 'd-title', textContent: text });

/** A section's heading: amber, a thin line, at its end how much there is (`note`). */
export function heading(text: string, note?: string | HTMLElement, cls = ''): HTMLElement {
  return el('h4', { class: `d-sec${cls ? ` ${cls}` : ''}` }, text, ...(note === undefined ? [] : [typeof note === 'string' ? el('small', { textContent: note }) : note]));
}

/** A line of quiet text. */
export const note = (text: string): HTMLElement => el('p', { class: 'd-note', textContent: text });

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
  if (tip) {
    name.dataset.tip = tip;
    name.tabIndex = 0;
    name.setAttribute('role', 'note');
    name.setAttribute('aria-label', `${label}: ${tip}`);
  }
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
/** A stepper made elsewhere, in the design's look. */
export function asStep(box: HTMLElement): HTMLElement {
  box.classList.add('d-step');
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

/** Several to turn on and off by themselves, made elsewhere (setupControls.ts powerupSwitches), in the design's look. */
export function asChips(switches: HTMLElement): HTMLElement {
  switches.className = 'd-chips';
  for (const b of switches.querySelectorAll('button')) b.className = `d-chip${b.classList.contains('on') ? ' on' : ''}`;
  return switches;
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

/** A small sign to press. Its name is read out and is its tooltip. */
export function signButton(name: Sign, label: string, press: () => void, id: string): HTMLButtonElement {
  const b = el('button', { type: 'button', class: 'd-icon', id, title: label }, sign(name));
  b.setAttribute('aria-label', label);
  b.addEventListener('click', press);
  return b;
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
  favourite: { on: boolean; toggle: () => boolean };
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
    const now = o.favourite.toggle();
    star.classList.toggle('on', now);
    star.setAttribute('aria-pressed', String(now));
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
  tile.dataset.map = o.key;
  if (o.lock) tile.dataset.lock = o.lock.why;
  tile.setAttribute('aria-pressed', String(o.on));
  tile.addEventListener('click', () => o.pick(tile));
  return tile;
}

/** Light `tile` as the one picked, in its grid. */
export function lightTile(grid: HTMLElement, tile: HTMLElement | null): void {
  for (const t of grid.querySelectorAll<HTMLElement>('.map-card')) {
    t.classList.toggle('on', t === tile);
    t.setAttribute('aria-pressed', String(t === tile));
  }
}
