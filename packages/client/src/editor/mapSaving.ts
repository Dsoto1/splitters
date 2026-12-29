import {
  emptySelection,
  isRetiredMap,
  newId,
  type HistorySnapshot,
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
  exportMap,
  inLibrary,
  isRefused,
  isUnreadable,
  listDrafts,
  listLibrary,
  mapVersions,
  newestReadableVersion,
  openFromLibrary,
  readDraft,
  readVersion,
  renameInLibrary,
  savedAsItIs,
  saveToLibraryChecked,
  writeDraft,
  type Draft,
  type RefusedSave
} from './storage.ts';
import { clearCoveredDraft, clearDraftAsRead, draftKey, localMapEntry, localMapsInDatabase, MAX_DRAFTS, onLocalMapsChanged, readDraftText, readLocalMapEntry, refreshLocalMaps, type LocalMapEntry, type SaveBase } from '../localMaps.ts';
import { templatePicker } from './templatePicker.ts';
import { sayFormatIssue } from './saveProblems.ts';
import { rememberEditorMap, type EditorResume } from '../editorResume.ts';
import { claimEditorSession, editorSessionId } from './editorSession.ts';

/** The saved copy a card describes, as an edit's base. */
const baseOf = (e: LocalMapEntry | undefined | null): SaveBase | null => (e ? { updatedAt: e.updatedAt, ...(e.bytes !== undefined ? { bytes: e.bytes } : {}), ...(e.rev !== undefined ? { rev: e.rev } : {}) } : null);

/** leaveCurrent writes the draft of a map still changing at most this many more times before it calls the switch off (MR02). */
export const LEAVE_ROUNDS = 4;

/** Where a document being edited came from (replaceDocument): what its Save is checked against. */
export interface DocumentSource {
  /** The saved copy it started from (none: a new map, an import, a template, a remix). */
  base?: SaveBase | null;
  /** The draft it was opened from: the save that holds its changes clears it. */
  adopted?: Draft;
  /** It is a version opened because the saved file couldn't be: Save keeps that file's bytes as a version first. */
  keepStored?: boolean;
}

/** A document put aside while a switch's draft is written (MapSaving.switchTo), as putBack brings it back. */
interface HeldDocument {
  history: HistorySnapshot;
  docTag: string;
  base: SaveBase | null;
  adopted?: Draft;
  keepStored: boolean;
}

/** What a Save the browser's storage refused says: at once (true whatever became of the draft), then once the draft's write is known. */
const SAVE_REFUSED = {
  now: "Not saved: this browser's storage refused it. Export the map to keep a copy",
  drafted: "Not saved: this browser's storage refused it. Your changes are in Open… as a draft. To keep them as a file, export the map",
  noDraft: "Not saved, and no draft either: this browser's storage refused both. Your changes are only on this screen. Export the map before you close it",
};

/** A Save that was refused, whose message is said again when its draft's write is known (MapSaving.sayDraft). */
interface RefusedNotice {
  /** The document being edited when it was said: once another one is, it is not said again. */
  docTag: string;
  /** The draft that would hold its changes: its row, and the edit the Save was of. */
  key: string;
  rev: number;
  drafted: string;
  /** None: nothing more to say (switching maps asks about it itself). */
  noDraft?: string;
}

/** What MapMaker says, once and in Open…, when it works without the maps library. */
const NO_LIBRARY = "This window can't open your maps library (the browser's storage for it is off or failed), so saves go to a small fallback and maps saved before don't show here. They aren't lost: they show again where the library opens. Export keeps a copy";

/** Saving and loading the map: drafts kept while unsaved, Save, Quit, New, Open… and replacing the document being edited (split out of editorApp.ts, MapMaker overhaul Phase 2 item 5). */
export class MapSaving {
  constructor(readonly app: EditorApp) {
    void claimEditorSession(this.session).then((id) => (this.session = id));
    // Another tab saved: Open… shows it (read again as Open… opens, in any case).
    onLocalMapsChanged(() => {
      if ($<HTMLDialogElement>('ed-open-dialog')?.open) this.openDialog(true);
    });
  }

  savedRevision = 0;
  autosaveTimer?: number;

  /** Said already that the maps library can't be opened in this window (once a page). */
  private saidNoLibrary = false;

  /**
   * Working without the maps library (IndexedDB missing, or it would not open): saves go to localStorage's small
   * fallback, and maps saved before don't show. Said once (verify B, 20 Dec, cases r-t: nothing was said).
   */
  sayIfNoLibrary(): void {
    if (this.saidNoLibrary || localMapsInDatabase()) return;
    this.saidNoLibrary = true;
    this.app.toast(NO_LIBRARY, true);
  }

  // ---------------------------------------------------------------- what is being edited (docs/MAPMAKER_SAVE_RECOVERY.md)

  /** This tab's editing session: its drafts are its own (MR03). */
  session = editorSessionId();
  /** This page: a reload is a new one. */
  readonly page = `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  private docSeq = 0;
  /** The document being edited (`<page>:<n>`, new each time the map is replaced): a draft is cleared only by a save of its own document. */
  docTag = `${this.page}:0`;
  /** The saved copy this document started from; Save is refused (and asks) when what is stored is no longer it. */
  base: SaveBase | null = null;
  /** The draft this document was opened from (MR01: cleared by the save that holds it). */
  adopted?: Draft;
  /** The saved file couldn't be opened and a version was: Save keeps that file's bytes as a version first (MR04). */
  keepStored = false;
  /** Said once that many drafts are kept (rule 8: none is dropped for room). */
  private manyDraftsSaid = false;

  /** The draft of the document being edited (its row key: its map and this document). */
  ownDraftKey(id = this.app.doc.metadata.id): string {
    return draftKey(id, this.docTag);
  }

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
  /** Each draft row's last finished write: the edit it held, and whether storage took it. (The drafts list shows a draft before its write has finished.) */
  private readonly draftsWritten = new Map<string, { rev: number; ok: boolean }>();
  /** The refused Save whose draft isn't known to be kept yet. */
  private refusedNotice: RefusedNotice | null = null;
  /** Draft writes in flight (the e2e flows and tests wait for them). */
  draftWrites: Promise<boolean> = Promise.resolve(true);

  /**
   * Write the draft now: unsaved changes are kept, a clean map has none. One row in IndexedDB (no other draft read);
   * a write the browser refuses says so in a toast (once, until one goes through again).
   */
  flushDraft(): void {
    clearTimeout(this.autosaveTimer);
    this.autosaveTimer = undefined;
    const owner = (editRev: number) => ({ session: this.session, base: this.base, doc: this.docTag, editRev });
    // (While the Structure Designer is open the map is put away: its draft is the map's, never the scratch map.)
    if (this.app.designer?.on) {
      const rev = this.app.designer.mapHistory.revision;
      if (rev !== this.savedRevision) void writeDraft(this.app.designer.mapDoc, owner(rev)).catch(() => false);
      return;
    }
    if (this.isDirty()) {
      const key = this.ownDraftKey();
      const rev = this.app.history.revision;
      const write = writeDraft(this.app.doc, owner(rev)).catch(() => false);
      this.draftWrites = write.then((r) => {
        // (Audit E01) A draft that would not open again is not written: the last readable draft stays.
        if (isUnreadable(r)) {
          if (!this.draftFailed) this.app.toast(`Draft not kept: the map would not open again (${sayFormatIssue(r.unreadable[0])}). Undo that change; your last draft is kept`, true);
          this.draftFailed = true;
          return false;
        }
        if (!r && !this.draftFailed) this.app.toast("Couldn't keep a draft of your changes in this browser's storage: Save or Export to keep them", true);
        this.draftFailed = !r;
        this.draftsWritten.set(key, { rev, ok: r });
        this.sayDraft();
        // (Rule 8) Drafts are never dropped for room: past MAX_DRAFTS, said once.
        const n = listDrafts().length;
        if (r && n > MAX_DRAFTS && !this.manyDraftsSaid) {
          this.manyDraftsSaid = true;
          this.app.toast(`${n} unsaved drafts are kept in Open…: delete the ones you no longer need there`);
        }
        return r;
      });
    } else void clearDraft(this.ownDraftKey());
    this.remember();
  }

  /**
   * A Save was refused (MR02-E): said again once the draft of that edit, or of a later one, is known to be written, or
   * refused too. Nothing is written for it: the autosave's own write is what it waits for.
   */
  private sayDraft(): void {
    const n = this.refusedNotice;
    if (!n || n.docTag !== this.docTag) return;
    const w = this.draftsWritten.get(n.key);
    if (!w || w.rev < n.rev) return;
    // (Deleted since, or cleared by a save: not there any more.)
    const said = !w.ok ? n.noDraft : listDrafts().some((d) => d.key === n.key) ? n.drafted : undefined;
    this.refusedNotice = null;
    if (said) this.app.toast(said, true);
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
    // This tab's newest draft of it (listed newest first), else one from before drafts had sessions.
    const mine = listDrafts().filter((d) => d.id === r.id);
    const entry = mine.find((d) => d.session === this.session) ?? mine.find((d) => d.key === r.id);
    const read = entry ? await readDraft(entry.key) : null;
    const draft = read && 'map' in read ? read.map : null;
    // (Audit E01) A draft that no longer opens is said, and stays in Open…; the saved copy comes back instead.
    if (read && 'issues' in read) this.app.toast(`The unsaved draft of "${r.name}" can't be opened (${sayFormatIssue(read.issues[0])}): opening its saved copy`, true);
    if (draft && entry) {
      const stored = await readLocalMapEntry(r.id);
      const base = this.draftBase(entry, stored);
      const newer = stored && (!base || stored.updatedAt !== base.updatedAt);
      // That newer save may be these very changes: nothing is unsaved then.
      const save = newer ? await this.saveInPlaceOf(entry, `Back to "${draft.metadata.name}" after the reload`) : null;
      if (save) {
        save();
        return true;
      }
      this.replaceDocument(draft, { base, adopted: entry });
      this.savedRevision = -1;
      this.app.topBar.updateTopBar();
      // (MR01) A save newer than the edit these changes started from: said; Save asks before replacing it.
      this.app.toast(
        newer
          ? `Back to "${draft.metadata.name}" after the reload: your unsaved changes are here, and a newer save (${new Date(stored.updatedAt).toLocaleString()}) is in your maps. Save asks before replacing it`
          : `Back to "${draft.metadata.name}" after the reload: your unsaved changes are here`,
        !!newer,
      );
      return true;
    }
    if (inLibrary(r.id) && (await this.openSaved(r.id, r.name, `Back to "${r.name}" after the reload`))) return true;
    const official = MAP_INDEX.some((e) => e.key === r.id) ? await loadBuiltInMap(r.id, { forEditing: true }).catch(() => null) : null;
    if (official) {
      this.replaceDocument(official, { base: baseOf(localMapEntry(r.id)) });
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

  /**
   * (DRAFT-AFTER-SAVE) For a draft that holds nothing its map's save hasn't (a quick Save could leave one): what opens the
   * save in its place, the draft going with it. Null for any other draft: that one opens. Asked once more when the save
   * has been read: another tab may have saved in between, and then the draft is where these changes are.
   */
  private async saveInPlaceOf(draft: Draft, said: string): Promise<(() => void) | null> {
    const held = await readDraftText(draft.key);
    if (!held || !(await savedAsItIs(draft.id, held))) return null;
    const put = await this.readSaved(draft.id, draft.name, said);
    if (!put || !(await savedAsItIs(draft.id, held))) return null;
    return () => {
      put();
      void clearDraftAsRead(draft);
    };
  }

  /** A draft's base: its own (since drafts had sessions); one from before them is taken as on the save it is newer than. */
  draftBase(d: Draft, stored: LocalMapEntry | undefined): SaveBase | null {
    if (d.base !== undefined) return d.base ?? null;
    return stored && d.savedAt >= stored.updatedAt ? baseOf(stored) : null;
  }

  /**
   * Before switching maps (Open, Import, Restore of another map; New: switchTo; MR02): unsaved changes are written as this
   * tab's draft, and only once that is stored does the next map come in. Resolves false when it must not: the draft
   * couldn't be kept and the maker chose to stay (the map and its Undo stay as they are).
   */
  async leaveCurrent(): Promise<boolean> {
    // (MR02, QA48) An edit made while the draft is written is written too: the draft is written again until the map
    // being left (its document and revision) no longer changes in the wait. The caller switches with no wait after this.
    for (let round = 0; ; round++) {
      if (!this.isDirty()) return true;
      const tag = this.docTag;
      const rev = this.app.history.revision;
      this.flushDraft();
      const kept = await this.draftWrites;
      const changed = this.docTag !== tag || this.app.history.revision !== rev;
      // (Not stored: asked about the map as it is now, its latest edit included; Stay keeps it with its Undo.)
      if (!kept || !changed) return this.keptOrAsked(this.app.doc, kept);
      // Still changing after every write (edits arriving faster than the browser stores them): the switch is called
      // off rather than waiting on, the map stays with its Undo and its newest draft. Nothing is dropped.
      if (round >= LEAVE_ROUNDS) {
        this.app.toast(`"${this.app.doc.metadata.name}" was still changing, so it stays open: try again when you're done`, true);
        return false;
      }
    }
  }

  /**
   * Open… and Restore switch maps this way (MR02): the next map is read first (`next` resolves what puts it in, or
   * null), then the map being edited is left (leaveCurrent: its latest edit stored as its draft), then the next map
   * comes in, with no wait between that and the last check, so no edit falls between them. Resolves true when it came in.
   */
  async swapTo(next: () => Promise<(() => void) | null | undefined>): Promise<boolean> {
    const put = await next();
    if (!put || !(await this.leaveCurrent())) return false;
    put();
    return true;
  }

  /**
   * New (MR02): the new map comes in at once (`put`), as before the fix, so what the maker does next lands on it, while
   * the unsaved changes of the map being left are written as its draft. If that write fails MapMaker asks, as
   * leaveCurrent does, and Stay puts that map back with its Undo (the next map goes). Resolves false when it did.
   */
  async switchTo(put: () => void): Promise<boolean> {
    if (!this.isDirty()) {
      put();
      return true;
    }
    const left = this.holdCurrent();
    this.flushDraft();
    // (Taken before `put`: an autosave of the next map writes a draft of its own.)
    const writing = this.draftWrites;
    this.switching++;
    let stays = false;
    try {
      put();
      stays = await this.keptOrAsked(left.history.doc, await writing);
    } finally {
      this.switching--;
    }
    if (stays) this.dropLast();
    else this.putBack(left);
    return stays;
  }

  /** Switches whose draft is still being written or asked about (switchTo): the map being left may come back with its Undo. */
  private switching = 0;

  /** The map that came in stays: what the view keeps for an undo in the last one is let go (EditorView.dropRetired). */
  private dropLast(): void {
    if (!this.switching) this.app.view.dropRetired();
  }

  /**
   * The unsaved changes to `doc` were written as its draft (`kept`), said; or not, and the maker is asked: Stay (false),
   * Export, then continue, or Discard them and continue (true).
   */
  private async keptOrAsked(doc: MapDocument, kept: boolean): Promise<boolean> {
    const name = doc.metadata.name;
    if (kept) {
      this.app.toast(`Unsaved changes to "${name}" kept as a draft in Open…`);
      return true;
    }
    const choice = await this.ask("Your changes aren't kept", `Your changes to "${name}" couldn't be kept in this browser's storage. Export them to a file, or stay and Save.`, [
      ['stay', 'Stay'],
      ['export', 'Export, then continue'],
      ['discard', 'Discard them and continue'],
    ], 'stay');
    if (choice === 'export') {
      exportMap(doc);
      return true;
    }
    return choice === 'discard';
  }

  /** The document being edited, with its Undo and what its Save is checked against (switchTo; putBack brings it back). */
  private holdCurrent(): HeldDocument {
    return { history: this.app.history.snapshot(), docTag: this.docTag, base: this.base, adopted: this.adopted, keepStored: this.keepStored };
  }

  /** A document held by holdCurrent back in MapMaker, as it was: its Undo, its draft row, its base; still unsaved. */
  private putBack(held: HeldDocument): void {
    this.docTag = held.docTag;
    this.base = held.base;
    this.adopted = held.adopted;
    this.keepStored = held.keepStored;
    this.app.plan.exit();
    this.app.history.restore(held.history);
    this.savedRevision = -1;
    this.app.adoptSelection(emptySelection());
    this.app.setLevel(0, true);
    this.app.view.focus({ x: 0, y: 0, z: 0 });
    this.app.refresh(true);
    this.app.topBar.updateTopBar();
    this.remember();
  }

  /**
   * A question with up to three answers (the editor's ask dialog); resolves the answer's value, or `cancel` when the
   * dialog is closed (Esc).
   */
  ask(title: string, message: string, choices: [string, string][], cancel: string): Promise<string> {
    const dialog = $<HTMLDialogElement>('ed-ask-dialog');
    $('ed-ask-title').textContent = title;
    $('ed-ask-msg').textContent = message;
    return new Promise((resolve) => {
      let answered = false;
      // The browser fires `close` with the next frame, not at close(): a question asked before that frame (a slow one)
      // would get the last question's close. While the dialog is open again a close is not this question's.
      const closed = () => {
        if (!dialog.open) answer(cancel);
      };
      const answer = (v: string) => {
        if (answered) return;
        answered = true;
        dialog.removeEventListener('close', closed);
        if (dialog.open) dialog.close();
        resolve(v);
      };
      for (let i = 0; i < 3; i++) {
        const b = $<HTMLButtonElement>(`ed-ask-${i + 1}`);
        const c = choices[i];
        b.hidden = !c;
        b.onclick = c ? () => answer(c[0]) : null;
        if (c) {
          b.textContent = c[1];
          b.dataset.choice = c[0];
        }
      }
      dialog.addEventListener('close', closed);
      dialog.showModal();
    });
  }

  /**
   * Save to your library (IndexedDB), kept as one of the map's versions too. Checked in the same write (MR01, MR03,
   * MR05): when what is stored is no longer the copy this one started from, or is in a newer format, nothing is
   * written and the maker chooses (Save as a copy, Replace it, Cancel). The draft this save covers is cleared in that
   * write; a later edit's draft stays. Resolves false when nothing was saved (Export still keeps a copy). `copy`: it is
   * the save of a copy just made (saveCopy), which a refusal says.
   */
  async save(replace = false, copy = false): Promise<boolean> {
    this.refusedNotice = null;
    const revision = this.app.history.revision;
    const doc = this.app.doc;
    const tag = this.docTag;
    const key = this.ownDraftKey(doc.metadata.id);
    const adopted = this.adopted;
    const stored = await saveToLibraryChecked(doc, {
      base: this.base,
      replace,
      keepStored: this.keepStored,
      // This document's draft, if no newer than this save, and the draft it was opened from, if still as it was.
      draft: { key, editRev: revision, ...(adopted ? { adopted: { key: adopted.key, savedAt: adopted.savedAt } } : {}) },
    });
    // (Audit E01) A save that would not open again is refused: the last save (and its versions) stay as they were.
    if (isUnreadable(stored)) {
      this.app.toast(`Not saved: the map would not open again (${sayFormatIssue(stored.unreadable[0])}). Your last save is kept; undo that change, then Save`, true);
      return false;
    }
    if (isRefused(stored) && this.docTag === tag) return this.refused(stored);
    if (isRefused(stored) || !stored) {
      const known = this.draftsWritten.get(key);
      const drafted = !!known?.ok && known.rev >= revision && listDrafts().some((d) => d.key === key);
      if (this.docTag !== tag) {
        // Another map came in while it saved (Export would export that one).
        const why = !stored ? "this browser's storage refused it" : stored.refused === 'conflict' ? 'it was saved somewhere else meanwhile' : 'a newer version of the game saved it';
        const head = `"${doc.metadata.name}" was not saved: ${why}.`;
        const kept = `${head} Its changes are kept as a draft in Open…`;
        this.app.toast(drafted ? kept : `${head} Check Open… for a draft of it`, true);
        if (!drafted) this.refusedNotice = { docTag: this.docTag, key, rev: revision, drafted: kept };
        return false;
      }
      const head = copy ? `You're now editing the copy, "${doc.metadata.name}". ` : '';
      this.refusedNotice = { docTag: tag, key, rev: revision, drafted: head + SAVE_REFUSED.drafted, noDraft: head + SAVE_REFUSED.noDraft };
      if (drafted || (known && !known.ok && known.rev >= revision)) this.sayDraft();
      else this.app.toast(head + SAVE_REFUSED.now, true);
      return false;
    }
    // Another map came in while it saved: it was saved; what is being edited now is left as it is.
    if (this.docTag !== tag) {
      this.app.toast(`Saved "${stored.metadata.name}"`);
      return true;
    }
    // A later edit (made while saving) keeps its draft, and its draft write stays scheduled.
    if (this.app.history.revision === revision) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = undefined;
    }
    this.base = baseOf(localMapEntry(stored.metadata.id)) ?? { updatedAt: stored.metadata.updatedAt };
    this.keepStored = false;
    this.adopted = undefined;
    this.draftFailed = false;
    this.savedRevision = revision;
    // (DRAFT-BASE) A later edit's draft the autosave already wrote names the save before this one as its start: written
    // once more, on this save, or a reload would speak of "a newer save" that is this tab's own, and Save would ask.
    if (this.isDirty() && this.autosaveTimer === undefined) this.flushDraft();
    this.app.topBar.updateTopBar();
    this.app.toast(`Saved "${stored.metadata.name}"`);
    // A draft the autosave wrote while this Save waited lands after its cleanup: cleared, once draft writes in flight
    // have landed, when it is no newer than the edit saved (verify B, 20 Dec, case o); a later edit's draft stays. (Not
    // waited for here: the Save is done.)
    this.draftWrites = this.draftWrites.catch(() => false).then(async (r) => (await clearCoveredDraft(key, revision).catch(() => undefined), r));
    return true;
  }

  /** A save refused because of what is stored: the maker chooses (nothing is written until they do). */
  private async refused(r: RefusedSave): Promise<boolean> {
    const name = this.app.doc.metadata.name;
    const when = r.stored ? new Date(r.stored.updatedAt).toLocaleString() : '';
    if (r.refused === 'newer-format') {
      const c = await this.ask('Saved by a newer version', `"${name}" was saved by a newer version of Tile Trigger${when ? ` (${when})` : ''}, and this one can't open it. It is left as it is.`, [
        ['copy', 'Save as a copy'],
        ['cancel', 'Cancel'],
      ], 'cancel');
      if (c === 'copy') return this.saveCopy();
      this.app.toast('Not saved: the newer save is left as it is. Save as a copy keeps your changes', true);
      return false;
    }
    const c = await this.ask('Saved somewhere else', `"${name}" was saved somewhere else since you opened it${when ? ` (${when})` : ''}: in another tab, or a file with the same map was imported.`, [
      ['copy', 'Save as a copy'],
      ['replace', 'Replace it'],
      ['cancel', 'Cancel'],
    ], 'cancel');
    if (c === 'copy') return this.saveCopy();
    if (c !== 'replace') return false;
    const ok = await this.save(true);
    if (ok) this.app.toast(`Saved "${name}" in place of the newer save from another tab or file: that one stays in Versions…`);
    return ok;
  }

  /** Save as a copy: the map gets an id (and card) of its own, one undoable step; the other save is left as it is. */
  async saveCopy(): Promise<boolean> {
    const m = this.app.doc.metadata;
    const oldKey = this.ownDraftKey(m.id);
    const name = `${m.name} copy`.slice(0, 80);
    const before = { id: m.id, name: m.name, ...(m.release ? { release: m.release } : {}) };
    if (!this.app.run('Save as a copy', { kind: 'setMetadata', before, after: { id: newId('map'), name, ...(m.release ? { release: undefined } : {}) } })) return false;
    this.base = null;
    this.keepStored = false;
    this.adopted = undefined;
    const ok = await this.save(false, true);
    // This tab's draft of the original held these changes: the copy has them now.
    if (ok) void clearDraft(oldKey);
    return ok;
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
    const errors = this.app.errorsFor(() => void this.playWithFriends());
    if (!errors) return;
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
      // Its changes thrown away on purpose: this document's draft, and the draft it was opened from.
      void clearDraft(this.ownDraftKey());
      if (this.adopted) void clearDraft(this.adopted.key);
      dialog.close();
      this.app.host.goHome();
    };
    $('ed-quit-cancel').onclick = () => dialog.close();
    dialog.showModal();
    if (!saved) name.select();
  }

  /** Edit `doc` from now on (Undo starts again). `from`: where it came from, what its Save is checked against. */
  replaceDocument(doc: MapDocument, from: DocumentSource = {}): void {
    this.docTag = `${this.page}:${++this.docSeq}`;
    this.base = from.base ?? null;
    this.adopted = from.adopted;
    this.keepStored = !!from.keepStored;
    this.app.plan.exit();
    this.app.dress.letGo();
    this.app.history.reset(doc);
    this.savedRevision = this.app.history.revision;
    this.app.adoptSelection(emptySelection());
    this.app.setLevel(0, true);
    this.app.view.focus({ x: 0, y: 0, z: 0 });
    this.app.refresh(true);
    this.dropLast();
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
      const from = template.chosen();
      // (MR02) The new map comes in at once; the map being left is kept as a draft, or asked about (switchTo).
      if (from)
        return void (layouts.get(from) ?? template.load(from)).then((doc) => {
          if (!doc) return this.app.toast(`Couldn't load the ${from} template`, true);
          void this.switchTo(() => {
            this.replaceDocument(layoutWithSetup(doc, setup));
            this.app.toast(`New map from the ${template.label(from)} template: make it your own`);
          });
        });
      void this.switchTo(() => this.replaceDocument(newMapFromSetup(setup)));
    };
    $('ed-new-cancel').onclick = close;
    dialog.showModal();
    (sizes.querySelector('button.on') as HTMLButtonElement | null)?.focus();
  }

  /** File → Open…. Its lists are read again as it opens (another tab may have saved: MR03), and shown again if they changed. */
  openDialog(refreshed = false): void {
    const dialog = $<HTMLDialogElement>('ed-open-dialog');
    const list = $('ed-library');
    list.replaceChildren();
    const fallback = $('ed-open-fallback');
    if (fallback) {
      fallback.hidden = localMapsInDatabase();
      fallback.textContent = NO_LIBRARY;
    }
    // Each row shows the map's picture and plan (loaded and drawn as it scrolls into view).
    // Templates are built-in maps: each loads (its own chunk) when its row is seen or opened.
    const tpl = (id: string) => ({ load: () => loadBuiltInMap(id, { forEditing: true }), shipped: true });
    const remix = (id: string, name: (m: MapDocument) => string) => () =>
      loadBuiltInMap(id, { forEditing: true }).then((m) => m && (() => this.replaceDocument({ ...m, metadata: { ...m.metadata, id: newId('map'), name: name(m), parentId: m.metadata.id } })));
    // The owner opens our maps as they are (same ID), to fix them and Publish; everyone else gets a remix to make their own.
    const edit = (id: string) => () =>
      loadBuiltInMap(id, { forEditing: true }).then((m) => {
        if (!m) return void this.app.toast(`Couldn't open ${id}`, true);
        return () => {
          this.replaceDocument(m, { base: baseOf(localMapEntry(id)) });
          this.app.toast(`Editing the official ${m.metadata.name}: Publish puts your changes live for everyone`);
          // The game's own version won over the published one (publishedMaps.ts): say so.
          void builtInNewerThanPublished(id).then((newer) => newer && this.app.toast(`${m.metadata.name}: the game's version is newer than your last publish, so this is the game's version`));
        };
      });
    const template = (id: string, name: (m: MapDocument) => string) => (this.app.owner ? edit(id) : remix(id, name));
    const kind = this.app.owner ? 'Official map' : 'Template';
    const cls = this.app.owner ? 'official' : '';
    // `open`: reads the map and resolves what puts it in (null: it could not be read, and that was said).
    const add = (label: string, sub: string, open: () => Promise<(() => void) | null | undefined>, remove?: () => unknown, cls = '', preview?: { load: () => MapDocument | null | Promise<MapDocument | null>; shipped: boolean }, extra: HTMLElement[] = []) => {
      const li = document.createElement('li');
      if (cls) li.className = cls;
      if (preview) li.append(libraryThumb(preview.load, preview.shipped));
      const b = button('', () => {
        dialog.close();
        // (MR02) The map is read, then the map being edited goes once its draft (its latest edit) is stored.
        void this.swapTo(open);
      });
      b.innerHTML = `${escapeHtml(label)}<br><small>${escapeHtml(sub)}</small>`;
      li.append(b, ...extra);
      if (remove) li.append(button('Delete', () => confirm(`Delete "${label}" from this browser?`) && void Promise.resolve(remove()).then(() => this.openDialog())));
      list.append(li);
    };
    // Unsaved drafts first (not this tab's draft of the map being edited: every other tab's too), then saved maps, then templates.
    for (const draft of listDrafts()) {
      if (draft.key === this.ownDraftKey()) continue;
      const when = new Date(draft.savedAt).toLocaleString();
      // (The draft's map is read when its row is seen or opened, not to list it.)
      let read: Promise<MapDocument | null> | null = null;
      let why: string | null = null;
      const load = () => (read ??= readDraft(draft.key).then((r) => ('map' in r ? r.map : ((why = sayFormatIssue(r.issues[0])), null))));
      // (MR06-LD: `<id>~legacy-<n>`, the second of two drafts an older MapMaker left at the very same time: both kept.)
      const from = draft.note ? ` · ${draft.note}` : /~legacy-\d+$/.test(draft.key) ? ' · another unsaved copy an older MapMaker left at the same moment' : draft.session && draft.session !== this.session ? ' · another tab or an earlier visit' : '';
      add(`Unsaved draft (${draft.name}, ${when})`, `${inLibrary(draft.id) ? 'Changes not saved to your saved copy' : 'Never saved'}${from}`, () =>
        load().then(async (map) => {
          if (!map) return void this.app.toast(`Could not open the draft of "${draft.name}"${why ? `: ${why}` : ''}`, true);
          const save = await this.saveInPlaceOf(draft, `Opened "${map.metadata.name}": your save already holds what this draft held`);
          if (save) return save;
          return () => {
            this.replaceDocument(map, { base: this.draftBase(draft, localMapEntry(draft.id)), adopted: draft });
            // Still unsaved: the dirty dot stays on and Quit asks to save.
            this.savedRevision = -1;
            this.app.topBar.updateTopBar();
            this.app.toast(`Opened the unsaved draft of "${map.metadata.name}"`);
          };
        }), () => clearDraft(draft.key), 'draft', { load, shipped: SHIPPED_IDS.has(draft.id) });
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
      const opened = () => openFromLibrary(entry.id, true, true).then((r) => ('map' in r ? r.map : null));
      add(entry.name, `Saved ${new Date(entry.updatedAt).toLocaleString()}`, () => this.readSaved(entry.id, entry.name), () => deleteFromLibrary(entry.id), '', { load: opened, shipped: SHIPPED_IDS.has(entry.id) }, kept.length ? [ver, dup, ren] : [dup, ren]);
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
    if (!dialog.open) dialog.showModal();
    if (!refreshed) void refreshLocalMaps().then((changed) => changed && dialog.open && this.openDialog(true));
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
          // (MR02) Dismissed (Esc) before it finished: dropped, the map being edited stays as it is.
          void this.restoreVersion(v.key, id, () => dialog.open).then((ok) => {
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
  async openSaved(id: string, name: string, said?: string): Promise<boolean> {
    const put = await this.readSaved(id, name, said);
    put?.();
    return !!put;
  }

  /** openSaved's reads: resolves what puts the map in (Open… leaves the current map between: swapTo), or null when nothing opens (said). */
  async readSaved(id: string, name: string, said?: string): Promise<(() => void) | null> {
    // (MR03) Its card read with the file, as the base its Save is checked against. (MR04) A map that fits the
    // format opens even with errors (no spawn yet): MapMaker lists them; play and publishing still refuse it.
    const entry = await readLocalMapEntry(id);
    const r = await openFromLibrary(id, true, true);
    if ('map' in r)
      return () => {
        this.replaceDocument(r.map, { base: baseOf(entry) });
        this.app.toast(said ?? `Opened "${r.map.metadata.name}"`);
      };
    const why = sayFormatIssue(r.issues[0]);
    // (MR04, QA48) Its history is read before saying nothing opens: a missing file's versions are as good as an
    // unreadable one's. Opening one writes nothing; Save keeps it.
    const kept = await newestReadableVersion(id);
    if (!kept) {
      const versions = mapVersions(id).length;
      this.app.toast(
        versions
          ? `"${name}" can't be opened (${why}), and none of its ${versions} kept version${versions === 1 ? '' : 's'} opens either. It stays in this browser`
          : `"${name}" can't be opened (${why}), and it has no kept versions to open instead`,
        true,
      );
      return null;
    }
    return () => {
      this.replaceDocument(kept.map, { base: baseOf(entry), keepStored: true });
      this.savedRevision = -1;
      this.app.topBar.updateTopBar();
      this.app.toast(`The last save of "${name}" can't be opened (${why}). Opened its newest readable version, saved ${new Date(kept.savedAt).toLocaleString()}: Save keeps it`, true);
    };
  }

  /**
   * Bring a version back as an undoable edit of its map (opened first when another is being edited). `wanted`: false
   * once the maker dismissed it (Versions… closed, MR02): then nothing changes.
   */
  async restoreVersion(key: string, id: string, wanted: () => boolean = () => true): Promise<boolean> {
    const read = await readVersion(key);
    if (!('map' in read)) {
      // (Wording, the editor real-page run on ee2c2e276) When the map's last save can't be opened either, both are
      // said: the version alone read as if the map itself were fine. Only reads; nothing is written.
      const current = await openFromLibrary(id, true, true);
      this.app.toast(
        `Could not read that version (${sayFormatIssue(read.issues[0])})` +
          ('map' in current ? '' : `, and the last save of this map can't be opened either (${sayFormatIssue(current.issues[0])}). It stays in this browser`),
        true,
      );
      return false;
    }
    const map = read.map;
    const dropped = () => {
      if (wanted()) return false;
      this.app.toast('Restore cancelled: the map you are editing is as it was');
      return true;
    };
    if (this.app.doc.metadata.id !== id) {
      // (MR02) Its map is read, then the map being edited goes once its draft (its latest edit) is stored, then the
      // switch, with no wait between: swapTo.
      let restored = false;
      let openedAsVersion = false;
      const ok = await this.swapTo(async () => {
        const entry = await readLocalMapEntry(id);
        const opened = await openFromLibrary(id, true, true);
        if (dropped()) return null;
        return () => {
          if (dropped()) return;
          $<HTMLDialogElement>('ed-open-dialog').close();
          restored = true;
          // (Audit E01) A map whose last save no longer opens: the version is opened as it is, as unsaved changes.
          if (!('map' in opened)) {
            this.replaceDocument(map, { base: baseOf(entry), keepStored: true });
            this.savedRevision = -1;
            this.app.topBar.updateTopBar();
            this.app.toast(`Opened the version of ${new Date(map.metadata.updatedAt).toLocaleString()} (the last save can't be opened: ${sayFormatIssue(opened.issues[0])}): Save keeps it`);
            openedAsVersion = true;
            return;
          }
          this.replaceDocument(opened.map, { base: baseOf(entry) });
        };
      });
      if (!ok || !restored) return false;
      if (openedAsVersion) return true;
    } else if (dropped()) return false;
    const when = new Date(map.metadata.updatedAt).toLocaleString();
    if (!this.app.run(`Restore version of ${when}`, { kind: 'setDocument', before: this.app.doc, after: map })) return false;
    this.app.toast(`Restored the version of ${when}: Undo takes it back, Save keeps it`);
    return true;
  }
}
