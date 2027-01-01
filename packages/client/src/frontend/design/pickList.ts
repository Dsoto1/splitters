import { LATE_MS, RETRY_DELAYS_MS, retrying } from '../../content/retryLoad.ts';
import { keyFor } from '../../game/keyBindings.ts';
import { lockBadge } from '../lockBadge.ts';
import { el } from '../setupControls.ts';
import type { Lock } from './characterCard.ts';
import { lightStar, note, openWindow, sign, signButton, type Sign } from './parts.ts';

/**
 * A list to pick from, the left column of the Collection's two tabs (characterList.ts, armoryPage.ts): one list of tiles that scrolls through every
 * section, a line with the section's name between them; over it the search, Favourites only and how many are listed; under it the section in view, which
 * opens the list of them all, and the star for the one shown. What stands on a tile, and what everything is called, is the tab's.
 */
export interface PickItem {
  id: string;
  name: string;
  /** What stands on its tile, where that is shorter. */
  short?: string;
}
export interface PickSection {
  id: string;
  label: string;
  items: readonly PickItem[];
  /** A sign before its name. */
  emblem?: Sign;
  /** What else stands there, not to be picked (places kept for somebody): away while the list is narrowed. */
  more?: readonly HTMLElement[];
}
/** The search and the filters, as they were left; `openOnly` and `recent` where the list has them. */
export interface PickKept {
  query: string;
  favsOnly: boolean;
  openOnly?: boolean;
  recent?: boolean;
}
/** A tile's picture: its place, and the image in it. */
export interface PickFace {
  pic: HTMLElement;
  img: HTMLImageElement;
}

export interface PickListOptions {
  sections: readonly PickSection[];
  /** What the ids here begin with; the one of the section's name under the list; a tile's data attribute; the favourites' name in this browser. */
  id: string;
  where: string;
  data: string;
  favourites: string;
  words: {
    /** What is listed ("character", "characters"), and all of it ("All eras"). */
    one: string;
    many: string;
    all: string;
    /** What carries the star ("portrait"). */
    tile: string;
    /** Of the one with the tick: in its corner, and read out. */
    ticked: string;
    mine: string;
  };
  /** The tile that wears the tick. */
  ticked: string;
  /** Null: it is open. */
  lock(id: string): Lock | null;
  /** The tile somebody stands under who has none of their own. */
  tileOf?(id: string): string;
  face(item: PickItem, locked: boolean): PickFace;
  /** Its picture, into the tile; one that fails is asked for again while the list stands. */
  fill(id: string, face: PickFace): Promise<void>;
  /** Whose picture is made here, at last and one after the other. */
  late?(id: string, face: PickFace): boolean;
  /** Settled once what stands beside the list is there: the pictures out of view wait for it. */
  first?(): Promise<unknown>;
  /** How many of each section are open is said, and one may see only those; a favourite to be shown by chance. */
  progress?: boolean;
  /** Who was unlocked lately, newest first: listed by themselves when asked for. */
  recent?: readonly string[];
  /** The search and the filters, as they were left. */
  kept: PickKept;
  /** A tile pressed. `again`: by key or controller on the one shown already, or twice by a finger or the mouse. */
  press(id: string, again: boolean): void;
  /** The pointer or the focus rests on a tile: its files soon, then the ones either side of it. */
  soon(id: string, near: string[]): void;
  /** Someone types into the search, or is done with it. */
  finding(on: boolean): void;
  /** The screen its window belongs to. */
  host(): HTMLElement;
}

export interface PickList {
  /** The tiles; what stands over them at the tabs' end; what stands under them. */
  box: HTMLElement;
  find: HTMLElement[];
  foot: HTMLElement;
  /** Light the one shown. */
  show(id: string): void;
  /** The list to the one shown. */
  bring(): void;
  /** Move the focus by one tile, or from anywhere else onto the one shown (out of view: onto the first in view). False: there is none further that way. */
  move(dx: number, dy: number): boolean;
  /** The tile in focus is the last one in its row. */
  atRowEnd(): boolean;
  /** The next or previous section, round from the last to the first; the focus goes with it. */
  step(dir: 1 | -1): void;
  /** The list of the sections. */
  openSections(): void;
  /** Star or unstar the tile in focus, else the one shown. */
  star(): void;
  leave(): void;
}

/** The pointer or the focus rests on a tile this long (ms) before its files are fetched. */
const REST_MS = 120;
/** `then`, once the pointer or the focus has come to rest: going over many of them fetches nothing (tiles here, a character's variants on their card). */
export function atRest<T>(then: (at: T) => void): { on(at: T): void; off(): void } {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const off = () => clearTimeout(timer);
  return {
    on(at) {
      off();
      timer = setTimeout(() => then(at), REST_MS);
    },
    off,
  };
}
/** The search, left empty, closes this long (ms) after: whoever pressed something else has pressed it by then, before anything moves under their finger. */
const SHUT_MS = 200;
/** A picture that failed is asked for again after each of these (ms): a line that was away comes back. */
const AGAIN_MS = [...RETRY_DELAYS_MS, ...LATE_MS];
/** The pictures out of view wait this long (ms) at most for what stands beside the list. */
const FIRST_MS = 3000;
/** The pictures so many of the list's heights over and under what is in view are fetched and made ready: a list scrolled at reading pace shows none empty. */
const AHEAD = 2;
/** A jump to a section takes this long (ms). */
const GLIDE_MS = 260;
/** The list's own margin round the tiles (px, collection.css): room for the focus ring. */
const EDGE = 4;

/**
 * Where the ring begins in the list: on the one shown (`on`) if they are listed and in view, else on the first that is. The one shown may be
 * out of the list (Recently unlocked without them): their tile, away with its section, measures 0 and would pass for one in view.
 */
export const standsAt = <T>(on: T | undefined, listed: readonly T[], inView: (t: T) => boolean): T | undefined => (on && listed.includes(on) && inView(on) ? on : listed.find(inView));

/** The favourites, kept in this browser. */
function favourites(key: string): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 300) : [];
  } catch {
    return [];
  }
}
/** Keep one there, or drop it. */
function keepFavourite(key: string, id: string, on: boolean): void {
  const others = favourites(key).filter((x) => x !== id);
  try {
    localStorage.setItem(key, JSON.stringify(on ? [...others, id] : others));
  } catch {
    // Storage unavailable: for this visit only.
  }
}

interface Tile {
  id: string;
  name: string;
  box: HTMLButtonElement;
  face: PickFace;
  star: HTMLElement;
  /** What the search looks at: the whole name and the short one. */
  says: string;
  /** Not locked. */
  open: boolean;
}
interface Section {
  id: string;
  label: string;
  box: HTMLElement;
  head: HTMLElement;
  rows: HTMLElement;
  tiles: Tile[];
  more: readonly HTMLElement[];
}

export function pickList(o: PickListOptions): PickList {
  const { words } = o;
  const tileOf = o.tileOf ?? ((id: string) => id);
  const favs = new Set(favourites(o.favourites));
  const box = el('div', { class: 'char-grid' });
  const tiles = new Map<string, Tile>();
  let shown = '';
  /** Which one was shown when the last click came. */
  let before = '';
  let gone = false;

  const makeTile = (item: PickItem): Tile => {
    const { id, name, short = name } = item;
    const lock = id === o.ticked ? null : o.lock(id);
    const face = o.face(item, !!lock);
    const star = el('span', { class: 'char-fav', role: 'button', tabIndex: -1 }, sign('star')); // (A span: buttons can't hold buttons.)
    star.setAttribute('aria-label', `Favourite: ${name}`);
    const tile = el(
      'button',
      { type: 'button', class: `char-tile${id === o.ticked ? ' on' : ''}${lock ? ' locked' : ''}`, title: lock ? `${name}: ${lock.how}` : name, tabIndex: -1 },
      face.pic,
      el('b', { class: 'c-name', textContent: short }),
      ...(id === o.ticked ? [el('em', { class: 'chosen-badge', textContent: words.ticked })] : []),
      ...(lock ? [lockBadge(lock.how)] : []),
      star,
    );
    tile.dataset[o.data] = id;
    // (Read out: which one it is and what is known of it, not the star's words.)
    tile.setAttribute('aria-label', [name.includes(short) ? name : `${short}, ${name}`, id === o.ticked ? words.mine : '', lock ? `locked: ${lock.how}` : ''].filter(Boolean).join(', '));
    // A click (a tap, Enter, controller A) shows it; nothing happens on hover, so the mouse is free to turn what is shown.
    // Enter or A again on the one shown, or a double-click, takes it.
    tile.addEventListener('click', (e) => {
      // (An iPhone leaves the focus in the search, and its keyboard over the page.)
      if (document.activeElement === search) search.blur();
      before = tileOf(shown);
      o.press(id, e.detail === 0);
      // (On a phone's page: whole over the slim bar that comes with them.)
      if (room() < box.clientHeight) reveal(t, glideTo);
    });
    // (Both on the same tile: never on whichever the list has moved under the finger in between.)
    tile.addEventListener('dblclick', () => before === id && o.press(id, true));
    tile.addEventListener('pointerenter', () => soon.on(tile));
    tile.addEventListener('pointerleave', () => soon.off());
    tile.addEventListener('focus', () => {
      reach(tile);
      soon.on(tile);
    });
    star.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      flip(id);
    });
    for (const ev of ['pointerdown', 'dblclick'] as const) star.addEventListener(ev, (e) => e.stopPropagation());
    const t = { id, name, box: tile, face, star, says: `${name} ${short}`.toLowerCase(), open: !lock };
    tiles.set(id, t);
    return t;
  };

  /** "18/24" (open of all), or only how many. */
  const tally = (of: readonly Tile[]): string => (o.progress ? `${of.filter((t) => t.open).length}/${of.length}` : String(of.length));
  const tallyWords = (of: readonly Tile[]): string => (o.progress ? `${of.filter((t) => t.open).length} of ${of.length} unlocked` : `${of.length} ${of.length === 1 ? words.one : words.many}`);

  const sections: Section[] = o.sections.map((s) => {
    const own = s.items.map(makeTile);
    const more = s.more ?? [];
    const head = el('h4', { class: 'char-sec-head' }, ...(s.emblem ? [sign(s.emblem)] : []), el('span', { textContent: s.label }), el('b', { textContent: tally(own), title: o.progress ? tallyWords(own) : '' }));
    const rows = el('div', { class: 'char-sec-tiles' }, ...own.map((t) => t.box), ...more);
    const sec = el('section', { class: 'char-sec', ariaLabel: s.label }, head, rows);
    sec.dataset.section = s.id;
    return { id: s.id, label: s.label, box: sec, head, rows, tiles: own, more };
  });
  const empty = el('p', { class: 'char-empty', hidden: true });
  /** The ones unlocked lately, newest first: their tiles stand here while they are asked for, and back in their sections after. */
  const lately: Section = {
    id: 'recent',
    label: 'Recently unlocked',
    box: el('section', { class: 'char-sec', ariaLabel: 'Recently unlocked' }),
    head: el('h4', { class: 'char-sec-head' }),
    rows: el('div', { class: 'char-sec-tiles' }),
    tiles: (o.recent ?? []).flatMap((id) => tiles.get(tileOf(id)) ?? []).filter((t, i, all) => t.open && all.indexOf(t) === i),
    more: [],
  };
  lately.box.dataset.section = lately.id;
  lately.box.append(lately.head, lately.rows);
  box.append(...sections.map((s) => s.box), empty);
  /** The sections that stand in the list now. */
  const standing = (): Section[] => (o.kept.recent ? [lately] : sections);
  const setRecent = (on: boolean) => {
    if (!!o.kept.recent !== on) {
      o.kept.recent = on;
      if (!on) for (const s of sections) s.rows.replaceChildren(...s.tiles.map((t) => t.box), ...s.more);
    }
    if (!on) return lately.box.remove();
    lately.rows.replaceChildren(...lately.tiles.map((t) => t.box));
    box.prepend(lately.box);
  };
  if (o.kept.recent) setRecent(true);
  const listed = (): Tile[] => standing().flatMap((s) => (s.box.hidden ? [] : s.tiles.filter((t) => !t.box.hidden)));

  // ---------------------------------------------------------------- the star

  const starShown = el('button', { type: 'button', class: 'c-fav', id: `${o.id}-fav-shown` }, sign('star'), el('span'));
  starShown.addEventListener('click', () => flip(tileOf(shown)));
  /** Every sign of a favourite as it is now: on its tile, and under the list for the one shown. */
  const light = (t: Tile) => {
    const on = favs.has(t.id);
    lightStar(t.star, on);
    t.star.title = on ? 'A favourite (press to drop)' : 'Keep as a favourite';
    if (t.id !== tileOf(shown)) return;
    lightStar(starShown, on);
    starShown.lastElementChild!.textContent = on ? 'Favourite' : 'Set favourite';
    starShown.title = on ? `${t.name}: a favourite (press to drop)` : `Keep ${t.name} as a favourite`;
  };
  const flip = (id: string) => {
    const t = tiles.get(id);
    if (!t) return;
    // (By what the page shows, not by what is stored: with no storage a star still goes again.)
    const on = !favs.delete(id);
    if (on) favs.add(id);
    keepFavourite(o.favourites, id, on);
    light(t);
    if (o.kept.favsOnly) filter();
  };

  // ---------------------------------------------------------------- search, Favourites only, how many

  const search = el('input', { type: 'search', class: 'd-search', id: `${o.id}-search`, placeholder: `Search ${words.many}`, maxLength: 30, autocomplete: 'off', enterKeyHint: 'search', value: o.kept.query, hidden: !o.kept.query });
  search.setAttribute('aria-label', `Search ${words.many}`);
  const openSearch = (open: boolean) => {
    search.hidden = !open;
    find.setAttribute('aria-expanded', String(open));
    if (open) search.focus({ preventScroll: true });
    else o.finding(false);
  };
  const find = signButton('search', `Search ${words.many}`, () => openSearch(search.hidden || !!search.value), `${o.id}-find`);
  find.setAttribute('aria-expanded', String(!search.hidden));
  // (Pressed with the field open: the press alone decides, not the field losing the focus to it.)
  find.addEventListener('pointerdown', (e) => !search.hidden && e.preventDefault());
  search.addEventListener('focus', () => o.finding(true));
  search.addEventListener('blur', () => setTimeout(() => !search.value && document.activeElement !== search && openSearch(false), SHUT_MS));
  // Enter: on to what was found (a phone's keyboard goes).
  search.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (!move(0, 0)) search.blur();
  });
  const favsOnly = signButton('star', 'Favourites only', () => {
    o.kept.favsOnly = !o.kept.favsOnly;
    fromTop();
  }, `${o.id}-favs-only`);
  const openOnly = signButton('unlocked', 'Unlocked only', () => {
    o.kept.openOnly = !o.kept.openOnly;
    fromTop();
  }, `${o.id}-open-only`);
  /** A favourite who can be taken, by chance: shown, not taken; another one than now where there is one. */
  const chance = signButton('dice', 'Random favourite', () => {
    const all = [...tiles.values()].filter((t) => favs.has(t.id) && t.open);
    const others = all.filter((t) => t.id !== tileOf(shown));
    const from = others.length ? others : all;
    const t = from[Math.floor(Math.random() * from.length)];
    if (!t) {
      const why = [...tiles.values()].some((x) => favs.has(x.id)) ? 'Your favourites are all still locked.' : `No favourites yet: the star on a ${words.tile} keeps one here.`;
      openWindow({ id: `${o.id}-no-favourite`, cls: 'd-filters-window', label: 'Random favourite', host: o.host() }, el('h3', { class: 'd-name', textContent: 'Random favourite' }), el('div', { class: 'd-scroll' }, note(why)));
      return;
    }
    o.press(t.id, false);
    bring();
  }, `${o.id}-random-fav`);
  const count = el('span', { class: 'c-count', id: `${o.id}-count`, role: 'status' });
  search.addEventListener('input', () => {
    o.kept.query = search.value;
    fromTop();
  });
  /** What the list is narrowed to, as the end of a sentence. */
  const among = (): string => {
    const only = [o.kept.recent && 'the recently unlocked', o.kept.favsOnly && 'your favourites', o.kept.openOnly && 'the unlocked ones'].filter(Boolean);
    return only.length ? ` among ${only.join(' and ')}` : '';
  };
  /** What doesn't match hides, and so does a section left empty. */
  const filter = () => {
    const q = o.kept.query.trim().toLowerCase();
    const some = !!q || o.kept.favsOnly || !!o.kept.openOnly;
    let n = 0;
    if (o.kept.recent) for (const s of sections) s.box.hidden = true;
    for (const s of standing()) {
      let here = 0;
      for (const t of s.tiles) {
        t.box.hidden = (!!q && !t.says.includes(q)) || (o.kept.favsOnly && !favs.has(t.id)) || (!!o.kept.openOnly && !t.open);
        if (!t.box.hidden) here++;
      }
      for (const m of s.more) m.hidden = some;
      s.box.hidden = some && !here;
      n += here;
    }
    find.classList.toggle('on', !!q);
    lightStar(favsOnly, o.kept.favsOnly);
    lightStar(openOnly, !!o.kept.openOnly);
    count.textContent = `${n} shown`;
    empty.hidden = n > 0;
    empty.textContent = o.kept.recent && !lately.tiles.length ? `Nobody yet: ${words.many} a match unlocks in this browser are listed here.` : o.kept.favsOnly && !favs.size ? `No favourites yet: the star on a ${words.tile} keeps one here.` : `No ${words.many} match${q ? ` "${o.kept.query.trim()}"` : ''}${among()}.`;
    reach();
    say();
    requestAnimationFrame(() => {
      keep();
      come();
    });
  };
  const fromTop = () => {
    stop();
    box.scrollTop = put = 0;
    at = o.kept.recent ? lately : undefined;
    filter();
  };

  // ---------------------------------------------------------------- where in the list

  /** The section one is in: the one asked for, or in view since one moved the list oneself. Undefined, as it opens: the list speaks for all of them. */
  let at: Section | undefined;
  /** Where the list was put last (opened, a jump): there `at` stays what it is. */
  let put = 0;
  let glide = 0;
  let gliding = false;
  const stop = () => {
    cancelAnimationFrame(glide);
    gliding = false;
  };
  const eras = el('button', { type: 'button', class: 'c-eras', id: o.where, title: `The list of sections (${keyFor('menuPrev')} and ${keyFor('menuNext')}, controller LB and RB, go from one to the next)` });
  eras.setAttribute('aria-haspopup', 'dialog');
  eras.addEventListener('click', () => openSections());
  /** The section at the top of what is in view (the last one, once the list is at its end). */
  const inView = (): Section | undefined => {
    const all = standing().filter((s) => !s.box.hidden);
    if (box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) return all.at(-1);
    return all.filter((s) => s.box.offsetTop <= box.scrollTop + 24).at(-1) ?? all[0];
  };
  const say = () => {
    if (!gliding && Math.abs(box.scrollTop - put) > 2) at = inView();
    const label = at?.label ?? words.all;
    if (eras.textContent !== label) eras.textContent = label;
  };
  box.addEventListener('scroll', say, { passive: true });
  // One's own scrolling (wheel, trackpad, a finger) takes over from a jump under way.
  for (const ev of ['wheel', 'touchstart', 'pointerdown'] as const) box.addEventListener(ev, stop, { passive: true });
  /** Scroll there in a quarter of a second, at once with reduced motion. (Our own easing: a second smooth scrollTo while one is starting, Q and Q again, left the list where it was.) */
  const glideTo = (top: number) => {
    cancelAnimationFrame(glide);
    put = top;
    const from = box.scrollTop;
    const d = top - from;
    gliding = Math.abs(d) >= 1 && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!gliding) return void (box.scrollTop = top);
    come();
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / GLIDE_MS);
      box.scrollTop = from + d * (1 - (1 - k) ** 3);
      if (k < 1) glide = requestAnimationFrame(step);
      else gliding = false;
    };
    glide = requestAnimationFrame(step);
  };
  /** To a section (undefined: the list's top), the focus on its first tile. */
  const jump = (s: Section | undefined) => {
    at = s;
    glideTo(s ? Math.min(s.box.offsetTop, box.scrollHeight - box.clientHeight) : 0);
    say();
    (s ? s.tiles.find((t) => !t.box.hidden) : listed()[0])?.box.focus({ preventScroll: true });
  };
  const step = (dir: 1 | -1) => {
    if (o.kept.recent) {
      setRecent(false);
      fromTop();
    }
    const all = sections.filter((s) => !s.box.hidden);
    if (all.length) jump(all[(Math.max(0, all.indexOf(at ?? inView()!)) + dir + all.length) % all.length]);
  };

  let sheet: HTMLDialogElement | null = null;
  const openSections = () => {
    // (By whether it is open now, as the map's sheet goes: mapSheet.ts.)
    if (sheet?.open) return;
    sheet?.remove();
    const some = !!o.kept.query.trim() || o.kept.favsOnly || !!o.kept.openOnly;
    const chip = (label: string, of: readonly Tile[], s: Section | undefined) => {
      const n = of.length;
      // (While the list is narrowed: how many of them are in it.)
      const said = some || s === lately ? `${n} ${n === 1 ? words.one : words.many}` : tallyWords(of);
      const b = el('button', { type: 'button', class: `d-chip${s === at ? ' on' : ''}`, id: `${o.id}-section-${s?.id ?? 'all'}`, title: `${label}: ${said}` }, label, el('small', { textContent: some || s === lately ? String(n) : tally(of) }));
      if (s) b.dataset.section = s.id;
      if (s === at) b.setAttribute('aria-current', 'true');
      b.disabled = !!s && s !== lately && !n;
      b.addEventListener('click', () => {
        own.close();
        if (s === lately || o.kept.recent) {
          setRecent(s === lately);
          fromTop();
        }
        jump(s);
      });
      return b;
    };
    /** Who would be listed of these, `recent` aside. */
    const q = o.kept.query.trim().toLowerCase();
    const fit = (of: readonly Tile[]) => of.filter((t) => (!q || t.says.includes(q)) && (!o.kept.favsOnly || favs.has(t.id)) && (!o.kept.openOnly || t.open));
    const chips = el(
      'div',
      { class: 'd-chips many', role: 'group', ariaLabel: 'Sections' },
      chip(words.all, fit(sections.flatMap((s) => s.tiles)), undefined),
      ...(o.recent ? [chip(lately.label, fit(lately.tiles), lately)] : []),
      ...sections.map((s) => chip(s.label, fit(s.tiles), s)),
    );
    const keys = note(`${keyFor('menuPrev')} and ${keyFor('menuNext')}, on a controller LB and RB, go from one to the next.`);
    keys.classList.add('c-keys');
    const own: HTMLDialogElement = openWindow({ id: `${o.id}-sections`, cls: 'd-filters-window', label: words.all, host: o.host(), closed: () => sheet === own && (sheet = null) }, el('h3', { class: 'd-name', textContent: words.all }), el('div', { class: 'd-scroll' }, chips, keys));
    sheet = own;
    chips.querySelector<HTMLElement>('.on')?.focus({ preventScroll: true });
  };

  // ---------------------------------------------------------------- the focus

  /** The Tab key stops once in the whole list: at the tile last in focus, else the one shown, else the first. */
  const reach = (to?: HTMLElement) => {
    const all = listed();
    const now = to ?? all.find((t) => t.box.tabIndex === 0)?.box ?? tiles.get(tileOf(shown))?.box;
    const stop = all.find((t) => t.box === now) ?? all[0];
    for (const t of tiles.values()) if (t !== stop && t.box.tabIndex === 0) t.box.tabIndex = -1;
    if (stop) stop.box.tabIndex = 0;
  };
  /** How far down the list shows. (On a phone's page it runs on under the window's edge and the slim bar, whose place the page keeps free: its `scroll-padding`, collection.css.) */
  const room = () => Math.min(box.clientHeight, innerHeight - (parseFloat(getComputedStyle(o.host()).scrollPaddingBottom) || 0) - box.getBoundingClientRect().top);
  /** The list as far as it takes to have a tile whole (up to a section's first row: with its heading), at once or as told. */
  const reveal = (t: Tile, go = (top: number): unknown => (box.scrollTop = top)) => {
    const top = t.box.offsetTop;
    const bottom = top + t.box.offsetHeight;
    const s = standing().find((x) => x.tiles.includes(t))!;
    if (top - EDGE + 1 < box.scrollTop) go(top - EDGE - (top <= s.rows.offsetTop + 1 ? s.head.offsetHeight : 0));
    else if (bottom + EDGE - 1 > box.scrollTop + room()) go(Math.min(top - EDGE, bottom + EDGE - room()));
  };
  const focus = (t: Tile) => {
    t.box.focus({ preventScroll: true });
    reveal(t);
  };
  /** The list to the one shown, where they are listed now. */
  const bring = () => {
    const t = tiles.get(tileOf(shown));
    if (!t || !listed().includes(t)) return;
    stop();
    reveal(t);
    put = box.scrollTop;
    at = standing().find((s) => s.tiles.includes(t));
    say();
  };
  const inside = (t: Tile) => t.box.offsetTop >= box.scrollTop - 2 && t.box.offsetTop + t.box.offsetHeight <= box.scrollTop + box.clientHeight + 2;
  /** The one shown, if it is in view, else the first that is. */
  const inSight = (): Tile | undefined => standsAt(tiles.get(tileOf(shown)), listed(), inside);
  /**
   * Left and right: the one before or after, on across the end of a row or a section. Up and down: the nearest one in the row over or
   * under it, in this section or the next.
   */
  const move = (dx: number, dy: number): boolean => {
    const all = listed();
    const from = all.findIndex((t) => t.box === document.activeElement);
    if (from < 0) {
      const first = inSight() ?? all.find((t) => t.id === tileOf(shown)) ?? all[0];
      if (first) focus(first);
      return !!first;
    }
    let to: Tile | undefined;
    if (dx) to = all[from + dx];
    else {
      const r = all[from]!.box.getBoundingClientRect();
      const middle = r.left + r.width / 2;
      const rows = all.map((t) => ({ t, r: t.box.getBoundingClientRect() })).filter(({ r: x }) => (dy > 0 ? x.top >= r.bottom - 2 : x.bottom <= r.top + 2));
      const next = dy > 0 ? Math.min(...rows.map((x) => x.r.top)) : Math.max(...rows.map((x) => x.r.top));
      const off = (x: DOMRect) => Math.abs(x.left + x.width / 2 - middle);
      to = rows.filter((x) => Math.abs(x.r.top - next) < 2).sort((a, b) => off(a.r) - off(b.r))[0]?.t;
    }
    if (to) focus(to);
    return !!to;
  };

  // A window of another size (a turned phone) has other rows: that one stays where it was in the list.
  let width = 0;
  let stay: { t: Tile; down: number } | undefined;
  /** (After whatever moves the list or changes who is in it, once that is laid out.) */
  const keep = () => {
    // (0 wide: the whole menu is away, for a match. Back from it the list stands where it stood, whatever the browser kept.)
    const t = width && box.clientWidth === width ? inSight() : undefined;
    if (t) stay = { t, down: t.box.offsetTop - box.scrollTop };
  };
  box.addEventListener('scroll', keep, { passive: true });
  const sizes = new ResizeObserver(() => {
    if (box.clientWidth === width) return;
    width = box.clientWidth;
    // (That one may be out of the list since: narrowed to nobody, or to the recently unlocked.)
    if (stay && listed().includes(stay.t)) {
      stop();
      box.scrollTop = stay.t.box.offsetTop - stay.down;
      reveal(stay.t);
      put = box.scrollTop;
    }
    keep();
    come();
  });
  sizes.observe(box);

  const soon = atRest((tile: HTMLElement) => {
    if (!tile.isConnected) return;
    const near = [tile.previousElementSibling, tile.nextElementSibling].flatMap((t) => (t instanceof HTMLElement && t.dataset[o.data] && !t.hidden ? [t.dataset[o.data]!] : []));
    o.soon(tile.dataset[o.data]!, near);
  });

  // ---------------------------------------------------------------- the pictures

  /** Asks for the pictures near what is in view, and where a jump goes or the next would. Nothing until those in view as it opened are there. */
  let come = (): void => undefined;

  /**
   * First those in view, together (not one by one); then, after what stands beside the list (which would come behind all of them, 180 pictures to
   * fetch and make ready), those a little further on, and as one scrolls or jumps those near where one comes to: all of the list's were 50 MB once made
   * ready, for a dozen or two in view. At last the ones there is no file of, drawn here one after the other: drawing one holds the page up (it reads the
   * picture back from the graphics card).
   */
  const pictures = async () => {
    // (Done once it was tried: nothing waits for one that has to be asked for again.)
    const picture = (t: Tile) => new Promise<void>((tried) => void retrying(() => o.fill(t.id, t.face).finally(tried), () => !gone, AGAIN_MS).catch(() => undefined));
    const all = listed().concat([...tiles.values()].filter((t) => t.box.hidden || t.box.closest('[hidden]')));
    const drawn = all.filter((t) => o.late?.(t.id, t.face));
    const near = (t: Tile, top = box.scrollTop, ahead = 0) => t.box.offsetTop + t.box.offsetHeight > top - ahead && t.box.offsetTop < top + box.clientHeight + ahead;
    const files = all.filter((t) => !drawn.includes(t));
    const first = files.filter((t) => !t.box.hidden && near(t));
    await Promise.all(first.map(picture));
    box.removeAttribute('aria-busy');
    if (o.first) await Promise.race([o.first(), new Promise((r) => setTimeout(r, FIRST_MS))]);
    if (gone) return;
    const waiting = new Set(files.filter((t) => !first.includes(t)));
    const stands = (t: Tile) => !t.box.hidden && !t.box.closest('[hidden]');
    come = () => {
      if (gone || !box.clientHeight) return;
      const ahead = AHEAD * box.clientHeight;
      // Where the next press of Q or E goes: the start of the section before and after this one.
      const rows = standing().filter((s) => !s.box.hidden);
      const i = rows.indexOf(at ?? inView()!);
      const tops = i < 0 ? [] : [rows[(i + 1) % rows.length]!, rows[(i - 1 + rows.length) % rows.length]!].map((s) => Math.min(s.box.offsetTop, box.scrollHeight - box.clientHeight));
      if (gliding) tops.push(put);
      // (All found before any is asked for: putting one in between two looks would have the page laid out again for each.)
      const here = [...waiting].filter((t) => stands(t) && (near(t, box.scrollTop, ahead) || tops.some((top) => near(t, top))));
      for (const t of here) waiting.delete(t);
      void Promise.all(here.map(picture));
    };
    box.addEventListener('scroll', () => come(), { passive: true });
    come();
    for (const t of drawn) if (!gone) await picture(t);
  };
  box.setAttribute('aria-busy', 'true');
  for (const t of tiles.values()) light(t);
  filter();
  requestAnimationFrame(() => {
    if (gone) return;
    // On the section of the one shown, unless it stands in the first view: its tiles from the top of the list on; in
    // a section longer than the list, so far down that it is in it.
    const t = tiles.get(tileOf(shown));
    const s = t && !t.box.hidden ? standing().find((x) => x.tiles.includes(t)) : undefined;
    if (t && s && t.box.offsetTop + t.box.offsetHeight > room()) {
      box.scrollTop = s.rows.offsetTop - EDGE;
      reveal(t);
    }
    put = box.scrollTop;
    void pictures();
  });

  return {
    box,
    find: [search, el('span', { class: 'd-find' }, find, favsOnly, ...(o.progress ? [openOnly] : [])), count],
    foot: el('div', { class: 'c-foot' }, eras, ...(o.progress ? [chance] : []), starShown),
    show(id) {
      shown = id;
      const on = tileOf(id);
      for (const t of tiles.values()) {
        t.box.classList.toggle('previewing', t.id === on);
        t.box.setAttribute('aria-pressed', String(t.id === on));
      }
      const t = tiles.get(on);
      starShown.hidden = !t;
      if (!t) return;
      light(t);
      if (!box.contains(document.activeElement)) reach(t.box);
      requestAnimationFrame(keep);
    },
    bring,
    move,
    atRowEnd() {
      const all = listed();
      const i = all.findIndex((t) => t.box === document.activeElement);
      return i >= 0 && all[i + 1]?.box.offsetTop !== all[i]!.box.offsetTop;
    },
    step,
    openSections,
    star: () => flip([...tiles.values()].find((t) => t.box === document.activeElement)?.id ?? tileOf(shown)),
    leave() {
      gone = true;
      soon.off();
      stop();
      sizes.disconnect();
    },
  };
}
