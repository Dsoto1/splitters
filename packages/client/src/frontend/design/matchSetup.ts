import { getLook } from '@tiletrigger/shared';
import type { ArcadeMap, FootParts, SetupParts, SetupTab } from '../frontEnd.ts';
import { mapThumbs, pictureSource, shippedCardPicture } from '../mapThumbs.ts';
import { el } from '../setupControls.ts';
import { modeName } from './modeFamilies.ts';
import { mapSheet, type AboutMap } from './mapSheet.ts';
import { footer, header, kicker, lightStar, lowBar, note, portrait, sign, signButton, tabBar, title, type HeaderOptions } from './parts.ts';
import { shortName } from './shortNames.ts';
import { botsWords, setupFoot, setupTabs, startButton, starts, UPRIGHT, type Besides, type TabsState } from './setupTabs.ts';

/**
 * Match Setup as the owner's pictures draw it (docs/design/MENU_REDESIGN.md): the map picked and the maps to pick from at the
 * left, the setup in four tabs at the right (setupTabs.ts), where the match runs and Start match under it. Layout only: what a
 * setting is called, does and why it can't be used comes from the front end (frontEnd.ts setupParts, footParts), which also
 * fills the list of maps; the pause menu's Host tab draws the same parts its own way.
 */

/** Where the search's field has room for one word (a finger's fields take more of the line). */
const BRIEF = '(max-width: 1023.98px), (max-width: 1499.98px) and (pointer: coarse)';

export interface MatchSetupOptions extends HeaderOptions {
  character: { look: string; name: string; picture: Promise<string>; open(): void };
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
  /** A map picked that is still on its way: its picture, name and creator at once, nothing left of the one before. */
  loading(map: ArcadeMap, shipped: boolean): void;
  /** A map's stars, on its card and on the big picture. */
  star(key: string, on: boolean): void;
  /** The setup as it stands; `besides`: what stands in it that isn't a setting. */
  draw(p: SetupParts, shipped: boolean, foot: FootParts, besides: Besides & { about: AboutMap }): void;
}

/** Whose map it is, in a line: the author as the map's file has it, or nothing where the file names nobody. */
export const creatorLine = (author: string | undefined): string => (author?.trim() ? `Map by ${author.trim()}` : '');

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
  const map = el('div', { class: 'd-map', id: 'setup-map', role: 'group' }, tag, name, facts, size, by, el('div', { class: 'd-marks' }, fit, star, about));
  map.setAttribute('aria-label', 'Selected map');
  const sheet = mapSheet(() => root, map, o.gone);
  /** The key of the map shown, and what its picture was made from. */
  let at = '';
  let shown = '';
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
    if (at !== m.key) {
      state.card.team = null;
      tag.replaceChildren(sign('pin'), community ? 'Community map' : 'Selected map');
    }
    at = m.key;
    lightStar(star, o.favourite.on(at));
    star.setAttribute('aria-label', `Favourite: ${meta.name}`);
    const src = pictureSource(m, shipped);
    if (shown === `${m.key} ${src}`) return;
    shown = `${m.key} ${src}`;
    unknown();
    map.querySelector('.d-shot')?.remove();
    // Until the large picture is in: the card's copy of it, which the list has already.
    map.style.backgroundImage = src && shipped && !meta.thumbnail ? `url("${shippedCardPicture(meta.id)}")` : '';
    const plan = () => {
      const t = mapThumbs(m, false);
      t.plan.classList.add('d-shot');
      map.prepend(t.plan);
      requestAnimationFrame(t.draw);
    };
    if (!src) return plan();
    const img = el('img', { class: 'd-shot', alt: '', decoding: 'sync' });
    img.addEventListener('error', () => img.isConnected && (img.remove(), plan()));
    img.src = src;
    map.prepend(img);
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
    { class: 'd-left', id: 'map-browse' },
    kicker('Custom match'),
    el('div', { class: 'd-titlerow' }, title('Match setup'), character(o.character)),
    map,
    el('div', { class: 'd-sec s-maps map-bar', id: 'map-bar' }, el('h4', { textContent: 'Choose map' }), el('div', { class: 'd-finds' }, listed, seek), el('span', { class: 'd-find' }, filter), count),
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
  const panel = el('section', { class: 'd-panel', id: 'match-setup' });
  panel.setAttribute('aria-label', 'Match setup');
  const tabs = (changed: number) =>
    tabBar(o.tabs.map((t) => ({ ...t, on: t.id === o.tab(), changed: t.id === 'rules' ? changed : 0, open: () => o.openTab(t.id) })), { id: 'setup-tabs', label: 'Match setup' });
  // (A phone held upright: what the first tab has besides the picture, in a panel of its own under the setup.)
  const under = el('section', { class: 'd-panel d-under', id: 'setup-under' });
  under.setAttribute('aria-label', 'More of the match setup');
  // (There Start match is far down the page: a slim bar has it once more while it is out of view.)
  const bar = lowBar('setup-bar');
  const place = el('span', { id: 'setup-place' });
  let foot: HTMLElement | null = null;
  const state: TabsState = { card: { team: null }, naming: false, folds: o.folds };

  const root: HTMLElement = el(
    'div',
    { class: 'screen play tt-design' },
    el('div', { class: 'd-page' }, header(o), el('main', { class: 'd-cols d-inner' }, maps, panel), footer(place, [['TAB', '✛', 'Navigate'], ['ENTER', 'A', 'Choose'], ['ESC', 'B', 'Home']])),
    bar.el,
  );

  // (A phone turned, a window made as narrow as one: what stands in the first tab and what stands under it change places.)
  const narrow = typeof matchMedia === 'function' ? matchMedia(UPRIGHT) : null;
  narrow?.addEventListener('change', () => o.redraw(), { signal: o.gone });
  const brief = typeof matchMedia === 'function' ? matchMedia(BRIEF) : null;
  const hint = () => (search.placeholder = brief?.matches ? 'Search' : 'Search maps');
  hint();
  brief?.addEventListener('change', hint, { signal: o.gone });

  return {
    root,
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
      foot?.querySelector('#arcade-refused')?.remove();
      for (const start of root.querySelectorAll('.d-start')) {
        start.classList.remove('off');
        start.removeAttribute('aria-disabled');
        start.removeAttribute('aria-describedby');
        start.querySelector('.d-on')?.replaceChildren(m.metadata.name);
        // (Its second line keeps its place, empty.)
        start.querySelector('.d-sum')?.replaceChildren('\u00a0');
      }
      // One line stands in the setup's place, in a body of its own: the setup's comes back where it was scrolled. And the
      // place keeps its length: on a phone, where the page scrolls as a whole, the tile just tapped would jump from under
      // the finger. (A map picked while another still loads finds the place as the last setup left it.)
      if (panel.isConnected && !panel.classList.contains('d-wait')) {
        const { height, bottom } = panel.getBoundingClientRect();
        panel.style.setProperty('--d-was', `${height}px`);
        panel.style.setProperty('--d-besides', `${under.isConnected ? under.getBoundingClientRect().bottom - bottom : 0}px`);
      }
      panel.classList.add('d-wait');
      panel.replaceChildren(tabs(0), el('div', { class: 'd-body' }, note(`Loading ${m.metadata.name}…`)), ...(foot ? [foot] : []));
      under.remove();
    },
    draw(p, shipped, f, besides) {
      showMap(p.current, shipped);
      const what = starts(p, f.watch.on);
      const mode = modeName(p.s.mode);
      const dot = () => el('span', { textContent: '·', ariaHidden: 'true' });
      facts.replaceChildren(...[botsWords(Math.max(0, p.players - p.here)), p.bots.skillLabel, ...(p.suits ? [`Best with ${p.suits}`] : []), `${p.most} max`].flatMap((t, i) => [...(i ? [dot()] : []), el('span', { textContent: t })]));
      // (A phone has no room for the skill beside who made the map: it is in Start match's words and on the Bots tab.)
      if (p.suits) for (const x of [...facts.children].slice(1, 3)) x.classList.add('d-skill');
      size.textContent = what.size;
      place.textContent = `${f.online ? 'Online' : 'Offline'} · ${mode}`;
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
      foot = setupFoot(f, what);
      panel.classList.remove('d-wait');
      panel.replaceChildren(tabs(p.changed.length), body, foot);
      bar.show(startButton(f, what, 'setup-peek-start'), foot.querySelector('.d-start')!);
      if (parts.more && o.tab() === 'match') {
        under.replaceChildren(parts.more);
        if (under.parentElement !== panel.parentElement) panel.after(under);
      } else under.remove();
      const still = () => ((body.scrollTop = o.scroll.at()), inLine(body.querySelector('.d-plays'), along), more());
      if (panel.isConnected) still();
      else requestAnimationFrame(still);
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

/** Who you play as, by their short name: a small card that opens Character Select. */
function character(c: MatchSetupOptions['character']): HTMLElement {
  const b = el('button', { type: 'button', class: 'd-char', id: 'setup-character', title: `Character: ${c.name}. Pick another` }, portrait(c.picture), el('span', {}, el('small', { textContent: 'Character' }), el('b', { textContent: shortName(c.look, c.name, !!getLook(c.look).variantOf) })), sign('on'));
  b.setAttribute('aria-label', `Character: ${c.name}. Pick another`);
  b.addEventListener('click', () => c.open());
  return b;
}
