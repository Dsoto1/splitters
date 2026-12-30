import { openLookTrimDialog } from './lookTrimDialog.ts';
import {
  applyCommand,
  changeStyleCommand,
  changeStyleHover,
  clearPaintCommand,
  coreThemes,
  hasPaint,
  isMyLook,
  lookUses,
  mapStyleLine,
  ownLooks,
  setPiecePartOf,
  STYLE_SCOPE_LABELS,
  storeyName,
  storeyOfPart,
  styleGroups,
  styleName,
  styleOf,
  type EditCommand,
  type MapDocument,
  type SetPieceRolePack,
  type StyleScope,
} from '@tiletrigger/shared';
import { CLEAR_OWN, ownLooksSay } from './copyCard.ts';
import type { CopyAnswer } from './copyScope.ts';
import type { EditorApp } from './editorApp.ts';
import { button, small } from './editorDom.ts';
import { themeStylePacks } from './paletteCatalog.ts';

/** A style card's palette key and `data-tool` ('' is the map theme's). */
export const styleKey = (style: string): string => `style:${style || '@theme'}`;

/**
 * Dress → Styles (MapMaker 3.2, docs/MAPMAKER_DRESS.md sections 2 to 4): the map's theme and its style on the first
 * line (it opens the Map card's Look), the Change style panel (the style in hand, the scope for a kit set piece, the
 * last change with Clear its paint too), then the style cards with a picture each, in three groups: This map's styles,
 * My styles (with Rename and Delete, the "My looks" list that was in the Set pieces tab) and All styles. A card puts
 * Change style (C) in hand with its style; a click on a building or set piece then dresses it (Alt-click picks a style
 * up). The logic is shared editor/changeStyle.ts; your styles' library stays in SetPieceTools (myLooks, the dialogs).
 */
export class StyleTools {
  constructor(readonly app: EditorApp) {}

  /** The style Change style puts on ('' the map theme's) and, on a kit set piece, how many copies. */
  armed = '';
  scope: StyleScope = 'copy';
  /** The last change: the copies it dressed, for Clear its paint too (`own`: one linked copy alone); `piece`: the structure whose copies all changed. */
  last: { ids: string[]; text: string; own?: boolean; piece?: string } | null = null;
  private root?: HTMLElement;
  private grids?: { themes: HTMLElement; mine: HTMLElement; all: HTMLElement; list: HTMLElement };
  private keys: string[] = [];
  private cardsKey = '';
  private panelKey = '';

  /** Build the Styles section over Paint's (once the palette exists). */
  mount(): void {
    const root = document.getElementById('ed-styles');
    if (!root) return;
    this.root = root;
    root.className = 'ed-styles';
    const head = document.createElement('h3');
    head.textContent = 'Styles ';
    head.append(Object.assign(document.createElement('small'), { textContent: 'C' }));
    const theme = button('', () => this.app.topBar.openTheme());
    theme.id = 'ed-styles-theme';
    theme.className = 'ed-styles-theme';
    theme.title = "What the map wears where nothing else is said: its Structure theme and the style that goes with it. Changed in the Map card's Look (it says first what would change)";
    const panel = document.createElement('div');
    panel.id = 'ed-style-panel';
    panel.className = 'ed-style-panel';
    root.append(head, theme, panel);
    const themes = this.app.palette.group(root, 'styles:themes', "This map's styles", { note: 'Pick a style, then click a building or set piece: Change style (C). Its walls, openings, stairs and roof stay as they are.' });
    const mine = this.app.palette.group(root, 'styles:mine', 'My styles', { note: "Styles you saved (Save as my style… on a building's or set piece's card), kept in this browser; maps carry the styles they wear." });
    const list = document.createElement('div');
    list.id = 'ed-my-looks';
    list.className = 'ed-look-list';
    mine.after(list);
    const all = this.app.palette.group(root, 'styles:all', 'All styles');
    themes.id = 'ed-styles-themes';
    mine.id = 'ed-styles-mine';
    all.id = 'ed-styles-all';
    this.grids = { themes, mine, all, list };
    this.render(true);
  }

  /** Change style in hand, with `style` (default: the one last picked). */
  styleTool(style = this.armed): void {
    this.armed = style;
    this.app.setTool({ kind: 'style', style });
    this.render();
  }

  /** The library the cards and Change style read: the shipped styles, yours and the map's own. */
  private get lib() {
    return this.app.pieces.pickLib;
  }

  /** Redraw what changed: the cards when the styles or the theme do, the panel and the first line always (cheap). */
  render(force = false): void {
    if (!this.root || !this.grids) return;
    const doc = this.app.doc;
    const theme = doc.classicStructure.theme;
    const lib = this.lib;
    const themeName = coreThemes.get(theme)?.displayName ?? theme;
    const first = this.root.querySelector<HTMLElement>('#ed-styles-theme')!;
    const line = mapStyleLine(themeName, theme, lib);
    if (first.textContent !== line) first.textContent = line;
    const groups = styleGroups(theme, lib, new Set(themeStylePacks(theme).map((p) => p.id)));
    const uses = [...lib.packs.keys()].filter(isMyLook).map((id) => `${id}:${lookUses(doc, id)}`).join();
    const cardsKey = `${theme}|${this.app.pieces.myLooksRev}|${[...lib.packs.values()].map((p) => `${p.id}=${p.displayName}`).join()}|${uses}`;
    if (force || cardsKey !== this.cardsKey) {
      this.cardsKey = cardsKey;
      this.renderCards(groups);
    }
    this.renderPanel(force);
    this.syncActive();
  }

  private renderCards(groups: ReturnType<typeof styleGroups>): void {
    const g = this.grids!;
    for (const k of this.keys) this.app.palette.unregister(k);
    this.keys = [];
    g.themes.replaceChildren();
    g.mine.replaceChildren();
    g.all.replaceChildren();
    this.card(g.themes, '', null);
    for (const p of groups.themes) this.card(g.themes, p.id, p);
    for (const p of groups.mine) this.card(g.mine, p.id, p);
    for (const p of groups.all) this.card(g.all, p.id, p);
    this.renderMine(groups.mine);
    if (!groups.mine.length) g.list.append(small('No styles of your own yet. Select a building or set piece, paint it or pick its Materials, then Save as my style… on its card.'));
    this.app.palette.refresh();
  }

  /** A style card: its picture (the sample house in it, rendered here), its name; a click puts Change style in hand with it. */
  private card(grid: HTMLElement, id: string, pack: SetPieceRolePack | null): void {
    const doc = this.app.doc;
    const b = document.createElement('button');
    b.className = 'tile-btn style-btn';
    b.type = 'button';
    b.dataset.tool = styleKey(id);
    b.dataset.look = id;
    const name = pack ? pack.displayName : styleName('', doc, this.lib);
    const n = id ? lookUses(doc, id) : 0;
    b.title = `${name}\n${id ? `${n ? `${n} here wear it` : 'Not worn here yet'}${isMyLook(id) ? ' · yours' : ''}` : 'Follow the map: the style that goes with its Structure theme'}\nClick, then click a building or set piece to put it in this style (Change style, C)`;
    b.append(document.createTextNode(name));
    b.addEventListener('click', () => this.styleTool(id));
    grid.append(b);
    const key = styleKey(id);
    this.app.palette.register(b, { key, name: `${name} (style)`, tags: `style look theme dress ${id} ${pack?.stylePack ?? ''} ${isMyLook(id) ? 'my own saved' : ''}`, picture: true });
    this.keys.push(key);
  }

  /** My styles' list under the cards: how many pieces here wear each, Rename and Delete (or Save to my styles, for the map's own). */
  private renderMine(mine: SetPieceRolePack[]): void {
    const list = this.grids!.list;
    list.replaceChildren();
    const pieces = this.app.pieces;
    for (const pack of mine) {
      const look = pieces.myLook(pack.id);
      if (!look) continue;
      const own = pieces.myLooks.has(pack.id);
      const item = document.createElement('div');
      item.className = 'ed-look-item';
      item.dataset.look = pack.id;
      const head = document.createElement('div');
      head.className = 'ed-look-head';
      const nameEl = document.createElement('b');
      nameEl.textContent = look.displayName;
      head.append(pieces.lookSwatches(look.roles), nameEl);
      const n = lookUses(this.app.doc, pack.id);
      const where = small(`${n ? `${n} here` : 'not used here'}${own ? '' : " · this map's own (not in your library)"}`);
      const acts = document.createElement('div');
      acts.className = 'buttons';
      const trim = button('Trim…', () => openLookTrimDialog(this.app, pieces.myLook(pack.id) ?? look));
      trim.dataset.act = 'trim';
      trim.title = 'Its patterned band, damp base and cornice, on buildings and on walls you mark';
      acts.append(trim);
      if (own) {
        const ren = button('Rename…', () => pieces.lookNameDialog(pack.id));
        ren.dataset.act = 'rename';
        const del = button('Delete', () => pieces.deleteMyLook(pack.id));
        del.dataset.act = 'delete';
        acts.append(ren, del);
      } else {
        const keep = button('Save to my styles', () => pieces.keepMapLook(pack.id));
        keep.dataset.act = 'keep';
        acts.append(keep);
      }
      item.append(head, where, acts);
      list.append(item);
    }
  }

  /** The Change style panel: the style in hand, the scope, Apply to the selection, the last change and Clear its paint too. */
  private renderPanel(force: boolean): void {
    const panel = this.root!.querySelector<HTMLElement>('#ed-style-panel')!;
    const sel = this.app.selPieces();
    const inHand = this.app.tool.kind === 'style';
    const kept = this.last?.piece ? ownLooks(this.app.doc, this.last.piece) : null;
    const painted = !!this.last && hasPaint(this.app.doc, this.last.ids, this.app.setPieceLib, this.last.own);
    const key = `${this.armed}|${this.scope}|${sel.join()}|${inHand}|${this.last?.text ?? ''}|${painted}|${kept?.ids.join() ?? ''}|${this.cardsKey}`;
    if (!force && key === this.panelKey) return;
    this.panelKey = key;
    panel.replaceChildren();
    const name = styleName(this.armed, this.app.doc, this.lib);
    const now = small(inHand ? `Change style: ${name}. Click a building or set piece (Alt-click picks its style up).` : `Pick a style card, then click a building or set piece. In hand next: ${name}.`);
    now.id = 'ed-style-now';
    const scope = document.createElement('select');
    scope.id = 'ed-style-scope';
    for (const s of Object.keys(STYLE_SCOPE_LABELS) as StyleScope[]) scope.append(new Option(STYLE_SCOPE_LABELS[s], s, false, s === this.scope));
    scope.title = "On a set piece: this copy, or every copy of it on this map. A linked copy of a building asks: all its copies, or only this one (with Every copy chosen it doesn't ask). One storey of a building: the storey you click (the map theme's card puts it back in the building's style)";
    scope.addEventListener('change', () => {
      this.scope = scope.value as StyleScope;
      this.app.hover.updateHover();
      this.render();
    });
    const scopeRow = document.createElement('label');
    scopeRow.className = 'stack';
    scopeRow.append('Scope', scope);
    panel.append(now, scopeRow);
    if (sel.length) {
      const apply = button(`Put the ${sel.length === 1 ? 'selected piece' : `${sel.length} selected`} in ${name}`, () => this.applyTo(sel));
      apply.id = 'ed-style-apply-sel';
      apply.title = 'Change style on what is selected (a linked copy asks: all copies, or only this one; several: every linked copy; one undo step). Paint stays on top';
      panel.append(apply);
    }
    if (this.last) {
      const res = small(this.last.text);
      res.id = 'ed-style-result';
      panel.append(res);
      if (kept?.clear) {
        const { clear } = kept;
        const own = button(`${ownLooksSay(kept.ids.length)} · ${CLEAR_OWN}`, () => {
          if (this.app.run(CLEAR_OWN, clear)) this.render(true);
        });
        own.id = 'ed-style-clear-own';
        own.title = 'Take their own style and Materials off these copies, so they wear the structure’s like the others (one undo step)';
        panel.append(own);
      }
      if (painted) {
        const clear = button('Clear its paint too', () => this.clearPaint());
        clear.id = 'ed-style-clear';
        clear.title = 'Take off the paint and Materials it carries, so it shows the style alone (one undo step; parts left out stay out)';
        panel.append(clear);
      }
    }
  }

  /** Light the card of the style in hand. */
  syncActive(): void {
    const key = this.app.tool.kind === 'style' ? styleKey(this.app.tool.style) : null;
    for (const b of this.root?.querySelectorAll<HTMLElement>('.style-btn') ?? []) b.classList.toggle('active', b.dataset.tool === key);
  }

  /**
   * (MapMaker 3.3) The storey of a building under the pointer, for the One storey scope: the part the pointer is on,
   * else the level being edited. Undefined: not a building, or the scope is not One storey.
   */
  storeyAt(placementId: string): number | undefined {
    if (this.scope !== 'storey') return undefined;
    const doc = this.app.doc;
    const part = this.app.hover.pickedPart();
    const of = part ? setPiecePartOf(part) : null;
    const z = of?.placement === placementId && of.index !== null ? storeyOfPart(doc, placementId, of.index, this.app.setPieceLib) : null;
    if (z !== null) return z;
    const p = doc.setPieces?.find((x) => x.id === placementId);
    const b = p && this.app.pieceDef(p.piece)?.building;
    if (!b) return undefined;
    const want = this.app.level - p.z;
    const zs = b.storeys.filter((s) => s.bays.length).map((s) => s.z);
    return zs.includes(want) ? want : zs.length ? Math.max(Math.min(want, Math.max(...zs)), Math.min(...zs)) : undefined;
  }

  /** What a click on `placementId` would do (the status line and the hover card). */
  hoverLine(placementId: string): { text: string; same: boolean } | null {
    const asks = this.asks(placementId);
    const line = changeStyleHover(this.app.doc, placementId, this.armed, this.scope, this.lib, this.storeyAt(placementId), asks === 'one');
    return line && !line.same && asks === null ? { ...line, text: `${line.text}. The click asks: all copies, or ${this.scope === 'storey' ? 'Make unique' : 'only this one'}` } : line;
  }

  /** Whom Change style on a linked copy of a building is for: the answer that holds, null where the click asks; undefined: nobody else's, or every copy by the scope. (A storey's style is never one copy's: that asks again.) */
  private asks(id: string): CopyAnswer | null | undefined {
    if (this.scope === 'every' || !this.app.copyScope.copies(id)) return undefined;
    const to = this.app.copyScope.to(id);
    return this.scope === 'storey' && to === 'one' ? null : to;
  }

  /** Change style's click: dress the copies it takes (one undo step). Null: asked whom it is for. */
  applyAt(placementId: string): boolean | null {
    return this.change([placementId], this.storeyAt(placementId));
  }

  /** Put the selected set pieces in the style in hand (Apply to the selection). */
  applyTo(ids: readonly string[]): boolean | null {
    return this.change(ids);
  }

  private change(ids: readonly string[], storey?: number): boolean | null {
    const look = isMyLook(this.armed) ? this.app.pieces.myLook(this.armed) : undefined;
    const name = styleName(this.armed, this.app.doc, this.lib);
    // One click: its copies by the scope; a selection: each piece as it is (one undo step either way).
    const single = (d: MapDocument, only = false) => changeStyleCommand(d, ids[0]!, this.armed, { scope: this.scope, storey, look, library: this.app.setPieceLib, only });
    const r =
      ids.length === 1
        ? single(this.app.doc)
        : ((): ReturnType<typeof changeStyleCommand> => {
            const all: string[] = [];
            const commands: EditCommand[] = [];
            let doc = this.app.doc;
            for (const id of ids) {
              const one = changeStyleCommand(doc, id, this.armed, { scope: 'copy', look, library: this.app.setPieceLib });
              if ('error' in one) continue;
              commands.push(one.command);
              all.push(...one.ids);
              doc = applyCommand(doc, one.command);
            }
            return commands.length ? { command: { kind: 'batch', commands }, ids: all } : { error: `they wear ${name} already` };
          })();
    if ('error' in r) {
      this.app.toast(`Can't change the style: ${r.error}`, true);
      return false;
    }
    const { doc } = this.app;
    const says = (only: boolean) => (ids.length === 1 ? changeStyleHover(doc, ids[0]!, this.armed, this.scope, this.lib, storey, only)?.text.replace(/^Change style: /, '').replace(/ \(now .*\)$/, '') : undefined) ?? `${ids.length} set pieces → ${name}`;
    const label = storey !== undefined && this.scope === 'storey' && this.app.pieceDef(this.app.placementOf(ids[0]!)?.piece ?? '')?.building ? `Change style (${storeyName(storey)})` : ids.length === 1 ? 'Change style' : `Change style of ${ids.length} set pieces`;
    const copy = ids.length === 1 && this.asks(ids[0]!) !== undefined ? ids[0]! : null;
    return this.app.copyScope.change(copy, {
      label,
      all: (d) => (d === doc ? r : single(d)),
      one: (d) => single(d, true),
      done: (to) => {
        const own = to === 'one';
        const piece = ids.length === 1 && to === 'all' ? this.app.placementOf(ids[0]!)?.piece : undefined;
        const kept = piece ? ownLooks(this.app.doc, piece).ids.length : 0;
        this.last = { ids: r.ids, text: `Changed: ${says(own)}${hasPaint(this.app.doc, r.ids, this.app.setPieceLib, own) ? '. Its paint stays on top' : ''}`, ...(own ? { own } : {}), ...(kept ? { piece } : {}) };
        this.render();
      },
    });
  }

  /** Clear its paint too (after a change): one undo step. */
  clearPaint(): void {
    if (!this.last) return;
    const r = clearPaintCommand(this.app.doc, this.last.ids, this.app.setPieceLib, this.last.own);
    if ('error' in r) return this.app.toast(r.error, true);
    if (this.app.run('Clear paint', r)) this.app.toast('Its paint and Materials are off: it shows its style alone');
    this.render(true);
  }

  /** Alt-click (or I) with Change style: the style under the pointer goes in hand. */
  pickUp(placementId: string | null): void {
    const s = placementId ? styleOf(this.app.doc, placementId, this.app.setPieceLib, this.storeyAt(placementId)) : null;
    if (s === null) return this.app.toast('Alt-click a building or set piece to pick its style up', true);
    this.styleTool(s);
    this.app.toast(`Picked up ${styleName(s, this.app.doc, this.lib)}`);
  }
}
