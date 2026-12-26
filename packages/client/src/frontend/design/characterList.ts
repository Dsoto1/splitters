import { CORE_LOOKS, lookVariants } from '@tiletrigger/shared';
import { keyFor } from '../../game/keyBindings.ts';
import { lockBadge } from '../lockBadge.ts';
import { SHIPPED_PORTRAITS } from '../portraitIndex.ts';
import type { PortraitRenderer } from '../portraits.ts';
import { el } from '../setupControls.ts';
import { CHARACTER_ART } from './characterArt.generated.ts';
import type { Lock } from './characterCard.ts';
import { lightStar, note, openWindow, sign, signButton } from './parts.ts';
import { shortName } from './shortNames.ts';
import { artUrl } from './stage.ts';

/**
 * Everyone there is to play as (collection.ts, Characters' left column): one list of portraits that scrolls through every section, a line with
 * the section's name between them; over it the search, Favourites only and how many are listed; under it the section in view, which opens the
 * list of them all, and the star for the one shown.
 */
export interface CharacterSection {
  id: string;
  label: string;
  looks: readonly { id: string; name: string }[];
  /** Places kept for characters the story unlocks: an Unknown each. */
  unknown: number;
}

export interface CharacterListOptions {
  sections: readonly CharacterSection[];
  portraits: PortraitRenderer;
  /** Whose look you play in: their tile wears the tick. */
  yours: string;
  /** Null: they can be played. */
  lock(look: string): Lock | null;
  /** The search and Favourites only, as they were left. */
  kept: { query: string; favsOnly: boolean };
  /** A tile pressed. `again`: by key or controller on the one shown already, or twice by a finger or the mouse. */
  press(look: string, again: boolean): void;
  /** The pointer or the focus rests on a tile: its files soon, then the ones either side of it. */
  soon(look: string, near: string[]): void;
  /** Someone types into the search, or is done with it. */
  finding(on: boolean): void;
  /** The screen its window belongs to. */
  host(): HTMLElement;
  /** Settled once the painting beside the list is there, or doesn't come. */
  painted(): Promise<unknown>;
}

export interface CharacterList {
  /** The portraits; what stands over them at the tabs' end; what stands under them. */
  box: HTMLElement;
  find: HTMLElement[];
  foot: HTMLElement;
  /** Light the one shown (a variant lights its base's tile). */
  show(look: string): void;
  /** Move the focus by one portrait, or from anywhere else onto the one shown (out of view: onto the first in view). False: there is none further that way. */
  move(dx: number, dy: number): boolean;
  /** The portrait in focus is the last one in its row. */
  atRowEnd(): boolean;
  /** The next or previous section, round from the last to the first; the focus goes with it. */
  step(dir: 1 | -1): void;
  /** The list of the sections. */
  openSections(): void;
  /** Star or unstar the portrait in focus, else the one shown. */
  star(): void;
  leave(): void;
}

/** The pointer or the focus rests on a tile this long (ms) before its files are fetched. */
const REST_MS = 120;
/** The search, left empty, closes this long (ms) after: whoever pressed something else has pressed it by then, before anything moves under their finger. */
const SHUT_MS = 200;
/** The portraits out of view wait this long (ms) at most for the painting. */
const PAINTING_MS = 3000;
/** A jump to a section takes this long (ms). */
const GLIDE_MS = 260;
/** The list's own margin round the tiles (px, collection.css): room for the focus ring. */
const EDGE = 4;

/** The favourites, kept in this browser. */
const FAVOURITES_KEY = 'tiletrigger.charFavs';
function favourites(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string').slice(0, 300) : [];
  } catch {
    return [];
  }
}
/** Keep one there, or drop it. */
function keepFavourite(look: string, on: boolean): void {
  const others = favourites().filter((x) => x !== look);
  try {
    localStorage.setItem(FAVOURITES_KEY, JSON.stringify(on ? [...others, look] : others));
  } catch {
    // Storage unavailable: for this visit only.
  }
}

/** The tile a look stands under: its own, or (a variant) its base's. */
export const tileOf = (look: string): string => lookVariants(CORE_LOOKS, look)[0]?.id ?? look;

interface Tile {
  look: string;
  name: string;
  box: HTMLButtonElement;
  img: HTMLImageElement;
  star: HTMLElement;
  /** What the search looks at: the whole name and the short one. */
  says: string;
}
interface Section {
  id: string;
  label: string;
  box: HTMLElement;
  head: HTMLElement;
  rows: HTMLElement;
  tiles: Tile[];
  unknown: HTMLElement[];
}

export function characterList(o: CharacterListOptions): CharacterList {
  const favs = new Set(favourites());
  const yours = tileOf(o.yours);
  const box = el('div', { class: 'char-grid' });
  const tiles = new Map<string, Tile>();
  let shown = '';
  /** Who was shown when the last click came. */
  let before = '';
  let gone = false;

  const makeTile = ({ id: look, name }: { id: string; name: string }): Tile => {
    const lock = look === yours ? null : o.lock(look);
    const short = shortName(look, name);
    const img = el('img', { alt: '' });
    const star = el('span', { class: 'char-fav', role: 'button', tabIndex: -1 }, sign('star')); // (A span: buttons can't hold buttons.)
    star.setAttribute('aria-label', `Favourite: ${name}`);
    const tile = el(
      'button',
      { type: 'button', class: `char-tile${look === yours ? ' on' : ''}${lock ? ' locked' : ''}`, title: lock ? `${name}: ${lock.how}` : name, tabIndex: -1 },
      // (A painted one has their own square of the painting; locked, everyone is a dark shape, cut from the portrait.)
      el('i', { class: `c-pic${CHARACTER_ART[look] && !lock ? ' art' : ''}` }, img),
      el('b', { class: 'c-name', textContent: short }),
      ...(look === yours ? [el('em', { class: 'chosen-badge', textContent: 'Chosen' })] : []),
      ...(lock ? [lockBadge(lock.how)] : []),
      star,
    );
    tile.dataset.look = look;
    // (Read out: who it is and what is known of them, not the star's words.)
    tile.setAttribute('aria-label', [name.includes(short) ? name : `${short}, ${name}`, look === yours ? 'yours' : '', lock ? `locked: ${lock.how}` : ''].filter(Boolean).join(', '));
    // A click (a tap, Enter, controller A) shows them; nothing happens on hover, so the mouse is free to turn them round.
    // Enter or A again on the one shown, or a double-click, picks them.
    tile.addEventListener('click', (e) => {
      // (An iPhone leaves the focus in the search, and its keyboard over the page.)
      if (document.activeElement === search) search.blur();
      before = tileOf(shown);
      o.press(look, e.detail === 0);
      // (On a phone's page: whole over the slim bar that comes with them.)
      if (room() < box.clientHeight) reveal(t, glideTo);
    });
    // (Both on the same portrait: never on whoever the list has moved under the finger in between.)
    tile.addEventListener('dblclick', () => before === look && o.press(look, true));
    tile.addEventListener('pointerenter', () => soon(tile));
    tile.addEventListener('pointerleave', () => clearTimeout(resting));
    tile.addEventListener('focus', () => {
      reach(tile);
      soon(tile);
    });
    star.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      flip(look);
    });
    for (const ev of ['pointerdown', 'dblclick'] as const) star.addEventListener(ev, (e) => e.stopPropagation());
    const t = { look, name, box: tile, img, star, says: `${name} ${short}`.toLowerCase() };
    tiles.set(look, t);
    return t;
  };

  const sections: Section[] = o.sections.map((s) => {
    const own = s.looks.map(makeTile);
    const unknown = Array.from({ length: s.unknown }, () => {
      const u = el('div', { class: 'char-unknown', role: 'img', title: 'Unknown: joins the crew when the story is complete' }, el('b', { textContent: '?' }), el('span', { textContent: 'Unknown' }));
      u.setAttribute('aria-label', 'Unknown crew member, locked');
      return u;
    });
    const head = el('h4', { class: 'char-sec-head' }, el('span', { textContent: s.label }), el('b', { textContent: String(s.looks.length) }));
    const rows = el('div', { class: 'char-sec-tiles' }, ...own.map((t) => t.box), ...unknown);
    const sec = el('section', { class: 'char-sec', ariaLabel: s.label }, head, rows);
    sec.dataset.section = s.id;
    return { id: s.id, label: s.label, box: sec, head, rows, tiles: own, unknown };
  });
  const empty = el('p', { class: 'char-empty', hidden: true });
  box.append(...sections.map((s) => s.box), empty);
  const listed = (): Tile[] => sections.flatMap((s) => (s.box.hidden ? [] : s.tiles.filter((t) => !t.box.hidden)));

  // ---------------------------------------------------------------- the star

  const starShown = el('button', { type: 'button', class: 'c-fav', id: 'char-fav-shown' }, sign('star'), el('span'));
  starShown.addEventListener('click', () => flip(tileOf(shown)));
  /** Every sign of a favourite as it is now: on its tile, and under the list for the one shown. */
  const light = (t: Tile) => {
    const on = favs.has(t.look);
    lightStar(t.star, on);
    t.star.title = on ? 'A favourite (press to drop)' : 'Keep as a favourite';
    if (t.look !== tileOf(shown)) return;
    lightStar(starShown, on);
    starShown.lastElementChild!.textContent = on ? 'Favourite' : 'Set favourite';
    starShown.title = on ? `${t.name}: a favourite (press to drop)` : `Keep ${t.name} as a favourite`;
  };
  const flip = (look: string) => {
    const t = tiles.get(look);
    if (!t) return;
    // (By what the page shows, not by what is stored: with no storage a star still goes again.)
    const on = !favs.delete(look);
    if (on) favs.add(look);
    keepFavourite(look, on);
    light(t);
    if (o.kept.favsOnly) filter();
  };

  // ---------------------------------------------------------------- search, Favourites only, how many

  const search = el('input', { type: 'search', class: 'd-search', id: 'char-search', placeholder: 'Search characters', maxLength: 30, autocomplete: 'off', enterKeyHint: 'search', value: o.kept.query, hidden: !o.kept.query });
  search.setAttribute('aria-label', 'Search characters');
  const openSearch = (open: boolean) => {
    search.hidden = !open;
    find.setAttribute('aria-expanded', String(open));
    if (open) search.focus({ preventScroll: true });
    else o.finding(false);
  };
  const find = signButton('search', 'Search characters', () => openSearch(search.hidden || !!search.value), 'char-find');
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
  }, 'char-favs-only');
  const count = el('span', { class: 'c-count', id: 'char-count', role: 'status' });
  search.addEventListener('input', () => {
    o.kept.query = search.value;
    fromTop();
  });
  /** Whoever doesn't match hides, and so does a section left empty. */
  const filter = () => {
    const q = o.kept.query.trim().toLowerCase();
    const some = !!q || o.kept.favsOnly;
    let n = 0;
    for (const s of sections) {
      let here = 0;
      for (const t of s.tiles) {
        t.box.hidden = (!!q && !t.says.includes(q)) || (o.kept.favsOnly && !favs.has(t.look));
        if (!t.box.hidden) here++;
      }
      for (const u of s.unknown) u.hidden = some;
      s.box.hidden = some && !here;
      n += here;
    }
    find.classList.toggle('on', !!q);
    lightStar(favsOnly, o.kept.favsOnly);
    count.textContent = `${n} shown`;
    empty.hidden = n > 0;
    empty.textContent = o.kept.favsOnly && !favs.size ? 'No favourites yet: the star on a portrait keeps one here.' : `No characters match${q ? ` "${o.kept.query.trim()}"` : ''}${o.kept.favsOnly ? ' among your favourites' : ''}.`;
    reach();
    say();
    requestAnimationFrame(keep);
  };
  const fromTop = () => {
    stop();
    box.scrollTop = put = 0;
    at = undefined;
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
  const eras = el('button', { type: 'button', class: 'c-eras', id: 'char-eras', title: `The list of sections (${keyFor('menuPrev')} and ${keyFor('menuNext')}, controller LB and RB, go from one to the next)` });
  eras.setAttribute('aria-haspopup', 'dialog');
  eras.addEventListener('click', () => openSections());
  /** The section at the top of what is in view (the last one, once the list is at its end). */
  const inView = (): Section | undefined => {
    const all = sections.filter((s) => !s.box.hidden);
    if (box.scrollTop > 0 && box.scrollTop + box.clientHeight >= box.scrollHeight - 2) return all.at(-1);
    return all.filter((s) => s.box.offsetTop <= box.scrollTop + 24).at(-1) ?? all[0];
  };
  const say = () => {
    if (!gliding && Math.abs(box.scrollTop - put) > 2) at = inView();
    const label = at?.label ?? 'All eras';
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
    const t0 = performance.now();
    const step = (now: number) => {
      const k = Math.min(1, (now - t0) / GLIDE_MS);
      box.scrollTop = from + d * (1 - (1 - k) ** 3);
      if (k < 1) glide = requestAnimationFrame(step);
      else gliding = false;
    };
    glide = requestAnimationFrame(step);
  };
  /** To a section (undefined: the list's top), the focus on its first portrait. */
  const jump = (s: Section | undefined) => {
    at = s;
    glideTo(s ? Math.min(s.box.offsetTop, box.scrollHeight - box.clientHeight) : 0);
    say();
    (s ? s.tiles.find((t) => !t.box.hidden) : listed()[0])?.box.focus({ preventScroll: true });
  };
  const step = (dir: 1 | -1) => {
    const all = sections.filter((s) => !s.box.hidden);
    if (all.length) jump(all[(Math.max(0, all.indexOf(at ?? inView()!)) + dir + all.length) % all.length]);
  };

  let sheet: HTMLDialogElement | null = null;
  const openSections = () => {
    // (By whether it is open now, as the map's sheet goes: mapSheet.ts.)
    if (sheet?.open) return;
    sheet?.remove();
    const chip = (label: string, n: number, s: Section | undefined) => {
      const b = el('button', { type: 'button', class: `d-chip${s === at ? ' on' : ''}`, id: `char-section-${s?.id ?? 'all'}`, title: `${label}: ${n} character${n === 1 ? '' : 's'}` }, label, el('small', { textContent: String(n) }));
      if (s) b.dataset.section = s.id;
      if (s === at) b.setAttribute('aria-current', 'true');
      b.disabled = !!s?.box.hidden;
      b.addEventListener('click', () => {
        own.close();
        jump(s);
      });
      return b;
    };
    const chips = el('div', { class: 'd-chips many', role: 'group', ariaLabel: 'Sections' }, chip('All eras', listed().length, undefined), ...sections.map((s) => chip(s.label, s.tiles.filter((t) => !t.box.hidden).length, s)));
    const keys = note(`${keyFor('menuPrev')} and ${keyFor('menuNext')}, on a controller LB and RB, go from one to the next.`);
    keys.classList.add('c-keys');
    const own: HTMLDialogElement = openWindow({ id: 'char-sections', cls: 'd-filters-window', label: 'All eras', host: o.host(), closed: () => sheet === own && (sheet = null) }, el('h3', { class: 'd-name', textContent: 'All eras' }), el('div', { class: 'd-scroll' }, chips, keys));
    sheet = own;
    chips.querySelector<HTMLElement>('.on')?.focus({ preventScroll: true });
  };

  // ---------------------------------------------------------------- the focus

  /** The Tab key stops once in the whole list: at the portrait last in focus, else the one shown, else the first. */
  const reach = (to?: HTMLElement) => {
    const all = listed();
    const now = to ?? all.find((t) => t.box.tabIndex === 0)?.box ?? tiles.get(tileOf(shown))?.box;
    const stop = all.find((t) => t.box === now) ?? all[0];
    for (const t of tiles.values()) if (t !== stop && t.box.tabIndex === 0) t.box.tabIndex = -1;
    if (stop) stop.box.tabIndex = 0;
  };
  /** How far down the list shows. (On a phone's page it runs on under the window's edge and the slim bar, whose place the page keeps free: its `scroll-padding`, collection.css.) */
  const room = () => Math.min(box.clientHeight, innerHeight - (parseFloat(getComputedStyle(o.host()).scrollPaddingBottom) || 0) - box.getBoundingClientRect().top);
  /** The list as far as it takes to have a portrait whole (up to a section's first row: with its heading), at once or as told. */
  const reveal = (t: Tile, go = (top: number): unknown => (box.scrollTop = top)) => {
    const top = t.box.offsetTop;
    const bottom = top + t.box.offsetHeight;
    const s = sections.find((x) => x.tiles.includes(t))!;
    if (top - EDGE + 1 < box.scrollTop) go(top - EDGE - (top <= s.rows.offsetTop + 1 ? s.head.offsetHeight : 0));
    else if (bottom + EDGE - 1 > box.scrollTop + room()) go(Math.min(top - EDGE, bottom + EDGE - room()));
  };
  const focus = (t: Tile) => {
    t.box.focus({ preventScroll: true });
    reveal(t);
  };
  const inside = (t: Tile) => t.box.offsetTop >= box.scrollTop - 2 && t.box.offsetTop + t.box.offsetHeight <= box.scrollTop + box.clientHeight + 2;
  /** The one shown, if they are in view, else the first who is. */
  const inSight = (): Tile | undefined => {
    const on = tiles.get(tileOf(shown));
    return on && !on.box.hidden && inside(on) ? on : listed().find(inside);
  };
  /**
   * Left and right: the one before or after, on across the end of a row or a section. Up and down: the nearest one in the row over or
   * under it, in this section or the next.
   */
  const move = (dx: number, dy: number): boolean => {
    const all = listed();
    const from = all.findIndex((t) => t.box === document.activeElement);
    if (from < 0) {
      const first = inSight() ?? all.find((t) => t.look === tileOf(shown)) ?? all[0];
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

  // A window of another size (a turned phone) has other rows: that portrait stays where it was in the list.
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
    if (stay) {
      stop();
      box.scrollTop = stay.t.box.offsetTop - stay.down;
      reveal(stay.t);
      put = box.scrollTop;
    }
    keep();
  });
  sizes.observe(box);

  let resting: ReturnType<typeof setTimeout> | undefined;
  const soon = (tile: HTMLElement) => {
    clearTimeout(resting);
    resting = setTimeout(() => {
      if (!tile.isConnected) return;
      const near = [tile.previousElementSibling, tile.nextElementSibling].flatMap((t) => (t instanceof HTMLElement && t.dataset.look && !t.hidden ? [t.dataset.look] : []));
      o.soon(tile.dataset.look!, near);
    }, REST_MS);
  };

  // ---------------------------------------------------------------- the pictures

  const picture = async (t: Tile): Promise<void> => {
    const pic = t.img.parentElement!;
    const art = pic.classList.contains('art') ? CHARACTER_ART[t.look] : undefined;
    t.img.src = art ? artUrl(art.tile) : await o.portraits.get(t.look);
    await t.img.decode().catch(async () => {
      if (!art) return;
      // (The painting's square didn't come: their portrait.)
      pic.classList.remove('art');
      t.img.src = await o.portraits.get(t.look);
    });
  };
  /**
   * First those in view, together (not face by face); then, after the painting (which would come behind all of them, 180 pictures to fetch and
   * make ready), everyone else's; at last the ones there is no file of, drawn here one after the other: drawing one holds the page up (it
   * reads the picture back from the graphics card).
   */
  const pictures = async () => {
    const all = listed().concat([...tiles.values()].filter((t) => t.box.hidden || t.box.closest('[hidden]')));
    const drawn = all.filter((t) => !SHIPPED_PORTRAITS[t.look] && !t.img.parentElement!.classList.contains('art'));
    const near = (t: Tile) => t.box.offsetTop + t.box.offsetHeight > box.scrollTop && t.box.offsetTop < box.scrollTop + box.clientHeight;
    const files = all.filter((t) => !drawn.includes(t));
    const first = files.filter((t) => !t.box.hidden && near(t));
    await Promise.all(first.map((t) => picture(t).catch(() => undefined)));
    box.removeAttribute('aria-busy');
    await Promise.race([o.painted(), new Promise((r) => setTimeout(r, PAINTING_MS))]);
    await Promise.all(files.filter((t) => !first.includes(t)).map((t) => picture(t).catch(() => undefined)));
    for (const t of drawn) if (!gone) await picture(t).catch(() => undefined);
  };
  box.setAttribute('aria-busy', 'true');
  for (const t of tiles.values()) light(t);
  filter();
  requestAnimationFrame(() => {
    if (gone) return;
    // On your character's section (or the one's shown), unless they stand in the first view: its portraits from the top of the list on; in
    // a section longer than the list, so far down that they are in it.
    const t = tiles.get(tileOf(shown));
    const s = t && !t.box.hidden ? sections.find((x) => x.tiles.includes(t)) : undefined;
    if (t && s && t.box.offsetTop + t.box.offsetHeight > room()) {
      box.scrollTop = s.rows.offsetTop - EDGE;
      reveal(t);
    }
    put = box.scrollTop;
    void pictures();
  });

  return {
    box,
    find: [search, el('span', { class: 'd-find' }, find, favsOnly), count],
    foot: el('div', { class: 'c-foot' }, eras, starShown),
    show(look) {
      shown = look;
      const on = tileOf(look);
      for (const t of tiles.values()) {
        t.box.classList.toggle('previewing', t.look === on);
        t.box.setAttribute('aria-pressed', String(t.look === on));
      }
      const t = tiles.get(on);
      starShown.hidden = !t;
      if (!t) return;
      light(t);
      if (!box.contains(document.activeElement)) reach(t.box);
      requestAnimationFrame(keep);
    },
    move,
    atRowEnd() {
      const all = listed();
      const i = all.findIndex((t) => t.box === document.activeElement);
      return i >= 0 && all[i + 1]?.box.offsetTop !== all[i]!.box.offsetTop;
    },
    step,
    openSections,
    star: () => flip([...tiles.values()].find((t) => t.box === document.activeElement)?.look ?? tileOf(shown)),
    leave() {
      gone = true;
      clearTimeout(resting);
      stop();
      sizes.disconnect();
    },
  };
}
