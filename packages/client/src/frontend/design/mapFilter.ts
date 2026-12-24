import type { GameMode } from '@tiletrigger/shared';
import { el } from '../setupControls.ts';
import { asChecks, chips, counted, heading, note, openWindow, row, sign } from './parts.ts';
import { modeSign } from './modeSigns.ts';

/**
 * Filter maps, the window behind the filter's sign on CHOOSE MAP's line: a collection and the player's own lists at its top,
 * then the game modes, the categories, the order and the way they are listed. Every press shows in the list behind it at
 * once. What there is to pick and what a pick does is the front end's (frontEnd.ts arcade).
 */
export interface MapFilterOptions<Sort extends string, View extends string> {
  host(): HTMLElement;
  /** Fill a bar with the collections, with the categories (mapCategoriesUi.ts). */
  collections(bar: HTMLElement): void;
  categories(bar: HTMLElement): void;
  /** Mine, Favourites, Recent…: one at a time; pressed again, every map. */
  lists(): { id: string; label: string; tip: string; on: boolean; press(): void }[];
  modes: readonly { id: GameMode; label: string; maps: number }[];
  ticked(): readonly GameMode[];
  tick(modes: GameMode[]): void;
  sort: { options: readonly (readonly [Sort, string])[]; now(): Sort; pick(v: Sort): void };
  view: { options: readonly (readonly [View, string])[]; now(): View; pick(v: View): void };
  /** Story's sectors are listed: the rest of the window is about maps. */
  story(): boolean;
  /** How many maps are listed, and how many filters are on. */
  state(): { maps: number; on: number };
  clear(): void;
}

export interface MapFilter {
  open(): void;
  /** The list changed: the window's words follow while it is open. */
  refresh(): void;
}

export function mapFilter<Sort extends string, View extends string>(o: MapFilterOptions<Sort, View>): MapFilter {
  let at: { window: HTMLDialogElement; draw(): void } | null = null;
  return {
    refresh: () => at?.draw(),
    open() {
      // (By whether it is open now, as the map's sheet goes: mapSheet.ts.)
      if (at?.window.open) return;
      at?.window.remove();
      const own = open(o, () => at === own && (at = null));
      at = own;
    },
  };
}

/** A bar's buttons, made elsewhere (a sign, a name, a count, what it holds), as the design's chips: the name and the count, the rest as its tip. */
function dress(bar: HTMLElement, id: (b: HTMLElement) => string): void {
  for (const b of bar.querySelectorAll<HTMLElement>('button')) {
    const says = b.querySelector('i')?.textContent;
    b.className = `d-chip${b.classList.contains('on') ? ' on' : ''}`;
    b.id = id(b);
    b.replaceChildren(b.querySelector('span')?.textContent ?? '', el('small', { textContent: b.querySelector('small')?.textContent ?? '' }));
    if (says) b.title = says;
  }
}

function open<Sort extends string, View extends string>(o: MapFilterOptions<Sort, View>, closed: () => void): { window: HTMLDialogElement; draw(): void } {
  const bar = (id: string, role: string, label: string) => {
    const b = el('div', { class: 'd-chips many', id, role });
    b.setAttribute('aria-label', label);
    return b;
  };
  const collections = bar('map-kinds', 'menu', 'Collection');
  const holds = note('');
  const lists = bar('map-tabs', 'group', 'Your lists');
  const categories = bar('map-cats', 'tablist', 'Map categories');
  const boxes = o.modes.map((m) => {
    const box = el('input', { type: 'checkbox', id: `map-mode-${m.id.replace('core.', '')}` });
    box.dataset.mode = m.id;
    box.addEventListener('change', () => o.tick(o.modes.map((x) => x.id).filter((x) => (x === m.id ? box.checked : o.ticked().includes(x)))));
    return el('label', { htmlFor: box.id, title: `${m.maps} map${m.maps === 1 ? '' : 's'}` }, box, modeSign(m.id), el('span', { textContent: m.label }), el('small', { textContent: String(m.maps) }));
  });
  const order = el('div', { class: 'd-pick' });
  const clear = el('button', { type: 'button', class: 'd-chip', id: 'mf-clear', textContent: 'Clear all' });
  const done = el('button', { type: 'button', class: 'd-go', id: 'mf-done' });
  const forMaps = [
    heading('Your lists'),
    lists,
    heading('Game modes'),
    note('Tick the game modes you want to play: the list shows the maps that play any of them. With none ticked, every map is listed.'),
    asChecks(el('div', {}, ...boxes)),
    heading('Category'),
    categories,
    heading('How they are listed'),
    order,
  ];
  const scroll = el('div', { class: 'd-scroll' }, heading('Collection'), collections, holds, ...forMaps);
  const draw = () => {
    // (A redraw keeps the keyboard on what was pressed.)
    const at = document.activeElement?.id;
    o.collections(collections);
    dress(collections, (b) => `map-kind-${b.dataset.kind}`);
    holds.replaceChildren(...counted(collections.querySelector<HTMLElement>('.on')?.title ?? ''));
    lists.replaceChildren(...o.lists().map((l) => {
      const b = el('button', { type: 'button', class: `d-chip${l.on ? ' on' : ''}`, id: `map-tab-${l.id}`, textContent: l.label, title: l.tip });
      b.dataset.tab = l.id;
      b.setAttribute('aria-pressed', String(l.on));
      b.addEventListener('click', l.press);
      return b;
    }));
    o.categories(categories);
    dress(categories, (b) => `map-cat-${b.dataset.cat}`);
    for (const l of boxes) (l.firstElementChild as HTMLInputElement).checked = o.ticked().includes((l.firstElementChild as HTMLInputElement).dataset.mode as GameMode);
    order.replaceChildren(row('Order', chips(o.sort.options, o.sort.now(), o.sort.pick, 'map-sort')), row('View', chips(o.view.options, o.view.now(), o.view.pick, 'map-view')));
    // Story's rows are the campaign's: the lists, modes, categories and order are for the maps' lists.
    const story = o.story();
    for (const e of forMaps) e.hidden = story;
    const { maps, on } = o.state();
    done.replaceChildren(story ? 'Show the sectors' : on ? `Show ${maps} map${maps === 1 ? '' : 's'}` : 'Show every map', sign('on'));
    clear.disabled = !on;
    if (at && at !== document.activeElement?.id) document.getElementById(at)?.focus({ preventScroll: true });
  };
  draw();
  const w = openWindow({ id: 'map-filter-dialog', cls: 'd-filters-window', label: 'Filter maps', host: o.host(), closed }, el('h3', { class: 'd-name', textContent: 'Filter maps' }), scroll, el('div', { class: 'd-window-foot' }, clear, done));
  clear.addEventListener('click', o.clear);
  done.addEventListener('click', () => w.close());
  collections.querySelector<HTMLElement>('.on')?.focus({ preventScroll: true });
  return { window: w, draw };
}
