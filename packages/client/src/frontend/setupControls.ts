import { DAY_CYCLE_LENGTHS, POWERUP_RULES, WEATHER_CHOICES, WEATHER_PRESETS, isWeatherChoice, BOT_TYPES, botTypesOf, castOfTypes, foldBotCast, DEFAULT_TEAMS, MAX_PLAYER_SLOTS, MAX_TEAMS, MAX_TEAM_SIZE, botCastLabel, changeTeamCount, evenTeams, getWeaponSet, isWeaponSetId, peopleAndBots, setTeamSize, weaponSetList, type FitItem, type FitTopic, type GameMode, type MatchLimits, type PlayerCap, type SetupFit, type SizePreset, type TeamChange } from '@tiletrigger/shared';

import { teamIdentity, teamIdentityByName } from '@tiletrigger/shared';
import { teamEmblemBody } from '../game/teamEmblems.ts';
import { randomTeam, randomTeams } from './randomTeam.ts';
import { colourClash, colourClashes, cleanHex, hexToHsl, hslToHex, nudgeColour, savedVision, viewWords, TEAM_WHEEL_PRESETS, wheelBackground, wheelPoint, wheelSpot, type Clash, type Vision } from './teamColourPick.ts';
import './teamColourPick.css';

/**
 * Match setup controls shared by Play → match setup and the host's pause
 * menu (Host tab), so a change mid-match looks and works like one before it:
 * steppers you can type into, choice tabs whose unavailable options are
 * greyed with the reason, setting rows and fields (marked when they wait for
 * a restart), sections that open and close, the size presets, the fit
 * indicator, the Offline / Host online switch and the team editor.
 */

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> & { class?: string } = {}, ...children: (Node | string)[]): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  const { class: cls, ...rest } = props;
  if (cls) e.className = cls;
  Object.assign(e, rest);
  e.append(...children);
  return e;
};

/** A small (i) that explains something when hovered or focused (the front end's tooltip shows data-tip). */
export function infoTip(text: string): HTMLElement {
  const i = el('span', { class: 'info', tabIndex: 0, textContent: 'i' });
  i.dataset.tip = text;
  i.setAttribute('aria-label', text);
  return i;
}

/** Explain a control that can't be used right now (greyed; the reason on hover). */
function why(e: HTMLElement, reason: string | null | undefined): void {
  if (!reason) return;
  e.dataset.tip = reason;
  e.title = reason;
}

/**
 * A button that can't be pressed here, with the reason: greyed and inert, but still focusable and hoverable
 * (a disabled button gets no hover or focus, so its tooltip would never show).
 */
export function inert(b: HTMLElement, reason: string | null | undefined): void {
  if (!reason) return;
  b.classList.add('off');
  b.setAttribute('aria-disabled', 'true');
  why(b, reason);
}

export interface StepperOptions {
  value: number;
  min: number;
  max: number;
  step?: number;
  /** How the value reads (not typeable when set: "10 min", "∞"). */
  fmt?: (v: number) => string;
  /** IDs: `${id}` for the value, `${id}-minus` / `${id}-plus` for the buttons. */
  id?: string;
  /** Why it can't change (greyed with the reason). */
  disabled?: string | null;
  label?: string;
  onChange: (v: number) => void;
}

/** − value +, the value typeable (whole numbers) unless it has its own format. */
export function stepper(o: StepperOptions): HTMLElement {
  const step = o.step ?? 1;
  const clamp = (v: number) => Math.max(o.min, Math.min(o.max, v));
  const minus = el('button', { type: 'button', textContent: '−', disabled: !!o.disabled || o.value <= o.min, ...(o.id ? { id: `${o.id}-minus` } : {}) });
  const plus = el('button', { type: 'button', textContent: '+', disabled: !!o.disabled || o.value >= o.max, ...(o.id ? { id: `${o.id}-plus` } : {}) });
  minus.setAttribute('aria-label', `Less${o.label ? ` ${o.label}` : ''}`);
  plus.setAttribute('aria-label', `More${o.label ? ` ${o.label}` : ''}`);
  minus.addEventListener('click', () => o.onChange(clamp(Math.round((o.value - step) * 100) / 100)));
  plus.addEventListener('click', () => o.onChange(clamp(Math.round((o.value + step) * 100) / 100)));
  let value: HTMLElement;
  if (o.fmt) value = el('b', { textContent: o.fmt(o.value), ...(o.id ? { id: o.id } : {}) });
  else {
    const input = el('input', { type: 'number', min: String(o.min), max: String(o.max), step: String(step), value: String(o.value), disabled: !!o.disabled, ...(o.id ? { id: o.id } : {}) });
    if (o.label) input.setAttribute('aria-label', o.label);
    input.addEventListener('change', () => {
      const v = Number(input.value);
      if (Number.isFinite(v)) o.onChange(clamp(Math.round(v)));
      else input.value = String(o.value);
    });
    value = input;
  }
  const box = el('div', { class: `stepper${o.disabled ? ' off' : ''}` }, minus, value, plus);
  why(box, o.disabled);
  return box;
}

/** What each mode's score counts, for a score limit in words. */
const SCORE_UNITS: Partial<Record<GameMode, string>> = {
  'core.tdm': 'kills',
  'core.deathmatch': 'kills',
  'core.roulette': 'points',
  'core.ctf': 'captures',
  'core.forts': 'captures',
  'core.koth': 'hill seconds',
  'core.elim': 'rounds',
  'core.lastman': 'rounds',
  'core.bomb': 'rounds',
  'core.hostage': 'rounds',
  'core.breakthrough': 'reinforcements an attacker',
  'core.discs': 'knock-offs',
};

const TEAM_SCORE: ReadonlySet<GameMode> = new Set(['core.tdm', 'core.ctf', 'core.forts', 'core.koth', 'core.elim', 'core.bomb', 'core.hostage']);
/** What wins a mode, in a sentence, where a score does ("First team to 180 kills wins."); null: its score doesn't say it. */
export function aimText(mode: GameMode, score: number): string | null {
  const unit = mode === 'core.breakthrough' ? undefined : SCORE_UNITS[mode];
  if (!unit) return null;
  if (!score) return `Most ${unit} wins.`;
  return `First ${TEAM_SCORE.has(mode) ? 'team ' : ''}to ${score} ${score === 1 ? unit.replace(/s$/, '') : unit} wins.`;
}

/** A score limit and time in words ("500 points, 20 min"): the parts the mode shows (Fort Wars has no clock). */
export function limitsText(mode: GameMode, l: MatchLimits, shown: { score: boolean; time: boolean } = { score: true, time: true }): string {
  const parts = [shown.score ? `${l.scoreLimit} ${SCORE_UNITS[mode] ?? 'points'}` : '', shown.time ? (l.minutes ? `${l.minutes} min` : 'no time limit') : ''];
  return parts.filter(Boolean).join(', ');
}

/** One option of a choice: its value, label and (when it can't be picked) why not. */
export type ChoiceOption<T extends string> = readonly [value: T, label: string, disabled?: string | null];

/** A row of tabs, one on; greyed options say why they can't be picked. Buttons carry data-value. */
export function choice<T extends string>(options: readonly ChoiceOption<T>[], value: T, onChange: (v: T) => void, id?: string, disabled?: string | null): HTMLElement {
  const box = el(
    'div',
    { class: `tabs${disabled ? ' off' : ''}`, ...(id ? { id } : {}) },
    ...options.map(([v, label, off]) => {
      const b = el('button', { type: 'button', class: `tab${v === value ? ' on' : ''}`, textContent: label, disabled: !!(off || disabled) });
      b.dataset.value = v;
      why(b, off);
      b.addEventListener('click', () => v !== value && onChange(v));
      return b;
    }),
  );
  why(box, disabled);
  return box;
}

/**
 * Match setup's power-up switches (MatchSetup.powerupsOff): one chip per power-up, lit while it is on; a click turns
 * it off or back on. `onChange` gets the ones now off.
 */
/**
 * Every power-up, by the host's label for it (sim/powerupRules.ts: its first pickup's name, test/powerupRules.test.ts;
 * the pickup table itself stays out of the menu's first JS: it brings the weapon table, docs/LOADING.md).
 */
const POWERUP_CHIPS = (): { kind: string; label: string }[] => POWERUP_RULES.map((r) => ({ kind: r.kind, label: r.label }));

export function powerupSwitches(off: readonly string[] | undefined, onChange: (off: string[]) => void, id = 'arcade-powerups'): HTMLElement {
  const now = new Set(off ?? []);
  return el(
    'div',
    { class: 'tabs wrap', id },
    ...POWERUP_CHIPS().map((p) => {
      const on = !now.has(p.kind);
      const b = el('button', { type: 'button', class: `tab${on ? ' on' : ''}`, textContent: p.label });
      b.dataset.value = p.kind;
      b.setAttribute('aria-pressed', String(on));
      b.addEventListener('click', () => {
        const next = new Set(now);
        if (on) next.add(p.kind);
        else next.delete(p.kind);
        onChange(POWERUP_CHIPS().map((r) => r.kind).filter((k) => next.has(k)));
      });
      return b;
    }),
  );
}

/**
 * A switch between two or three ways (Offline | Host online): segments that read as one control, the one on
 * lit. A segment that can't be picked here stays visible, greyed, with the reason on hover and focus.
 */
export function segmented<T extends string>(options: readonly (readonly [value: T, label: string, disabled?: string | null, id?: string, tip?: string])[], value: T, onChange: (v: T) => void, o: { id: string; label: string }): HTMLElement {
  const box = el('div', { class: 'seg-switch', id: o.id, role: 'radiogroup' });
  box.setAttribute('aria-label', o.label);
  for (const [v, label, off, id, tip] of options) {
    const b = el('button', { type: 'button', class: `seg-opt${v === value ? ' on' : ''}`, textContent: label, ...(id ? { id } : {}) });
    b.dataset.value = v;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(v === value));
    if (tip) b.dataset.tip = tip;
    inert(b, off ? `${tip ? `${tip}\n\n` : ''}${off}` : null);
    b.addEventListener('click', () => !off && v !== value && onChange(v));
    box.append(b);
  }
  return box;
}

export interface RowOptions {
  /** Takes effect when the match restarts (mid-match). */
  restart?: boolean;
  /** Changes now, mid-match. */
  live?: boolean;
  /** Set by hand: it no longer follows the suggestion for the match's size (score, time). */
  custom?: boolean;
  /** Can't be used here, and why. */
  disabled?: string | null;
}

/** The small marks after a setting's name: it waits for a restart, or changes the match now. */
function whenTags(o: RowOptions): HTMLElement[] {
  const tags: HTMLElement[] = [];
  if (o.restart) tags.push(el('span', { class: 'when-tag restart', textContent: '⟳ Restart', title: 'Applies when the match restarts (Apply & restart)' }));
  if (o.live) tags.push(el('span', { class: 'when-tag live', textContent: 'Live', title: 'Changes right away, mid-match' }));
  if (o.custom) tags.push(el('span', { class: 'when-tag custom', textContent: 'Custom', title: 'Set by you: it stays when the size changes ("Back to suggested" follows the size again)' }));
  return tags;
}

/** A setting: its name with an (i), a restart / live tag when it applies, then the control. */
export function settingRow(label: string, tip: string | null, control: HTMLElement, o: RowOptions = {}): HTMLElement {
  const row = el('div', { class: `row${o.disabled ? ' off' : ''}` }, el('span', { class: 'row-label' }, label, ...(tip ? [infoTip(tip)] : []), ...whenTags(o)), control);
  why(row, o.disabled);
  return row;
}

/** One of the essentials (score, time, the mode's own key setting): its name over its control, a few across. */
export function field(label: string, tip: string | null, control: HTMLElement, o: RowOptions = {}): HTMLElement {
  const box = el('div', { class: `field${o.disabled ? ' off' : ''}` }, el('span', { class: 'field-label' }, label, ...(tip ? [infoTip(tip)] : []), ...whenTags(o)), control);
  why(box, o.disabled);
  return box;
}

/** A section folded away until opened; `badge`: a short state ("2 changed", "standard"). */
export function fold(o: { id: string; title: string; badge?: string; open: boolean; onToggle: (open: boolean) => void; extra?: HTMLElement[] }, ...children: HTMLElement[]): HTMLDetailsElement {
  const d = el('details', { class: 'setup-more', id: o.id }) as HTMLDetailsElement;
  d.open = o.open;
  d.addEventListener('toggle', () => o.onToggle(d.open));
  d.append(el('summary', {}, el('span', { textContent: o.title }), ...(o.badge ? [el('small', { textContent: o.badge })] : []), ...(o.extra ?? [])), ...children);
  return d;
}

/**
 * A section of the setup under the essentials (Players & teams, Bots, Advanced rules): its header (the title,
 * a line saying what it's set to, a caret) opens and closes it. `tag`: a mark after the title (Live).
 */
export function section(o: { id: string; title: string; summary?: (Node | string)[]; open: boolean; onToggle: () => void; tag?: HTMLElement | null; warn?: boolean; opening?: boolean }, ...children: HTMLElement[]): HTMLElement {
  const head = el(
    'button',
    { type: 'button', class: 'sec-head', id: `${o.id}-head` },
    el('h4', { textContent: o.title }),
    ...(o.tag ? [o.tag] : []),
    el('span', { class: `sec-sum${o.warn ? ' warn' : ''}` }, ...(o.summary ?? [])),
    el('span', { class: 'sec-caret', textContent: '▸' }),
  );
  head.setAttribute('aria-expanded', String(o.open));
  head.addEventListener('click', o.onToggle);
  // `opening`: just opened, its settings slide in (a redraw of one already open doesn't flash).
  const sec = el('section', { class: `setup-sec${o.open ? ' open' : ''}${o.open && o.opening ? ' opening' : ''}`, id: o.id }, head);
  if (o.open) sec.append(el('div', { class: 'sec-body', id: `${o.id}-body` }, ...children));
  return sec;
}

/** A small line icon (24 × 24, drawn in the text colour) from a path: section titles, the setup's tabs, the foot. */
export function glyph(d: string, cls = 'glyph'): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', cls);
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', d);
  svg.append(path);
  return svg;
}

/** Our own drawings for the setup panel (frontEnd.ts fillSetup). */
export const GLYPHS = {
  gamepad: 'M7 8h10a4 4 0 0 1 4 4l-.6 4.2a2 2 0 0 1-3.5 1L15 15H9l-1.9 2.2a2 2 0 0 1-3.5-1L3 12a4 4 0 0 1 4-4Z M8 10.5v3 M6.5 12h3 M15.5 11h.01 M17.5 13h.01',
  bot: 'M6 9h12v9H6Z M12 9V5 M12 4.5h.01 M9.5 13h.01 M14.5 13h.01 M10 16h4 M3.5 12v3 M20.5 12v3',
  rules: 'M5 4h14v16H5Z M8.5 8.5h7 M8.5 12h7 M8.5 15.5h4',
  layers: 'M12 4l9 4.5-9 4.5-9-4.5Z M3 12.5l9 4.5 9-4.5 M3 16.5l9 4.5 9-4.5',
  gear: 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z M12 2.5v3 M12 18.5v3 M2.5 12h3 M18.5 12h3 M5.3 5.3l2.1 2.1 M16.6 16.6l2.1 2.1 M5.3 18.7l2.1-2.1 M16.6 7.4l2.1-2.1',
  people: 'M9 7a3 3 0 1 0 0 .01 M3 19c0-3.3 2.7-6 6-6s6 2.7 6 6 M16 5.5a2.5 2.5 0 1 1 0 5 M17 13c2.5.5 4 2.7 4 6',
  sliders: 'M4 7h9 M17 7h3 M15 5v4 M4 12h3 M11 12h9 M9 10v4 M4 17h11 M19 17h1 M17 15v4',
  save: 'M5 4h11l3 3v13H5Z M8 4v5h7V4 M8 20v-6h8v6',
  play: 'M7 4.5v15l12-7.5Z',
  swap: 'M4 9h15 M15.5 5.5 19 9l-3.5 3.5 M20 15H5 M8.5 11.5 5 15l3.5 3.5',
  // Map categories (Match Setup's category tabs).
  infinity: 'M12 12c-2-2.7-3.6-4-5.5-4a4 4 0 0 0 0 8c1.9 0 3.5-1.3 5.5-4Zm0 0c2 2.7 3.6 4 5.5 4a4 4 0 0 0 0-8c-1.9 0-3.5 1.3-5.5 4Z',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z M12 7.5V12l3 2',
  planet: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11Z M3.5 15.5c-1.5 2.3 2.4 3.3 8.5 1.5s10-5.3 8.5-7.5c-.5-.8-1.8-1-3.5-.8',
  mountain: 'M2.5 19.5 9 8l3.5 6 2.5-4 6.5 9.5Z M7.3 11.2l1.7 1.3 1.7-1.3',
  bolt: 'M13.5 3 5.5 13.5H12L10.5 21l8-10.5H12Z',
  dice: 'M5 4.5h14a.5.5 0 0 1 .5.5v14a.5.5 0 0 1-.5.5H5a.5.5 0 0 1-.5-.5V5a.5.5 0 0 1 .5-.5Z M8.5 8.5h.01 M15.5 8.5h.01 M12 12h.01 M8.5 15.5h.01 M15.5 15.5h.01',
} as const;

/**
 * A numbered section of the Match Setup tab (the owner's mock-up of 2026-11-11): a number badge, an icon and
 * a title, anything else on the title's line (`extra`), then its settings.
 */
export function numbered(o: { n: number; id: string; title: string; icon: string; extra?: (HTMLElement | SVGElement)[] }, ...children: HTMLElement[]): HTMLElement {
  return el('section', { class: 'setup-num', id: o.id }, el('div', { class: 'num-head' }, el('span', { class: 'num-badge', textContent: String(o.n) }), glyph(o.icon), el('h4', { textContent: o.title }), ...(o.extra ?? [])), ...children);
}

/**
 * A numbered section that stays one row until opened (Variants, Party presets): the row says what it's set to
 * (`summary`; lit when something is on) and opens to its settings. Closed, they stay in the page, hidden.
 */
export function numberedRow(o: { n: number; id: string; title: string; icon: string; note?: string; summary: string; lit?: boolean; open: boolean; onToggle: () => void }, ...children: HTMLElement[]): HTMLElement {
  const head = el(
    'button',
    { type: 'button', class: 'num-head num-toggle', id: `${o.id}-head` },
    el('span', { class: 'num-badge', textContent: String(o.n) }),
    glyph(o.icon),
    el('h4', { textContent: o.title }),
    ...(o.note ? [el('small', { class: 'num-note', textContent: o.note })] : []),
    el('span', { class: `num-sum${o.lit ? ' lit' : ''}`, id: `${o.id}-sum`, textContent: o.summary }),
    el('span', { class: 'num-caret', textContent: '›' }),
  );
  head.setAttribute('aria-expanded', String(o.open));
  head.setAttribute('aria-controls', `${o.id}-body`);
  head.addEventListener('click', o.onToggle);
  return el('section', { class: `setup-num fold-row${o.open ? ' open' : ''}`, id: o.id }, head, el('div', { class: 'num-body', id: `${o.id}-body`, hidden: !o.open }, ...children));
}

/**
 * The size presets worked out for this map, mode and device (Duel, Small, Map's pick, Big battle, Max), the one
 * the setup is on lit; changed from all of them, a Custom chip says so (with what it is: `custom`).
 */
export function sizeChips(presets: readonly SizePreset[], on: SizePreset | null, custom: string, onPick: (p: SizePreset) => void, id: string): HTMLElement {
  const box = el('div', { class: 'size-chips', id, role: 'group' });
  box.setAttribute('aria-label', 'Size presets');
  for (const p of presets) {
    const b = el('button', { type: 'button', class: `size-chip${p === on ? ' on' : ''}` }, el('b', { textContent: p.label }), el('small', { textContent: p.value }));
    b.dataset.preset = p.id;
    b.dataset.tip = p.tip;
    b.setAttribute('aria-pressed', String(p === on));
    b.addEventListener('click', () => onPick(p));
    box.append(b);
  }
  if (!on) {
    const c = el('span', { class: 'size-chip custom on', id: `${id}-custom` }, el('b', { textContent: 'Custom' }), el('small', { textContent: custom }));
    c.dataset.tip = 'Changed from the presets: any of them puts it back.';
    box.append(c);
  }
  return box;
}

/** The fit check's topics, as its details name them. */
export const FIT_TOPICS: Record<FitTopic, string> = { caps: 'Players', device: 'This device', size: 'Map size', spawns: 'Spawns', teams: 'Teams', performance: 'Performance' };

/** The fit indicator: one chip, green Fits, amber Crowded or red Problem; it shows or hides the details. */
export function fitChip(fit: SetupFit, open: boolean, onToggle: () => void, id: string): HTMLButtonElement {
  const b = el('button', { type: 'button', class: `fit-chip ${fit.level}${open ? ' open' : ''}`, id }, el('i', { class: 'fit-dot' }), el('span', { textContent: fit.label }), el('span', { class: 'fit-caret', textContent: '▾' }));
  b.dataset.level = fit.level;
  b.setAttribute('aria-expanded', String(open));
  b.title = open ? 'Hide the details' : 'How this setup fits the map and this device: spawn points, the map\'s recommended size, performance';
  b.addEventListener('click', onToggle);
  return b;
}

/**
 * The fit check's details, a line per topic: what it found, marked by how much it matters (a red problem, an
 * amber warning, a hint, a tick), and a suggestion's button that acts ("Use 12v12"). `extra`: a control to
 * show with a topic's line (Graphics with performance).
 */
export function fitList(items: readonly FitItem[], onFix: (fix: NonNullable<FitItem['fix']>) => void, id: string, extra: Partial<Record<FitTopic, HTMLElement>> = {}): HTMLElement {
  const list = el('ul', { class: 'fit-list', id });
  for (const it of items) {
    const li = el('li', { class: `fit-item ${it.level}` }, el('b', { class: 'fit-topic', textContent: FIT_TOPICS[it.topic] }), el('span', { class: 'fit-text', textContent: it.text }));
    li.dataset.topic = it.topic;
    if (it.fix) {
      const fix = it.fix;
      const b = el('button', { type: 'button', class: 'fit-fix', id: `${id}-fix-${it.topic}`, textContent: fix.label });
      b.addEventListener('click', () => onFix(fix));
      li.append(b);
    }
    const x = extra[it.topic];
    if (x) li.append(x);
    list.append(li);
  }
  return list;
}

/** The team palette: every default team colour (the map's own sides add theirs). */
export const TEAM_PALETTE: readonly string[] = DEFAULT_TEAMS.map((t) => t.color);

export interface TeamEditorState {
  sizes: number[];
  /** Names and colours as shown (the map's where the player set none). */
  names: string[];
  colors: string[];
  /**
   * The owner's team identities the teams play as (shared content/teamIdentities.ts ids, '' for none): their emblem on
   * the card. Random sets one with its name and colour; a name typed in full takes its emblem; another name drops it.
   */
  emblems?: string[];
  /** The team you're on (fixed assignment), else null: balanced or random. */
  you: number | null;
}

export interface TeamEditorOptions {
  state: TeamEditorState;
  /** Prefix for element IDs (`arcade`, `hc`). */
  id: string;
  /** Why the number of teams can't change (two-team modes; mid-match). */
  countLocked?: string | null;
  /** Why names and colours can't change (mid-match). */
  namesLocked?: string | null;
  /** People already on each team (mid-match: they can't be moved out, so a team can't shrink below them). */
  people?: readonly number[];
  /** Your chip: "You" offline, absent mid-match on a server. */
  youLabel?: string;
  /** Most players in all (a browser's match: BROWSER_MAX_PLAYERS; a dedicated host's: MAX_PLAYER_SLOTS). */
  maxPlayers?: number;
  /** The cap and whose it is (overrides maxPlayers): the device's. */
  cap?: PlayerCap;
  /** Whose limit the cap is, in its message: "this computer", "this phone". */
  device?: string;
  /** The mode: two-team modes keep two teams. */
  mode?: GameMode;
  /** Even teams: its switch, and while it's on every team changes alike. */
  even?: { on: boolean; onToggle: (on: boolean) => void };
  /** Why the last change stopped short (a limit), shown under the teams. */
  stopped?: string | null;
  /**
   * Match Setup's cards (the owner's mock-up of 2026-11-11): each team in its colour with its name, its size
   * between − and + and a line saying who's on it; two teams have a switch-sides button between them; under the
   * cards, one line with the total. `extra`: more controls for that line (Your team); `countTo`: where the
   * number of teams goes instead of that line (the section's title line).
   */
  /**
   * Match Setup's compact cards. `sizeSteps` false: the cards show who plays (players and bots) and no size stepper of
   * their own: the size is the setup's one control (the size chips and Per team; owner, 2026-11-23). Match Setup
   * shows them only with Even teams off, for uneven teams.
   */
  compact?: { extra?: HTMLElement[]; countTo?: HTMLElement; sizeSteps?: boolean };
  /** The new teams, and why the change stopped short of what was asked (null: it didn't). */
  onChange: (next: TeamEditorState, stopped: string | null) => void;
}

/** Bot pips drawn per team before "+N". */
const PIPS = 10;

/** How a change reaches the teams' owner: the limits it keeps to, the people each team keeps, the whole new state (`emit`, `resize`). */
function teamChanges(o: TeamEditorOptions) {
  const s = o.state;
  const cap: PlayerCap = o.cap ?? { max: o.maxPlayers ?? MAX_PLAYER_SLOTS, by: 'device' };
  // People on each team: those already in (mid-match), and you.
  const people = s.sizes.map((_, i) => (o.people?.[i] ?? 0) + (s.you === i ? 1 : 0));
  const opts = { people, cap, even: !!o.even?.on, device: o.device };
  const emblems = s.sizes.map((_, i) => s.emblems?.[i] ?? '');
  const emit = (patch: Partial<TeamEditorState>, stopped: string | null = null) => o.onChange({ ...s, sizes: [...s.sizes], names: [...s.names], colors: [...s.colors], emblems: [...emblems], ...patch }, stopped);
  const resize = (r: TeamChange) => emit({ sizes: r.sizes, you: s.you !== null && s.you >= r.sizes.length ? r.sizes.length - 1 : s.you }, r.stopped);
  return { people, opts, emblems, emit, resize };
}

/** How many teams: − and +, or typed. */
export function teamCount(o: TeamEditorOptions): HTMLElement {
  const { opts, resize } = teamChanges(o);
  return stepper({
    value: o.state.sizes.length,
    min: 2,
    max: MAX_TEAMS,
    id: `${o.id}-team-count`,
    label: 'teams',
    disabled: o.countLocked,
    onChange: (k) => resize(changeTeamCount(o.state.sizes, k, o.mode ?? 'core.tdm', opts)),
  });
}

/** Even teams on or off: on, every team takes the largest's size at once. */
export function setEvenTeams(o: TeamEditorOptions, on: boolean): void {
  const { opts, emit, resize } = teamChanges(o);
  o.even!.onToggle(on);
  if (on) resize(evenTeams(o.state.sizes, opts));
  else emit({});
}

/** One team's pieces, made once: whoever lays them out puts each in its place. */
export interface TeamPieces {
  color: string;
  /** Its colour: a swatch that opens the picker. */
  swatch: HTMLDetailsElement;
  name: HTMLInputElement;
  /** The emblem of the identity it plays as, on a dark plate (readable in either theme, white Wraith too); its tag in the tip. */
  emblem: HTMLElement | null;
  /** Random: another of the identities (absent while names can't change). */
  dice: HTMLElement | null;
  /** Its size: a bot fewer, a bot more, or typed. */
  size: HTMLElement;
  /** Play on this team (absent on yours, and where nobody can pick). */
  join: HTMLElement | null;
  /** Who is on it: people, and bots. */
  mine: number;
  bots: number;
}

/**
 * Teams, freely, in pieces: each one's colour, name, emblem, size and Join; a team or all of them at random; the two
 * sides switched; two colours too close, with the nudge. teamEditor and the design's roster (design/teams.ts) lay them out.
 */
export function teamPieces(o: TeamEditorOptions) {
  const s = o.state;
  const even = !!o.even?.on;
  const { people, opts, emblems, emit, resize } = teamChanges(o);
  // Team colours (owner, 2026-12-14): any colour from the wheel; one too close to another team's is flagged, with a nudge.
  const vision = savedVision();
  const clashes = o.namesLocked ? [] : colourClashes(s.colors, vision);
  const setColour = (team: number, hex: string, focus: string[] = [], keepOpen = true) => {
    lastEdited.set(o.id, team);
    pickerOpen = keepOpen ? `${o.id}-${team}` : null;
    refocus = focus;
    const colors = [...s.colors];
    colors[team] = hex;
    emit({ colors });
  };
  // Random (owner, 2026-12-14): one of the 22 team identities (name, tag, colour, emblem), never close to another team's colour.
  const rollTeam = (i: number) => {
    const t = randomTeam({ colors: s.colors, emblems }, i, vision);
    const names = [...s.names];
    const colors = [...s.colors];
    const next = [...emblems];
    names[i] = t.name;
    colors[i] = t.color;
    next[i] = t.id;
    lastEdited.set(o.id, i);
    refocus = [`${o.id}-team-random-${i}`];
    emit({ names, colors, emblems: next });
  };
  const rollAll = () => {
    const ts = randomTeams(s.sizes.length, vision);
    refocus = [`${o.id}-team-random-all`];
    emit({ names: ts.map((t) => t.name), colors: ts.map((t) => t.color), emblems: ts.map((t) => t.id) });
  };
  const emblemOf = (i: number): HTMLElement | null => {
    const t = teamIdentity(emblems[i]);
    if (!t) return null;
    const plate = el('span', { class: 'team-emb', id: `${o.id}-team-emb-${i}`, title: `${t.name} · ${t.tag}` });
    plate.dataset.emblem = t.id;
    plate.innerHTML = `<svg viewBox="0 0 100 100" role="img" aria-label="${t.name} emblem">${teamEmblemBody(t.id, t.color)}</svg>`;
    return plate;
  };
  const diceOf = (i: number): HTMLElement | null => {
    if (o.namesLocked) return null;
    const b = el('button', { type: 'button', class: 'team-random', id: `${o.id}-team-random-${i}`, title: 'Random team: a name, tag, colour and emblem from the list, never close to another team\'s colour' }, glyph(GLYPHS.dice));
    b.setAttribute('aria-label', `Random team ${i + 1}`);
    b.dataset.tip = 'Random team';
    b.addEventListener('click', () => rollTeam(i));
    return b;
  };
  const teams = s.sizes.map((size, i): TeamPieces => {
    const color = s.colors[i] ?? TEAM_PALETTE[i % TEAM_PALETTE.length]!;
    // Colour: a swatch that opens the picker (the palette, a free wheel, the warning and its nudge).
    const swatch = colourPicker(o, i, color, vision, clashes, setColour);
    const teamName = s.names[i] || `team ${i + 1}`;
    const name = el('input', { class: 'team-name', value: s.names[i] ?? '', maxLength: 24, title: o.namesLocked ?? 'Team name', disabled: !!o.namesLocked, id: `${o.id}-team-name-${i}` });
    name.setAttribute('aria-label', `Team ${i + 1} name`);
    name.addEventListener('change', () => {
      const names = [...s.names];
      names[i] = name.value.trim();
      // A name typed in full takes its identity's emblem (not its colour); any other name is a plain team.
      const next = [...emblems];
      next[i] = teamIdentityByName(names[i]!)?.id ?? '';
      emit({ names, emblems: next });
    });
    const mine = people[i]!;
    // − and + are a bot less or more (the team shrinks or grows with it); the number is the team's size, and typeable.
    // + goes up to the largest team: past the cap, setTeamSize stops and says whose limit it is.
    const floor = even ? Math.max(...people.map((p) => Math.max(1, p))) : Math.max(1, mine);
    const step = stepper({ value: size, min: floor, max: MAX_TEAM_SIZE, id: `${o.id}-team-size-${i}`, label: `players on ${teamName}`, onChange: (v) => resize(setTeamSize(s.sizes, i, v, opts)) });
    const [minus, plus] = [step.firstElementChild as HTMLElement, step.lastElementChild as HTMLElement];
    minus.setAttribute('aria-label', `One bot fewer on ${teamName}`);
    plus.setAttribute('aria-label', `One more bot on ${teamName}`);
    minus.dataset.tip = even ? 'One bot fewer on every team' : 'One bot fewer: the team shrinks';
    plus.dataset.tip = even ? 'One more bot on every team' : 'One more bot: the team grows';
    let join: HTMLElement | null = null;
    if (o.youLabel && s.you !== i) {
      join = el('button', { type: 'button', class: 'team-join link', textContent: 'Join', title: 'Play on this team' });
      join.dataset.team = String(i);
      join.addEventListener('click', () => emit({ you: i }));
    }
    return { color, swatch, name, emblem: emblemOf(i), dice: diceOf(i), size: step, join, mine, bots: Math.max(0, size - mine) };
  });
  // Two teams, you on one: one button puts you on the other (what Join does with more teams).
  let swap: HTMLElement | null = null;
  if (s.sizes.length === 2 && s.you !== null && o.youLabel) {
    const other = s.you === 0 ? 1 : 0;
    swap = el('button', { type: 'button', class: 'team-swap', id: `${o.id}-team-swap`, title: `Switch sides: play on ${s.names[other] || `team ${other + 1}`}` }, glyph(GLYPHS.swap));
    swap.setAttribute('aria-label', swap.title);
    swap.addEventListener('click', () => emit({ you: other }));
  }
  let clashing: HTMLElement | null = null;
  const clash = clashes[0];
  if (clash) {
    // The worst pair, in a line under the teams: which two, in whose eyes, and a nudge for the one changed last.
    const last = lastEdited.get(o.id);
    const move = last === clash.team || last === clash.other ? last : clash.other;
    const keep = move === clash.team ? clash.other : clash.team;
    const nameOf = (k: number) => s.names[k] || `Team ${k + 1}`;
    const more = clashes.length - 1;
    const nudge = el('button', { type: 'button', class: 'team-nudge', id: `${o.id}-team-nudge`, textContent: `Nudge ${nameOf(move)}`, title: `Move ${nameOf(move)}'s colour the least way to one every team can tell apart` });
    nudge.dataset.team = String(move);
    // (The design's roster shows a team's swatch only while its card is open: then the card has the focus.)
    nudge.addEventListener('click', () => setColour(move, nudgeColour(s.colors, move, vision), [`${o.id}-colour-${move}`, `${o.id}-team-card-${move}`], false));
    const words = viewWords(clash.view);
    clashing = el(
      'p',
      { class: 'cap-note team-clash', id: `${o.id}-team-clash`, role: 'status' },
      el('span', { textContent: `${nameOf(keep)} and ${nameOf(move)} look alike${words ? ` with ${words}` : ''}${more ? ` (and ${more} more ${more === 1 ? 'pair' : 'pairs'})` : ''}.` }),
      nudge,
    );
  }
  // Back to the control pressed (the panel redraws on every change: a controller's ring stays where it was).
  if (refocus.length) {
    const ids = refocus;
    refocus = [];
    queueMicrotask(() => {
      const to = ids.map((id) => document.getElementById(id)).find((e) => e);
      if (!to) return;
      const ring = !!document.querySelector('.pad-focus');
      if (ring) {
        for (const x of document.querySelectorAll('.pad-focus')) x.classList.remove('pad-focus');
        to.classList.add('pad-focus');
      }
      to.focus({ preventScroll: true });
    });
  }
  return {
    teams,
    people,
    even,
    /** Every team at random (absent while names can't change). */
    randomAll: o.namesLocked ? null : randomAllButton(o.id, rollAll),
    swap,
    clashing,
    /** A colour picker is open: it covers what's under the teams, and says itself which colours are too close. */
    picking: !!pickerOpen?.startsWith(`${o.id}-`),
    emit,
  };
}

/**
 * Teams, freely: how many (2–8), and each one's people, bots and size, name and colour (from the palette).
 * Each team reads as who's on it ("You + 23 bots"); its − and + take a bot off or add one, and the team
 * shrinks or grows with it (a typed size sets the team). Even teams keep every team matched. A change
 * that hits a limit (the device) says so under the teams. Drag a bot pip to another team to
 * move a bot there, or drag yourself (or press Join) to play on that team.
 */
export function teamEditor(o: TeamEditorOptions): HTMLElement {
  const s = o.state;
  const n = s.sizes.length;
  const total = s.sizes.reduce((a, b) => a + b, 0);
  const { teams, people, even, randomAll, swap, clashing, picking, emit } = teamPieces(o);
  const humans = people.reduce((a, b) => a + b, 0);
  const moveBot = (from: number, to: number) => {
    if (from === to) return;
    const sizes = [...s.sizes];
    if (sizes[from]! <= Math.max(1, people[from]!) || sizes[to]! >= MAX_TEAM_SIZE) return;
    sizes[from]!--;
    sizes[to]!++;
    emit({ sizes });
  };
  const count = teamCount(o);
  const head = el(
    'div',
    { class: 'team-head' },
    el('span', { class: 'row-label', textContent: 'Teams' }),
    count,
    ...(o.even ? [evenSwitch(`${o.id}-even`, even, (on) => setEvenTeams(o, on))] : []),
    ...(randomAll ? [randomAll] : []),
    el('span', { class: 'team-total', id: `${o.id}-team-total`, textContent: `${s.sizes.join('v')} · ${s.you !== null || !humans ? peopleAndBots(humans, total - humans) : `${humans} ${humans === 1 ? 'player' : 'players'} + ${total - humans} bots`}` }),
  );
  const cards = el('div', { class: 'team-cards', id: `${o.id}-team-cards` });
  // Match Setup, two teams and you on one: the switch-sides button between the cards stands in for Join.
  const swapSides = o.compact ? swap : null;
  const many = !!o.compact && n >= 5;
  if (many) cards.classList.add('many');
  teams.forEach(({ color, swatch, name, emblem, dice, size: sizeStep, join, mine, bots }, i) => {
    const card = el('div', { class: `team-card${s.you === i ? ' mine' : ''}` });
    card.dataset.team = String(i);
    card.style.setProperty('--team', color);
    // Who's on it: "You + 23 bots", "2 players + 22 bots", "24 bots" (people mid-match, you among them or not).
    const who = el('span', { class: 'team-who', id: `${o.id}-team-who-${i}`, textContent: s.you === i || !mine ? peopleAndBots(mine, bots) : `${mine} ${mine === 1 ? 'player' : 'players'}${bots ? ` + ${bots} bot${bots === 1 ? '' : 's'}` : ''}` });
    // Roster: you, people, then a pip per bot (drag one to another team).
    const roster = el('div', { class: 'roster' });
    if (s.you === i && o.youLabel) {
      const me = el('span', { class: 'chip you', textContent: o.youLabel, draggable: true, title: 'Drag to another team to play on it' });
      me.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', 'you'));
      roster.append(me);
    }
    const others = o.people?.[i] ?? 0;
    if (others) roster.append(el('span', { class: 'chip people', textContent: `${others} ${others === 1 ? 'person' : 'people'}` }));
    for (let b = 0; b < Math.min(bots, PIPS); b++) {
      const pip = el('span', { class: 'pip', draggable: true, title: 'A bot: drag it to another team' });
      pip.addEventListener('dragstart', (e) => e.dataTransfer?.setData('text/plain', `bot:${i}`));
      roster.append(pip);
    }
    if (bots > PIPS) roster.append(el('span', { class: 'more', textContent: `+${bots - PIPS}` }));
    card.addEventListener('dragover', (e) => {
      e.preventDefault();
      card.classList.add('drop');
    });
    card.addEventListener('dragleave', () => card.classList.remove('drop'));
    card.addEventListener('drop', (e) => {
      e.preventDefault();
      card.classList.remove('drop');
      const what = e.dataTransfer?.getData('text/plain') ?? '';
      if (what === 'you') emit({ you: i });
      else if (what.startsWith('bot:')) moveBot(Number(what.slice(4)), i);
    });
    if (join) roster.append(join);
    const [emb, die] = [emblem ? [emblem] : [], dice ? [dice] : []];
    if (o.compact) {
      // "1 player (you) · 23 bots": who's on it, under its size. With more than two teams (or yours random), Join picks yours.
      who.textContent = `${mine} ${mine === 1 ? 'player' : 'players'}${s.you === i ? ' (you)' : ''} · ${bots} ${bots === 1 ? 'bot' : 'bots'}`;
      // Five teams or more (narrow cards, owner's six-team picture, 2026-12-14): who plays in short ("You + 2 bots"), the
      // whole line on hover, and Join a small icon, so the name keeps its room.
      who.title = who.textContent;
      if (many) who.textContent = s.you === i || !mine ? peopleAndBots(mine, bots) : `${mine} + ${bots} ${bots === 1 ? 'bot' : 'bots'}`;
      if (join && many) {
        join.textContent = '';
        join.append(glyph(GLYPHS.people));
        join.setAttribute('aria-label', `Join team ${i + 1}`);
      }
      // The team's identity under its name, beside who plays (the name keeps the top line's room): its emblem, Random.
      const sub = el('div', { class: 'team-sub' }, ...emb, who, ...die);
      card.append(el('div', { class: 'team-top' }, swatch, name, ...(join && !swapSides ? [join] : [])), ...(o.compact.sizeSteps === false ? [] : [sizeStep]), sub);
      if (o.compact.sizeSteps === false) card.classList.add('who-only');
    } else card.append(el('div', { class: 'team-top' }, swatch, ...emb, name, ...die), el('div', { class: 'team-mid' }, who, sizeStep), roster);
    cards.append(card);
  });
  const note = [...(o.stopped ? [el('p', { class: 'cap-note', id: `${o.id}-team-stopped`, role: 'status', textContent: o.stopped })] : []), ...(clashing ? [clashing] : [])];
  // (An open colour picker covers what's under the cards: the closeness line moves into it meanwhile.)
  if (!o.compact) return el('div', { class: `team-editor${picking ? ' picking' : ''}` }, head, cards, ...note);
  if (swapSides) {
    cards.classList.add('two');
    cards.insertBefore(swapSides, cards.lastElementChild);
  }
  // Under the cards, one line: the total ("Total: 8v8 · 16 combatants"), `extra` (Your team) and Even teams. How many
  // teams goes where the caller wants it (the section's title line), else on this line.
  const [label, countStep, ...rest] = [...head.children] as HTMLElement[];
  const totalLine = rest.pop()!;
  totalLine.textContent = `${s.sizes.join('v')} · ${total} combatants`;
  const countBox = el('span', { class: 'team-count' }, label!, countStep!);
  if (o.compact.countTo) o.compact.countTo.replaceChildren(countBox);
  const foot = el('div', { class: 'team-foot' }, el('span', { class: 'team-sum', id: `${o.id}-team-sum` }, 'Total: ', totalLine), ...(o.compact.countTo ? [] : [countBox]), ...(o.compact.extra ?? []), ...rest);
  return el('div', { class: `team-editor compact${picking ? ' picking' : ''}` }, cards, foot, ...note);
}

/** "Random teams": every team one of the 22 identities, no two close in colour. */
function randomAllButton(id: string, onClick: () => void): HTMLElement {
  const b = el('button', { type: 'button', class: 'team-random-all link', id: `${id}-team-random-all`, title: 'Every team a random name, tag, colour and emblem from the list, no two close in colour' }, glyph(GLYPHS.dice), 'Random teams');
  b.addEventListener('click', onClick);
  return b;
}

/** The colour picker left open across the team editor's redraws (`${editor id}-${team}`). */
let pickerOpen: string | null = null;
/** Controls to focus once the editor has redrawn (the first that exists). */
let refocus: string[] = [];
/** The team whose colour changed last, per editor (the nudge under the cards moves that one). */
const lastEdited = new Map<string, number>();

/**
 * A team's colour (owner, 2026-12-14: "a free wheel with a warning and a nudge"): its swatch opens the picker: the
 * owner's twenty reference colours in one click, a free wheel (hue round it, more colour out from the middle; drag on it with a mouse
 * or a finger), Hue, Light and Colour steppers (a controller's left and right; a keyboard's buttons), the hex. A colour
 * too close to another team's (teamColourPick.ts, as the Colour vision setting sees it too) says so, with a Nudge
 * that moves it the least way to one every team can tell apart. IDs: `${id}-colour-${team}` the swatch, then
 * `-wheel`, `-hue`, `-light`, `-sat`, `-hex`, `-warn`, `-nudge`, `-done`.
 */
function colourPicker(o: TeamEditorOptions, i: number, color: string, vision: Vision, clashes: readonly Clash[], set: (team: number, hex: string, focus?: string[], keepOpen?: boolean) => void): HTMLDetailsElement {
  const s = o.state;
  const key = `${o.id}-${i}`;
  const id = `${o.id}-colour-${i}`;
  const swatch = el('details', { class: 'swatches' }) as HTMLDetailsElement;
  const sum = el('summary', { title: 'Team colour', className: 'swatch-now', id });
  sum.style.background = color;
  sum.setAttribute('aria-label', `Team ${i + 1} colour`);
  swatch.append(sum);
  if (o.namesLocked) {
    sum.style.pointerEvents = 'none';
    why(swatch, o.namesLocked);
    return swatch;
  }
  if (clashes.some((c) => c.team === i || c.other === i)) {
    sum.classList.add('warn');
    sum.title = 'Team colour: looks like another team\'s';
  }
  const pick = el('div', { class: 'colour-pick', id: `${id}-pick` });
  // Its controls are made when it opens (a shut picker has none: eight teams' worth stay out of the panel).
  const fill = () => {
    // The quick colours (the owner's team reference): one in one click (and the picker closes, as the palette did).
    const pal = el('div', { class: 'swatch-grid' }, ...TEAM_WHEEL_PRESETS.map(({ name, color: c }) => {
      const b = el('button', { type: 'button', class: `swatch${c === color.toLowerCase() ? ' on' : ''}`, title: `${name} ${c}` });
      b.style.background = c;
      b.dataset.color = c;
      b.addEventListener('click', () => set(i, c, [id], false));
      return b;
    }));
    // The wheel at the colour's lightness, a dot where the colour is.
    const hsl = hexToHsl(color);
    const wheel = el('div', { class: 'cp-wheel', id: `${id}-wheel`, title: 'Drag to pick any colour' });
    wheel.setAttribute('aria-label', 'Colour wheel');
    wheel.style.background = wheelBackground(hsl.l);
    const dot = el('i', { class: 'cp-dot' });
    const place = (h: number, sat: number, hex: string) => {
      const p = wheelSpot(h, sat);
      dot.style.left = `${50 + p.x * 50}%`;
      dot.style.top = `${50 + p.y * 50}%`;
      dot.style.background = hex;
    };
    place(hsl.h, hsl.s, color);
    wheel.append(dot);
    const hex = el('input', { class: 'cp-hex', id: `${id}-hex`, value: color, maxLength: 7, spellcheck: false });
    hex.setAttribute('aria-label', `Team ${i + 1} colour as hex`);
    hex.addEventListener('change', () => {
      const c = cleanHex(hex.value);
      if (c) set(i, c, [`${id}-hex`]);
      else hex.value = color;
    });
    // A drag shows the colour on the card as it goes, and sets it on letting go (each change redraws the editor).
    let dragging: string | null = null;
    const at = (e: PointerEvent) => {
      const r = wheel.getBoundingClientRect();
      const w = wheelPoint(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2, r.width / 2);
      const c = hslToHex({ h: w.h, s: w.s, l: hsl.l });
      dragging = c;
      place(w.h, w.s, c);
      sum.style.background = c;
      hex.value = c;
      swatch.closest<HTMLElement>('.team-card')?.style.setProperty('--team', c);
    };
    wheel.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      wheel.setPointerCapture?.(e.pointerId);
      at(e);
    });
    wheel.addEventListener('pointermove', (e) => {
      if (dragging !== null && (e.buttons || e.pointerType === 'touch')) at(e);
    });
    const done = () => {
      if (dragging === null) return;
      const c = dragging;
      dragging = null;
      if (c !== color) set(i, c);
    };
    wheel.addEventListener('pointerup', done);
    wheel.addEventListener('pointercancel', done);
    // Steppers for a controller (left and right) and fine steps: hue round the wheel, lightness, colour (saturation).
    const H = Math.round(hsl.h);
    const L = Math.round(hsl.l * 100);
    const S = Math.round(hsl.s * 100);
    const row = (label: string, box: HTMLElement) => el('div', { class: 'cp-row' }, el('span', { class: 'cp-label', textContent: label }), box);
    const hue = stepper({ value: H, min: -15, max: 375, step: 15, fmt: (v) => `${v}°`, id: `${id}-hue`, label: 'hue', onChange: (v) => set(i, hslToHex({ h: (v + 360) % 360, s: hsl.s, l: hsl.l })) });
    const light = stepper({ value: L, min: 15, max: 90, step: 5, fmt: (v) => `${v}%`, id: `${id}-light`, label: 'lightness', onChange: (v) => set(i, hslToHex({ h: hsl.h, s: hsl.s, l: v / 100 })) });
    const sat = stepper({ value: S, min: 0, max: 100, step: 10, fmt: (v) => `${v}%`, id: `${id}-sat`, label: 'colour', onChange: (v) => set(i, hslToHex({ h: hsl.h, s: v / 100, l: hsl.l })) });
    const side = el('div', { class: 'cp-side' }, row('Hue', hue), row('Light', light), row('Colour', sat), row('Hex', hex));
    pick.append(el('div', { class: 'cp-main' }, wheel, side), pal);
    // Too close to another team's colour: which, in whose eyes, and the nudge.
    const mine = colourClash(s.colors, i, vision);
    if (mine) {
      const other = s.names[mine.other] || `Team ${mine.other + 1}`;
      const words = viewWords(mine.view);
      const nudge = el('button', { type: 'button', class: 'team-nudge', id: `${id}-nudge`, textContent: 'Nudge', title: 'Move this colour the least way to one every team can tell apart' });
      nudge.addEventListener('click', () => set(i, nudgeColour(s.colors, i, vision), [`${id}-done`]));
      pick.append(el('p', { class: 'cap-note cp-warn', id: `${id}-warn`, role: 'status' }, el('span', { textContent: words ? `Hard to tell from ${other} with ${words}.` : `Too close to ${other}${/s$/i.test(other) ? "'" : "'s"} colour.` }), nudge));
    } else if (clashes[0]) {
      // Two other teams look alike: the line under the cards (behind this picker), said here short, with no button:
      // their nudge is in their own picker and under the cards.
      const c = clashes[0];
      const nameOf = (k: number) => s.names[k] || `Team ${k + 1}`;
      const words = viewWords(c.view);
      pick.append(el('p', { class: 'cap-note other', id: `${id}-warn-other`, role: 'status', textContent: `${nameOf(c.team)} and ${nameOf(c.other)} look alike${words ? ` with ${words}` : ''}.` }));
    }
    const close = el('button', { type: 'button', class: 'cp-done', id: `${id}-done`, textContent: 'Done' });
    close.addEventListener('click', () => {
      pickerOpen = null;
      swatch.open = false;
      sum.focus();
    });
    pick.append(close);
  };
  swatch.append(pick);
  // Kept inside the setup: shifted left when it would run past the panel's right edge, then scrolled into view whole.
  const place = () => {
    if (!swatch.open || !swatch.isConnected) return;
    pick.style.left = '';
    const box = (swatch.closest('#match-setup, .host-controls') ?? document.documentElement).getBoundingClientRect();
    const r = pick.getBoundingClientRect();
    if (r.right > box.right - 4) pick.style.left = `${Math.min(0, box.right - 4 - r.right)}px`;
    if (r.left < box.left + 4 && !pick.style.left) pick.style.left = `${box.left + 4 - r.left}px`;
    pick.scrollIntoView({ block: 'nearest' });
  };
  swatch.addEventListener('toggle', () => {
    swatch.closest('.team-editor')?.classList.toggle('picking', swatch.open);
    if (swatch.open) {
      pickerOpen = key;
      if (!pick.childElementCount) fill();
      place();
    } else if (pickerOpen === key) pickerOpen = null;
  });
  if (pickerOpen === key) {
    fill();
    swatch.open = true;
    // Kept open across a redraw: placed once the redrawn editor is on the page (the setup's scroll put back), not left
    // to the toggle event: a <details> opened before it is in the document may get none, or get it while still off the
    // page (CI's Chromium 141, 2026-12-15: the picker stayed unshifted, past the panel's right edge, its Done off screen).
    queueMicrotask(place);
  }
  return swatch;
}

/** A labelled on/off switch (a checkbox drawn as a switch), its tooltip saying what it does. */
export function evenSwitch(id: string, on: boolean, onToggle: (on: boolean) => void, label = 'Even teams', tip = 'Keep every team the same size: a bot added or taken away changes every team alike.'): HTMLElement {
  const input = el('input', { type: 'checkbox', id, checked: on });
  input.addEventListener('change', () => onToggle(input.checked));
  const box = el('label', { class: 'even-switch', htmlFor: id }, el('span', { class: 'switch' }, input, el('span', { class: 'switch-track' })), el('span', { textContent: label }));
  box.dataset.tip = tip;
  return box;
}

/**
 * Bot types (owner, 2026-11-19: "isolate the selection of the bot types"): a tick-box for each of the eight
 * (BOT_TYPES), every one ticked for all. `value`: the setting (undefined: the map's own, `mapCast`, shown ticked);
 * a change that comes back to the map's own gives undefined again. `mapCast` undefined (MapMaker): every type is
 * the default. All ticks every type; None clears the boxes to pick from scratch (nothing changes until one is ticked).
 * IDs: `${id}` the group, each box `${id}-${type}` with data-type, `${id}-all`, `${id}-none`.
 */
export function botTypePicker(o: { value: readonly string[] | undefined; mapCast?: readonly string[] | undefined; id: string; disabled?: string | null; onChange: (v: string[] | undefined) => void }): HTMLElement {
  const shown = new Set<string>(botTypesOf(o.value ?? o.mapCast));
  const mapOwn = foldBotCast(o.mapCast);
  const emit = (types: Iterable<string>) => {
    const next = castOfTypes(types);
    o.onChange(o.mapCast !== undefined && next.join() === mapOwn.join() ? undefined : next);
  };
  const grid = el('div', { class: 'type-picks', id: o.id, role: 'group' });
  grid.setAttribute('aria-label', 'Bot types');
  const boxes: HTMLInputElement[] = [];
  const hint = el('span', { class: 'type-hint', id: `${o.id}-hint`, role: 'status' });
  for (const t of BOT_TYPES) {
    const input = el('input', { type: 'checkbox', id: `${o.id}-${t.id}`, checked: shown.has(t.id), disabled: !!o.disabled });
    input.dataset.type = t.id;
    input.addEventListener('change', () => {
      const on = boxes.filter((b) => b.checked).map((b) => b.dataset.type!);
      // The last one can't go: bots have to be someone (None clears them all to start again).
      if (!on.length) {
        input.checked = true;
        hint.textContent = 'At least one type: None clears them all to pick again.';
        return;
      }
      emit(on);
    });
    boxes.push(input);
    const box = el('label', { class: 'type-pick', htmlFor: input.id }, input, el('span', { textContent: t.label }));
    grid.append(box);
  }
  const all = el('button', { type: 'button', class: 'link', id: `${o.id}-all`, textContent: 'All', disabled: !!o.disabled || shown.size === BOT_TYPES.length, title: 'Every type' });
  all.addEventListener('click', () => emit(BOT_TYPES.map((t) => t.id)));
  const none = el('button', { type: 'button', class: 'link', id: `${o.id}-none`, textContent: 'None', disabled: !!o.disabled, title: 'Clear the boxes, then tick the types you want' });
  none.addEventListener('click', () => {
    for (const b of boxes) b.checked = false;
    hint.textContent = 'Tick the types you want.';
    boxes[0]?.focus();
  });
  const foot = el('div', { class: 'type-foot' }, all, none, hint);
  if (o.mapCast !== undefined && o.value === undefined && mapOwn.length) hint.textContent = `The map's own: ${botCastLabel(mapOwn)}.`;
  else if (o.mapCast !== undefined && o.value !== undefined && mapOwn.length) {
    const back = el('button', { type: 'button', class: 'link', id: `${o.id}-map`, textContent: "Map's own", title: `Back to the map's own: ${botCastLabel(mapOwn)}` });
    back.addEventListener('click', () => o.onChange(undefined));
    foot.insertBefore(back, hint);
  }
  const wrap = el('div', { class: 'type-picker' }, grid, foot);
  if (o.disabled) why(wrap, o.disabled);
  return wrap;
}

/**
 * A rule's on/off switch (the Rules tab, MapMaker's settings): just the switch, the row beside it naming it
 * (`label` its accessible name). `id`: the checkbox; greyed and inert with `disabled`.
 */
export function ruleSwitch(id: string, label: string, on: boolean, onToggle: (on: boolean) => void, disabled?: string | null): HTMLElement {
  const box = evenSwitch(id, on, onToggle, '', '');
  const input = box.querySelector('input')!;
  input.setAttribute('aria-label', label);
  input.disabled = !!disabled;
  box.classList.add('rule-switch');
  box.lastElementChild?.remove();
  delete box.dataset.tip;
  return box;
}

/** A labelled on/off switch for a bot option (Ranks & badges, Themed names): `id` the checkbox. */
export function optionSwitch(id: string, label: string, tip: string, on: boolean, onToggle: (on: boolean) => void): HTMLElement {
  const box = evenSwitch(id, on, onToggle, label, tip);
  box.classList.add('opt-switch');
  return box;
}

/**
 * Weather (map/weather.ts): the map's own or one of the host's choices, as chips (owner, 2026-11-19, "5a": no long
 * drop-downs). `value`: undefined the map's own; `mapLabel`: the map's weather in a few words (on the "Map" chip).
 * IDs: `${id}` the row, each chip's data-value ('map' for the map's own).
 */
export function weatherSelect(value: string | undefined, mapLabel: string, onChange: (v: string | undefined) => void, id?: string, make: SetupKit['choice'] = choice): HTMLElement {
  const box = make([['map', `Map (${mapLabel})`], ...WEATHER_CHOICES.map((w) => [w, WEATHER_PRESETS[w].label] as const)], isWeatherChoice(value) ? value : 'map', (v) => onChange(v === 'map' ? undefined : v), id);
  box.classList.add('wrap');
  return box;
}

/**
 * Day cycle (map/dayCycle.ts): the map's own, off, or a length (minutes a whole day), as chips. `value`: undefined the
 * map's own, 0 off; `mapMinutes`: the map's own (0 off; a map that names none cycles over 24 min), on the "Map" chip. IDs: `${id}` the row, each chip's
 * data-value ('map', 'off' or the minutes).
 */
export function dayCycleSelect(value: number | undefined, mapMinutes: number, onChange: (v: number | undefined) => void, id?: string, make: SetupKit['choice'] = choice): HTMLElement {
  const label = (m: number) => (m > 0 ? `${m} min` : 'Off');
  const box = make([['map', `Map (${label(mapMinutes)})`], ['off', 'Off (fixed time)'], ...DAY_CYCLE_LENGTHS.map((m) => [String(m), label(m)] as const)], value === undefined ? 'map' : value === 0 ? 'off' : String(value), (v) => onChange(v === 'map' ? undefined : v === 'off' ? 0 : Number(v)), id);
  box.classList.add('wrap');
  return box;
}

/** A day cycle in a few words: "Day cycle 24 min", "the map's", "off". */
export const dayCycleLabel = (v: number | null | undefined): string => (v === null || v === undefined ? "the map's" : v === 0 ? 'off' : `${v} min`);

/**
 * Weapon set (sim/weaponSets.ts): the map's default or any set, as chips, each one's line on hover. `value`: undefined
 * the map's default; `mapSet`: the map's own (its name on the "Map" chip, so the setup shows what it is).
 * IDs: `${id}` the row, each chip's data-value ('map' for the map's default).
 */
export function weaponSetSelect(value: string | undefined, mapSet: string, onChange: (v: string | undefined) => void, id?: string, disabled?: string | null, make: SetupKit['choice'] = choice): HTMLElement {
  const own = getWeaponSet(mapSet);
  const box = make([['map', `Map (${own.name})`], ...weaponSetList().map((w) => [w.id, w.name] as const)], isWeaponSetId(value) ? value : 'map', (v) => onChange(v === 'map' ? undefined : v), id, disabled);
  box.classList.add('wrap');
  for (const b of box.querySelectorAll<HTMLElement>('button')) if (!b.title) b.title = (b.dataset.value === 'map' ? own : getWeaponSet(b.dataset.value!)).blurb;
  return box;
}

/**
 * The controls a setup is drawn with (frontEnd.ts setupParts): today's look, below, or another layout's own. They take the
 * same arguments, so a setting's id, tip and what it does are written once.
 */
export interface SetupKit {
  stepper(o: StepperOptions): HTMLElement;
  choice<T extends string>(options: readonly ChoiceOption<T>[], value: T, onChange: (v: T) => void, id?: string, disabled?: string | null): HTMLElement;
  ruleSwitch(id: string, label: string, on: boolean, onToggle: (on: boolean) => void, disabled?: string | null): HTMLElement;
}

export const TODAYS_KIT: SetupKit = { stepper, choice, ruleSwitch };
