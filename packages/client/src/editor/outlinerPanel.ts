import {
  copiesThatDiffer,
  designerOutline,
  emptyOutlinerFlags,
  groupThings,
  levelName,
  outlineEntries,
  outlineRows,
  outlineWindow,
  parseOutlinerFlags,
  pickableSelection,
  selectionGroup,
  selectionOf,
  toggleOutlinerFlag,
  withoutHidden,
  type MapDocument,
  type OutlineEntry,
  type OutlineRow,
  type OutlinerFlags,
  type Selection,
  structureGroups,
} from '@tiletrigger/shared';
import { DIFFERS, DIFFERS_SAYS } from './copyCard.ts';
import type { EditorApp } from './editorApp.ts';
import { perfOn } from '../game/perfSwitches.ts';

/** One row of the list (px): the list draws only the rows in view (outlineWindow), so 8,192 things (the entity cap) stay quick. */
const ROW = 22;
const FLAGS_KEY = (mapId: string) => `tiletrigger.editor.outliner.${mapId}`;
const CLOSED_KEY = 'tiletrigger.editor.outliner.closed';

const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // This page only.
    }
  },
};

/**
 * The outliner (MapMaker overhaul Phase 2 item 3; the list's logic: shared editor/outliner.ts): everything in the map in
 * one searchable list, grouped by kind and then level. A click selects and frames (Shift adds); the eye hides a thing
 * from MapMaker's view and the lock keeps it from being picked or selected. Hide and lock are kept per map in this
 * browser, never in the map file, and a test match plays everything.
 */
export class OutlinerPanel {
  private flags: OutlinerFlags = emptyOutlinerFlags();
  private flagsFor = '';
  /** Bumped when hide changes, so MapMaker redraws the map (EditorApp.refresh). */
  flagsRev = 0;
  /** Hidden ids (not drawn, not picked) and locked ones (not picked or selected). */
  hidden = new Set<string>();
  locked = new Set<string>();
  /** Either: what a click on the map can't pick. */
  blocked = new Set<string>();
  private entriesFor: MapDocument | null = null;
  private entries: OutlineEntry[] = [];
  private rows: OutlineRow[] = [];
  /** What a group's row stands for: every thing in it. */
  private groupIds = new Map<string, readonly string[]>();
  /** The linked copies that have something of their own: a steady dot after the name (copyCard.ts). */
  private differ: ReadonlySet<string> = new Set();
  private query = '';
  private closed: Set<string>;
  private readonly list: HTMLElement;
  private readonly spacer: HTMLElement;
  private readonly search: HTMLInputElement;
  private drawn = '';
  open = true;
  /** How long the last full rebuild took (ms): entries, rows and the window. The e2e flow reads it at 4,096 things. */
  lastBuildMs = 0;

  constructor(
    private readonly app: EditorApp,
    private readonly root: HTMLElement,
  ) {
    this.closed = new Set(parseOutlinerFlagsList(store.get(CLOSED_KEY)));
    this.search = document.createElement('input');
    this.search.type = 'search';
    this.search.id = 'ed-ol-search';
    this.search.placeholder = 'Search the map…';
    this.search.setAttribute('aria-label', 'Search everything in the map');
    this.search.addEventListener('input', () => {
      this.query = this.search.value;
      this.list.scrollTop = 0;
      this.top = 0;
      this.rebuildRows();
      // The search cleared: back to the selected thing's row.
      if (!this.query) this.reveal();
    });
    this.list = document.createElement('div');
    this.list.id = 'ed-ol-list';
    this.list.className = 'ed-ol-list';
    this.list.setAttribute('role', 'tree');
    this.spacer = document.createElement('div');
    this.spacer.className = 'ed-ol-spacer';
    this.list.append(this.spacer);
    this.list.addEventListener('scroll', () => {
      this.inView = false;
      this.top = this.list.scrollTop;
      this.draw();
    });
    if (typeof ResizeObserver !== 'undefined') {
      new ResizeObserver((entries) => {
        this.inView = false;
        this.height = entries[entries.length - 1]?.contentRect.height ?? this.height;
      }).observe(this.list);
      this.watchesSize = true;
    }
    this.list.addEventListener('click', (e) => this.onClick(e));
    root.append(this.search, this.list);
  }

  /** The map changed (or another map opened): read its flags, and redraw the list if it's open. */
  update(force = false): void {
    const id = this.app.doc.metadata.id;
    if (id !== this.flagsFor) {
      this.flagsFor = id;
      this.setFlags(parseOutlinerFlags(store.get(FLAGS_KEY(id))), false);
    }
    if (!this.open) return;
    if (force || this.entriesFor !== this.app.doc) this.rebuild();
    else this.draw(true);
  }

  /** The map as drawn: hidden things left out (set pieces with their parts). */
  shown(view: MapDocument): MapDocument {
    return withoutHidden(view, this.hidden, this.app.expansion.partOf);
  }

  /** A selection without the locked things. */
  selectable(sel: Selection): Selection {
    return pickableSelection(sel, this.locked);
  }

  setOpen(open: boolean): void {
    this.open = open;
    if (open) this.update(true);
  }

  private setFlags(flags: OutlinerFlags, save = true): void {
    const hiddenBefore = [...this.hidden].sort().join();
    this.flags = flags;
    this.hidden = new Set(flags.hidden);
    this.locked = new Set(flags.locked);
    this.blocked = new Set([...flags.hidden, ...flags.locked]);
    if ([...this.hidden].sort().join() !== hiddenBefore) this.flagsRev++;
    if (save) store.set(FLAGS_KEY(this.flagsFor), JSON.stringify(flags));
    const n = flags.hidden.length + flags.locked.length;
    const count = document.getElementById('ed-ol-count');
    if (count) count.textContent = n ? `${flags.hidden.length ? `${flags.hidden.length} hidden` : ''}${flags.hidden.length && flags.locked.length ? ' · ' : ''}${flags.locked.length ? `${flags.locked.length} locked` : ''}` : '';
  }

  /** Hide or lock things (or show and unlock them), kept for this map in this browser. */
  flag(which: 'hidden' | 'locked', ids: readonly string[], on: boolean): void {
    const doc = this.app.doc;
    const inMap = new Set([...doc.classicStructure.tiles.map((t) => t.id), ...doc.entities.map((e) => e.id), ...(doc.setPieces ?? []).map((p) => p.id)]);
    this.setFlags(toggleOutlinerFlag(this.flags, which, ids, on, inMap));
    if (on && which === 'locked') this.app.setSelection(this.selectable(this.app.selection), true);
    this.draw(true);
  }

  /** What a row's eye, padlock and click are for: the thing, or everything in the group. */
  private idsOf(e: OutlineEntry): readonly string[] {
    if (e.kind === 'setpiece') return this.app.sectionsOf(e.id);
    if (e.kind !== 'group') return [e.id];
    let ids = this.groupIds.get(e.id);
    if (!ids) {
      const g = this.app.doc.groups?.find((x) => x.id === e.id);
      this.groupIds.set(e.id, (ids = g ? groupThings(this.app.doc, g) : []));
    }
    return ids;
  }

  /** Hidden or locked: a group when everything in it is. */
  private flagged(which: 'hidden' | 'locked', e: OutlineEntry): boolean {
    const ids = this.idsOf(e);
    return ids.length > 0 && ids.every((id) => this[which].has(id));
  }

  private rebuild(): void {
    const t0 = performance.now();
    this.entriesFor = this.app.doc;
    // Structures' copies grouped under the structure's name (docs/STRUCTURE_DESIGNER.md section 6).
    const groups = structureGroups(this.app.oneDoc, this.app.placeLib);
    // In the Structure Designer: the structure's own things, not the scratch map's spawn (docs/STRUCTURE_DESIGNER.md section 15),
    // and the structure by the name given it there, as in the inspector (the scratch map's copy keeps the one it came with).
    const designing = this.app.designer?.on ?? false;
    const nameOf = (piece: string) => {
      const def = this.app.pieceDef(piece);
      return designing && def?.building ? this.app.designer.givenName : (def?.displayName ?? piece);
    };
    const all = outlineEntries(this.app.oneDoc, nameOf, (id) => groups.get(id));
    this.entries = designing ? designerOutline(all) : all;
    this.groupIds.clear();
    this.differ = designing ? new Set() : copiesThatDiffer(this.app.doc, this.app.placeLib);
    this.search.placeholder = designing ? 'Search the structure…' : 'Search the map…';
    this.search.setAttribute('aria-label', designing ? 'Search everything in the structure' : 'Search everything in the map');
    this.rebuildRows();
    this.lastBuildMs = performance.now() - t0;
  }

  private rebuildRows(): void {
    this.rows = outlineRows(this.entries, { query: this.query, closed: this.closed });
    const height = `${this.rows.length * ROW}px`;
    if (this.spacer.style.height !== height) this.spacer.style.height = height;
    this.draw(true);
  }

  /**
   * Draw the rows in view (and a few either side). `force`: something the rows show changed. When that is only what
   * is selected, hidden or locked (the same rows, the same stretch of them in view), the rows already there are
   * marked afresh, not made again: on a click to select, making them again also had the browser lay the page out
   * on the spot (the list's height and scroll are read straight after the inspector was rewritten).
   */
  draw(force = false): void {
    if (!this.open) return;
    const sel = this.app.selection;
    const picked = new Set([...sel.tiles, ...sel.entities, ...(sel.setPieces ?? [])]);
    const group = selectionGroup(this.app.doc, sel);
    if (group) picked.add(group.id);
    const itemClass = (e: OutlineEntry) => `ed-ol-item${picked.has(e.id) ? ' on' : ''}${this.flagged('hidden', e) ? ' hidden' : ''}${this.flagged('locked', e) ? ' locked' : ''}`;
    if (force && this.inView && this.drawnRows === this.rows) {
      for (const el of this.list.children) {
        const r = el === this.spacer ? undefined : this.rows[Number((el as HTMLElement).dataset.row)];
        if (r?.type !== 'item') continue;
        const cls = itemClass(r.entry);
        if (el.className !== cls) el.className = cls;
      }
      return;
    }
    const light = perfOn('editlight');
    // An edit (new rows, the same stretch in view): the list's scroll and height aren't read again (that laid the page
    // out on the spot, straight after the edit rewrote the panels).
    const same = light && force && this.inView && this.window && this.window.count === this.rows.length;
    const { start, end } = same ? this.window! : outlineWindow(this.list.scrollTop, this.list.clientHeight || 240, ROW, this.rows.length);
    const key = `${start}:${end}:${this.rows.length}`;
    // (Read from the page just now: the stretch in view stands until the list scrolls or changes size.)
    this.inView = this.watchesSize;
    this.window = { start, end, count: this.rows.length };
    if (!force && key === this.drawn) return;
    this.drawn = key;
    this.drawnRows = this.rows;
    // Rows that show the same as before stay (only their marks are set afresh); the rest are made (fix 6 of
    // docs/PERF_MAPMAKER_TRACE_2026-11-15.md: an edit made every row in view again, 5.9 ms of the owner's 46 ms edit).
    const kept = new Map<number, HTMLElement>();
    if (light) for (const el of this.list.children) if (el !== this.spacer) kept.set(Number((el as HTMLElement).dataset.row), el as HTMLElement);
    const keep = new Set<HTMLElement>();
    const frag = document.createDocumentFragment();
    for (let i = start; i < end; i++) {
      const r = this.rows[i]!;
      const differs = r.type === 'item' && this.differ.has(r.entry.id);
      const sig = `${rowSig(r)}${differs ? DIFFERS : ''}`;
      const was = kept.get(i);
      if (was && was.dataset.sig === sig) {
        if (r.type === 'item') {
          const cls = itemClass(r.entry);
          if (was.className !== cls) was.className = cls;
        }
        keep.add(was);
        continue;
      }
      const el = document.createElement('div');
      el.dataset.sig = sig;
      el.style.top = `${i * ROW}px`;
      el.dataset.row = String(i);
      if (r.type === 'item') {
        const e = r.entry;
        el.className = itemClass(e);
        if (e.depth) el.style.paddingLeft = `${22 + 14 * Math.min(e.depth, 6)}px`;
        el.dataset.id = e.id;
        el.setAttribute('role', 'treeitem');
        el.innerHTML = `<span class="nm"></span>${differs ? `<span class="ed-differs" title="${DIFFERS_SAYS}">${DIFFERS}</span>` : ''}<span class="lv"></span><button type="button" class="ed-ol-eye" data-act="hide" title="Hide in MapMaker (editor only)" aria-label="Hide"></button><button type="button" class="ed-ol-lock" data-act="lock" title="Lock: can't be picked or selected (editor only)" aria-label="Lock"></button>`;
        el.querySelector('.nm')!.textContent = e.name;
        el.querySelector('.lv')!.textContent = levelName(e.level);
      } else {
        el.className = `ed-ol-head ${r.type}${r.open ? ' open' : ''}`;
        el.dataset.key = r.key;
        el.textContent = `${r.open ? '▾' : '▸'} ${r.label} (${r.count})`;
      }
      frag.append(el);
    }
    for (const old of [...this.list.children]) if (old !== this.spacer && !keep.has(old as HTMLElement)) old.remove();
    // (Rows are placed by their own `top`: their order among the list's children doesn't matter.)
    if (frag.childNodes.length) this.list.append(frag);
  }

  /** The list's scroll and height as last seen (scroll events, the size watcher): `reveal` reads these, not the page. */
  private top = 0;
  private height = 0;
  private revealFrame = 0;

  /**
   * The selection changed somewhere else (the view, a problem's "select", the budget pill): scroll the list so the
   * first selected thing's row is in view (MapMaker UI spec Phase 2, the views in step). Nothing is read from the page
   * on the selection's path: where the row is comes from the rows and the scroll last seen, and only a row out of view
   * scrolls, at the next frame. A row under a folded heading or hidden by the search stays where it is.
   */
  reveal(): void {
    if (!this.open || !this.watchesSize || !this.height) return;
    const sel = this.app.selection;
    const first = sel.tiles[0] ?? sel.entities[0] ?? sel.setPieces?.[0];
    if (!first) return;
    const i = this.rows.findIndex((r) => r.type === 'item' && r.entry.id === first);
    if (i < 0 || (i * ROW >= this.top && (i + 1) * ROW <= this.top + this.height)) return;
    const to = Math.max(0, Math.round(i * ROW - this.height / 2 + ROW / 2));
    cancelAnimationFrame(this.revealFrame);
    this.revealFrame = requestAnimationFrame(() => (this.list.scrollTop = to));
  }

  /** The stretch of rows last drawn, and how many rows the list had then. */
  private window: { start: number; end: number; count: number } | null = null;

  /** The rows the list was last drawn from, and whether the stretch of them in view is still the one drawn. */
  private drawnRows: OutlineRow[] | null = null;
  private inView = false;
  /** The list's size is watched (a browser without ResizeObserver: every forced draw reads the page, as before). */
  private watchesSize = false;

  private onClick(e: MouseEvent): void {
    const target = e.target as HTMLElement;
    const rowEl = target.closest<HTMLElement>('[data-row]');
    if (!rowEl) return;
    const head = rowEl.dataset.key;
    if (head) {
      if (this.closed.has(head)) this.closed.delete(head);
      else this.closed.add(head);
      store.set(CLOSED_KEY, JSON.stringify([...this.closed]));
      return this.rebuildRows();
    }
    const id = rowEl.dataset.id;
    const entry = id ? this.entries.find((x) => x.id === id) : undefined;
    if (!entry) return;
    const act = target.closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'hide') return this.flag('hidden', this.idsOf(entry), !this.flagged('hidden', entry));
    if (act === 'lock') return this.flag('locked', this.idsOf(entry), !this.flagged('locked', entry));
    if (this.flagged('locked', entry)) {
      this.app.toast(`${entry.name} is locked: unlock it (the padlock) to select it`, true);
      return;
    }
    const one: Selection = entry.kind === 'group' ? selectionOf(this.app.doc, this.idsOf(entry)) : entry.kind === 'tile' ? { tiles: [entry.id], entities: [] } : entry.kind === 'setpiece' ? { tiles: [], entities: [], setPieces: [entry.id] } : { tiles: [], entities: [entry.id] };
    const sel = e.shiftKey ? mergeSelections(this.app.selection, one) : one;
    this.app.setTool({ kind: 'select' });
    if (entry.level !== this.app.level && !this.app.showAll) this.app.setLevel(entry.level, true);
    // As a click in the view: a group or a moving build comes whole, Alt picks just this one. A group's own row picks
    // that group, one inside another too.
    this.app.setSelection(sel, e.altKey || entry.kind === 'group');
    this.app.focusSelection();
    this.draw(true);
  }
}

/** What a row shows (its place, name, depth, level, or a heading's label, count and fold), but not its marks. */
function rowSig(r: OutlineRow): string {
  return r.type === 'item' ? `i|${r.entry.id}|${r.entry.name}|${r.entry.level}|${r.entry.depth ?? 0}` : `h|${r.type}|${r.key}|${r.label}|${r.count}|${r.open ? 1 : 0}`;
}

/** Shift-click: what was selected and what was clicked (the outliner's and the minimap's). */
export function mergeSelections(a: Selection, b: Selection): Selection {
  const u = (x: readonly string[], y: readonly string[]) => [...new Set([...x, ...y])];
  const pieces = u(a.setPieces ?? [], b.setPieces ?? []);
  return { tiles: u(a.tiles, b.tiles), entities: u(a.entities, b.entities), ...(pieces.length ? { setPieces: pieces } : {}) };
}

function parseOutlinerFlagsList(raw: string | null): string[] {
  try {
    const v = JSON.parse(raw ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
