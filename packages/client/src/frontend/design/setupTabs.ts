import { endWords } from '../waves.ts';
import { BOT_TYPES, MODE_LABELS, peopleAndBots } from '@tiletrigger/shared';
import type { FootParts, SetupParts, SetupTab } from '../frontEnd.ts';
import { MODE_SHORT } from '../modeIcons.ts';
import { el, inert } from '../setupControls.ts';
import { familyOf, modeName, modeWords, type ModeFamily } from './modeFamilies.ts';
import { modeOrder, modeSign } from './modeSigns.ts';
import { asChecks, asChips, asLink, asNote, asRow, asStep, box, chips, counted, fold, heading, link, mainButton, note, onOff, row, sign } from './parts.ts';
import { roster, rosterEditor, type OpenCard } from './teams.ts';

/**
 * Match Setup's four tabs and the foot under them (docs/design/MENU_REDESIGN.md). What the owner's pictures draw stands
 * first in each tab, as they draw it; everything else the game can set follows under it, in the same parts.
 */

const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The match's size in a word: 8v8, 6 teams, 12 players, Squad of 4 (Solo). */
export const sizeWords = (p: Pick<SetupParts, 'team' | 'coop' | 'sizes' | 'players'>): string =>
  p.team ? (p.sizes.length <= 4 ? p.sizes.join('v') : many(p.sizes.length, 'team')) : !p.coop ? many(p.players, 'player') : p.players === 1 ? 'Solo' : `Squad of ${p.players}`;

export const botsWords = (n: number): string => (n ? many(n, 'bot') : 'No bots');

/** What Start match is about to start: how large and on what; under it who plays, how well the bots do, what ends it. */
export interface Starts {
  size: string;
  map: string;
  who: string;
  /** (Left out on a phone held upright: menuDesign.css.) */
  skill: string | null;
  ends: readonly string[];
}
export function starts(p: Pick<SetupParts, 'team' | 'coop' | 'sizes' | 'players' | 'here' | 'goal'> & { map: { metadata: { name: string } }; bots: { skillLabel: string } }, watching = false): Starts {
  const bots = Math.max(0, p.players - p.here);
  // (Watching, a bot has your place.)
  const who = watching && p.here === 1 ? `You watch ${many(p.players, 'bot')}` : peopleAndBots(p.here, bots);
  return { size: sizeWords(p), map: p.map.metadata.name, who, skill: bots ? p.bots.skillLabel : null, ends: p.goal };
}

/** With random sides: what the bots counted for each team leave out, by how many play on this screen (the pause menu's Host tab says it too). */
export const whereverYouLand = (here: number): string => `${here > 1 ? 'Fewer' : 'One less'} wherever you land`;

/** Whether the cap the steppers stop at leaves no room: for one more on `each` team, for one more anywhere (`any`). */
export const noRoom = (p: Pick<SetupParts, 'sizes' | 'players' | 'cap'>) => ({ each: (Math.max(...p.sizes) + 1) * p.sizes.length > p.cap.max, any: p.players >= p.cap.max });

/** The team sizes offered in one press, small to large: the six largest of two equal teams among `most` players, the map's `own` among them. */
export function sixTeamSizes(most: number, own?: readonly number[]): readonly (readonly number[])[] {
  const six = [1, 2, 4, 6, 8, 12, 16, 24, 32].filter((n) => n * 2 <= most).slice(-6).map((n) => [n, n]);
  if (!own || six.some((x) => x.join() === own.join())) return six;
  const players = (teams: readonly number[]) => teams.reduce((a, b) => a + b, 0);
  return [own, ...six.slice(six.length === 6 ? 1 : 0)].sort((a, b) => players(a) - players(b));
}

/** The rules the Rules tab draws, in the pictures' order; the others stand under them. */
export const DRAWN_RULES = ['ff', 'respawn', 'leaders', 'squad', 'streaks', 'gravity', 'lethality', 'ballistics'] as const;

/** What the tabs keep over their redraws. */
export interface TabsState {
  /** The team whose card is open. */
  card: OpenCard;
  /** Save this setup was pressed: its name is asked for. */
  naming: boolean;
  /** Which of the Rules tab's folds are open: the front end's, kept while the page is. */
  folds: { open(id: string): boolean; set(id: string, open: boolean): void };
}

/** One of this screen's players besides the first, and the side they start on. */
export interface CouchSideRow {
  /** The seat (1 to 3) and its player's name. */
  seat: number;
  name: string;
  /** The team they start on, of the ones to choose from (`off`: why not that one). */
  team: number;
  options: { team: number; label: string; off: string | null }[];
  set(team: number): void;
}

/** What the front end adds to the setup's own parts: who shares this screen, and the way to Change Mode. */
export interface Besides {
  couch: HTMLElement[];
  /** With teams and several players at this screen: the side of each but the first. */
  sides: CouchSideRow[];
  /** `near`: the pointer or the focus came to its button (it is fetched then: a page of its own, modeBrowser.ts). */
  modes: { near(): void; open(): void };
}

export interface Tabs {
  panes: Record<SetupTab, HTMLElement[]>;
  /** On a phone held upright, what the first tab has besides the picture: behind one line, More, for a panel of its own under the setup. */
  more: HTMLElement | null;
}

export function setupTabs(p: SetupParts, besides: Besides, state: TabsState): Tabs {
  const { drawn, rest } = matchPane(p, besides, state);
  const under = rest.flatMap(([, parts]) => parts);
  const apart = upright() && under.length > 0;
  return {
    panes: { match: apart ? drawn : [...drawn, ...under], bots: botsPane(p), rules: rulesPane(p, state), presets: presetsPane(p, state) },
    more: apart ? fold({ id: 'setup-more', title: 'More', count: rest.map(([name]) => name).join(' · '), open: state.folds.open('setup-more'), toggled: (open) => state.folds.set('setup-more', open) }, el('div', {}, ...under)) : null,
  };
}

/** A setting in one half of the panel's width beside another; a row over the whole width. */
const pair = (cls: string, ...rows: HTMLElement[]): HTMLElement => el('div', { class: `d-pair${cls}` }, ...rows);
const pairs = (rows: HTMLElement[]): HTMLElement[] => rows.flatMap((r, i) => (i % 2 ? [] : [pair('', r, ...(rows[i + 1] ? [rows[i + 1]!] : []))]));
const across = (cls: string, r: HTMLElement): HTMLElement => el('div', { class: cls }, r);
const stack = (cls: string, ...rows: HTMLElement[]): HTMLElement => el('div', { class: `stack${cls}` }, ...rows);
/** A heading under the drawn rows, and what stands under it. */
const more = (text: string, end?: string | HTMLElement, tip?: string): HTMLElement => heading(text, end, { cls: 's-more', tip });

/** A phone held upright (the design's compact page). */
export const UPRIGHT = '(max-width: 679.98px)';
const upright = (): boolean => typeof matchMedia === 'function' && matchMedia(UPRIGHT).matches;

/** Match setup: the mode, what wins, who plays on which side (`drawn`); then, by name, the teams' cards, the mode's own numbers, its variants, who shares this screen (`rest`). */
function matchPane(p: SetupParts, { modes, couch, sides }: Besides, state: TabsState): { drawn: HTMLElement[]; rest: [string, HTMLElement[]][] } {
  const mode = modeWords(p.s.mode).name;
  const change = el('button', { type: 'button', class: 'd-mode', id: 'change-mode' }, modeSign(p.s.mode), el('b', { textContent: mode }), el('span', {}, 'All modes', sign('on')));
  change.setAttribute('aria-label', `Game mode: ${modeName(p.s.mode)}. All modes`);
  change.setAttribute('aria-haspopup', 'dialog');
  for (const e of ['pointerenter', 'focus'] as const) change.addEventListener(e, modes.near);
  change.addEventListener('click', modes.open);
  const rows = (list: readonly { label: string; tip: string; control: HTMLElement }[]) => list.map((w) => row(w.label, w.control, { tip: w.tip }));
  const wins = rows(p.win.filter((w) => !w.own));
  const form = formPick(p);
  const out = [form ? el('div', { class: 'd-moded' }, change, form) : change, ...modesRow(p), ...(wins.length ? pairs(wins) : [note(endWords(p.s, mode))])];
  // Set by hand: the way back to what suits the match's size.
  if (p.suggested) out.push(el('div', { class: 'd-links s-back' }, link(`Back to ${p.suggested.words}`, p.suggested.back, { id: 'setup-limits-reset', sign: 'back', tip: `What suits ${p.suggested.size}: score and time follow the match's size again` })));
  if (p.timeRowOff && !p.coop) out.push(note(p.timeRowOff));

  out.push(el('div', { class: 's-size' }, heading(p.team ? 'Teams & players' : p.coop ? 'Squad' : 'Players', el('small', { id: 'setup-total', textContent: totalWords(p) }), { cls: 's-teams' }), sizePick(p)));
  const full = noRoom(p);
  if (p.teams) {
    out.push(pair(' p-teams', row('Teams', asStep(p.teams.count()), { tip: p.teams.countTip }), row('Per team', asStep(p.teams.perTeam, full.each), { tip: "Players on each team, you among them. Bots fill every place; hosting online, friends who join take bots' places." })));
  } else if (p.solo) out.push(pair(' p-teams', el('div', { class: 'd-row' }, el('span', { class: 'd-label', textContent: p.solo.total })), row(p.solo.label, asStep(p.solo.control, full.any), { tip: p.solo.tip })));
  out.push(sizeRow(p));
  // Why the last change stopped short (a limit), beside what was pressed.
  if (p.stopped) out.push(el('p', { class: 'd-note d-say', id: p.team ? 'arcade-team-stopped' : 'arcade-bots-stopped', role: 'status' }, ...counted(p.stopped)));
  if (p.teams) {
    const { assign, even, setEven } = p.teams;
    // (Uneven teams: each side's own size is on its card, so one opens to show it.)
    const uneven = (on: boolean) => {
      if (!on && state.card.team === null) state.card.team = Math.max(0, p.teams!.sides.findIndex((t) => t.you));
      if (!on) state.folds.set('setup-more', true);
      setEven(on);
      if (!on) document.getElementById('arcade-team-edit')?.scrollIntoView({ block: 'nearest' });
    };
    const yours = row('Your team', chips(assign.options, assign.value, assign.set, 'arcade-assign'), { tip: assign.tip });
    const tip = 'Keep every team the same size: a bot added or taken away changes every team alike.';
    // (On a phone held upright they have a line each.)
    if (upright()) out.push(across('r-yours', yours), across('r-even', row('Even teams', onOff(even, uneven, 'arcade-even'), { tip })));
    else out.push(el('div', { class: 'r-yours r-both' }, yours, box('Even teams', even, uneven, { id: 'arcade-even', tip })));
  }

  const rest: [string, HTMLElement[]][] = [];
  if (p.teams) rest.push(['Teams', [rosterEditor(p.teams, state.card, full.any)]]);
  const own = [...rows(p.win.filter((w) => w.own)), ...rows(p.modeRows.filter((w) => !w.whole))];
  const whole = rows(p.modeRows.filter((w) => w.whole)).map((r) => pair('', r));
  if (own.length || whole.length) rest.push([mode, [more(mode), ...pairs(own), ...whole]]);
  if (p.variants.length) {
    const variants = el('div', { class: 'd-chips many', id: 'setup-variants', role: 'group' }, ...p.variants.map((v) => {
      const b = el('button', { type: 'button', class: `d-chip${v.on ? ' on' : ''}`, id: `setup-variant-${v.variant.id}`, textContent: v.variant.label });
      b.dataset.variant = v.variant.id;
      b.dataset.tip = v.variant.tip;
      b.setAttribute('aria-pressed', String(v.on));
      inert(b, v.disabled ? `${v.variant.tip}\n\n${v.disabled}` : null);
      b.addEventListener('click', v.press);
      return b;
    }));
    variants.setAttribute('aria-label', 'Variants');
    rest.push(['Variants', [more('Variants'), variants]]);
  }
  if (couch.length) {
    const side = (r: CouchSideRow) => across('r-side', row(r.name, chips(r.options.map((o) => [String(o.team), o.label, o.off] as const), String(r.team), (v) => r.set(Number(v)), `setup-side-${r.seat}`), { tip: `The team ${r.name} starts on.` }));
    rest.push(['Split screen', [...couch.map(asNote), ...(sides.length ? [stack('', ...sides.map(side))] : [])]]);
  }
  return { drawn: out, rest };
}

type SetupMode = SetupParts['modes'][number];

/** One mode to press. A locked one has a padlock for its sign, and says to a finger too why. */
function modeChip(m: SetupMode, o: { id: string; text: string; name: string; on: boolean; tip?: string }): HTMLButtonElement {
  const b = el('button', { type: 'button', class: `d-chip${o.on ? ' on' : ''}${m.lock ? ' locked' : ''}`, id: o.id }, m.lock ? sign('lock') : modeSign(m.mode), o.text);
  b.dataset.mode = m.mode;
  b.dataset.tip = m.lock ? m.tip : (o.tip ?? m.tip);
  if (!m.lock) b.dataset.tipTouch = 'none';
  b.setAttribute('aria-pressed', String(o.on));
  b.setAttribute('aria-label', `${o.name}${m.lock ? `, locked: ${m.lock}` : ''}`);
  b.addEventListener('click', m.pick);
  return b;
}

/** Deathmatch and Elimination, Free-for-All or in Teams: both ways on the mode's own line; one this map can't be played in says so. */
function formPick(p: SetupParts): HTMLElement | null {
  const family = familyOf(p.s.mode);
  if (!family) return null;
  const box = el('div', { class: 'd-chips d-form', id: 'setup-form', role: 'group' }, ...(['ffa', 'teams'] as const).map((side) => {
    const mode = family[side];
    const form = modeWords(mode).form!;
    const id = `setup-mode-${mode.replace('core.', '')}`;
    const m = p.modes.find((x) => x.mode === mode);
    if (m) return modeChip(m, { id, text: form, name: modeName(mode), on: m.on });
    const off = el('button', { type: 'button', class: 'd-chip', id, textContent: form });
    off.dataset.mode = mode;
    off.setAttribute('aria-pressed', 'false');
    off.setAttribute('aria-label', modeName(mode));
    inert(off, `${p.current.metadata.name} doesn’t play ${family.label} ${side === 'ffa' ? 'as a Free-for-All' : 'in Teams'}.`);
    return off;
  }));
  box.setAttribute('aria-label', `${family.label}: how it is played`);
  return box;
}

/** Which of a family's two a press on its name picks: the one played now, else teams from a team mode and Free-for-All from the others, as far as the map has it and it is open. */
function ofFamily(family: ModeFamily, p: SetupParts): SetupMode {
  const both = p.modes.filter((m) => m.mode === family.ffa || m.mode === family.teams);
  const side = family[p.team || p.coop ? 'teams' : 'ffa'];
  return both.find((m) => m.on) ?? both.find((m) => m.mode === side && !m.lock) ?? both.find((m) => !m.lock) ?? both[0]!;
}

/**
 * The modes this map plays, in one press each and in the same order on every map (Change Mode's, which has all of the game's);
 * Deathmatch and Elimination once each, how they are played stands on the line over them (formPick). One still to unlock has a
 * padlock for its sign and says how when it is pressed. With one mode there is nothing to pick here.
 */
function modesRow(p: SetupParts): HTMLElement[] {
  const modes = [...p.modes].sort((a, b) => modeOrder(a.mode) - modeOrder(b.mode));
  const plays = [...new Set(modes.map((m) => familyOf(m.mode) ?? m))];
  if (plays.length < 2) return [];
  // (`few`: they needn't fill the line; `names`: too many for their signs beside them on one line.)
  const row = el('div', { class: `d-chips d-plays${plays.length <= 6 ? ' few' : plays.length > 8 ? ' names' : ''}`, id: 'setup-modes', role: 'group' }, ...plays.map((x) => {
    if ('ffa' in x) {
      const m = ofFamily(x, p);
      return modeChip(m, { id: `setup-family-${x.id}`, text: x.short, name: `${x.short}: ${x.label}`, on: m.on, tip: x.tip });
    }
    const short = MODE_SHORT[x.mode];
    const name = MODE_LABELS[x.mode];
    return modeChip(x, { id: `setup-mode-${x.mode.replace('core.', '')}`, text: short, name: short === name ? name : `${short}: ${name}`, on: x.on });
  }));
  row.setAttribute('aria-label', 'Modes this map plays');
  // (On a narrow panel they stand in columns: menuDesign.css.)
  row.style.setProperty('--d-n', String(plays.length <= 6 ? 6 : Math.ceil(plays.length / 2)));
  return [row];
}

/** Everyone in the match, and how many of them are bots: "16 players · 15 bots". */
export const totalWords = (p: Pick<SetupParts, 'players' | 'here'>): string => {
  const bots = Math.max(0, p.players - p.here);
  return `${many(p.players, 'player')}${bots ? ` · ${many(bots, 'bot')}` : ''}`;
};

/** Recommended or Custom size: the way back to the map's own size, and the way to a size of your own (the steppers under it). */
function sizePick(p: SetupParts): HTMLElement {
  const { size } = p;
  const pick = (id: string, text: string, on: boolean, tip: string, press: () => void) => {
    const b = el('button', { type: 'button', class: `d-chip${on ? ' on' : ''}`, id, textContent: text });
    b.dataset.tip = tip;
    b.setAttribute('aria-pressed', String(on));
    b.addEventListener('click', press);
    return b;
  };
  const count = p.team ? 'arcade-per-team' : 'arcade-bots';
  const box = el('div', { class: 'd-chips d-size', id: 'setup-size-pick', role: 'group' },
    pick('setup-size-recommended', 'Recommended', !size.custom, `${size.words}: what suits this map in this mode.`, size.recommend),
    pick('setup-size-custom', 'Custom size', size.custom, `Any size this device runs: set ${p.team ? 'the players per team' : 'how many bots'} below.`, () => {
      size.customise();
      // (The page is drawn anew: to the count, so the next press is on it.)
      const next = document.getElementById(`${count}-plus`) ?? document.getElementById(count);
      next?.scrollIntoView({ block: 'nearest' });
      next?.focus();
    }));
  box.setAttribute('aria-label', 'Match size');
  return box;
}

/** The sizes in one press: six that fit this map and device, the map's own marked. */
function sizeRow(p: SetupParts): HTMLElement {
  const sizes = el(
    'div',
    { class: 'd-chips six', id: 'setup-sizes', role: 'group' },
    ...p.sixSizes.map((c) => {
      const b = el('button', { type: 'button', class: `d-chip size-chip${c.on ? ' on' : ''}${c.pick ? ' pick' : ''}`, id: `setup-size-${c.id}`, textContent: c.label });
      b.dataset.preset = c.id;
      b.dataset.tip = c.tip;
      b.setAttribute('aria-pressed', String(c.on));
      if (c.pick) b.setAttribute('aria-label', `${c.label}, the map's own size`);
      inert(b, c.off);
      b.addEventListener('click', c.press);
      return b;
    }),
  );
  sizes.setAttribute('aria-label', p.coop ? 'Squad sizes' : 'Team sizes');
  return sizes;
}

/** Bots & AI: how they play, who plays where; then which characters they are, their ranks, your own bots. */
function botsPane(p: SetupParts): HTMLElement[] {
  const rule = (id: string) => p.botRules.find((x) => x.id === id)!;
  const style = rule('style');
  const { names, ranks } = p.bots.options;
  const random = p.teams?.assign.value === 'random';
  // The types, ticked by themselves, and All, None, the map's own (setupControls.ts botTypePicker).
  const [types, foot] = [...rule('cast').control.children] as HTMLElement[];
  foot!.className = 'd-links';
  for (const b of foot!.querySelectorAll('button')) asLink(b);
  const { own } = p.bots;
  own.sum.className = 'd-value';
  own.edit.className = 'd-chip';
  return [
    stack('', row('Bot skill', p.bots.skill, { tip: p.bots.skillTip }), row(style.label, style.control, { tip: style.tip }), row(names.label, onOff(names.on, names.set, names.id), { tip: names.tip })),
    heading('Bot roster', botsWords(Math.max(0, p.players - p.here)), { cls: 's-roster' }),
    ...(p.teams ? [roster(p.teams), note(`Bots fill the remaining slots.${random ? ` ${whereverYouLand(p.here)}.` : ''}`)] : [note(p.solo!.line)]),
    more('Bot types', `${types!.querySelectorAll('input:checked').length} of ${BOT_TYPES.length}`, p.bots.castTip),
    asChecks(types!),
    foot!,
    more('Bot options'),
    stack('', row(ranks.label, onOff(ranks.on, ranks.set, ranks.id), { tip: ranks.tip }), row(own.label, el('div', { class: 'd-line' }, own.sum, asLink(own.clear), own.edit), { tip: own.tip })),
  ];
}

/** Rules: the eight that matter most; then what is changed and the way back, and the others in their folds. */
function rulesPane(p: SetupParts, state: TabsState): HTMLElement[] {
  const rows = (list: SetupParts['extras']) => stack(' tight', ...list.map((x) => row(x.label, x.id === 'powerups' ? asChips(x.control) : x.control, { tip: x.tip, disabled: x.disabled, id: `setup-rule-${x.id}` })));
  const drawn = DRAWN_RULES.map((id) => p.extras.find((x) => x.id === id)!);
  const others = p.extras.filter((x) => !drawn.includes(x));
  const changed = (n: number) => (n ? `${n} changed` : 'Standard');
  const part = (id: string, title: string, n: number, body: HTMLElement) => fold({ id, title, count: changed(n), open: state.folds.open(id), toggled: (open) => state.folds.set(id, open) }, body);
  // (Their rows load with their own code: dressed as they come in.)
  p.combat.rows.className = 'stack tight';
  void p.combat.ready.then(() => p.combat.rows.replaceChildren(...([...p.combat.rows.children] as HTMLElement[]).map(asRow)));
  return [
    rows(drawn),
    ...(p.changed.length ? [more(`${p.changed.length} changed`, asLink(p.reset)), el('p', { class: 'd-note d-dots', id: 'setup-rule-chips' }, ...p.changed.map((x) => el('span', { textContent: x.value })))] : []),
    part('setup-rules', 'More rules', p.live(others).length, rows(others)),
    part('setup-combat', 'Combat rules', p.combat.changed, p.combat.rows),
    part('setup-arsenal', 'Weapons, pickups & vehicles', p.live(p.arsenal).length, rows(p.arsenal)),
  ];
}

/** Presets: what is set now and keeping it, the ones kept; then the party presets and the playlists. */
export function presetsPane(p: SetupParts, state: TabsState): HTMLElement[] {
  const { saved } = p;
  const name = el('input', { class: 'd-field', id: 'setup-save-name', placeholder: saved.fallback, maxLength: 40, value: saved.name });
  name.setAttribute('aria-label', 'Name this setup');
  // (Kept, the setup is drawn anew without the line for its name: what asked for it has the focus again.)
  const done = () => {
    state.naming = false;
    if (saved.keep(name.value)) document.getElementById(keep.id)?.focus({ preventScroll: true });
    else state.naming = true;
  };
  const save = el('button', { type: 'button', class: 'd-chip', id: 'setup-save', textContent: 'Save' });
  save.addEventListener('click', done);
  name.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') (e.preventDefault(), done());
    if (e.key === 'Escape') (e.stopPropagation(), ask(false));
  });
  const naming = el('div', { class: 'd-line s-naming', hidden: !state.naming }, name, save);
  const keep = el('button', { type: 'button', class: 'd-go', id: 'setup-keep' }, el('span', { textContent: 'Save this setup' }), sign('copy'));
  /** Ask for a name, or no longer. */
  const ask = (on: boolean) => {
    state.naming = on;
    naming.hidden = !on;
    keep.setAttribute('aria-expanded', String(on));
    (on ? name : keep).focus({ preventScroll: true });
    if (on) (name.select(), naming.scrollIntoView({ block: 'nearest' }));
  };
  keep.setAttribute('aria-expanded', String(state.naming));
  keep.addEventListener('click', () => ask(!state.naming));
  p.party.className = 'd-bundles';
  for (const b of p.party.querySelectorAll('button')) b.className = `d-bundle${b.classList.contains('on') ? ' on' : ''}${b.classList.contains('off') ? ' off' : ''}`;
  return [
    heading('Current setup', undefined, { cls: 's-current' }),
    el('h3', { class: 'd-name', textContent: p.map.metadata.name }),
    note([MODE_LABELS[p.s.mode], sizeWords(p), botsWords(Math.max(0, p.players - p.here)), p.bots.skillLabel, ...p.ends].join(' · ')),
    keep,
    naming,
    heading('Saved setups', saved.items.length ? String(saved.items.length) : undefined),
    el('div', { class: 'd-saves', id: 'setup-saved-items' }, ...(saved.items.length ? saved.items.map((x) => {
      const load = el('button', { type: 'button', class: 'd-chip', textContent: 'Load', title: `Load "${x.name}"` });
      load.addEventListener('click', x.load);
      const del = asLink(el('button', { type: 'button', textContent: 'Delete', title: `Delete "${x.name}"` }));
      del.setAttribute('aria-label', `Delete the saved setup ${x.name}`);
      del.addEventListener('click', x.remove);
      const line = el('div', { class: `d-save${x.on ? ' on' : ''}` }, el('span', {}, el('b', { textContent: x.label }), el('small', { textContent: x.what })), del, load);
      line.dataset.name = x.name;
      return line;
    }) : [note('No presets yet.')])),
    more('Party presets'),
    p.party,
    ...(p.playlist ? [across('s-playlist', row('Playlist', p.playlist.control, { tip: p.playlist.tip, id: 'arcade-playlist' }))] : []),
  ];
}

/** Start match, and what it starts: 8v8 / Sandgate, You + 15 bots · Normal · First to 120 · 15 min. Where it can't be started (a map or mode still to unlock) the line over the foot's button says why. */
export function startButton(f: FootParts, w: Starts, id = 'arcade-start'): HTMLButtonElement {
  // (Each part stays whole: a narrow button breaks its line between two of them.)
  const parts = [{ text: w.who }, ...(w.skill ? [{ text: w.skill, cls: 'd-skill' }] : []), ...w.ends.map((text) => ({ text }))];
  const sum = parts.flatMap(({ text, cls = '' }: { text: string; cls?: string }, i) => (i < parts.length - 1 ? [el('span', { class: cls, textContent: `${text} ·` }), ' '] : [el('span', { class: cls, textContent: text })]));
  const about = el('span', {}, el('span', { class: 'd-on' }, w.size, el('i', { textContent: '/' }), w.map), el('span', { class: 'd-sum' }, ...sum));
  const start = mainButton('Start match', about, f.start.press, { id, tip: f.start.tip });
  if (f.refused) {
    start.classList.add('off');
    start.setAttribute('aria-disabled', 'true');
    start.setAttribute('aria-describedby', 'arcade-refused');
  }
  return start;
}

/** Where the match runs, whether you watch it, a line when there is something to say, and Start match. */
export function setupFoot(f: FootParts, w: Starts): HTMLElement {
  const where = chips([['offline', 'Offline'], ['online', 'Host online', f.where.off]], f.online ? 'online' : 'offline', (v) => f.where.set(v === 'online'), 'arcade-where');
  const [offline, online] = [...where.children] as HTMLElement[];
  offline!.id = 'arcade-offline';
  offline!.dataset.tip = f.where.tips.offline;
  online!.id = 'arcade-host';
  online!.dataset.tip = f.where.off ? `${f.where.tips.online}\n\n${f.where.off}` : f.where.tips.online;
  where.setAttribute('aria-label', 'Where the match runs');
  const watch = box('Spectate', f.watch.on, f.watch.set, { id: 'arcade-spectate', tip: f.watch.tip, off: f.watch.off });
  // (Start match lies under them: what they say about themselves shows over them, never on it.)
  for (const b of [offline!, online!, watch]) b.dataset.tipSide = 'above';
  const say = f.refused ? { id: 'arcade-refused', role: 'status', text: f.refused } : f.note ? { id: 'arcade-online-note', role: 'note', text: f.note } : null;
  return el(
    'div',
    { class: 'd-foot' },
    el('div', { class: 'd-foot-row' }, where, watch),
    ...(say ? [el('p', { class: 'd-note d-say', id: say.id, role: say.role }, ...counted(say.text))] : []),
    startButton(f, w),
  );
}
