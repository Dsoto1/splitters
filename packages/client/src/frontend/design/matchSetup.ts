import { getLook } from '@tiletrigger/shared';
import type { ArcadeMap, FootParts, SetupParts, SetupTab } from '../frontEnd.ts';
import { mapThumbs, orShot, pictureSource } from '../mapThumbs.ts';
import { el } from '../setupControls.ts';
import { backdrop } from './backdrop.ts';
import { modeName } from './modeFamilies.ts';
import { mapSheet, type AboutMap } from './mapSheet.ts';
import { footer, header, lightStar, lowBar, note, sign, signButton, tabBar, title, type HeaderOptions } from './parts.ts';
import { modeSign } from './modeSigns.ts';
import './matchSetup.css';
import { MAP_SHORT, shortName } from './shortNames.ts';
import { setupTabs, setupWhere, startButton, starts, UPRIGHT, type Besides, type TabsState } from './setupTabs.ts';

/**
 * Match Setup as the owner's picture of St. Jasper's draws it (1 January 2027; docs/design/MENU_REDESIGN.md): the map picked
 * fills the page; at the left Start match, the mode and five rows; at the lower right the map's name and the maps beside it in
 * the list. Two parts open over it, one at a time: the setup's four tabs (setupTabs.ts: a row opens the one it is about), and
 * Find map, the whole list with its search, lists and filter. Layout only: what a setting is called, does and why it can't be
 * used comes from the front end (frontEnd.ts setupParts, footParts), which also fills the list of maps; the pause menu's Host
 * tab draws the same parts its own way.
 */

/** Where the search's field has room for one word (a finger's fields take more of the line). */
const BRIEF = '(max-width: 1023.98px), (max-width: 1499.98px) and (pointer: coarse)';

export interface MatchSetupOptions extends HeaderOptions {
  character: { look: string; name: string; open(): void };
  /** What sort of map it is, in a word or two (over its name). */
  sort(map: ArcadeMap): string;
  /** The mode before or after the one picked, among the map's. */
  stepMode(dir: 1 | -1): void;
  tabs: readonly { id: SetupTab; label: string; pane: string }[];
  /** The tab that is open, and opening another. */
  tab(): SetupTab;
  openTab(tab: SetupTab): void;
  /** Draw the setup again as it stands. */
  redraw(): void;
  /** Ends as this screen goes: what the page puts on the window listens for as long as that. */
  gone: AbortSignal;
  /** How far the open tab is scrolled: kept by the front end, over redraws and visits. */
  scroll: { at(): number; to(y: number): void };
  /** Which of the Rules tab's folds are open. */
  folds: TabsState['folds'];
  /** The player's lists that stand over the maps, and listing one (mapFilter.ts has the others). */
  lists: { all: readonly { id: string; label: string; tip: string }[]; pick(id: string): void };
  /** What the maps are searched for (kept for the visit). */
  query: string;
  /** Whether a map (its key) is a favourite, and changing that: on its card and on the big picture. */
  favourite: { on(key: string): boolean; flip(key: string): void };
}

export interface MatchSetupView {
  root: HTMLElement;
  /**
   * The maps to pick from: the front end lists and filters them. `searchable`: whether a search finds anything in what is listed;
   * `lists`: which of the lists over them is the one listed (null: none), and how many maps each would list.
   */
  list: { search: HTMLInputElement; filter: HTMLButtonElement; count: HTMLElement; cards: HTMLElement; searchable(on: boolean): void; lists(now: string | null, maps: Readonly<Record<string, number>>): void };
  /** The setup's panel. */
  panel: HTMLElement;
  /** The maps beside the one picked, in the list's order: a small picture each; a press picks it. Where none are listed: nothing. */
  near(maps: readonly NearMap[]): void;
  /** Open one of the two parts that stand over the page, or none. */
  open(part: 'setup' | 'maps' | null): void;
  opened(): 'setup' | 'maps' | null;
  /** Shut what stands over the page (or show the page again over its picture): whether there was any. */
  shut(): boolean;
  /** The map before or after the one picked. */
  stepMap(dir: 1 | -1): void;
  /** A map picked that is still on its way: its picture, name and creator at once, nothing left of the one before. */
  loading(map: ArcadeMap, shipped: boolean): void;
  /** A map's stars, on its card and on the big picture. */
  star(key: string, on: boolean): void;
  /** The setup as it stands; `besides`: what stands in it that isn't a setting. */
  draw(p: SetupParts, shipped: boolean, foot: FootParts, besides: Besides & { about: AboutMap }): void;
}

/** Whose map it is, in a line: the author as the map's file has it, or nothing where the file names nobody. */
export const creatorLine = (author: string | undefined): string => (author?.trim() ? `Map by ${author.trim()}` : '');

/** A map in the line under the big picture. */
export interface NearMap {
  key: string;
  name: string;
  on: boolean;
  /** Its small picture, or (a map without one) its plan and how to draw that. */
  picture: string | { plan: HTMLElement; draw(): void };
  /** It can't be hosted: how it opens. */
  lock: string | null;
  pick(): void;
}

/** Which tab each row opens, and where in it. */
const ROWS = [
  ['size', 'Team size', 'people', 'match', '.s-size'],
  ['match', 'Match options', 'sliders', 'match', null],
  ['bots', 'Bots & AI', 'robot', 'bots', null],
  ['rules', 'Rules', 'shield', 'rules', null],
  ['presets', 'Presets', 'layers', 'presets', null],
] as const;
type RowId = (typeof ROWS)[number][0];

export function matchSetup(o: MatchSetupOptions): MatchSetupView {
  // ---- the map picked: its picture, name, who plays there, the size, whose map it is
  const name = el('h3', { id: 'setup-map-name' });
  const facts = el('p', { class: 'd-facts', id: 'setup-facts' });
  const size = el('b', { class: 'd-size', id: 'setup-size' });
  const by = el('p', { class: 'd-by', id: 'setup-map-by' });
  // At its upper right: how it fits this setup, when not well; a star; what there is to know about it, in a sheet over the picture.
  const fit = el('button', { type: 'button', class: 'd-warn', id: 'setup-fit', hidden: true, title: 'How this setup fits the map and this device, and what helps' });
  fit.addEventListener('click', () => sheet.open('fit'));
  const star = signButton('star', 'Favourite', () => o.favourite.flip(at), 'setup-fav');
  const about = signButton('info', 'About this map', () => sheet.open(), 'setup-about');
  about.setAttribute('aria-haspopup', 'dialog');
  const tag = el('span', { class: 'd-tag' });
  const find = el('button', { type: 'button', class: 'd-findmap', id: 'setup-find', title: 'Every map: search, your lists, filters (F)' }, sign('search'), el('span', { textContent: 'Find map' }));
  find.setAttribute('aria-label', 'Find map');
  const wide = signButton('expand', 'Only the picture', () => bare(!root.classList.contains('d-bare')), 'setup-expand');
  const shot = el('div', { class: 'd-back-shot', ariaHidden: 'true' });
  const line = el('div', { class: 'd-near', id: 'setup-near', role: 'group' });
  line.setAttribute('aria-label', 'Maps beside it in the list');
  const along = (dir: 1 | -1) => line.scrollBy({ left: dir * line.clientWidth, behavior: still() ? 'auto' : 'smooth' });
  const [before, after] = [signButton('prev', 'Maps before these', () => along(-1), 'setup-near-prev'), signButton('next', 'Maps after these', () => along(1), 'setup-near-next')];
  const map = el('section', { class: 'd-spot', id: 'setup-map' },
    el('div', { class: 'd-caption' }, tag, el('div', { class: 'd-named' }, name, star), el('p', { class: 'd-known-of' }, facts, by), el('div', { class: 'd-marks' }, fit, about, find, wide)),
    el('div', { class: 'd-nearby' }, before, line, after));
  map.setAttribute('aria-label', 'Selected map');
  const sheet = mapSheet(() => root, map, o.gone);
  const back = backdrop(shot, () => !!narrow?.matches, o.gone);
  /** The key of the map shown. */
  let at = '';
  /** Nothing is known of the setup on it yet. */
  const unknown = () => {
    facts.replaceChildren();
    size.textContent = '';
    fit.hidden = about.hidden = true;
  };
  /** Its picture, name and creator; what is known of the setup on it is cleared when it is another map than before. */
  const showMap = (m: ArcadeMap, shipped: boolean) => {
    const meta = m.map?.metadata ?? m.metadata;
    // (A map from the hub says so, and is by whoever listed it there, whatever its file says.)
    const community = !!m.contentHash;
    const line = creatorLine(community ? m.metadata.author : meta.author);
    by.textContent = by.title = line;
    by.hidden = !line;
    name.textContent = name.title = meta.name;
    // (A long name is set smaller, as far as it needs: matchSetup.css.)
    name.style.setProperty('--len', String(Math.max(1, meta.name.length)));
    const was = at;
    if (was !== m.key) state.card.team = null;
    tag.textContent = community ? 'Community map' : o.sort(m);
    at = m.key;
    lightStar(star, o.favourite.on(at));
    star.setAttribute('aria-label', `Favourite: ${meta.name}`);
    if (was !== m.key) unknown();
    // (Without a picture, or where it doesn't come: its plan.)
    back.show(m, shipped, () => {
      if (at !== m.key) return;
      const t = mapThumbs(m, false);
      t.plan.classList.add('d-shot');
      shot.prepend(t.plan);
      requestAnimationFrame(t.draw);
    });
  };

  // ---- the maps to pick from: on the heading's line the player's lists, the search and the filter; how many are listed
  const search = el('input', { type: 'search', class: 'd-search', id: 'map-search', maxLength: 40, autocomplete: 'off', value: o.query });
  search.setAttribute('aria-label', 'Search maps');
  const seek = el('label', { class: 'd-seek' }, sign('search'), search);
  const listed = el('div', { class: 'd-lists', id: 'map-lists', role: 'group' }, ...o.lists.all.map((l) => {
    const b = el('button', { type: 'button', class: 'd-chip', id: `map-list-${l.id}`, title: l.tip }, ...(l.id === 'favs' ? [sign('star')] : []), l.label, el('small', {}));
    b.dataset.list = l.id;
    b.addEventListener('click', () => o.lists.pick(l.id));
    return b;
  }));
  listed.setAttribute('aria-label', 'Your lists');
  const lists = (now: string | null, maps: Readonly<Record<string, number>>) => {
    for (const [i, l] of o.lists.all.entries()) {
      const b = listed.children[i]!;
      const n = maps[l.id] ?? 0;
      b.classList.toggle('on', l.id === now);
      b.setAttribute('aria-pressed', String(l.id === now));
      b.setAttribute('aria-label', `${l.label}: ${n} map${n === 1 ? '' : 's'}`);
      b.lastElementChild!.textContent = String(n);
    }
  };
  const filter = signButton('filter', 'Filter maps', () => undefined, 'map-filter');
  filter.setAttribute('aria-haspopup', 'dialog');
  const count = el('small', { id: 'map-count', role: 'status' });
  const cards = el('div', { class: 'd-grid map-cards', id: 'map-cards' });
  const maps = el(
    'section',
    { class: 'd-part d-left', id: 'map-browse', hidden: true },
    el('div', { class: 'd-overhead' }, el('h3', { class: 'd-name', textContent: 'Find map' }), signButton('close', 'Close', () => shut(), 'map-browse-close')),
    el('div', { class: 'd-sec s-maps map-bar', id: 'map-bar' }, el('div', { class: 'd-finds' }, listed, seek), el('span', { class: 'd-find' }, filter), count),
    cards,
  );
  maps.setAttribute('aria-label', 'Maps');

  // ---- the setup: four tabs, the middle that scrolls, the foot that stays
  const body = el('div', { class: 'd-body setup-body' });
  /** Where there is more than shows: a shade over the foot, and a fade at an end of the modes' line (a phone on its side: menuDesign.css). */
  const more = () => {
    body.classList.toggle('more', body.scrollHeight - body.clientHeight - body.scrollTop > 2);
    const line = body.querySelector('.d-plays');
    line?.classList.toggle('before', line.scrollLeft > 4);
    line?.classList.toggle('after', line.scrollWidth - line.clientWidth - line.scrollLeft > 4);
  };
  // (Scrolled still as it goes from the page for a map that loads, it would say 0 there. `capture`: the modes' line scrolls in it.)
  body.addEventListener('scroll', () => void (body.isConnected && (o.scroll.to(body.scrollTop), more())), { passive: true, capture: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(more).observe(body);
  const panel = el('section', { class: 'd-part d-panel', id: 'match-setup', hidden: true });
  panel.setAttribute('aria-label', 'Match setup');
  const tabs = (changed: number) =>
    el('div', { class: 'd-overhead' }, tabBar(o.tabs.map((t) => ({ ...t, on: t.id === o.tab(), changed: t.id === 'rules' ? changed : 0, open: () => tab(t.id) })), { id: 'setup-tabs', label: 'Match setup' }), signButton('close', 'Close', () => shut(), 'match-setup-close'));
  /** A tab, in sight. */
  const tab = (id: SetupTab) => {
    open('setup');
    o.openTab(id);
  };
  // ---- at the left: Start match, the mode, the five rows, where it runs
  const startAt = el('div', { class: 'd-startat' });
  const modeAt = el('div', { class: 'd-modeline' });
  const values = Object.fromEntries(ROWS.map(([id]) => [id, id === 'size' ? size : el('b', { id: `setup-row-${id}-now` })])) as Record<RowId, HTMLElement>;
  const rows = el('div', { class: 'd-rows', id: 'setup-rows' }, ...ROWS.map(([id, label, mark, to, part]) => {
    const b = el('button', { type: 'button', class: 'd-rowto', id: `setup-row-${id}` }, sign(mark), el('span', { textContent: label }), values[id], sign('next'));
    b.setAttribute('aria-haspopup', 'true');
    b.addEventListener('click', () => {
      from = b.id;
      tab(to);
      if (part) requestAnimationFrame(() => body.querySelector(part)?.scrollIntoView({ block: 'start' }));
      document.getElementById(`setup-tab-${to}`)?.focus({ preventScroll: true });
    });
    return b;
  }));
  const whereAt = el('div', { class: 'd-whereat' });
  // (On a phone held upright the rows are far down the page: a slim bar has Start match once more while it is out of view.)
  const bar = lowBar('setup-bar');
  const place = el('span', { id: 'setup-place' });
  const state: TabsState = { card: { team: null }, naming: false, folds: o.folds };

  const wear = el('button', { type: 'button', class: 'd-wear', id: 'setup-character', title: `Character: ${o.character.name}. Pick another` }, el('span', { textContent: 'Character' }), el('b', { textContent: shortName(o.character.look, o.character.name, !!getLook(o.character.look).variantOf) }));
  wear.setAttribute('aria-label', `Character: ${o.character.name}. Pick another`);
  wear.addEventListener('click', () => o.character.open());
  const foot = footer(place, [['← →', '', 'Map'], ['Q E', 'LB RB', 'Mode'], ['F', 'X', 'Find map'], ['ESC', 'B', 'Home']], 'globe');
  // (A controller's d-pad goes over the page: it has Find map, and the line itself.)
  foot.querySelector('.d-keys')!.firstElementChild!.classList.add('d-keyed');
  foot.querySelector('.d-place')!.after(wear);
  const called = title('Match ');
  called.append(el('em', { textContent: 'setup' }));
  const root: HTMLElement = el(
    'div',
    { class: 'screen play tt-design d-campus' },
    shot,
    el('div', { class: 'd-page' }, header(o), el('main', { class: 'd-front d-inner' }, el('section', { class: 'd-side' }, called, startAt, modeAt, rows, whereAt), map, maps, panel), foot),
    bar.el,
  );
  root.querySelector('.d-side')!.setAttribute('aria-label', 'This match');

  // ---- the two parts over the page, and the picture by itself
  let now: 'setup' | 'maps' | null = null;
  /** What opened the one that stands: it has the focus back. */
  let from = '';
  const open = (part: 'setup' | 'maps' | null) => {
    if (part === now) return;
    bare(false);
    now = part;
    panel.hidden = part !== 'setup';
    maps.hidden = part !== 'maps';
    root.classList.toggle('d-opened', !!part);
    root.dataset.over = part ?? '';
    if (part === 'maps') cards.querySelector('.map-card.on')?.scrollIntoView({ block: 'nearest' });
    if (part === 'setup') requestAnimationFrame(more);
  };
  const bare = (on: boolean) => {
    root.classList.toggle('d-bare', on);
    wide.setAttribute('aria-pressed', String(on));
  };
  const shut = (): boolean => {
    if (root.classList.contains('d-bare')) return bare(false), wide.focus({ preventScroll: true }), true;
    if (!now) return false;
    const to = now === 'maps' ? 'setup-find' : from || 'setup-row-match';
    open(null);
    document.getElementById(to)?.focus({ preventScroll: true });
    return true;
  };
  find.addEventListener('click', () => {
    open('maps');
    (cards.querySelector<HTMLElement>('.map-card.on') ?? filter).focus({ preventScroll: true });
  });
  // (A press on the picture beside them shuts them.)
  root.querySelector('.d-front')!.addEventListener('click', (e) => e.target === e.currentTarget && shut());

  // ---- the line of maps: their pictures as they come near it
  let listedNear: readonly NearMap[] = [];
  const drawn = new WeakMap<Element, () => void>();
  const seen = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver((all) => {
    for (const e of all) {
      if (!e.isIntersecting) continue;
      seen!.unobserve(e.target);
      drawn.get(e.target)?.();
    }
  }, { root: line, rootMargin: '0px 60%' });
  o.gone.addEventListener('abort', () => seen?.disconnect());
  const ends = () => {
    before.disabled = line.scrollLeft < 4;
    after.disabled = line.scrollWidth - line.clientWidth - line.scrollLeft < 4;
  };
  line.addEventListener('scroll', ends, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(ends).observe(line);
  /** The map picked, in sight in its line (the page stays where it is). */
  const inSight = (smooth: boolean) => {
    const on = line.querySelector<HTMLElement>('.on');
    if (!on) return;
    const [l, t] = [line.getBoundingClientRect(), on.getBoundingClientRect()];
    if (t.left >= l.left - 2 && t.right <= l.right + 2) return;
    line.scrollTo({ left: line.scrollLeft + t.left - l.left - (t.left > l.left ? l.width - t.width : 0), behavior: smooth && !still() ? 'smooth' : 'auto' });
  };
  const near = (list: readonly NearMap[]) => {
    const same = list.length === listedNear.length && list.every((m, i) => m.key === listedNear[i]!.key);
    const first = !listedNear.length;
    listedNear = list;
    if (!same) {
      seen?.disconnect();
      line.replaceChildren(...list.map((m, i) => {
        const b = el('button', { type: 'button', class: `d-card d-nearmap${m.lock ? ' locked' : ''}`, title: m.lock ? `${m.name}: ${m.lock}` : m.name }, el('b', {}, ...(MAP_SHORT[m.key] ? [el('span', { class: 'd-short', textContent: MAP_SHORT[m.key]! })] : []), el('span', { textContent: m.name })), el('i', {}), ...(m.lock ? [el('span', { class: 'd-signs' }, el('span', { class: 'd-lock' }, sign('lock')))] : []));
        b.dataset.near = m.key;
        b.setAttribute('aria-label', m.lock ? `${m.name}, locked: ${m.lock}` : m.name);
        b.addEventListener('click', () => listedNear[i]?.pick());
        drawn.set(b, () => {
          if (typeof m.picture === 'string') {
            const img = el('img', { alt: '', decoding: 'async', src: m.picture });
            orShot(img, () => img.remove());
            return b.prepend(img);
          }
          m.picture.plan.classList.add('d-plan');
          b.prepend(m.picture.plan);
          m.picture.draw();
        });
        seen?.observe(b);
        return b;
      }));
      line.scrollLeft = 0;
    }
    for (const [i, m] of list.entries()) {
      line.children[i]!.classList.toggle('on', m.on);
      line.children[i]!.setAttribute('aria-pressed', String(m.on));
    }
    map.classList.toggle('d-alone', list.length < 2);
    requestAnimationFrame(() => (inSight(!first && same), ends()));
  };
  const stepMap = (dir: 1 | -1) => {
    const open = listedNear.filter((m) => !m.lock || m.on);
    const i = open.findIndex((m) => m.on);
    const to = open[i < 0 ? 0 : (i + dir + open.length) % open.length];
    if (to && !to.on) to.pick();
  };

  // (A phone turned, a window made as narrow as one: what stands in the first tab and what stands under it change places.)
  const narrow = typeof matchMedia === 'function' ? matchMedia(UPRIGHT) : null;
  narrow?.addEventListener('change', () => o.redraw(), { signal: o.gone });
  const brief = typeof matchMedia === 'function' ? matchMedia(BRIEF) : null;
  const hint = () => (search.placeholder = brief?.matches ? 'Search' : 'Search maps');
  hint();
  brief?.addEventListener('change', hint, { signal: o.gone });

  return {
    root,
    near,
    open,
    opened: () => now,
    shut,
    stepMap,
    // (What was searched for stays, for when maps are listed again.)
    list: { search, filter, count, cards, searchable: (on) => void (seek.hidden = !on), lists },
    panel,
    star(key, on) {
      if (key === at) lightStar(star, on);
      lightStar(cards.querySelector(`[data-map="${CSS.escape(key)}"] .card-fav`), on);
    },
    loading(m, shipped) {
      showMap(m, shipped);
      unknown();
      // (Start match stays where it is, and waits for the map when it is pressed. What was said about the last map goes.)
      root.querySelector('#arcade-refused')?.remove();
      for (const start of root.querySelectorAll('.d-start')) {
        start.classList.remove('off');
        start.removeAttribute('aria-disabled');
        start.removeAttribute('aria-describedby');
        start.querySelector('.d-on')?.replaceChildren(m.metadata.name);
        // (Its second line keeps its place, empty.)
        start.querySelector('.d-sum')?.replaceChildren('\u00a0');
      }
      for (const v of Object.values(values)) v.textContent = '';
      // One line stands in the open tab's place; the setup's own comes back where it was scrolled.
      panel.classList.add('d-wait');
      panel.replaceChildren(tabs(0), el('div', { class: 'd-body' }, note(`Loading ${m.metadata.name}…`)));
    },
    draw(p, shipped, f, besides) {
      showMap(p.current, shipped);
      const what = starts(p, f.watch.on);
      const mode = modeName(p.s.mode);
      facts.textContent = [...(p.suits ? [`Best with ${p.suits}`] : []), `${p.most} max`].join(' · ');
      size.textContent = what.size;
      values.match.textContent = p.ends.join(' · ');
      values.bots.textContent = what.skill ?? 'No bots';
      values.rules.textContent = p.changed.length ? `${p.changed.length} changed` : '';
      values.presets.textContent = p.saved.items.find((x) => x.on)?.label ?? '';
      place.textContent = `${f.online ? 'Online' : 'Playing locally'} · ${mode}`;
      fit.hidden = p.fit.level === 'fits';
      fit.textContent = p.fit.label;
      fit.dataset.level = p.fit.level;
      about.hidden = false;
      sheet.refresh(p, besides.about);

      const parts = setupTabs(p, besides, state);
      const along = body.querySelector('.d-plays')?.scrollLeft ?? 0;
      body.replaceChildren(
        ...o.tabs.map((t) => {
          const pane = el('div', { class: `setup-pane pane-${t.id}`, id: t.pane, role: 'tabpanel', hidden: t.id !== o.tab() }, ...parts.panes[t.id]);
          pane.setAttribute('aria-labelledby', `setup-tab-${t.id}`);
          return pane;
        }),
      );
      if (parts.more) body.querySelector('.pane-match')!.append(parts.more);
      panel.classList.remove('d-wait');
      panel.replaceChildren(tabs(p.changed.length), body);
      const start = startButton(f, what);
      const { where, say } = setupWhere(f);
      startAt.replaceChildren(start, ...(f.refused && say ? [say] : []));
      whereAt.replaceChildren(where, ...(!f.refused && say ? [say] : []));
      modeAt.replaceChildren(...modeLine(p, besides, o.stepMode));
      bar.show(startButton(f, what, 'setup-peek-start'), start);
      const kept = () => ((body.scrollTop = o.scroll.at()), inLine(body.querySelector('.d-plays'), along), more());
      if (panel.isConnected) kept();
      else requestAnimationFrame(kept);
    },
  };
}

/** The modes are one line that scrolls on a phone on its side: it stays where it was, as far as the mode picked shows (clear of the fades). */
function inLine(row: HTMLElement | null, at: number): void {
  const on = row?.querySelector('.on');
  if (!row || !on) return;
  row.scrollLeft = at;
  const [r, b] = [row.getBoundingClientRect(), on.getBoundingClientRect()];
  if (b.left < r.left + 12) row.scrollLeft += b.left - r.left - 12;
  else if (b.right > r.right - 28) row.scrollLeft += b.right - r.right + 28;
}

const still = (): boolean => document.documentElement.classList.contains('calm') || (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);

/** The mode picked and what wins in it; it opens Change Mode. Beside it the map's mode before and after. */
function modeLine(p: SetupParts, { modes }: Besides, step: (dir: 1 | -1) => void): HTMLElement[] {
  const name = modeName(p.s.mode);
  const called = el('b', { textContent: name });
  called.style.setProperty('--len', String(name.length));
  const change = el('button', { type: 'button', class: 'd-modenow', id: 'change-mode' }, el('i', { class: 'd-crest' }, sign('crest'), modeSign(p.s.mode)), called, el('span', { textContent: p.aim, title: p.aim }));
  change.setAttribute('aria-label', `Game mode: ${name}. All modes`);
  change.setAttribute('aria-haspopup', 'dialog');
  for (const e of ['pointerenter', 'focus'] as const) change.addEventListener(e, modes.near);
  change.addEventListener('click', modes.open);
  return [change, ...(p.modes.length > 1 ? [signButton('prev', 'Mode before', () => step(-1), 'setup-mode-prev'), signButton('next', 'Next mode', () => step(1), 'setup-mode-next')] : [])];
}
