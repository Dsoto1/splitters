import {
  getProp,
  isPropGroup,
  placePropGroupCommand,
  propGroupBack,
  propGroupFrame,
  propGroupFromSelection,
  propGroupThere,
  selectionIds,
  standDrop,
  standSays,
  withGroups,
  yawXZ,
  type MapEntity,
  type MapGroup,
  type Selection,
  type SetPieceDefinition,
  type StandDrop,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import { $, button, plural, small } from './editorDom.ts';
import { PIECE_PART_KINDS } from './editorParts.ts';
import { deleteSetPiece, exportSetPiece, saveSetPiece, setPieceLibraryHasRoom, SET_PIECES_FULL } from './storage.ts';

/** Where a group in hand goes: its middle, its turn, the walls it stands at; `on`: the ground, a floor or a roof (`built`), a table's top (`thing`). */
export interface GroupSpot extends Pick<StandDrop, 'position' | 'yaw' | 'against' | 'tight'> {
  on: 'ground' | 'built' | 'thing';
}

/** A group's own colour for each kind of thing on the save dialog's plan. */
const PLAN_FILL: Partial<Record<MapEntity['kind'], string>> = { prop: '#8a6a3f', block: '#6b7684', door: '#4aa3a0', ladder: '#b99657', light: '#ffd98a' };

/**
 * Prop groups (docs/MAPMAKER_BLOCKS.md section 2; the commands: shared editor/propGroups.ts): the cards in Dress → Props
 * (yours, the shipped ones and the named groups on this map), the ghost that turns its back to the wall it is held at,
 * and Save as prop group….
 */
export class PropGroupTools {
  /** How far R has turned the group in hand (radians): by a wall, from its back to the wall, in quarters. */
  turn = 0;

  constructor(readonly app: EditorApp) {}

  // ---------------------------------------------------------------- the groups there are

  /** A group by its card's name: a shipped or saved one's id, or `map.<group id>` for one on this map. */
  def(id: string): SetPieceDefinition | undefined {
    if (id.startsWith('map.')) return this.fromMap(id);
    const def = this.app.setPieceLib.pieces.get(id) ?? this.app.pieces.myPieces.get(id);
    return def && isPropGroup(def) ? def : undefined;
  }

  /** The group in hand, or undefined. */
  held(): SetPieceDefinition | undefined {
    const t = this.app.tool;
    return t.kind === 'propgroup' ? this.def(t.id) : undefined;
  }

  private mine(): SetPieceDefinition[] {
    return [...this.app.pieces.myPieces.values()].filter(isPropGroup);
  }
  private shipped(): SetPieceDefinition[] {
    return [...this.app.setPieceLib.pieces.values()].filter(isPropGroup);
  }

  /**
   * The named groups on this map that no card of yours or ours stands for already, one a name. (By name and members only:
   * what each holds is read when its card is picked or pictured, not at every edit.)
   */
  private onMap(): { id: string; name: string; count: number; group: MapGroup }[] {
    const { doc } = this.app;
    const named = (doc.groups ?? []).filter((g) => g.name);
    if (!named.length) return [];
    const known = new Set([...this.mine(), ...this.shipped()].map((d) => d.displayName));
    const holds = new Set(doc.entities.filter((e) => PIECE_PART_KINDS.has(e.kind)).map((e) => e.id));
    const byName = new Map<string, { id: string; name: string; count: number; group: MapGroup }>();
    for (const group of named) {
      const name = group.name!;
      if (known.has(name)) continue;
      const twin = byName.get(name);
      if (twin) twin.count++;
      else if (group.members.every((m) => holds.has(m))) byName.set(name, { id: `map.${group.id}`, name, count: 1, group });
    }
    return [...byName.values()];
  }

  private readonly read = new Map<string, { revision: number; group: MapGroup; things: readonly MapEntity[]; def: SetPieceDefinition | undefined }>();
  /** A group of this map as one to put down again; the same one until something in it changes. */
  private fromMap(id: string): SetPieceDefinition | undefined {
    const { doc, history } = this.app;
    const known = this.read.get(id);
    if (known?.revision === history.revision) return known.def;
    const group = doc.groups?.find((g) => g.id === id.slice('map.'.length));
    if (!group?.name) return undefined;
    const members = new Set(group.members);
    const things = doc.entities.filter((e) => members.has(e.id));
    const same = known && known.group === group && known.things.length === things.length && known.things.every((e, i) => e === things[i]);
    let def = known?.def;
    if (!same) {
      const r = propGroupFromSelection(doc, this.selectionOf(group.members), { displayName: group.name, id: `local.map_${group.id.toLowerCase().replace(/[^a-z0-9_]/g, '_')}`.slice(0, 46), library: this.app.placeLib });
      def = 'error' in r ? undefined : r.definition;
    }
    this.read.set(id, { revision: history.revision, group, things, def });
    return def;
  }

  /** Those ids as a selection: a group with tiles or set pieces in it is none of these. */
  private selectionOf(ids: readonly string[]): Selection {
    const want = new Set(ids);
    const { doc } = this.app;
    const setPieces = (doc.setPieces ?? []).filter((p) => want.has(p.id)).map((p) => p.id);
    return { tiles: doc.classicStructure.tiles.filter((t) => want.has(t.id)).map((t) => t.id), entities: doc.entities.filter((e) => want.has(e.id)).map((e) => e.id), ...(setPieces.length ? { setPieces } : {}) };
  }

  // ---------------------------------------------------------------- where it goes

  /**
   * Where a frame goes under the pointer: on what is there, as a prop does (Placing.propSpot), its back to the wall it
   * points at or stands near. Ctrl or Shift: no wall, no grid. Null over nothing at all.
   */
  spotOf(frame: { w: number; d: number }, turn: number): GroupSpot | null {
    const { app } = this;
    if (!app.hoverPoint) return null;
    const free = app.freePlacing();
    const step = app.snapStep(0.25);
    const snap = (v: number) => (free ? Math.round(v * 100) / 100 : Math.round(v / step) * step);
    const boxes = app.placing.surfaceBoxes();
    const drop = app.ray ? standDrop(app.ray.origin, app.ray.dir, boxes, app.shownGround, frame, { turn, snap, walls: !free }) : null;
    if (drop && drop.hit.distance <= app.placing.planeDistance()) return { position: drop.position, yaw: drop.yaw, against: drop.against, tight: drop.tight, on: drop.on === 'ground' ? 'ground' : this.isLoose(drop.sourceId) ? 'thing' : 'built' };
    return { position: [snap(app.hoverPoint.x), app.level * app.doc.classicStructure.levelHeight, snap(app.hoverPoint.z)], yaw: turn, against: [], tight: false, on: 'built' };
  }

  /** Whether what carries something is a thing of the map (a table), not a floor or the ground. */
  private isLoose(sourceId: string | null): boolean {
    return !!sourceId && this.app.viewDoc.entities.some((e) => e.id === sourceId && e.kind === 'prop');
  }

  private spotFor: { key: string; spot: GroupSpot | null } | null = null;
  /** Where the group in hand goes: worked out once per pointer place and map. */
  spot(): GroupSpot | null {
    const { app } = this;
    const def = this.held();
    const p = app.hoverPoint;
    if (!def || !p || app.looking) return null;
    const key = [def.id, p.x, p.y, p.z, app.ray?.dir.x, app.ray?.dir.y, app.level, app.showAll, this.turn, app.freePlacing(), app.history.revision].join();
    if (this.spotFor?.key !== key) this.spotFor = { key, spot: this.spotOf(propGroupFrame(def, app.placeLib), this.turn) };
    return this.spotFor.spot;
  }

  /** The see-through things under the pointer, at the heights they would stand at. */
  ghost(): { key: string; entities: MapEntity[] } | null {
    const def = this.held();
    const spot = def && this.spot();
    if (!def || !spot) return null;
    return { key: `propgroup:${def.id}:${this.app.pieces.versionOf(def)}:${this.app.doc.classicStructure.theme}`, entities: propGroupThere(this.app.doc, def, spot, { settle: spot.on !== 'thing', view: this.app.viewDoc, library: this.app.placeLib }) };
  }

  /** The status line: "Sink row · 4 things · against the north wall". */
  says(): string {
    const def = this.held();
    const spot = this.spot();
    return def ? [def.displayName, plural(def.parts.length, 'thing'), spot && standSays(spot)].filter(Boolean).join(' · ') : '';
  }

  /** The click: ordinary things in a group of its name, picked, and the group still in hand. */
  place(): void {
    const def = this.held();
    const spot = def && this.spot();
    if (!def || !spot) return;
    const r = placePropGroupCommand(this.app.doc, def, spot, { settle: spot.on !== 'thing', view: this.app.viewDoc, library: this.app.placeLib });
    if (this.app.run(`Place ${def.displayName}`, 'error' in r ? r : r.command) && !('error' in r)) this.app.setSelection(r.selection);
  }

  // ---------------------------------------------------------------- the cards

  private grids: { mine: HTMLElement; shipped: HTMLElement; map: HTMLElement; info: HTMLElement } | null = null;
  private drawn: { mine: string; map: string; keys: { mine: string[]; map: string[] } } = { mine: '', map: '', keys: { mine: [], map: [] } };

  /** Dress → Props, first: the panel of the group in hand, the shipped groups, yours, and those on this map. */
  buildPalette(pane: HTMLElement): void {
    const { palette } = this.app;
    const info = document.createElement('div');
    info.id = 'ed-pg-info';
    info.className = 'ed-sp-info';
    info.hidden = true;
    pane.append(info);
    const shipped = palette.group(pane, 'propgroups:shipped', 'Prop groups', { open: false, note: 'A few props put down together, their back to the wall you point at. On the map they are ordinary props in a group: move them as one, Alt-click one of them, or Ungroup.' });
    shipped.id = 'ed-pg-shipped';
    for (const def of this.shipped()) this.card(shipped, def.id, def.displayName, def);
    const mine = palette.group(pane, 'propgroups:mine', 'My prop groups', { open: false, note: 'Yours, kept in this browser. Make one: select two props or more, then Save as prop group…' });
    mine.id = 'ed-pg-mine';
    const map = palette.group(pane, 'propgroups:map', 'Prop groups on this map', { open: false, note: 'The groups on this map that have a name (select a group and type one). Pick a card to put the same down again.' });
    map.id = 'ed-pg-map';
    const actions = document.createElement('div');
    actions.className = 'ed-row ed-sp-actions';
    const save = button('Save as prop group…', () => this.saveDialog());
    save.id = 'ed-pg-save';
    save.title = 'Keep the selected props, blocks, doors, ladders and lights as a group of yours';
    const imp = button('Import…', () => $('ed-sp-import-file').click());
    imp.id = 'ed-pg-import';
    imp.title = 'Add prop groups from a file someone exported: checked before they go in';
    actions.append(save, imp);
    mine.after(actions);
    this.grids = { mine, shipped, map, info };
    this.render(true);
  }

  /** A group's card; `onMap`: one of this map's groups, so many of that name. Returns its key. */
  private card(grid: HTMLElement, id: string, name: string, def: SetPieceDefinition | null, onMap?: { count: number; group: MapGroup }): string {
    const b = document.createElement('button');
    b.className = 'tile-btn prop-btn';
    const key = `propgroup:${id}`;
    b.dataset.tool = key;
    const size = def && propGroupFrame(def, this.app.placeLib);
    const things = plural(def ? def.parts.length : onMap!.group.members.length, 'thing');
    b.title = [name, def?.blurb ?? '', size ? `${things} · ${size.w.toFixed(1)} × ${size.d.toFixed(1)} m` : things, onMap ? `${onMap.count} on this map` : id.startsWith('local.') ? 'Yours (this browser)' : ''].filter(Boolean).join('\n');
    b.append(document.createTextNode(name));
    b.addEventListener('click', () => this.app.setTool({ kind: 'propgroup', id }));
    grid.append(b);
    const models = [...new Set((def?.parts ?? []).flatMap((p) => (p.kind === 'prop' ? [getProp(p.model)?.displayName ?? ''] : [])))];
    this.app.palette.register(b, { key, name, tags: `prop group ${def ? `${def.category} ${def.blurb ?? ''} ${models.join(' ')}` : 'on this map'} ${id.startsWith('setpiece.') ? '' : 'my own custom saved'}`, picture: true });
    return key;
  }

  /** Yours and this map's drawn again where they changed (your library, an edit), and the panel of the group in hand. */
  render(force = false): void {
    const g = this.grids;
    if (!g) return;
    const mine = this.mine();
    const map = this.onMap();
    const keys = { mine: String(this.app.pieces.myPiecesRev), map: map.map((x) => `${x.id}:${x.name}:${x.count}`).join() };
    for (const which of ['mine', 'map'] as const) {
      if (!force && this.drawn[which] === keys[which]) continue;
      this.drawn[which] = keys[which];
      for (const k of this.drawn.keys[which]) this.app.palette.unregister(k);
      g[which].replaceChildren();
      this.drawn.keys[which] = which === 'mine' ? mine.map((d) => this.card(g.mine, d.id, d.displayName, d)) : map.map((x) => this.card(g.map, x.id, x.name, null, x));
      g[which].closest<HTMLElement>('.ed-group')?.classList.toggle('ed-pg-none', !this.drawn.keys[which].length);
      this.app.palette.refresh();
    }
    const held = this.app.tool.kind === 'propgroup' ? this.app.tool.id : null;
    for (const b of document.querySelectorAll<HTMLElement>('#ed-pg-mine [data-tool], #ed-pg-map [data-tool]')) b.classList.toggle('active', !!held && b.dataset.tool === `propgroup:${held}`);
    // (The group in hand is gone: deleted, or undone off the map.)
    if (held && !this.def(held)) return void this.app.setTool({ kind: 'select' });
    this.renderInfo();
  }

  private infoFor = '';
  /** The panel of the group in hand: what it is, how R and Ctrl work, and what one can do with one's own. */
  private renderInfo(): void {
    const el = this.grids?.info;
    if (!el) return;
    const id = this.app.tool.kind === 'propgroup' ? this.app.tool.id : '';
    const def = this.held();
    const key = def ? `${id}:${this.app.pieces.myPiecesRev}:${this.app.pieces.versionOf(def)}` : '';
    if (key === this.infoFor) return;
    this.infoFor = key;
    el.hidden = !def;
    el.replaceChildren();
    if (!def) return;
    const { w, d } = propGroupFrame(def, this.app.placeLib);
    const head = document.createElement('div');
    head.className = 'ed-sp-head';
    head.innerHTML = '<b></b><small></small>';
    head.querySelector('b')!.textContent = def.displayName;
    head.querySelector('small')!.textContent = `${plural(def.parts.length, 'thing')} · ${w.toFixed(1)} × ${d.toFixed(1)} m`;
    el.append(head, small('Point at a wall and it turns its back to it; in a corner it touches both walls. R turns it, Ctrl frees it.'));
    const acts = document.createElement('div');
    acts.className = 'buttons';
    if (id.startsWith('local.')) {
      const exp = button('Export…', () => exportSetPiece(def));
      exp.id = 'ed-pg-export';
      exp.title = 'Download it as a file (Import adds it in another browser)';
      const del = button('Delete from my prop groups', () => {
        if (!confirm(`Delete "${def.displayName}" from your prop groups in this browser? What is on your maps stays as it is.`)) return;
        deleteSetPiece(def.id);
        this.app.setTool({ kind: 'select' });
        this.app.pieces.loadMyPieces();
        this.app.toast(`Deleted "${def.displayName}" from your prop groups`);
      });
      del.id = 'ed-pg-delete';
      acts.append(exp, del);
    } else if (id.startsWith('map.')) {
      const keep = button('Keep in my prop groups', () => this.keep({ ...def, id: this.app.pieces.freeLocalId(`local.${def.displayName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40) || 'group'}`) }));
      keep.id = 'ed-pg-keep';
      acts.append(keep);
    }
    if (acts.childElementCount) el.append(acts);
  }

  /** Into your library, and its card in view. False (and said) when there is no room. */
  private keep(def: SetPieceDefinition): boolean {
    if (!setPieceLibraryHasRoom(def.id)) return void this.app.toast(SET_PIECES_FULL, true), false;
    if (!saveSetPiece(def)) return void this.app.toast('Could not save to browser storage: free some space, or Export your maps', true), false;
    this.app.pieces.loadMyPieces();
    this.app.showPane('props');
    const card = document.querySelector<HTMLElement>(`#ed-props [data-tool="${CSS.escape(`propgroup:${def.id}`)}"]`);
    if (card) this.app.palette.reveal(card);
    this.app.toast(`Saved "${def.displayName}" to My prop groups: pick it there to put it down in any map`);
    return true;
  }

  // ---------------------------------------------------------------- saving one

  /** What of the selection a group holds, the whole of the groups it touches; null (and said) when that is nothing. */
  private chosen(): { sel: Selection; left: string[] } | null {
    const { doc } = this.app;
    if (!this.app.selCount()) return void this.app.toast('Select what the group is made of first: drag a box over it with Select (on empty ground), Shift+click adds', true), null;
    const whole = withGroups(doc, this.app.selection);
    const ids = new Set(selectionIds(whole));
    const things = doc.entities.filter((e) => ids.has(e.id));
    const held = things.filter((e) => PIECE_PART_KINDS.has(e.kind));
    // (Tiles and set pieces: the command says why not.)
    const sel: Selection = { tiles: whole.tiles, entities: held.map((e) => e.id), ...(whole.setPieces?.length ? { setPieces: whole.setPieces } : {}) };
    return { sel, left: [...new Set(things.filter((e) => !held.includes(e)).map((e) => e.kind))] };
  }

  /** Save as prop group…: its name, and the group from above with its back marked, the wall it stands at; Turn it if that is another side. */
  saveDialog(): void {
    const chosen = this.chosen();
    if (!chosen) return;
    const { sel, left } = chosen;
    const { doc } = this.app;
    const dialog = $<HTMLDialogElement>('ed-pg-save-dialog');
    const name = $<HTMLInputElement>('ed-pg-save-name');
    const ok = $<HTMLButtonElement>('ed-pg-save-ok');
    const group = doc.groups?.find((g) => g.name && g.members.every((m) => sel.entities.includes(m)) && g.members.length === sel.entities.length);
    name.value = group?.name ?? 'My prop group';
    let facing = propGroupBack(doc, sel, this.app.placeLib);
    const make = () => propGroupFromSelection(doc, sel, { displayName: name.value, facing, library: this.app.placeLib });
    const show = () => {
      const r = make();
      const bad = 'error' in r;
      $('ed-pg-save-why').textContent = bad ? `Can't save it: ${r.error}` : '';
      $('ed-pg-save-plan').replaceChildren(...(bad ? [] : [this.plan(r.definition)]));
      $<HTMLButtonElement>('ed-pg-save-turn').disabled = bad;
      ok.disabled = bad;
      if (bad) return void ($('ed-pg-save-summary').textContent = '');
      const { w, d } = propGroupFrame(r.definition, this.app.placeLib);
      $('ed-pg-save-summary').textContent = `${plural(r.definition.parts.length, 'thing')} · ${w.toFixed(1)} m wide, ${d.toFixed(1)} m deep${left.length ? ` · left out: ${left.join(', ')} (a prop group holds props, blocks, doors, ladders and lights)` : ''}`;
    };
    $('ed-pg-save-turn').onclick = () => {
      facing += Math.PI / 2;
      show();
    };
    name.oninput = show;
    ok.onclick = () => {
      const r = make();
      if ('error' in r) return;
      if (this.keep({ ...r.definition, id: this.app.pieces.freeLocalId(r.definition.id) })) dialog.close();
    };
    $('ed-pg-save-cancel').onclick = () => dialog.close();
    show();
    dialog.showModal();
    name.select();
  }

  /** The group from above, its back at the top against the wall it will stand at. */
  private plan(def: SetPieceDefinition): SVGElement {
    const NS = 'http://www.w3.org/2000/svg';
    const { w, d } = propGroupFrame(def, this.app.placeLib);
    const scale = Math.min(300 / Math.max(w, 0.5), 170 / Math.max(d, 0.5), 160);
    const [width, height] = [340, d * scale + 58];
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${width} ${height.toFixed(1)}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', `${def.displayName} from above, its back to the wall`);
    const add = (tag: string, attrs: Record<string, string | number>, text?: string) => {
      const n = document.createElementNS(NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      if (text) n.textContent = text;
      svg.append(n);
      return n;
    };
    add('rect', { x: 6, y: 20, width: width - 12, height: 8, fill: 'currentColor', opacity: 0.55 });
    add('text', { x: width / 2, y: 14, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' }, 'the wall behind it');
    // (Seen from above with the wall at the top: what is to the right of one who faces the wall is to the right here.)
    const at = (x: number, z: number): [number, number] => [width / 2 - x * scale, 30 + (z + d / 2) * scale];
    const things = propGroupThere({ ...this.app.doc, terrain: null }, def, { position: [0, 0, 0], yaw: 0 }, { library: this.app.placeLib }).sort((a, b) => a.position[1] - b.position[1]);
    for (const e of things) {
      const size = e.kind === 'prop' ? (getProp(e.model)?.size ?? [0.5, 0.5, 0.5]).map((v) => v * e.scale) : e.kind === 'block' ? e.size : e.kind === 'door' ? [2, 3, 0.2] : [0.3, 0.3, 0.3];
      const yaw = 'yaw' in e ? e.yaw : 0;
      const corners = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([sx, sz]) => {
        const [ox, oz] = yawXZ((sx * size[0]!) / 2, (sz * size[2]!) / 2, yaw);
        return at(e.position[0] + ox, e.position[2] + oz).map((v) => v.toFixed(1)).join(',');
      });
      const shape = add('polygon', { points: corners.join(' '), fill: PLAN_FILL[e.kind] ?? '#8a6a3f', 'fill-opacity': 0.85, stroke: '#10151c', 'stroke-width': 1 });
      const title = document.createElementNS(NS, 'title');
      title.textContent = e.kind === 'prop' ? (getProp(e.model)?.displayName ?? 'Prop') : e.kind;
      shape.append(title);
    }
    add('text', { x: width / 2, y: height - 8, 'text-anchor': 'middle', 'font-size': 12, fill: 'currentColor' }, '▼ its front');
    return svg;
  }
}
