import { PALETTE_CATEGORIES, PANE_CATEGORY, rankedOrder } from './paletteCatalog.ts';
import { matchScore, searchFields, type SearchFields } from './paletteSearch.ts';
import type { PaletteAtlas } from './paletteAtlas.ts';

/** What the palette knows about one piece (a card in a pane). */
export interface EntryMeta {
  /** Stable key: the card's tool (`tile:core.room`, `prop:prop.barrel`, `spawn`…) or `material:<id>`, `ground:<id>`. */
  key: string;
  name: string;
  /** Extra search words: category, theme, what it is. */
  tags?: string;
  /** The content or style pack it comes from (searchable). */
  pack?: string;
  /** Has a model picture (from the atlas, else rendered at runtime). */
  picture?: boolean;
}

interface Entry extends EntryMeta {
  el: HTMLElement;
  pane: string;
  group: string;
  fields: SearchFields;
  /** Shown under the Style Pack filter. */
  inPack: boolean;
  /** Its place in the catalogue's order (registration order), so a view that moved it can put it back. */
  ord: number;
}

/** Per-viewer conveniences (favourites, recent, view, open groups): browser storage, never required. */
const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(`tt.palette.${key}`);
      return v === null ? fallback : (JSON.parse(v) as T);
    } catch {
      return fallback;
    }
  },
  set(key: string, value: unknown): void {
    try {
      localStorage.setItem(`tt.palette.${key}`, JSON.stringify(value));
    } catch {
      // Private window or storage blocked: it just isn't remembered.
    }
  },
};

const RECENT_MAX = 14;

/**
 * The quick row's order (favourites or recent, as kept): the current mode's pieces first, in their own order, then the
 * rest; with `only`, the mode's alone. `panes` null (no mode yet): as kept.
 */
export function quickOrder(keys: readonly string[], paneOf: (key: string) => string | undefined, panes: readonly string[] | null, only: boolean): string[] {
  if (!panes) return [...keys];
  const mine = keys.filter((k) => panes.includes(paneOf(k) ?? ''));
  return only ? mine : [...mine, ...keys.filter((k) => !mine.includes(k))];
}
const RESULTS_MAX = 120;
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/**
 * MapMaker's palette behaviour: collapsible groups in each pane, colour by
 * category, lazy pictures (atlas sprites, runtime renders only for pieces the
 * atlas lacks), fuzzy search with a ranked results grid, favourites and recent
 * pieces, grid or card view with names on hover, and arrow-key navigation.
 */
export class Palette {
  private readonly entries = new Map<string, Entry>();
  private favs: string[] = store.get<string[]>('favs', []);
  private recent: string[] = store.get<string[]>('recent', []);
  private openGroups: Record<string, boolean> = store.get('groups', {});
  private quickMode: 'favs' | 'recent' = store.get('quick', 'favs');
  /** The current mode's panes (null: before one is shown), and whether the quick row shows only that mode's pieces. */
  private modePanes: readonly string[] | null = null;
  private modeOnly: boolean = store.get('modeOnly', false);
  private query = '';
  /** The pack the Style Pack picker narrowed to ('' for none) and whether a search shows the other packs' matches. */
  private packLabel = '';
  private showOutside = false;
  /** The packs a piece outside the picked one comes from (its mark in the results). */
  private packFrom: (el: HTMLElement) => string = () => '';
  private readonly observer?: IntersectionObserver;
  private readonly thumbKeys = new WeakMap<Element, string>();
  private readonly tip: HTMLElement;
  private readonly quick: HTMLElement;
  private readonly results: HTMLElement;

  constructor(
    private readonly root: HTMLElement,
    private readonly search: HTMLInputElement,
    private readonly atlas: PaletteAtlas,
    /** Runtime picture of a piece the atlas lacks (PNG data URL), or null when it has no model. */
    private readonly render: (key: string) => Promise<string> | null,
  ) {
    if (typeof IntersectionObserver !== 'undefined') {
      this.observer = new IntersectionObserver((list) => {
        for (const e of list) {
          if (!e.isIntersecting) continue;
          this.observer!.unobserve(e.target);
          void this.fillThumb(e.target as HTMLElement);
        }
      }, { root });
    }
    this.quick = document.getElementById('ed-pal-quick')!;
    this.results = document.getElementById('ed-pal-results')!;
    this.tip = document.createElement('div');
    this.tip.id = 'ed-pal-tip';
    this.tip.hidden = true;
    root.parentElement!.append(this.tip);
    this.setView(store.get<'grid' | 'cards'>('view', 'grid'));
    this.bind();
  }

  // ------------------------------------------------------------ building

  /** The notes that can change (a key's name in them), each with what it says now. */
  private readonly notes: { el: HTMLElement; says: () => string }[] = [];

  /** Write the notes that can change again (MapMaker coming back into view: a key may be another one since). */
  renewNotes(): void {
    for (const { el, says } of this.notes) el.textContent = says();
  }

  /** A collapsible group in a pane; returns the grid to add pieces to. A `note` that can change is given as what says it (renewNotes). */
  group(container: HTMLElement, id: string, title: string, opts: { open?: boolean; grid?: string; note?: string | (() => string) } = {}): HTMLElement {
    const sec = document.createElement('section');
    sec.className = 'ed-group';
    sec.dataset.group = id;
    const open = this.openGroups[id] ?? opts.open ?? true;
    sec.classList.toggle('open', open);
    const head = document.createElement('button');
    head.className = 'ed-group-head';
    head.type = 'button';
    head.setAttribute('aria-expanded', String(open));
    head.innerHTML = `<span class="chev" aria-hidden="true"></span><span class="ttl"></span><small></small>`;
    head.querySelector('.ttl')!.textContent = title;
    head.addEventListener('click', () => this.toggleGroup(sec));
    const body = document.createElement('div');
    body.className = 'ed-group-body';
    if (opts.note) {
      const n = document.createElement('p');
      n.className = 'ed-note';
      const says = opts.note;
      if (typeof says === 'function') this.notes.push({ el: n, says });
      n.textContent = typeof says === 'function' ? says() : says;
      body.append(n);
    }
    const grid = document.createElement('div');
    grid.className = opts.grid ?? 'tiles';
    body.append(grid);
    sec.append(head, body);
    container.append(sec);
    return grid;
  }

  /** A sub-heading inside a group's grid (a prop category). */
  heading(grid: HTMLElement, text: string): void {
    const h = document.createElement('div');
    h.className = 'tile-cat';
    h.textContent = text;
    grid.append(h);
  }

  /** Register a card already in the palette: name label, picture slot, favourite star, hover name. */
  register(el: HTMLElement, meta: EntryMeta): void {
    const paneEl = el.closest<HTMLElement>('.ed-pane');
    const pane = paneEl?.dataset.pane ?? '';
    const group = el.closest<HTMLElement>('.ed-group')?.querySelector('.ttl')?.textContent ?? '';
    // Text after the icon becomes the label (hidden in grid view, shown by the hover card).
    if (!el.querySelector('.lbl')) {
      const text = [...el.childNodes].filter((n) => n.nodeType === Node.TEXT_NODE);
      const lbl = document.createElement('span');
      lbl.className = 'lbl';
      lbl.textContent = text.map((n) => n.textContent).join('').trim() || meta.name;
      for (const n of text) n.remove();
      el.append(lbl);
    }
    if (meta.picture) {
      el.classList.add('has-pic');
      let slot = el.querySelector<HTMLElement>('.thumb');
      if (!slot) {
        slot = document.createElement('span');
        slot.className = 'thumb';
        el.querySelector('img')?.remove();
        el.prepend(slot);
      }
      this.watchThumb(slot, meta.key);
    }
    // (Kept as `data-card-tip`, not `data-tip`: the menu's tooltip shows every `data-tip` on the page
    // (frontend/tooltip.ts), and a card has its own hover card here: two boxes with the same words, one over the other.)
    if (el.title) {
      el.dataset.cardTip = el.title;
      el.removeAttribute('title');
    }
    el.setAttribute('aria-label', meta.name);
    el.dataset.key = meta.key;
    const star = document.createElement('span');
    star.className = 'fav';
    star.setAttribute('aria-hidden', 'true');
    star.textContent = '★';
    star.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      this.toggleFav(meta.key);
    });
    el.append(star);
    el.addEventListener('click', () => this.used(meta.key));
    const entry: Entry = { ...meta, el, pane, group, fields: searchFields(meta.name, `${meta.tags ?? ''} ${group}`, meta.pack ?? ''), inPack: true, ord: this.entries.get(meta.key)?.ord ?? this.entries.size };
    this.entries.set(meta.key, entry);
    el.classList.toggle('faved', this.favs.includes(meta.key));
    // The pack may only be known once the atlas manifest is in (props): add it to the search words then.
    if (!meta.pack && meta.picture) void this.atlas.pack(meta.key).then((p) => p && (entry.fields = searchFields(meta.name, `${meta.tags ?? ''} ${group}`, p)));
  }

  /** Forget a card (the player's own set pieces come and go): it leaves search, favourites and recent until registered again. */
  unregister(key: string): void {
    const e = this.entries.get(key);
    if (!e) return;
    this.entries.delete(key);
    e.el.remove();
  }

  /** Tooltip text of a card (set after registering, e.g. a Style Pack's note on a gameplay piece). */
  setTip(el: HTMLElement, tip: string): void {
    el.dataset.cardTip = tip;
  }

  /** A card's tooltip text as it stands. */
  tipOf(el: HTMLElement): string {
    return el.dataset.cardTip ?? '';
  }

  /**
   * Counts on the group heads; called once everything is registered and after filtering. `grid`: only that list's cards
   * came or went (the map's own pieces, drawn again after an edit to one), so only its group is counted again.
   */
  refresh(grid?: HTMLElement): void {
    const group = grid?.closest<HTMLElement>('.ed-group');
    const root = group ?? this.root;
    for (const sec of group ? [group] : this.root.querySelectorAll<HTMLElement>('.ed-group')) {
      const cards = [...sec.querySelectorAll<HTMLElement>('[data-key]')];
      const shown = cards.filter((c) => !c.hidden).length;
      const small = sec.querySelector(':scope > .ed-group-head small');
      if (small) small.textContent = cards.length ? String(shown) : '';
      // A group with pieces, all filtered out, folds away; groups of controls (no pieces) stay.
      sec.hidden = cards.length > 0 && shown === 0;
    }
    for (const head of root.querySelectorAll<HTMLElement>('.tile-cat, .mat-cat')) {
      let any = false;
      for (let n = head.nextElementSibling; n && !n.classList.contains('tile-cat') && !n.classList.contains('mat-cat'); n = n.nextElementSibling) if (!(n as HTMLElement).hidden) any = true;
      head.hidden = !any;
    }
    this.renderQuick();
    if (this.query) this.renderResults();
  }

  // ------------------------------------------------------------ filters

  /**
   * Narrow every pane to the pieces `keep` accepts (the Style Pack picker); null shows all. `label` names the pack:
   * a search then offers "Show matches outside <label>" (cross-pack search).
   */
  filter(keep: ((el: HTMLElement) => boolean) | null, label = '', from: (el: HTMLElement) => string = () => ''): void {
    this.packLabel = keep ? label || 'this pack' : '';
    this.packFrom = from;
    for (const e of this.entries.values()) {
      e.inPack = !keep || keep(e.el);
      e.el.hidden = !e.inPack;
    }
    this.refresh();
  }

  /**
   * Order the cards within each run of a grid (the cards between two sub-headings) by `rank`, lower first, each rank in
   * the catalogue's order; null puts the catalogue's order back (painting Phase 3: This map's themes, All). `skip`
   * cards (Structure and Ground paint: lists of their own) are left where they are.
   */
  order(rank: ((key: string) => number) | null, skip: (key: string) => boolean = () => false): void {
    const grids = new Set<HTMLElement>();
    for (const e of this.entries.values()) if (e.el.parentElement && !skip(e.key)) grids.add(e.el.parentElement);
    for (const grid of grids) {
      const runs: HTMLElement[][] = [[]];
      for (const c of [...grid.children] as HTMLElement[]) {
        const key = c.dataset.key;
        if (key && this.entries.get(key)?.el === c) runs[runs.length - 1]!.push(c);
        else runs.push([]);
      }
      for (const run of runs) {
        if (run.length < 2) continue;
        const keyed = run.map((el) => this.entries.get(el.dataset.key!)!).sort((a, b) => a.ord - b.ord);
        const sorted = (rank ? rankedOrder(keyed, (e) => rank(e.key)) : keyed).map((e) => e.el);
        if (sorted.every((el, i) => el === run[i])) continue;
        // Put the run back in its new order where it stood (after the element before it).
        const before = run[0]!.previousElementSibling;
        const frag = document.createDocumentFragment();
        frag.append(...sorted);
        if (before) before.after(frag);
        else grid.prepend(frag);
      }
    }
  }

  /** Mark the cards a view puts first (a thin accent: This map's themes); null clears every mark. */
  mark(first: ((key: string) => boolean) | null): void {
    for (const e of this.entries.values()) e.el.classList.toggle('theme-first', !!first && first(e.key));
  }

  /** The keys picked lately, newest first (Structure paint's Recent). */
  recentKeys(): readonly string[] {
    return this.recent;
  }

  get searching(): boolean {
    return !!this.query;
  }

  /** Mirror the active state of the real cards onto their copies (favourites, recent, results). */
  syncActive(): void {
    for (const c of this.root.querySelectorAll<HTMLElement>('[data-pick]')) c.classList.toggle('active', !!this.entries.get(c.dataset.pick!)?.el.classList.contains('active'));
  }

  /** Every registered key (tests, tools). */
  keys(): string[] {
    return [...this.entries.keys()];
  }

  // ------------------------------------------------------------ pictures

  private watchThumb(slot: HTMLElement, key: string): void {
    this.thumbKeys.set(slot, key);
    if (this.observer) this.observer.observe(slot);
    else void this.fillThumb(slot);
  }

  /** Atlas sprite first; the runtime renderer only for pieces the atlas hasn't got (new or user content). */
  private async fillThumb(slot: HTMLElement): Promise<void> {
    const key = this.thumbKeys.get(slot);
    if (!key || slot.classList.contains('atlas') || slot.dataset.filled) return;
    slot.dataset.filled = '1';
    if (await this.atlas.paint(slot, key)) return;
    const src = await this.render(key)?.catch(() => null);
    if (!src) return;
    const img = document.createElement('img');
    img.alt = '';
    img.src = src;
    slot.replaceChildren(img);
  }

  // ------------------------------------------------------------ favourites and recent

  private used(key: string): void {
    this.recent = [key, ...this.recent.filter((k) => k !== key)].slice(0, RECENT_MAX);
    store.set('recent', this.recent);
    if (this.quickMode === 'recent') this.renderQuick();
  }

  toggleFav(key: string): void {
    const on = !this.favs.includes(key);
    this.favs = on ? [...this.favs, key] : this.favs.filter((k) => k !== key);
    store.set('favs', this.favs);
    this.entries.get(key)?.el.classList.toggle('faved', on);
    for (const c of this.root.querySelectorAll<HTMLElement>(`[data-pick="${CSS.escape(key)}"]`)) c.classList.toggle('faved', on);
    this.renderQuick();
  }

  /**
   * The mode the palette shows (editorModes.ts): its panes' favourites and recent pieces come first in the quick row,
   * the rest after them, or only its own with "This mode only".
   */
  setMode(panes: readonly string[]): void {
    if (this.modePanes?.join() === panes.join()) return;
    this.modePanes = panes;
    this.renderQuick();
  }

  private renderQuick(): void {
    const keys = quickOrder(this.quickMode === 'favs' ? this.favs : this.recent, (k) => this.entries.get(k)?.pane, this.modePanes, this.modeOnly);
    const list = keys.map((k) => this.entries.get(k)).filter((e): e is Entry => !!e && e.inPack);
    for (const b of this.quick.querySelectorAll<HTMLElement>('.ed-quick-tabs button')) {
      if (b.dataset.q === 'only') {
        b.classList.toggle('on', this.modeOnly);
        b.setAttribute('aria-pressed', String(this.modeOnly));
        continue;
      }
      b.classList.toggle('on', b.dataset.q === this.quickMode);
      const n = quickOrder(b.dataset.q === 'favs' ? this.favs : this.recent, (k) => this.entries.get(k)?.pane, this.modePanes, this.modeOnly).filter((k) => this.entries.has(k)).length;
      b.querySelector('small')!.textContent = n ? String(n) : '';
    }
    const row = this.quick.querySelector<HTMLElement>('.ed-quick-row')!;
    row.replaceChildren(...list.map((e) => this.copy(e)));
    const note = this.quick.querySelector<HTMLElement>('.ed-quick-empty')!;
    note.hidden = list.length > 0;
    note.textContent = this.quickMode === 'favs' ? 'Right-click a piece, or ★ it, to keep it here.' : 'Pieces you pick show up here.';
  }

  /** A copy of a card for the favourites/recent row or the search results: clicking it clicks the real one. */
  private copy(e: Entry): HTMLElement {
    const c = e.el.cloneNode(true) as HTMLElement;
    for (const a of ['id', 'data-tool', 'data-material', 'data-ground', 'data-key', 'data-search', 'hidden']) c.removeAttribute(a);
    c.dataset.pick = e.key;
    c.dataset.key = e.key;
    c.classList.toggle('active', e.el.classList.contains('active'));
    c.style.setProperty('--cat', PALETTE_CATEGORIES[PANE_CATEGORY[e.pane] ?? 'structure'].color);
    c.addEventListener('click', (ev) => {
      if ((ev.target as HTMLElement).closest('.fav')) {
        ev.preventDefault();
        this.toggleFav(e.key);
        return;
      }
      e.el.click();
      this.syncActive();
    });
    const slot = c.querySelector<HTMLElement>('.thumb');
    if (slot && e.picture && !slot.classList.contains('atlas') && !slot.querySelector('img')) {
      delete slot.dataset.filled;
      this.watchThumb(slot, e.key);
    }
    return c;
  }

  // ------------------------------------------------------------ search

  private onSearch(): void {
    const query = this.search.value.trim();
    if (query !== this.query) this.showOutside = false;
    this.query = query;
    this.root.classList.toggle('searching', !!this.query);
    this.results.hidden = !this.query;
    for (const p of this.root.querySelectorAll<HTMLElement>('.ed-pane')) p.classList.toggle('search-hide', !!this.query);
    if (this.query) this.renderResults();
    else this.results.querySelector('.tiles')!.replaceChildren();
    this.root.scrollTop = 0;
  }

  /**
   * A card for a piece registered elsewhere (the Build palette's Ways up: stairs from Tiles, ladders and lifts from
   * Objects): a copy that picks the piece itself, as the quick row's do. False when the key isn't registered.
   */
  alias(grid: HTMLElement, key: string): boolean {
    const e = this.entries.get(key);
    if (!e) return false;
    const c = this.copy(e);
    c.classList.add('ed-alias');
    grid.append(c);
    return true;
  }

  /** A piece's name (Ctrl+K's command search). */
  nameOf(key: string): string | undefined {
    return this.entries.get(key)?.name;
  }

  /** Pick a piece as a click on its card does (Ctrl+K's command search). */
  pick(key: string): void {
    this.entries.get(key)?.el.click();
  }

  /** The pack the palette is narrowed to ('' when it shows all). */
  get packName(): string {
    return this.packLabel;
  }

  /** Ranked matches over every pane (`outside`: only the pieces the pack picker hides). */
  find(query: string, outside = false): string[] {
    const scored: [number, Entry][] = [];
    for (const e of this.entries.values()) {
      if (e.inPack === outside) continue;
      const s = matchScore(query, e.fields);
      if (s > 0) scored.push([s + (this.favs.includes(e.key) ? 8 : 0), e]);
    }
    return scored.sort((a, b) => b[0] - a[0]).map(([, e]) => e.key);
  }

  private renderResults(): void {
    const keys = this.find(this.query);
    const grid = this.results.querySelector<HTMLElement>('.tiles')!;
    grid.replaceChildren(...keys.slice(0, RESULTS_MAX).map((k) => this.copy(this.entries.get(k)!)));
    const head = this.results.querySelector<HTMLElement>('.ed-results-head')!;
    const pack = this.packLabel;
    head.textContent = keys.length
      ? `${keys.length} match${keys.length === 1 ? '' : 'es'}${pack ? ` in ${pack}` : ''}${keys.length > RESULTS_MAX ? ` (best ${RESULTS_MAX} shown)` : ''}`
      : pack
        ? `Nothing in ${pack} matches “${this.query}”.`
        : `Nothing matches “${this.query}”. Try a shorter word, a theme (sci-fi, western) or a pack (LowPolyAssets).`;
    this.renderOutside();
  }

  /**
   * Cross-pack search: with a pack picked, matches from other packs stay out of the results until "Show matches outside
   * <pack>"; then they follow, each marked with the pack it comes from. Picking one picks it as its own card would.
   */
  private renderOutside(): void {
    let row = this.results.querySelector<HTMLElement>('.ed-results-outside');
    const outside = this.packLabel ? this.find(this.query, true) : [];
    if (!outside.length) {
      row?.remove();
      return;
    }
    if (!row) {
      row = document.createElement('div');
      row.className = 'ed-results-outside';
      row.innerHTML = '<button type="button" class="ed-outside-toggle"></button><div class="tiles"></div>';
      row.querySelector('button')!.addEventListener('click', () => {
        this.showOutside = !this.showOutside;
        this.renderOutside();
      });
      this.results.append(row);
    }
    const n = outside.length;
    const toggle = row.querySelector<HTMLButtonElement>('button')!;
    toggle.textContent = `${this.showOutside ? 'Hide' : 'Show'} ${n} match${n === 1 ? '' : 'es'} outside ${this.packLabel}`;
    toggle.setAttribute('aria-expanded', String(this.showOutside));
    const grid = row.querySelector<HTMLElement>('.tiles')!;
    grid.hidden = !this.showOutside;
    grid.replaceChildren(
      ...(this.showOutside
        ? outside.slice(0, RESULTS_MAX).map((k) => {
            const e = this.entries.get(k)!;
            const c = this.copy(e);
            c.classList.add('ed-outside');
            const from = this.packFrom(e.el) || e.pack || 'Core';
            c.dataset.from = from;
            c.title = `${e.name}: from ${from} (outside ${this.packLabel})`;
            return c;
          })
        : []),
    );
  }

  // ------------------------------------------------------------ view, hover card, keys

  setView(view: 'grid' | 'cards'): void {
    this.root.classList.toggle('grid', view === 'grid');
    this.root.classList.toggle('cards', view === 'cards');
    store.set('view', view);
    const b = document.getElementById('ed-pal-view');
    if (b) {
      b.dataset.view = view;
      b.title = view === 'grid' ? 'Grid view: pictures only, names on hover. Click for cards with names' : 'Card view: pictures with names. Click for a denser grid';
      b.setAttribute('aria-pressed', String(view === 'grid'));
    }
  }

  private toggleGroup(sec: HTMLElement, open = !sec.classList.contains('open')): void {
    sec.classList.toggle('open', open);
    sec.querySelector(':scope > .ed-group-head')!.setAttribute('aria-expanded', String(open));
    this.openGroups[sec.dataset.group!] = open;
    store.set('groups', this.openGroups);
  }

  /** Open the group holding a card (so it can be seen and clicked). */
  reveal(el: HTMLElement): void {
    const sec = el.closest<HTMLElement>('.ed-group');
    if (sec && !sec.classList.contains('open')) this.toggleGroup(sec, true);
  }

  private showTip(el: HTMLElement): void {
    const key = el.dataset.key!;
    const e = this.entries.get(key);
    if (!e) return;
    const cat = PANE_CATEGORY[e.pane] ?? 'structure';
    const text = this.tipOf(e.el);
    const lines = text.split('\n').filter((l, i) => l.trim() && !(i === 0 && l.startsWith(e.name)));
    const first = text.split('\n')[0] ?? '';
    // A first tip line "Name: what it does" keeps its explanation.
    if (first.startsWith(`${e.name}:`)) lines.unshift(first.slice(e.name.length + 1).trim());
    this.tip.style.setProperty('--cat', PALETTE_CATEGORIES[cat].color);
    this.tip.innerHTML = '<b></b><small></small><span></span><em></em>';
    this.tip.querySelector('b')!.textContent = e.name;
    this.tip.querySelector('small')!.textContent = [PALETTE_CATEGORIES[cat].label, e.group, e.pack].filter(Boolean).join(' · ');
    this.tip.querySelector('span')!.textContent = lines.join('\n');
    this.tip.querySelector('em')!.textContent = this.favs.includes(key) ? '★ Favourite · right-click or F to remove' : 'Right-click or F: add to favourites';
    this.tip.hidden = false;
    const r = el.getBoundingClientRect();
    const pal = this.root.getBoundingClientRect();
    const h = this.tip.offsetHeight;
    this.tip.style.left = `${Math.round(pal.right + 6)}px`;
    this.tip.style.top = `${Math.round(Math.max(pal.top + 4, Math.min(innerHeight - h - 44, r.top + r.height / 2 - h / 2)))}px`;
  }

  private hideTip(): void {
    this.tip.hidden = true;
  }

  /** Visible cards in reading order (palette, favourites, results). */
  private visibleCards(): HTMLElement[] {
    return [...this.root.querySelectorAll<HTMLElement>('[data-key]')].filter((c) => c.offsetParent !== null);
  }

  /** The card next to `cur` in a direction, by position on screen. */
  private neighbour(cur: HTMLElement, key: string): HTMLElement | null {
    const cards = this.visibleCards();
    const i = cards.indexOf(cur);
    if (key === 'ArrowRight') return cards[i + 1] ?? null;
    if (key === 'ArrowLeft') return cards[i - 1] ?? null;
    const grid = cur.parentElement;
    const same = cards.filter((c) => c.parentElement === grid);
    if (key === 'Home') return same[0] ?? null;
    if (key === 'End') return same[same.length - 1] ?? null;
    const a = cur.getBoundingClientRect();
    const cx = a.left + a.width / 2;
    const down = key === 'ArrowDown';
    let best: HTMLElement | null = null;
    let bestScore = Infinity;
    for (const c of cards) {
      if (c === cur) continue;
      const b = c.getBoundingClientRect();
      const dy = down ? b.top - a.top : a.top - b.top;
      if (dy < a.height / 2) continue;
      const score = dy * 4 + Math.abs(b.left + b.width / 2 - cx);
      if (score < bestScore) {
        bestScore = score;
        best = c;
      }
    }
    return best;
  }

  private focusCard(c: HTMLElement): void {
    c.focus({ preventScroll: true });
    c.scrollIntoView({ block: 'nearest' });
    this.showTip(c);
  }

  private bind(): void {
    this.search.addEventListener('input', () => this.onSearch());
    this.search.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'Enter') {
        const first = this.visibleCards()[0];
        if (!first) return;
        e.preventDefault();
        if (e.key === 'Enter' && this.query) first.click();
        else this.focusCard(first);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.search.value = '';
        this.onSearch();
        this.search.blur();
      }
    });
    this.root.addEventListener('keydown', (e) => {
      const cur = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
      if (!cur || e.ctrlKey || e.metaKey || e.altKey) return;
      if (ARROWS.has(e.key)) {
        const next = this.neighbour(cur, e.key);
        if (next) this.focusCard(next);
        else if (e.key === 'ArrowUp') this.search.focus();
      } else if (e.key === 'f' || e.key === 'F') {
        this.toggleFav(cur.dataset.key!);
        this.showTip(cur);
      } else return;
      // The palette's own: don't let the editor nudge the selection or focus the camera.
      e.preventDefault();
      e.stopPropagation();
    });
    this.root.addEventListener('contextmenu', (e) => {
      const cur = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
      if (!cur) return;
      e.preventDefault();
      this.toggleFav(cur.dataset.key!);
      this.showTip(cur);
    });
    this.root.addEventListener('pointerover', (e) => {
      const cur = (e.target as HTMLElement).closest<HTMLElement>('[data-key]');
      if (cur) this.showTip(cur);
      else this.hideTip();
    });
    this.root.addEventListener('pointerleave', () => this.hideTip());
    this.root.addEventListener('focusout', () => this.hideTip());
    this.root.addEventListener('scroll', () => this.hideTip(), { passive: true });
    this.quick.querySelector('.ed-quick-tabs')!.addEventListener('click', (e) => {
      const q = (e.target as HTMLElement).closest<HTMLElement>('button')?.dataset.q as 'favs' | 'recent' | 'only' | undefined;
      if (!q) return;
      if (q === 'only') {
        this.modeOnly = !this.modeOnly;
        store.set('modeOnly', this.modeOnly);
        return this.renderQuick();
      }
      this.quickMode = q;
      store.set('quick', q);
      this.renderQuick();
    });
    document.getElementById('ed-pal-view')?.addEventListener('click', () => this.setView(this.root.classList.contains('grid') ? 'cards' : 'grid'));
  }
}
