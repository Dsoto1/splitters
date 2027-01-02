import {
  EditHistory,
  designIssues,
  designTestStart,
  designedStructure,
  designerMap,
  emptySelection,
  isBuilding,
  movedInFrame,
  pruneSelection,
  saveStructureCommand,
  structureIdFor,
  type BuildingData,
  type DesignPlace,
  type MapDocument,
  type SetPieceDefinition,
  type Selection,
  type StructureSave,
} from '@tiletrigger/shared';
import type { EditorApp } from './editorApp.ts';
import type { ParkedView } from './editorView.ts';
import { $, button, h2, small } from './editorDom.ts';
import { saveSetPiece, setPieceLibraryHasRoom } from './storage.ts';
import { DesignerVisuals } from './designerVisuals.ts';

type Built = SetPieceDefinition & { building: BuildingData };

/** What the map was showing when the designer opened: back to it on Back to map. */
interface MapView {
  history: EditHistory;
  listener: EditHistory['onChange'];
  selection: Selection;
  level: number;
  camera: { x: number; y: number; z: number; yaw: number; pitch: number };
  /** The map's revision and whether it was saved then (Back to map keeps a clean map clean). */
  revision: number;
  clean: boolean;
  /** What the view had worked out for the map (EditorView.park). */
  view: ParkedView;
}

/** The structure being designed. */
interface Session {
  /** The definition as the map (or the library) had it; null for a new structure. */
  prev: Built | null;
  /** Its name and id once saved (or as opened, when saved before). */
  name: string | null;
  id: string | null;
  /** Where it stood on the scratch ground as it was opened, or at the last Save. */
  place: DesignPlace;
  /** A name given in the inspector (its Name row) since the last Save: a new structure's first Save suggests it. */
  renamed?: string;
  /** The thumbnail's camera angle (Use this view), or undefined to keep the one it had. */
  thumb?: { yaw: number; pitch: number };
  /** The scratch revision at the last save (or when opened): Back to map asks when it moved on. */
  cleanRevision: number;
  saves: number;
}

/**
 * The Structure Designer (MapMaker step 1.5 part B1; docs/STRUCTURE_DESIGNER.md sections 1 to 3 and 15): a mode of
 * MapMaker in which the map is put away (kept, with its undo history) and one structure is designed on its own scratch
 * ground (shared editor/structureDesign.ts), with the same tools, its own undo history, and Save as one undo step on
 * the map that updates every linked copy. The top bar turns amber, "Structure Designer · Gatehouse", with Back to map,
 * Save and Test structure.
 */
export class StructureDesigner {
  on = false;
  private map: MapView | null = null;
  private session: Session | null = null;
  private readonly visuals: DesignerVisuals;

  constructor(readonly app: EditorApp) {
    this.visuals = new DesignerVisuals(app);
    $('ed-design-back').addEventListener('click', () => this.back());
    $('ed-design-save').addEventListener('click', () => this.save());
    $('ed-design-test').addEventListener('click', () => this.test());
  }

  /** The map being made (the designer's own scratch map is `app.doc` while it is open). */
  get mapDoc(): MapDocument {
    return this.map?.history.doc ?? this.app.doc;
  }

  /** The map's undo history (Save writes there). */
  get mapHistory(): EditHistory {
    return this.map?.history ?? this.app.history;
  }

  /** The structure's name as the top bar shows it (one given in the inspector at once, before Save writes it). */
  get name(): string {
    return this.session?.renamed ?? this.session?.name ?? 'New structure';
  }

  /** The name the inspector shows while designing: as given there, as saved, else what the first Save suggests. */
  get givenName(): string {
    const s = this.session;
    return s?.renamed ?? s?.name ?? s?.prev?.displayName ?? 'My structure';
  }

  /** The inspector's Name row while designing: the structure's name from the next Save on. An undo step like any other. */
  rename(name: string): void {
    const s = this.session;
    const n = name.trim().slice(0, 60);
    if (!s || !n || n === this.givenName) return this.app.inspector.renderInspector();
    const was = s.renamed ?? s.name ?? undefined;
    const call = (to: string | undefined) => {
      s.renamed = to === s.name ? undefined : to;
      this.syncBar();
      this.app.inspector.renderInspector();
      this.app.outliner.update(true);
    };
    this.app.history.execute('Rename structure', { kind: 'batch', commands: [] }, { undo: () => call(was), redo: () => call(n) });
    call(n);
  }

  /** Unsaved changes in the designer (Back to map asks). */
  get dirty(): boolean {
    const s = this.session;
    return !!s && (this.app.history.revision !== s.cleanRevision || s.thumb !== undefined || s.renamed !== undefined);
  }

  /** Every frame while open: the ground line's label follows the view. */
  frame(): void {
    if (this.on) this.visuals.frame();
  }

  /**
   * Open the designer (section 1): `def` a structure (from a placed copy's Open in designer, or a My structures card's
   * Edit in designer), or null for + New structure. A building never saved opens too; its first Save names it.
   */
  open(def: SetPieceDefinition | null): void {
    if (this.on) return this.app.toast('The Structure Designer is open already: Back to map first', true);
    if (def && !isBuilding(def)) return this.app.toast(`${def.displayName} isn't a structure (a building made of parts)`, true);
    const app = this.app;
    // (LONG-BUILDING) A building in sections has no one piece to open: it is drawn on the map.
    const placed = def && app.doc.setPieces?.find((p) => p.piece === def.id);
    if (placed && app.sectionsOf(placed.id).length > 1) return app.toast(`${def.displayName} is in sections on this map, more than the Structure Designer's one piece holds: use the Build tool on the map`, true);
    const t0 = performance.now();
    app.plan.exit();
    // The map's Logic panel stays with the map (the experience review 2026-12-07: it stayed open over the designer).
    app.logic.close();
    if (app.inPlace) app.editInPlace(null);
    const history = app.history;
    const doc = history.doc;
    const v = app.view;
    this.map = {
      history,
      listener: history.onChange,
      selection: app.selection,
      level: app.level,
      camera: { x: v.camera.position.x, y: v.camera.position.y, z: v.camera.position.z, yaw: v.yaw, pitch: v.pitch },
      revision: history.revision,
      clean: !app.saving.isDirty(),
      view: v.park(),
    };
    // The map's own copy of the structure when it has one (its copies stand in that frame), else the library's.
    const prev = def ? ((doc.setPieceDefs?.find((d) => d.id === def.id) as Built | undefined) ?? (def as Built)) : null;
    // (The styles of your own it wears: the map's, and your library's for one the map hasn't got.)
    const mine = [...app.pieces.myLooks.values()].filter((l) => !doc.lookDefs?.some((x) => x.id === l.id));
    const start = designerMap(prev, { theme: doc.classicStructure.theme, groundTheme: doc.terrain?.groundTheme, timeOfDay: doc.timeOfDay ?? null, map: doc, looks: [...(doc.lookDefs ?? []), ...mine] });
    const scratch = new EditHistory(start.doc);
    // (Revisions go on from the map's, so nothing keyed on one mistakes the scratch map for the map.)
    scratch.revision = history.revision + 1;
    history.onChange = null;
    scratch.onChange = this.map.listener;
    app.history = scratch;
    this.map.listener?.({ reset: start.doc });
    // Saved before (it has a rev): its name and id stay; a building never saved is named at its first Save (question 8a).
    const saved = !!prev && prev.building.rev !== undefined && prev.id.startsWith('local.');
    this.session = { prev, name: saved ? prev!.displayName : null, id: saved ? prev!.id : null, place: { origin: start.origin, at: start.at }, cleanRevision: scratch.revision, saves: 0 };
    this.on = true;
    $('editor').classList.add('designing');
    this.syncBar();
    app.adoptSelection(emptySelection());
    app.setLevel(0, true);
    v.resetView({ x: 0, y: 0, z: 0 });
    app.refresh(true);
    // The Outliner lists the structure's things now (designerOutline), whatever it drew a moment ago.
    app.outliner.update(true);
    this.visuals.show(start.doc);
    app.showPane('parts');
    app.buildTool();
    this.openMs = performance.now() - t0;
    app.toast(prev ? `Structure Designer: ${prev.displayName} · Save updates every copy on the map · ◀ Back to map leaves` : 'Structure Designer: a new structure on its own ground · draw a Room (Shift+O) · Save names it');
  }

  /** How long the last open took (ms; `pnpm perf:mapmaker`). */
  openMs = 0;

  /** The top bar's amber line: "Structure Designer · Gatehouse". */
  private syncBar(): void {
    $('ed-design-name').textContent = this.name;
    const s = this.session;
    $('ed-design-rev').textContent = s?.prev?.building.rev ? `rev ${s.prev.building.rev}` : 'not saved yet';
  }

  /**
   * Save (Ctrl+S; section 3): the first time it asks a name. The structure goes in the map's `setPieceDefs` (one undo
   * step on the map, "Gatehouse changed: 3 copies") and in this browser's library; every linked copy updates, moved
   * where it grew west or south so none jumps. `then` runs once saved (Save and go back).
   */
  save(then?: () => void, name?: string): void {
    const s = this.session;
    if (!this.on || !s) return;
    const d = designedStructure(this.app.doc, this.app.placeLib);
    if (!d) return this.app.toast("Nothing to save yet: draw a Room (Parts tab, Shift+O)", true);
    const errors = designIssues(this.app.doc, this.app.placeLib).filter((i) => i.severity === 'error');
    if (errors.length) return this.app.toast(`Can't save: ${errors[0]!.message}`, true);
    // (`name`: the first Save's name given, no dialog: `pnpm perf:mapmaker` and the flows' own steps.)
    if (!s.name && name) return this.commit(name.trim().slice(0, 60), then);
    if (!s.name) return this.nameDialog(this.givenName, (n) => this.commit(n, then));
    this.commit(s.renamed ?? s.name, then);
  }

  /** `local.<name>` free in the map and the library (a name taken gets _2, _3…). */
  private freeId(name: string): string {
    const base = structureIdFor(name);
    const taken = (x: string) => this.app.pieces.myPieces.has(x) || !!this.mapDoc.setPieceDefs?.some((d) => d.id === x);
    if (!taken(base)) return base;
    for (let i = 2; ; i++) {
      const next = `${base.slice(0, 46 - String(i).length)}_${i}`;
      if (!taken(next)) return next;
    }
  }

  private commit(name: string, then?: () => void): void {
    const s = this.session!;
    const t0 = performance.now();
    const d = designedStructure(this.app.doc, this.app.placeLib)!;
    const id = s.id ?? this.freeId(name);
    const map = this.mapHistory;
    const looks = this.app.doc.lookDefs ?? [];
    let r: StructureSave;
    try {
      r = saveStructureCommand(map.doc, d, { id, displayName: name, prev: s.prev, moved: movedInFrame(s.place, d), looks, ...(s.thumb ? { thumb: s.thumb } : {}) });
      if (r.refused) return this.app.toast(`Can't save: ${r.refused}`, true);
      // (Undo on the map takes its copies back, not your library's: said then, and Update to rev N is on its card.)
      const rev = r.def.building.rev;
      map.execute(r.label, r.command, { undo: () => (this.app.pieces.myPieces.get(id)?.building?.rev === rev ? `My structures keeps rev ${rev}` : undefined) });
    } catch (e) {
      return this.app.toast(`Can't save: ${(e as Error).message}`, true);
    }
    s.prev = r.def;
    s.name = name;
    s.renamed = undefined;
    s.id = id;
    s.place = { origin: d.origin, at: d.at };
    s.thumb = undefined;
    s.cleanRevision = this.app.history.revision;
    s.saves++;
    this.saveMs = performance.now() - t0;
    const room = setPieceLibraryHasRoom(r.def.id);
    const kept = saveSetPiece(r.def);
    this.app.pieces.keepLooksOf([r.def], looks);
    this.app.pieces.loadMyPieces();
    this.syncBar();
    this.app.inspector.renderInspector();
    this.app.outliner.update(true);
    this.app.toast(`Saved ${name} · rev ${r.def.building.rev}${r.copies ? ` · ${r.copies} cop${r.copies === 1 ? 'y' : 'ies'} on the map updated` : ' · in My structures'}${kept ? '' : room ? ' · the browser refused it: it is in this map only' : ' · My set pieces is full (delete one to make room): it is in this map only'}`);
    then?.();
  }

  /** How long the last Save took on the map (ms; `pnpm perf:mapmaker`). */
  saveMs = 0;

  /** The first Save's name (1–60 characters). */
  private nameDialog(suggest: string, done: (name: string) => void): void {
    const dialog = document.createElement('dialog');
    dialog.id = 'ed-design-name-dialog';
    dialog.className = 'ed-dialog';
    dialog.innerHTML = `<form method="dialog"><h2>Save structure</h2><p class="ed-note">Its name in My structures (this map and your library). Every copy on the map takes each Save.</p><label>Name <input id="ed-design-name-input" maxlength="60" required></label><div class="buttons"><button type="button" id="ed-design-name-cancel">Cancel</button><button type="submit" id="ed-design-name-ok" class="primary">Save</button></div></form>`;
    $('editor').append(dialog);
    const input = dialog.querySelector<HTMLInputElement>('input')!;
    input.value = suggest.slice(0, 60);
    const close = () => {
      dialog.close();
      dialog.remove();
    };
    dialog.querySelector('#ed-design-name-cancel')!.addEventListener('click', close);
    dialog.querySelector('form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) return;
      close();
      done(name);
    });
    dialog.addEventListener('cancel', () => dialog.remove());
    dialog.showModal();
    input.select();
  }

  /** ◀ Back to map: with unsaved changes it asks first (Save and go back, Discard, Keep designing). */
  back(): void {
    if (!this.on) return;
    if (!this.dirty) return this.close();
    const dialog = document.createElement('dialog');
    dialog.id = 'ed-design-back-dialog';
    dialog.className = 'ed-dialog';
    dialog.innerHTML = `<h2>Unsaved changes to ${this.name.replace(/[<>&"]/g, '')}</h2><p class="ed-note">The map's copies change only on Save.</p><div class="buttons"><button type="button" id="ed-design-keep">Keep designing</button><button type="button" id="ed-design-discard">Discard</button><button type="button" id="ed-design-saveback" class="primary">Save and go back</button></div>`;
    $('editor').append(dialog);
    const done = (then?: () => void) => {
      dialog.close();
      dialog.remove();
      then?.();
    };
    dialog.querySelector('#ed-design-keep')!.addEventListener('click', () => done());
    dialog.querySelector('#ed-design-discard')!.addEventListener('click', () => done(() => this.close()));
    dialog.querySelector('#ed-design-saveback')!.addEventListener('click', () => done(() => this.save(() => this.close())));
    dialog.addEventListener('cancel', () => dialog.remove());
    dialog.showModal();
  }

  /** Back to the map as it was (its view, selection and level), with every Save already on it. */
  close(): void {
    const m = this.map;
    const s = this.session;
    if (!this.on || !m || !s) return;
    const app = this.app;
    const scratch = app.history;
    m.history.revision = Math.max(m.history.revision, scratch.revision) + 1;
    m.history.onChange = m.listener;
    app.history = m.history;
    app.view.unpark(m.view);
    m.listener?.({ reset: m.history.doc });
    // A clean map that took no Save stays clean.
    if (m.clean && !s.saves) app.saving.savedRevision = m.history.revision;
    this.on = false;
    this.map = null;
    this.session = null;
    this.visuals.hide();
    $('editor').classList.remove('designing');
    app.adoptSelection(pruneSelection(m.history.doc, m.selection));
    app.setLevel(m.level, true);
    app.view.camera.position.set(m.camera.x, m.camera.y, m.camera.z);
    app.view.yaw = m.camera.yaw;
    app.view.pitch = m.camera.pitch;
    app.view.applyCamera();
    app.refresh(true);
    app.outliner.update(true);
    if (s.saves) app.saving.scheduleAutosave();
    app.setTool({ kind: 'select' });
    const n = s.id ? (m.history.doc.setPieces ?? []).filter((p) => p.piece === s.id).length : 0;
    app.toast(s.saves ? `Back to the map · ${s.name}${n ? `: ${n} cop${n === 1 ? 'y' : 'ies'} updated` : ' is in My structures: pick it and click the map to place it'}` : 'Back to the map');
  }

  /** Test structure (section 8): the structure alone on its ground, you just outside its first outer door. */
  test(): void {
    if (!this.on) return;
    const at = designTestStart(this.app.doc, this.app.placeLib);
    this.app.test({ pos: at.pos, yaw: at.yaw, pitch: 0 });
  }

  /** Use this view for the thumbnail: the designer's camera angle (yaw and pitch only), kept with the next Save. */
  useView(): void {
    const v = this.app.view;
    this.session!.thumb = { yaw: Math.round(v.yaw * 1000) / 1000, pitch: Math.max(-1.5, Math.min(0, Math.round(v.pitch * 1000) / 1000)) };
    this.app.toast('Thumbnail angle kept: Save to keep it with the structure');
    this.app.inspector.renderInspector();
  }

  /** The designer's part of the inspector: its name and rev, its issues, Save, Test structure, the thumbnail's view, Back to map. */
  panel(): HTMLElement {
    const s = this.session!;
    const el = document.createElement('section');
    el.id = 'ed-design-panel';
    el.className = 'ed-design-panel';
    el.append(h2(`Structure Designer · ${this.name}`));
    const rev = s.prev?.building.rev;
    el.append(small(`${rev ? `rev ${rev}` : 'Not saved yet'}${this.dirty ? ' · unsaved changes' : ''} · its own ground at 0.00 m · PgUp/PgDn: levels, basements below Ground`));
    const issues = designIssues(this.app.doc, this.app.placeLib);
    const list = document.createElement('ul');
    list.id = 'ed-design-issues';
    list.className = 'ed-design-issues';
    for (const i of issues) {
      const li = document.createElement('li');
      li.className = `is-${i.severity}`;
      li.textContent = i.message;
      list.append(li);
    }
    if (!issues.length) {
      const li = document.createElement('li');
      li.className = 'is-ok';
      li.textContent = 'No issues';
      list.append(li);
    }
    el.append(list);
    const acts = document.createElement('div');
    acts.className = 'buttons';
    const save = button('Save (Ctrl+S)', () => this.save());
    save.id = 'ed-design-panel-save';
    const test = button('Test structure', () => this.test());
    test.id = 'ed-design-panel-test';
    test.title = 'Play the structure alone on its ground, starting at its first outer door (nothing of it is saved)';
    const view = button(s.thumb ? 'Thumbnail: this view ✓' : 'Use this view for the thumbnail', () => this.useView());
    view.id = 'ed-design-thumb';
    view.title = "My structures' picture from the camera's angle now (yaw and pitch); else a three-quarter view from the south-east";
    const back = button('◀ Back to map', () => this.back());
    back.id = 'ed-design-panel-back';
    acts.append(save, test, view, back);
    el.append(acts);
    return el;
  }
}
