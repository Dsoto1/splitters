import type { GameMode } from '@tiletrigger/shared';
import { isMenuKey } from '../../game/keyBindings.ts';
import { PAD } from '../../inputMode.ts';
import type { ArcadeMap } from '../frontEnd.ts';
import { shippedCardPicture, shippedPicture } from '../mapThumbs.ts';
import { nextInDirection, type Dir } from '../padNav.ts';
import { el } from '../setupControls.ts';
import { wavesOffered } from '../waves.ts';
import { modeName, modeWords } from './modeFamilies.ts';
import { modeSign } from './modeSigns.ts';
import { counted, footer, header, kicker, lowBar, sign, signButton, title, type HeaderOptions } from './parts.ts';
import './modeBrowser.css';

/**
 * Change Mode as the owner's pictures draw it (docs/design/MENU_REDESIGN.md): every mode of the game by what it is about, and
 * beside them the one looked at: what one does in it and how it is won, how many maps play it, how it opens while it is locked,
 * and what becomes of the map picked where that one can't play it. A page of Match Setup, not a screen of its own: it lies over
 * it as a window does, so Back, Escape and a controller's B leave everything as it was; only its main button takes the mode.
 * Loaded as the pointer or the focus comes to All modes (frontEnd.ts, changeMode).
 */

/** What a mode is about, in the picture's order. */
const GROUPS = [
  // The kills decide; nothing on the map has to be taken or held.
  ['combat', 'Combat'],
  // Both sides are after the same thing on the map: a flag, a hill.
  ['objectives', 'Objectives'],
  // One side has something to do there, the other keeps it from being done.
  ['attack', 'Attack & defend'],
  // Everyone on one side, against the game.
  ['coop', 'Co-op'],
  // Rules of their own: a new character every life, a disc for a weapon.
  ['arcade', 'Arcade'],
] as const;
export type ModeGroup = (typeof GROUPS)[number][0];

export interface ModeCard {
  mode: GameMode;
  group: ModeGroup;
  /** Whose picture it wears: one of our maps that plays it, and the one a match moves to when the map picked can't. */
  map: string;
  /** What one does in it and how it is won. */
  line: string;
  /** Its tile is two wide; `whole`: on a phone as wide as the page; `low`: the tile shows its picture from lower down. */
  wide?: boolean;
  whole?: boolean;
  low?: boolean;
  /** The line leaves something out: its explanation is behind the card's "i". */
  more?: boolean;
}

/** The modes, in the picture's order; Deathmatch's two and Elimination's two side by side (modeFamilies.ts). */
export const MODES: readonly ModeCard[] = [
  { mode: 'core.deathmatch', group: 'combat', map: 'neon_spire', wide: true, line: 'Everyone for themselves. The most kills wins.' },
  { mode: 'core.tdm', group: 'combat', map: 'sandgate', wide: true, low: true, line: 'Fight as a team. Every kill adds to your side’s score.' },
  { mode: 'core.ctf', group: 'objectives', map: 'qasr_medina', wide: true, whole: true, line: 'Bring the enemy flag home while your own is there. The most captures wins.' },
  { mode: 'core.koth', group: 'objectives', map: 'cinder_foundry', line: 'Hold the hill as it moves. Every second on it adds to your side’s score.' },
  { mode: 'core.forts', group: 'objectives', map: 'fort_meadow', more: true, line: 'Build a fort, then play Capture the Flag over it. The most captures wins.' },
  { mode: 'core.lastman', group: 'combat', map: 'crossroads', line: 'Everyone for themselves with one life a round. The last one alive wins it.' },
  { mode: 'core.elim', group: 'combat', map: 'halcyon_station', line: 'Rounds with no respawns. The last team standing wins each.' },
  { mode: 'core.bomb', group: 'attack', map: 'crossroads', more: true, line: 'Plant the bomb and guard it, or stop it. The side with more rounds wins.' },
  { mode: 'core.hostage', group: 'attack', map: 'runway_nine', more: true, line: 'Lead the hostages out, or hold them. The side with more rounds wins.' },
  { mode: 'core.breakthrough', group: 'attack', map: 'iron_coast', more: true, line: 'Take every sector before your reinforcements run out, or hold the line until they do.' },
  { mode: 'core.coop', group: 'coop', map: 'primeval_park', line: 'Your squad against the map’s enemies. Finish the mission to win.' },
  { mode: 'core.zombies', group: 'coop', map: 'mercy_ward', more: true, line: 'Hold out with your squad against endless waves. It ends when nobody is left standing.' },
  { mode: 'core.roulette', group: 'arcade', map: 'crossroads', more: true, line: 'A new character every life. Every kill scores; the most points wins.' },
  { mode: 'core.discs', group: 'arcade', map: 'sushi_belt_sumo', more: true, line: 'Knock rivals into the void with bouncing discs. The most knock-offs wins.' },
];

/** What its card says: Zombies' with its two choices, while they are tried (waves.ts). */
export const lineOf = (m: ModeCard, offered = wavesOffered()): string =>
  offered && m.mode === 'core.zombies' ? 'Hold out against zombies, soldiers or both. Or turn when you fall, and hunt the rest. Choose which in Match Setup.' : m.line;

/**
 * The map to play `card`'s mode on: the one picked where it plays the mode; else the one on the mode's picture, else the first
 * that plays it, each only if it is open; else one still to unlock. Null: none here plays it.
 */
export function mapFor<M extends { key: string; modes: readonly GameMode[] }>(card: ModeCard, picked: M, maps: readonly M[], open: (m: M) => boolean): M | null {
  if (picked.modes.includes(card.mode)) return picked;
  const play = maps.filter((m) => m.modes.includes(card.mode));
  return play.find((m) => m.key === card.map && open(m)) ?? play.find(open) ?? play[0] ?? null;
}

let warm = false;
/** The tiles' pictures ahead (about 10 KB each), so that the page opens with them. */
export function warmModes(): void {
  if (warm) return;
  warm = true;
  for (const m of MODES) new Image().src = shippedCardPicture(m.map);
}

/** Up to this many maps are named; more are a number. */
const NAMED = 12;

export interface ModeBrowserOptions extends Pick<HeaderOptions, 'home' | 'player'> {
  /** The screen it lies over. */
  host: HTMLElement;
  /** The setup's mode and map. */
  mode: GameMode;
  map: ArcadeMap;
  /** The maps to pick from, and whether one of them can be played (not while it is still to unlock). */
  maps: readonly ArcadeMap[];
  open(m: ArcadeMap): boolean;
  /** How a mode still to unlock opens, in a sentence; null: it is open. */
  lock(mode: GameMode): string | null;
  /** A mode's explanation in full. */
  about(mode: GameMode): string;
  /** The mode chosen, and the map to play it on. */
  take(mode: GameMode, map: ArcadeMap): void;
  closed(): void;
}

/** What a controller does here (frontEnd.ts, onPad and padScroll). False: this page isn't open. */
export interface ModeBrowser {
  pad(button: number): boolean;
  scroll(px: number): boolean;
}

export function modeBrowser(o: ModeBrowserOptions): ModeBrowser {
  /** The mode looked at: its tile lit, the card about it. */
  let at = MODES.find((m) => m.mode === o.mode) ?? MODES[0]!;
  let group: ModeGroup | 'all' = 'all';
  const target = (m: ModeCard) => mapFor(m, o.map, o.maps, o.open);
  /** (The mode the setup has already can always be kept.) */
  const takes = (m: ModeCard) => m.mode === o.mode || (!o.lock(m.mode) && !!target(m));

  // ---- a tile for each mode: pressed, or gone to with the arrow keys, it is the one looked at
  const tiles = MODES.map((m) => {
    const locked = !!o.lock(m.mode);
    const { name, form } = modeWords(m.mode);
    const lock = sign('lock');
    lock.classList.add('lock');
    const t = el('button', { type: 'button', class: `d-tile${m.wide ? ' wide' : ''}${m.whole ? ' whole' : ''}${m.low ? ' low' : ''}${locked ? ' locked' : ''}`, id: `arcade-mode-${m.mode.replace('core.', '')}` }, el('img', { alt: '', decoding: 'async', src: shippedCardPicture(m.map) }), modeSign(m.mode), form ? el('b', {}, el('small', { textContent: name }), form) : el('b', { textContent: name }), locked ? lock : el('i', {}));
    t.dataset.mode = m.mode;
    t.setAttribute('role', 'radio');
    if (form || locked) t.setAttribute('aria-label', `${modeName(m.mode)}${locked ? ', locked' : ''}`);
    t.addEventListener('focus', () => look(m));
    t.addEventListener('click', () => look(m));
    return t;
  });
  const list = el('div', { class: 'd-tiles', id: 'arcade-modes', role: 'radiogroup', ariaLabel: 'Game modes' }, ...tiles);
  const isTile = (e: unknown) => tiles.includes(e as HTMLButtonElement);
  const lit = () => tiles[MODES.indexOf(at)]!;
  const shown = () => tiles.filter((t) => !t.hidden);
  /** The next mode, or the one before, round and round. */
  const beside = (by: 1 | -1) => {
    const all = shown();
    return all[(all.indexOf(lit()) + by + all.length) % all.length]!;
  };
  /** The tile above or below the lit one. */
  const inRows = (dir: Dir): HTMLElement | null => {
    const others = shown().filter((t) => t !== lit());
    const i = nextInDirection(lit().getBoundingClientRect(), others.map((t) => t.getBoundingClientRect()), dir);
    return i === null ? null : others[i]!;
  };

  // ---- which modes are shown: all, or one group's
  const order = ['all', ...GROUPS.map(([id]) => id)] as const;
  const filters = order.map((id) => {
    const b = el('button', { type: 'button', class: 'd-filter', id: `mode-group-${id}` }, id === 'all' ? 'All modes' : GROUPS.find((g) => g[0] === id)![1], ...(id === 'all' ? [el('small', { textContent: String(MODES.length) })] : []));
    b.addEventListener('click', () => show(id));
    return b;
  });
  const show = (g: ModeGroup | 'all') => {
    group = g;
    for (const [i, b] of filters.entries()) {
      b.classList.toggle('on', order[i] === g);
      b.setAttribute('aria-pressed', String(order[i] === g));
    }
    for (const [i, t] of tiles.entries()) t.hidden = g !== 'all' && MODES[i]!.group !== g;
    // (The one looked at isn't among them: the first of them is, so the main button always takes what is lit in view.)
    if (lit().hidden) look(MODES[tiles.indexOf(shown()[0]!)]!);
  };
  const nextGroup = (by: 1 | -1) => {
    const onTile = isTile(document.activeElement);
    show(order[(order.indexOf(group) + by + order.length) % order.length]!);
    if (onTile) to(lit());
  };

  // ---- the card: the mode looked at
  const what = el('p', { class: 'd-what' });
  const name = el('h3', { id: 'mode-name' });
  const words = el('div', { class: 'd-words', id: 'mode-words', ariaLive: 'polite' });
  const more = signButton('info', 'More about this mode', () => say(more.getAttribute('aria-expanded') !== 'true'), 'mode-more');
  more.setAttribute('aria-controls', words.id);
  const take = el('button', { type: 'button', class: 'd-start', id: 'mode-take' }, el('b', { textContent: 'Match setup' }), sign('on'));
  take.addEventListener('click', () => choose());
  const card = el('section', { class: 'd-look', id: 'mode-look' }, el('div', { class: 'd-marks' }, more), what, name, words, take);
  card.setAttribute('aria-labelledby', name.id);
  const plays = (m: ModeCard) => o.maps.filter((x) => x.modes.includes(m.mode)).map((x) => x.metadata.name);
  /** Its line, and what else there is to know: how it opens, or where the match goes. `full`: its explanation, and the maps that play it where they are few. */
  const say = (full: boolean) => {
    more.setAttribute('aria-expanded', String(full));
    more.classList.toggle('on', full);
    const lock = o.lock(at.mode);
    const map = target(at);
    const maps = plays(at);
    const lines = [
      ...(full ? [o.about(at.mode), ...(maps.length <= NAMED ? [`Played on ${maps.join(', ')}.`] : [])] : []),
      ...(lock ? [`${lock} Joining a match playing it works.`] : !map ? ['No map here plays it.'] : map !== o.map ? [`${o.map.metadata.name} doesn’t play it. The match moves to ${map.metadata.name}, with that map’s own settings.`] : []),
    ];
    words.replaceChildren(el('p', { textContent: lineOf(at) }), ...lines.map((l) => el('p', { class: 'd-note d-say' }, ...counted(l))));
    words.scrollTop = 0;
    cut();
  };
  /** (On a low window the longest words scroll: they fade out at the lower edge while there are more.) */
  const cut = () => words.classList.toggle('cut', words.scrollTop + words.clientHeight < words.scrollHeight - 1);
  words.addEventListener('scroll', cut, { passive: true });
  new ResizeObserver(cut).observe(words);
  const look = (m: ModeCard) => {
    at = m;
    for (const t of tiles) {
      const on = t === lit();
      t.classList.toggle('on', on);
      t.setAttribute('aria-checked', String(on));
      t.tabIndex = on ? 0 : -1;
    }
    if (card.dataset.mode === m.mode) return;
    card.dataset.mode = m.mode;
    // (Its small copy stands there until the large picture is in.)
    const picture = el('img', { alt: '', decoding: 'sync' });
    picture.style.backgroundImage = `url("${shippedCardPicture(m.map)}")`;
    picture.addEventListener('error', () => picture.removeAttribute('src'));
    picture.src = shippedPicture(m.map);
    card.querySelector('img')?.remove();
    card.prepend(picture);
    const maps = plays(m);
    what.replaceChildren(modeSign(m.mode), el('i', { textContent: GROUPS.find(([id]) => id === m.group)![1] }), el('span', { textContent: '/' }), el('span', { textContent: `${maps.length} map${maps.length === 1 ? '' : 's'}`, title: maps.join(', ') }));
    const w = modeWords(m.mode);
    name.replaceChildren(w.name, ...(w.form ? [el('small', { textContent: w.form })] : []));
    name.setAttribute('aria-label', modeName(m.mode));
    more.hidden = !m.more;
    say(false);
    const map = target(m);
    const off = !takes(m);
    const moves = !off && map && map !== o.map ? map.metadata.name : '';
    take.setAttribute('aria-label', `Match setup with ${modeName(m.mode)}${moves ? ` on ${moves}` : ''}`);
    const again = el('button', { type: 'button', class: 'd-start', id: 'mode-peek-take' }, el('b', { textContent: 'Match setup' }), el('span', {}, el('span', {}, modeName(m.mode), ...(moves ? [el('i', { textContent: '/' }), moves] : []))));
    // (It can't be taken: the card says why.)
    again.addEventListener('click', () => (off ? take.scrollIntoView({ block: 'end' }) : choose()));
    for (const b of [take, again]) {
      b.classList.toggle('off', off);
      b.setAttribute('aria-disabled', String(off));
    }
    if (off) take.setAttribute('aria-describedby', words.id);
    else take.removeAttribute('aria-describedby');
    bar.show(again, take);
  };
  /** The mode looked at is the one: back to Match Setup with it. */
  const choose = () => {
    const map = target(at);
    if (!takes(at)) return;
    page.close();
    if (at.mode !== o.mode && map) o.take(at.mode, map);
  };

  // ---- the page
  const head = header({ home: o.home, player: o.player, back: { label: 'Match setup', tip: 'Back to Match Setup (Esc)', go: () => page.close() }, id: 'modes' });
  const top = title('Game modes');
  top.id = 'modes-title';
  const bar = lowBar('modes-bar');
  const groups = el('div', { class: 'd-filters', role: 'group', ariaLabel: 'Which modes to show' }, ...filters);
  const page = el(
    'dialog',
    { class: 'mode-browser', id: 'mode-browser' },
    el(
      'div',
      { class: 'd-page' },
      head,
      el('main', { class: 'd-modes d-inner' }, el('section', { class: 'd-left' }, kicker('Custom match / Select mode'), el('div', { class: 'd-titlerow' }, top), groups, list), card),
      footer(el('span', { textContent: 'Game modes' }), [['← →', '✛', 'Mode'], ['ENTER', 'A', 'Setup'], ['ESC', 'B', 'Back']]),
    ),
    bar.el,
  );
  page.setAttribute('aria-labelledby', top.id);
  page.addEventListener('close', () => {
    page.remove();
    o.closed();
  });
  const to = (e: HTMLElement | null) => {
    e?.focus({ preventScroll: true });
    e?.scrollIntoView({ block: 'nearest' });
  };

  // ---- the keys: left and right go from mode to mode wherever the focus is, up and down by rows, Enter takes the one lit
  page.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') to(beside(e.key === 'ArrowRight' ? 1 : -1));
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') to(isTile(e.target) ? inRows(e.key === 'ArrowDown' ? 'down' : 'up') : lit());
    else if (e.key === 'Enter' && isTile(e.target)) {
      // (Held down, it is still the Enter that opened this page.)
      if (!e.repeat) choose();
    } else if (isMenuKey('menuPrev', e.code) || isMenuKey('menuNext', e.code)) nextGroup(isMenuKey('menuNext', e.code) ? 1 : -1);
    else return;
    e.preventDefault();
  });

  // ---- a controller: its ring goes over the header, the groups, the modes and the card
  const onwards = (dir: Dir): HTMLElement | null => {
    const from = document.activeElement as HTMLButtonElement;
    const by = dir === 'right' || dir === 'down' ? 1 : -1;
    const across = dir === 'left' || dir === 'right';
    const middle = (e: HTMLElement) => ((r) => r.left + r.width / 2)(e.getBoundingClientRect());
    const nearest = (row: HTMLElement[]) => row.reduce((a, b) => (Math.abs(middle(b) - middle(from)) < Math.abs(middle(a) - middle(from)) ? b : a));
    const heads = [...head.querySelectorAll('button')];
    if (isTile(from)) return across ? beside(by) : (inRows(dir) ?? (by < 0 ? nearest(filters) : take));
    for (const row of [heads, filters]) if (across && row.includes(from)) return row[row.indexOf(from) + by] ?? null;
    if (heads.includes(from)) return by > 0 ? nearest(filters) : null;
    if (filters.includes(from)) return by > 0 ? lit() : nearest(heads);
    if (from === more && dir === 'down') return take;
    if (from === take && dir === 'up' && !more.hidden) return more;
    return by < 0 ? lit() : null;
  };
  const DIRS: Partial<Record<number, Dir>> = { [PAD.up]: 'up', [PAD.down]: 'down', [PAD.left]: 'left', [PAD.right]: 'right' };

  /** (Gone with the screen it lies over, it isn't open either.) */
  const open = () => page.open && page.isConnected;
  o.host.append(page);
  show('all');
  look(at);
  page.showModal();
  to(lit());
  return {
    pad(button) {
      if (!open()) return false;
      const from = document.activeElement as HTMLElement | null;
      const dir = DIRS[button];
      if (button === PAD.b) page.close();
      else if (button === PAD.lb || button === PAD.rb) nextGroup(button === PAD.rb ? 1 : -1);
      else if (dir || button === PAD.a) {
        // (Nothing has the ring yet: the mode lit takes it.)
        if (!from || from === page || !page.contains(from)) to(lit());
        else if (dir) to(onwards(dir));
        else if (isTile(from)) choose();
        else from.click();
      }
      return true;
    },
    scroll(px) {
      if (!open()) return false;
      const near = card.contains(document.activeElement) ? [words, list, page] : [list, words, page];
      const box = near.find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 1);
      if (box) box.scrollTop += px;
      return true;
    },
  };
}
