import {
  emptySelection,
  isRetiredMap,
  newId,
  type MapDocument,
} from '@tiletrigger/shared';
import { loadBuiltInMap, MAP_INDEX } from '../mapIndex.ts';
import { builtInNewerThanPublished, publishedMaps } from '../publishedMaps.ts';
import type { EditorApp } from './editorApp.ts';
import { $, button, escapeHtml } from './editorDom.ts';
import { NEW_MAP_SIZES, SHIPPED_IDS, STARTER_TERRAIN } from './editorParts.ts';
import { layoutWithSetup, newMapFromSetup, padDialog, radioArrows, setupFields } from './newMapSetup.ts';
import { libraryThumb } from './libraryThumbs.ts';
import {
  clearDraft,
  deleteFromLibrary,
  duplicateInLibrary,
  inLibrary,
  isUnreadable,
  listDrafts,
  listLibrary,
  mapVersions,
  newestReadableVersion,
  openFromLibrary,
  readDraft,
  readVersion,
  renameInLibrary,
  saveToLibrary,
  writeDraft
} from './storage.ts';
import { templatePicker } from './templatePicker.ts';
import { sayFormatIssue } from './saveProblems.ts';
import { rememberEditorMap, type EditorResume } from '../editorResume.ts';

/** Saving and loading the map: drafts kept while unsaved, Save, Quit, New, Open… and replacing the document being edited (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class MapSaving {
  constructor(readonly app: EditorApp) {}

  savedRevision = 0;
  autosaveTimer?: number;

  // ---------------------------------------------------------------- persistence / test

  isDirty(): boolean {
    return this.app.history.revision !== this.savedRevision;
  }

  scheduleAutosave(): void {
    clearTimeout(this.autosaveTimer);
    this.autosaveTimer = window.setTimeout(() => this.flushDraft(), 400);
  }

  /** A draft write failed and the person was told (once, until one succeeds again). */
  draftFailed = false;
  /** Draft writes in flight (the e2e flows and tests wait for them). */
  draftWrites: Promise<boolean> = Promise.resolve(true);

  /**
   * Write the draft now: unsaved changes are kept, a clean map has none. One row in IndexedDB (no other draft read);
   * a write the browser refuses says so in a toast (once, until one goes through again).
   */
  flushDraft(): void {
    clearTimeout(this.autosaveTimer);
    this.autosaveTimer = undefined;
    // (While the Structure Designer is open the map is put away: its draft is the map's, never the scratch map.)
    if (this.app.designer?.on) {
      if (this.app.designer.mapHistory.revision !== this.savedRevision) void writeDraft(this.app.designer.mapDoc).catch(() => false);
      return;
    }
    if (this.isDirty()) {
      const write = writeDraft(this.app.doc).catch(() => false);
      this.draftWrites = write.then((r) => {
        // (Audit E01) A draft that would not open again is not written: the last readable draft stays.
        if (isUnreadable(r)) {
          if (!this.draftFailed) this.app.toast(`Draft not kept: the map would not open again (${sayFormatIssue(r.unreadable[0])}). Undo that change; your last draft is kept`, true);
          this.draftFailed = true;
          return false;
        }
        if (!r && !this.draftFailed) this.app.toast("Couldn't keep a draft of your changes in this browser's storage: Save or Export to keep them", true);
        this.draftFailed = !r;
        return r;
      });
    } else void clearDraft(this.app.doc.metadata.id);
    this.remember();
  }

  /** This tab's note of the map being made, for a reload to come back to (editorResume.ts). */
  remember(): void {
    const m = this.app.doc.metadata;
    rememberEditorMap({ id: m.id, name: m.name, ...(m.parentId ? { parentId: m.parentId } : {}) });
  }

  /**
   * After a reload of the tab (MapMaker or its Test was open): the map that was being made, as it was. Its unsaved
   * draft first (still unsaved), else its saved copy, the official map (the owner's, same id) or the template a
   * remix came from. Resolves false when none is there (a blank map that was never changed): a fresh start then.
   */
  async resume(r: EditorResume): Promise<boolean> {
    const read = listDrafts().some((d) => d.id === r.id) ? await readDraft(r.id) : null;
    const draft = read && 'map' in read ? read.map : null;
    // (Audit E01) A draft that no longer opens is said, and stays in Open…; the saved copy comes back instead.
    if (read && 'issues' in read) this.app.toast(`The unsaved draft of "${r.name}" can't be opened (${sayFormatIssue(read.issues[0])}): opening its saved copy`, true);
    if (draft) {
      this.replaceDocument(draft);
      this.savedRevision = -1;
      this.app.topBar.updateTopBar();
      this.app.toast(`Back to "${draft.metadata.name}" after the reload: your unsaved changes are here`);
      return true;
    }
    if (inLibrary(r.id)) {
      const opened = await openFromLibrary(r.id, true);
      if ('map' in opened) {
        this.replaceDocument(opened.map);
        this.app.toast(`Back to "${opened.map.metadata.name}" after the reload`);
        return true;
      }
      if (await this.openSaved(r.id, r.name)) return true;
    }
    const official = MAP_INDEX.some((e) => e.key === r.id) ? await loadBuiltInMap(r.id, { forEditing: true }).catch(() => null) : null;
    if (official) {
      this.replaceDocument(official);
      this.app.toast(`Back to the official ${official.metadata.name} after the reload`);
      return true;
    }
    // A remix not changed since it was made: the template again, as the same remix.
    const parent = r.parentId ? await loadBuiltInMap(r.parentId, { forEditing: true }).catch(() => null) : null;
    if (parent) {
      this.replaceDocument({ ...parent, metadata: { ...parent.metadata, id: r.id, name: r.name, parentId: parent.metadata.id } });
      this.app.toast(`Back to "${r.name}" after the reload`);
      return true;
    }
    return false;
  }

  /** Before switching maps: unsaved changes stay in Open… as a draft. */
  keepDraft(): void {
    if (!this.isDirty()) return;
    this.flushDraft();
    this.app.toast(`Unsaved changes to "${this.app.doc.metadata.name}" kept as a draft in Open…`);
  }

  /** Save to your library (IndexedDB), kept as one of the map's versions too. Resolves false when the browser refused it (Export still keeps a copy). */
  async save(): Promise<boolean> {
    const revision = this.app.history.revision;
    const stored = await saveToLibrary(this.app.doc, true);
    // (Audit E01) A save that would not open again is refused: the last save (and its versions) stay as they were.
    if (isUnreadable(stored)) {
      this.app.toast(`Not saved: the map would not open again (${sayFormatIssue(stored.unreadable[0])}). Your last save is kept; undo that change, then Save`, true);
      return false;
    }
    if (!stored) {
      this.app.toast('Could not save to browser storage — use Export to keep a copy', true);
      return false;
    }
    clearTimeout(this.autosaveTimer);
    this.autosaveTimer = undefined;
    void clearDraft(stored.metadata.id);
    this.draftFailed = false;
    this.savedRevision = revision;
    this.app.topBar.updateTopBar();
    this.app.toast(`Saved "${stored.metadata.name}"`);
    return true;
  }

  /**
   * Save as the person asks it (File → Save, Ctrl+S; MapMaker 2a): the first Save of a map that was never saved asks
   * its name (the one it has, ready to type over); later Saves go straight through. Resolves false when it was
   * cancelled or the browser refused it. `save()` itself never asks (Quit's Save & quit names the map its own way).
   */
  saveAsked(): Promise<boolean> {
    if (inLibrary(this.app.doc.metadata.id)) return this.save();
    return this.askName('Save', 'Name your map: it is kept in this browser (File → Open), and each Save keeps a version.').then((ok) => (ok ? this.save() : false));
  }

  /** The Save dialog's name, or false when it was cancelled (a new name is one undoable rename). */
  askName(action: string, note: string): Promise<boolean> {
    const dialog = $<HTMLDialogElement>('ed-save-dialog');
    const input = $<HTMLInputElement>('ed-save-name');
    $('ed-save-msg').textContent = note;
    $('ed-save-ok').textContent = action;
    input.value = this.app.doc.metadata.name;
    return new Promise((resolve) => {
      let answered = false;
      const done = (ok: boolean) => {
        if (answered) return;
        answered = true;
        if (ok) {
          const v = input.value.trim().slice(0, 80) || 'Untitled Map';
          if (v !== this.app.doc.metadata.name) this.app.run('Rename map', { kind: 'setMetadata', before: { name: this.app.doc.metadata.name }, after: { name: v } });
        }
        if (dialog.open) dialog.close();
        resolve(ok);
      };
      $('ed-save-ok').onclick = () => done(true);
      $('ed-save-cancel').onclick = () => done(false);
      input.onkeydown = (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        done(true);
      };
      dialog.addEventListener('close', () => done(false), { once: true });
      dialog.showModal();
      input.select();
    });
  }

  /** File → Versions…: the open map's last saves; a map never saved says how it gets them. */
  openVersions(): void {
    const m = this.app.doc.metadata;
    if (!inLibrary(m.id)) return this.app.toast('No versions yet: Save keeps one each time (File → Save)');
    this.versionsDialog(m.id, m.name);
  }

  /**
   * File → Play with friends… (MapMaker 2a; docs/EXPERIENCE_REVIEW.md 3.10): saved first (the first Save asks the
   * name; unsaved changes are saved, since friends play the saved map), then the menu's Match Setup on it, set to
   * Host online, where Start hosts it.
   */
  async playWithFriends(): Promise<void> {
    const go = this.app.host.playWithFriends;
    if (!go) return this.app.toast('Play with friends needs the menu: Quit, then Local → My maps → Host online', true);
    const errors = this.app.allIssues().filter((i) => i.severity === 'error');
    if (errors.length) return this.app.toast(`Fix ${errors.length === 1 ? 'the error' : `the ${errors.length} errors`} first: ${this.app.checks.say(errors[0]!)}`, true);
    if (!inLibrary(this.app.doc.metadata.id) || this.isDirty()) {
      if (!(await this.saveAsked())) return;
    }
    go(this.app.doc.metadata.id);
  }

  /**
   * Quit to the main menu. With unsaved changes it asks first: Save & quit
   * (naming a map that was never saved), Quit without saving, or Cancel.
   */
  quit(): void {
    if (!this.isDirty()) return this.app.host.goHome();
    const dialog = $<HTMLDialogElement>('ed-quit-dialog');
    const saved = inLibrary(this.app.doc.metadata.id);
    const name = $<HTMLInputElement>('ed-quit-name');
    $('ed-quit-msg').textContent = saved ? `"${this.app.doc.metadata.name}" has changes that are not saved.` : 'This map has never been saved. Name it to keep it in Open….';
    $('ed-quit-name-row').hidden = saved;
    name.value = this.app.doc.metadata.name;
    $('ed-quit-save').onclick = () => {
      const v = name.value.trim().slice(0, 80) || 'Untitled Map';
      if (!saved && v !== this.app.doc.metadata.name) this.app.run('Rename map', { kind: 'setMetadata', before: { name: this.app.doc.metadata.name }, after: { name: v } });
      void this.save().then((ok) => {
        if (!ok) return;
        dialog.close();
        this.app.host.goHome();
      });
    };
    $('ed-quit-discard').onclick = () => {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = undefined;
      void clearDraft(this.app.doc.metadata.id);
      dialog.close();
      this.app.host.goHome();
    };
    $('ed-quit-cancel').onclick = () => dialog.close();
    dialog.showModal();
    if (!saved) name.select();
  }

  replaceDocument(doc: MapDocument): void {
    this.app.plan.exit();
    this.app.history.reset(doc);
    this.savedRevision = this.app.history.revision;
    this.app.adoptSelection(emptySelection());
    this.app.setLevel(0, true);
    this.app.view.focus({ x: 0, y: 0, z: 0 });
    this.app.refresh(true);
    this.remember();
  }

  /**
   * New: one short setup screen (owner, 2026-11-24; newMapSetup.ts): a size of open ground (or the sky) or a "Start
   * from" layout, and the theme, modes, players and boundary, every one pre-filled (Create straight away makes the blank
   * map New always made) and changeable later in Map properties. A layout keeps what it sets itself, shown on the screen.
   */
  newMapDialog(): void {
    const dialog = $<HTMLDialogElement>('ed-new-dialog');
    const sizes = $('ed-new-sizes');
    let size = STARTER_TERRAIN;
    const pick = (v: number) => {
      size = v;
      for (const b of sizes.querySelectorAll('button')) b.classList.toggle('on', Number((b as HTMLElement).dataset.size) === v);
      $<HTMLSelectElement>('ed-new-ground').disabled = v === 0;
    };
    const suggest = (v: number) => {
      for (const b of sizes.querySelectorAll<HTMLElement>('button')) b.classList.toggle('suggested', Number(b.dataset.size) === v);
    };
    const fields = setupFields(dialog, { size: () => size, pickSize: pick, suggest });
    sizes.replaceChildren(
      ...NEW_MAP_SIZES.map(([v, label, note]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.size = String(v);
        b.setAttribute('role', 'radio');
        b.innerHTML = `<b>${label}</b><small>${note}</small><em class="ed-new-sug">Suggested</em>`;
        b.addEventListener('click', () => {
          fields.touchSize();
          pick(v);
        });
        b.addEventListener('dblclick', () => $('ed-new-create').click());
        return b;
      }),
    );
    if (!sizes.dataset.arrows) {
      sizes.dataset.arrows = '1';
      radioArrows(sizes);
    }
    pick(STARTER_TERRAIN);
    fields.showLayout(null);
    // Start from a template (MapMaker overhaul Phase 3 item 5; templatePicker.ts), or open ground in a size. A layout
    // picked is loaded at once, so the screen shows what it sets (its own wins there).
    const layouts = new Map<string, Promise<MapDocument | null>>();
    const template = templatePicker(dialog, sizes, (id) => {
      if (!id) return fields.showLayout(null);
      if (!layouts.has(id)) layouts.set(id, template.load(id));
      void layouts.get(id)!.then((doc) => template.chosen() === id && fields.showLayout(doc));
    });
    const close = () => dialog.close();
    const offPad = padDialog(dialog, close);
    dialog.addEventListener('close', offPad, { once: true });
    $('ed-new-create').onclick = () => {
      const setup = fields.read();
      dialog.close();
      this.keepDraft();
      const from = template.chosen();
      if (from)
        return void (layouts.get(from) ?? template.load(from)).then((doc) => {
          if (!doc) return this.app.toast(`Couldn't load the ${from} template`, true);
          this.replaceDocument(layoutWithSetup(doc, setup));
          this.app.toast(`New map from the ${template.label(from)} template: make it your own`);
        });
      this.replaceDocument(newMapFromSetup(setup));
    };
    $('ed-new-cancel').onclick = close;
    dialog.showModal();
    (sizes.querySelector('button.on') as HTMLButtonElement | null)?.focus();
  }

  openDialog(): void {
    const dialog = $<HTMLDialogElement>('ed-open-dialog');
    const list = $('ed-library');
    list.replaceChildren();
    // Each row shows the map's picture and plan (loaded and drawn as it scrolls into view).
    // Templates are built-in maps: each loads (its own chunk) when its row is seen or opened.
    const tpl = (id: string) => ({ load: () => loadBuiltInMap(id, { forEditing: true }), shipped: true });
    const remix = (id: string, name: (m: MapDocument) => string) => () =>
      void loadBuiltInMap(id, { forEditing: true }).then((m) => m && this.replaceDocument({ ...m, metadata: { ...m.metadata, id: newId('map'), name: name(m), parentId: m.metadata.id } }));
    // The owner opens our maps as they are (same ID), to fix them and Publish; everyone else gets a remix to make their own.
    const edit = (id: string) => () =>
      void loadBuiltInMap(id, { forEditing: true }).then((m) => {
        if (!m) return this.app.toast(`Couldn't open ${id}`, true);
        this.replaceDocument(m);
        this.app.toast(`Editing the official ${m.metadata.name}: Publish puts your changes live for everyone`);
        // The game's own version won over the published one (publishedMaps.ts): say so.
        void builtInNewerThanPublished(id).then((newer) => newer && this.app.toast(`${m.metadata.name}: the game's version is newer than your last publish, so this is the game's version`));
      });
    const template = (id: string, name: (m: MapDocument) => string) => (this.app.owner ? edit(id) : remix(id, name));
    const kind = this.app.owner ? 'Official map' : 'Template';
    const cls = this.app.owner ? 'official' : '';
    const add = (label: string, sub: string, open: () => void, remove?: () => unknown, cls = '', preview?: { load: () => MapDocument | null | Promise<MapDocument | null>; shipped: boolean }, extra: HTMLElement[] = []) => {
      const li = document.createElement('li');
      if (cls) li.className = cls;
      if (preview) li.append(libraryThumb(preview.load, preview.shipped));
      const b = button('', () => {
        dialog.close();
        this.keepDraft();
        open();
      });
      b.innerHTML = `${escapeHtml(label)}<br><small>${escapeHtml(sub)}</small>`;
      li.append(b, ...extra);
      if (remove) li.append(button('Delete', () => confirm(`Delete "${label}" from this browser?`) && void Promise.resolve(remove()).then(() => this.openDialog())));
      list.append(li);
    };
    // Unsaved drafts first (not the map being edited), then saved maps, then templates.
    for (const draft of listDrafts()) {
      if (draft.id === this.app.doc.metadata.id) continue;
      const when = new Date(draft.savedAt).toLocaleString();
      // (The draft's map is read when its row is seen or opened, not to list it.)
      let read: Promise<MapDocument | null> | null = null;
      let why: string | null = null;
      const load = () => (read ??= readDraft(draft.id).then((r) => ('map' in r ? r.map : ((why = sayFormatIssue(r.issues[0])), null))));
      add(`Unsaved draft (${draft.name}, ${when})`, inLibrary(draft.id) ? 'Changes not saved to your saved copy' : 'Never saved', () => {
        void load().then((map) => {
          if (!map) return this.app.toast(`Could not open the draft of "${draft.name}"${why ? `: ${why}` : ''}`, true);
          this.replaceDocument(map);
          // Still unsaved: the dirty dot stays on and Quit asks to save.
          this.savedRevision = -1;
          this.app.topBar.updateTopBar();
          this.app.toast(`Opened the unsaved draft of "${map.metadata.name}"`);
        });
      }, () => clearDraft(draft.id), 'draft', { load, shipped: SHIPPED_IDS.has(draft.id) });
    }
    // Your saved maps (as many as you like: IndexedDB), each with Duplicate and Rename beside Delete.
    for (const entry of listLibrary()) {
      const dup = button('Duplicate', () => void duplicateInLibrary(entry.id).then((m) => (m ? (this.app.toast(`Saved a copy: "${m.metadata.name}"`), this.openDialog()) : this.app.toast('Could not copy that map', true))));
      const ren = button('Rename', () => {
        const name = prompt('New name for the map', entry.name);
        if (!name?.trim() || name.trim() === entry.name) return;
        void renameInLibrary(entry.id, name).then((m) => {
          if (!m) return this.app.toast('Could not rename that map', true);
          // The map being edited is this one: its name follows (an undoable rename, already saved).
          if (this.app.doc.metadata.id === m.metadata.id && this.app.doc.metadata.name !== m.metadata.name) {
            const clean = !this.isDirty();
            this.app.run('Rename map', { kind: 'setMetadata', before: { name: this.app.doc.metadata.name }, after: { name: m.metadata.name } });
            if (clean) this.savedRevision = this.app.history.revision;
          }
          this.openDialog();
        });
      });
      dup.classList.add('ed-lib-dup');
      ren.classList.add('ed-lib-rename');
      // Its last saves (kept with each Save): only when there are some.
      const kept = mapVersions(entry.id);
      const ver = button('Versions…', () => this.versionsDialog(entry.id, entry.name));
      ver.classList.add('ed-lib-versions');
      ver.title = `${kept.length} saved version${kept.length === 1 ? '' : 's'} of this map`;
      const opened = () => openFromLibrary(entry.id, true).then((r) => ('map' in r ? r.map : null));
      add(entry.name, `Saved ${new Date(entry.updatedAt).toLocaleString()}`, () => void this.openSaved(entry.id, entry.name), () => deleteFromLibrary(entry.id), '', { load: opened, shipped: SHIPPED_IDS.has(entry.id) }, kept.length ? [ver, dup, ren] : [dup, ren]);
    }
    add('Sandgate', `${kind} · desert town for Team Deathmatch, with open courtyards`, template('sandgate', () => 'Sandgate Remix'), undefined, cls, tpl('sandgate'));
    add('Rockfall Canyon', `${kind} · sculpted terrain canyon with two bases, boulders and a ridge ledge`, template('canyon', () => 'Canyon Remix'), undefined, cls, tpl('canyon'));
    // Every other shipped map (the homage maps and later additions) is a template too (listed from the index: the maps that load).
    const known = new Set(['phase0_arena', 'm3_vault', 'm4_outpost', 'sandgate', 'citadel', 'canyon']);
    for (const { key: id, metadata } of MAP_INDEX) {
      if (known.has(id) || isRetiredMap(id)) continue;
      add(metadata.name, `${kind} · ${metadata.description.split(/(?<=\.)\s/)[0] ?? ''}`, template(id, (m) => `${m.metadata.name} Remix`), undefined, cls, tpl(id));
    }
    // Official maps added by publishing (not built into the site) join the list once the hub answers.
    void publishedMaps().then((p) => {
      for (const e of p.values()) if (e.added && dialog.open) add(e.name, `${kind} · ${e.description.split(/(?<=\.)\s/)[0] ?? ''}`, template(e.id, (m) => `${m.metadata.name} Remix`), undefined, cls, tpl(e.id));
    });
    dialog.showModal();
  }

  /**
   * Open… → Versions…: a saved map's last saves (VERSIONS_KEPT, newest first). Restore brings one back as an edit
   * (undo takes it back): the map is opened first if it isn't the one being edited, and nothing is saved until you Save.
   */
  versionsDialog(id: string, name: string): void {
    const dialog = $<HTMLDialogElement>('ed-versions-dialog');
    const list = $('ed-versions');
    $('ed-versions-title').textContent = `Versions of "${name}"`;
    list.replaceChildren();
    const versions = mapVersions(id);
    versions.forEach((v, i) => {
      const li = document.createElement('li');
      const when = document.createElement('span');
      when.innerHTML = `${escapeHtml(new Date(v.savedAt).toLocaleString())}<br><small>${escapeHtml(i === 0 ? 'Last save' : `${i + 1} saves ago`)} · ${escapeHtml(v.name)} · ${Math.max(1, Math.round(v.bytes / 1024))} KB</small>`;
      li.append(
        when,
        button('Restore', () =>
          void this.restoreVersion(v.key, id).then((ok) => {
            if (!ok) return;
            dialog.close();
            $<HTMLDialogElement>('ed-open-dialog').close();
          }),
        ),
      );
      list.append(li);
    });
    if (!versions.length) {
      const li = document.createElement('li');
      li.textContent = 'No saved versions yet: each Save keeps one.';
      list.append(li);
    }
    $('ed-versions-close').onclick = () => dialog.close();
    if (!dialog.open) dialog.showModal();
  }

  /**
   * Open a saved map (Open…, a reload). One whose last save no longer opens (audit E01: saved by a build that let a
   * map past the format) is said, with why, and its newest version that opens is opened instead, as unsaved changes:
   * Save keeps it. The unreadable save stays in this browser until then. Resolves false when nothing was opened.
   */
  async openSaved(id: string, name: string): Promise<boolean> {
    const r = await openFromLibrary(id, true);
    if ('map' in r) {
      this.replaceDocument(r.map);
      this.app.toast(`Opened "${r.map.metadata.name}"`);
      return true;
    }
    const why = sayFormatIssue(r.issues[0]);
    const kept = r.issues[0]?.code === 'storage.missing' ? null : await newestReadableVersion(id);
    if (!kept) {
      this.app.toast(`"${name}" can't be opened (${why}), and none of its kept versions opens either. It stays in this browser`, true);
      return false;
    }
    this.replaceDocument(kept.map);
    this.savedRevision = -1;
    this.app.topBar.updateTopBar();
    this.app.toast(`The last save of "${name}" can't be opened (${why}). Opened its newest readable version, saved ${new Date(kept.savedAt).toLocaleString()}: Save keeps it`, true);
    return true;
  }

  /** Bring a version back as an undoable edit of its map (opened first when another is being edited). */
  async restoreVersion(key: string, id: string): Promise<boolean> {
    const read = await readVersion(key);
    if (!('map' in read)) {
      this.app.toast(`Could not read that version (${sayFormatIssue(read.issues[0])})`, true);
      return false;
    }
    const map = read.map;
    if (this.app.doc.metadata.id !== id) {
      const opened = await openFromLibrary(id, true);
      $<HTMLDialogElement>('ed-open-dialog').close();
      this.keepDraft();
      // (Audit E01) A map whose last save no longer opens: the version is opened as it is, as unsaved changes.
      if (!('map' in opened)) {
        this.replaceDocument(map);
        this.savedRevision = -1;
        this.app.topBar.updateTopBar();
        this.app.toast(`Opened the version of ${new Date(map.metadata.updatedAt).toLocaleString()} (the last save can't be opened: ${sayFormatIssue(opened.issues[0])}): Save keeps it`);
        return true;
      }
      this.replaceDocument(opened.map);
    }
    const when = new Date(map.metadata.updatedAt).toLocaleString();
    if (!this.app.run(`Restore version of ${when}`, { kind: 'setDocument', before: this.app.doc, after: map })) return false;
    this.app.toast(`Restored the version of ${when}: Undo takes it back, Save keeps it`);
    return true;
  }
}
