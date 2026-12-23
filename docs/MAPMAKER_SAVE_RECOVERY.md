# MapMaker: keeping every save and draft

Status: **built** (owner approved the design 2026-12-15; lane B, branch `wip/fix-map-recovery`; "What changed from
the design" below lists where the build differs). It answers GPT's
audit "MapMaker · Keeping and recovering work" (MR01–MR06, `docs/audits/gpt/MAP-RECOVERY.md` on `wip/gpt-engine-audit`)
and builds on E01 (`wip/fix-mapmaker-logic-caps`: a save or draft that would not open again is refused; an unreadable
save opens its newest readable version).

## What changed from the design

- **Drafts are per document, not per session.** A row is keyed `<map id>~<document>` (the document: this page and
  the n-th map it opened), and records its session. A tab that opens the same map twice (Open → edit → another map →
  Open the saved copy again) keeps both sets of changes; one row per session would have let the second overwrite the
  first. A reload finds the session's newest draft of the map by its session.
- **Reload with a draft older than the save**: no two-button question at start. MapMaker opens the changes (as
  before) and says a newer save exists and that Save will ask; the Save then offers Save as a copy / Replace it /
  Cancel, so nothing is lost and nothing blocks the start.
- **The draft a map was opened from** (Open… → an unsaved draft, a reload, another tab's draft) is cleared by the Save
  that holds it, inside the same write, and only if it is still exactly as it was opened (its time unchanged): a tab
  still writing it keeps it.
- **Switching maps when the draft can't be stored** asks **Stay** (first, the default and Esc), **Export, then
  continue**, **Discard them and continue**.
- **New doesn't wait for the draft** (rule 4, `switchTo()`): the new map is there as Create closes the dialog, as
  it was before the fix, so what the maker does next lands on it. Waiting first let edits made in the moment the draft took
  to store land on the map being left, and the new map then replaced them (the e2e flows editorpieces and editortools
  edit straight after New, and failed on CI's slower storage). The map left is held, with its Undo, until its draft
  is stored; Stay brings it back. (Import was never at once: the file is read first.)
- **A question waits for its own answer.** Chrome fires a dialog's `close` event with the next frame, not at
  `close()`: a question asked before that frame (New → Stay, then Import, on CI's slow frames) got the last
  question's close, answered as Stay and closed under the maker. `ask()` now takes a close only while its dialog is
  closed, and drops its listener once answered.
- **A Save the browser's storage refuses** says at once that it wasn't saved and to export; once the autosave's draft of
  that edit (or a later one) has finished writing, it says the changes are in Open… as a draft; if that write was refused
  too, that they are only on this screen. The drafts list shows a draft before its write has finished, so it isn't what
  is asked. After a refused Save as a copy it also says the copy is what is being edited. Nothing extra is written.
  (MR02-E; `packages/client/test/refusedSave.test.ts`)
- **A Save clears the draft it covered, and only that one, from the tab's list too** (DRAFT-AFTER-SAVE, 2026-12-22). A
  finished Save took the draft's entry off the list by its key, whichever write it stood for by then. With an earlier
  edit's draft stored and the autosave firing while the Save was still writing, the draft of the very edit saved then
  stayed in storage (the clean-up went by the list): a reload spoke of unsaved changes and "a newer save", the next Save
  asked, and Open… listed the save as an unsaved draft. A later edit's draft dropped off the list the same way, though
  it was stored. Now the entry goes only if it is the cleared row's, and the clean-up asks storage, in the write that
  deletes.
- **A later edit's draft names the save it follows** (DRAFT-BASE, same day). An edit made while a Save was still
  writing, its draft stored before the Save ended, named the save before that one as its start: a reload spoke of "a
  newer save", the tab's own, and the next Save asked about one "somewhere else". Nothing was lost. The draft is written
  once more as the Save ends, on that save.
- **A draft that is the very save isn't unsaved** (same). For those left from before: when a reload finds a newer save,
  or Open… opens a draft, the two files are compared as they stand (their save time aside, and the order of their fields:
  a save writes its sections in the file's order, a draft as the document holds them). Equal: the save opens and the
  draft goes, if it is still the row that was compared (another tab's newer write of it stays). Anything that differs, a
  section this build doesn't know included, is a draft like any other. The save is held against the draft once more when
  it has been read to open: another tab may have saved in between, and then the draft opens, still unsaved, and stays.
  (`MapSaving.saveInPlaceOf`, `savedAsItIs`, `clearDraftAsRead`;
  `mapRecovery.test.ts`, "MR01: a slow Save and a later draft")
- **A Save that lands after the maker switched maps** saves, says so, and leaves the new map's state alone; a refused
  one says it wasn't saved (its changes are the draft kept on the way out).
- **Both library writers build the card in one place** (`storage.ts libraryEntry`), so the map format v78 match
  defaults reach it from Duplicate, Rename and MapMaker's checked Save alike (GPT LANDING-RISK LR01).
- **Edit a copy in MapMaker** on one of your own maps (the menu's map cards) opens it as Open… does (its saved copy
  is the base), no longer as played.
- **e2e**: `mapmakerRecovery` drives New, Import and the conflict question for real; the fallback's quota and two
  pages stay in the unit tests (`mapRecovery.test.ts`, `libraryWriters.test.ts`).

## What went wrong before the fix

All reproduced in `packages/client/test/mapRecovery.test.ts` (each loss was an `it.fails`; the fix turned them into `it`).
The tests run the real MapSaving, storage.ts and localMaps.ts on the in-memory IndexedDB, which can now hold a
transaction open or abort one, ordered as a browser orders them. "Main" is 3a2b25e944, "E01" is 683f1f8786 merged with it.

| Finding | What is lost | Main | E01 |
| --- | --- | --- | --- |
| MR01 | Save finishes after a later draft was written (either order) and deletes it: the later work is gone. A failed draft cleanup brings back an older draft as "your unsaved changes" with no word of the newer save. | reproduced | reproduced |
| MR02 | Open, Restore, New and Import replace the map (and Undo) after the draft write failed; Open doesn't wait for the draft at all. | reproduced | reproduced |
| MR03 | Same-ID import then Save drops the work in between. Two tabs share one draft per map: B's draft replaces A's, A's Save deletes B's. A stale Save silently replaces another tab's newer save (its versions survive). Open… shows the other tab's old name. | reproduced | reproduced |
| MR04 | Restore stops when the current file doesn't open; a truncated draft falls back silently; an unfinished map (no spawn yet) saves but won't open. | reproduced (all three) | first two **fixed by E01**; the unfinished map opens through E01's fallback but as "the last save can't be opened", marked unsaved |
| MR05 | An open tab saves over a file in a newer format (from a newer build) that it can't read. | reproduced | reproduced |
| MR06 | A save made while IndexedDB was unavailable is deleted by the next move into IndexedDB when that map is already there. A fallback Save that reports failure (the list write failed) has already replaced the file. | reproduced | reproduced |

MR06 again (QA48, 2026-12-17, on cdbfd0d0e): a fallback Save made while another tab's move into IndexedDB was under
way reported success, but the move then cleared localStorage's whole list: a fresh page opened the older revision
(the same map) or didn't list the map (a new id), with the bytes left under a key no list named. Fixed in
`wip/fix-mr06-save-overlap` (design point 7); `mapRecovery.test.ts`, "MR06: a fallback save during another tab's move".

Fallback leftovers (lane B fix batch `wip/fixes-b-20261218`; `mapRecovery.test.ts`, "the localStorage fallback,
leftovers" and the deletes in the MR06 overlap tests):
- (a) The fallback's Save check compared only `updatedAt`; two saves in one clock tick (or a clock set back) share it,
  so a stale Save wrote over the other tab's. It compares the bytes too now, as IndexedDB's check does.
- (b) MR05's guard read `formatVersion` from the file's first 4096 characters and took the first one it met, nested or
  not: a newer file with a long description first read as no format and was written over. `formatVersionOf` scans the
  JSON's top level now (strings and nested values skipped, no parse).
- (c) A map deleted in a tab without IndexedDB while another tab's move was writing it in (or just after, from the
  list read before it) came back. The fallback delete leaves a note (`cs.maps.deleted`, below); an IndexedDB page's
  opening, after its move, deletes the copy if it is still the one deleted (id, `updatedAt`, bytes), or puts back the
  older copy the move had replaced. A later save of the same id is left alone.

One more, not in the audit: the draft list keeps `MAX_DRAFTS` (10) and silently drops the oldest when an 11th map gets
a draft. That is also unsaved work going without a word; the design below stops it.

## The design

Three things travel with the map being edited (in MapSaving, not in the map file):

- **Document identity**: the map id, and where this copy came from: `library` (opened from the saved copy), `import`,
  `template`, `new` or `draft`.
- **Base revision**: the saved copy this edit started from: its `updatedAt` (already stamped on every save, by every
  build) and its size. None for an import, a new map or a template.
- **Editing session**: a random id per MapMaker tab, kept in sessionStorage so a reload keeps it. A tab claims it with
  a Web Lock (`navigator.locks`); a duplicated tab (which copies sessionStorage) finds it taken and makes its own.

Rules:

1. **Drafts belong to the document being edited.** A draft row is keyed `<map id>~<document>` and carries the map
   id, the session, the base revision and the editor's history revision it covers. Two tabs never share a draft. (MR03)
2. **Save is checked inside its write.** The one IndexedDB transaction that writes the map and its version also reads
   the stored row and the session's draft. It goes ahead only if the stored copy is still the base revision (or there
   is none and this copy has no base), and the stored format is not newer than this build's. Otherwise nothing is
   written and MapMaker asks (below). Transactions on the same stores run one after another, so no other write can
   slip in between the check and the write. (MR01, MR03, MR05)
3. **A draft is cleared only for what the save covered, in the same transaction**: the session's draft goes only if
   its history revision is not newer than the one saved. A later edit's draft stays, its timer stays scheduled. Another
   tab's draft is never cleared by a save, unless this map was opened from it and it is unchanged since. (MR01)
4. **Switching waits for the draft.** Open, Import, Restore (of another map) and Quit call one `leaveCurrent()` that
   awaits the draft write. Only when it is stored does the next map replace this one, and only then does MapMaker say
   "kept as a draft". If it fails, the current map and its Undo stay. New (`switchTo()`) puts the new map in at once
   and holds the one left, with its Undo, until its draft is stored; if that fails MapMaker asks the same question,
   and Stay puts the held map back with its Undo. (MR02)
   What the view keeps for that Undo (`EditorView.retire`: the pieces the next map no longer has, hidden) is let go when
   the next map stays, not before: `dropLast()`, 2026-12-23.
   **An edit made during the switch is kept too** (QA48, 2026-12-18, MR02 again: an edit made while the draft was
   written, or while the next map was read, was in neither map). `leaveCurrent()` writes the draft again until the map
   being left (its document and revision) no longer changes in the wait; a failed write asks about the map as it is
   now. Open… and Restore of another map read the next map first, then leave, then switch with no wait between the
   last check and the switch (`swapTo()`); Import switches straight after `leaveCurrent()`. A Restore whose Versions…
   dialog was closed before it finished is dropped. A map still changing after `LEAVE_ROUNDS` (4) more writes stays
   open with a toast, its newest draft stored (the switch is called off rather than looping). `packages/client/test/mapSwap.test.ts`.

### MR02 and MR04 retest (2026-12-19, `wip/fix-mr02-swap`; GPT's list, MASTER.md "MR02 · B, urgent" and "MR04 · B", and the lead's adversarial pass)

On the fix over main d6d5677b5, in `packages/client/test/mapSwap.test.ts` (failing first on main: 46f1e6924, 2759f2c54)
and `mapRecovery.test.ts`, on the real MapSaving, storage.ts and localMaps.ts over the in-memory IndexedDB.

| Case | Result |
| --- | --- |
| Delayed write: edit while Open's draft write is held | kept: a fresh page finds the edit as the left map's draft |
| Delayed reads: edit while the next map's card and file are read (from a dirty map, from a clean one) | kept (both) |
| Import: edit while its draft write is held | kept |
| Restore of another map: edit during the draft write; during the next map's card read | kept (both) |
| Escape during Restore (both dialogs closed while it waits) | dropped: the map being edited stays, with its Undo |
| Failed write of the late edit | asked; Stay keeps the map, the edit and its Undo |
| Storage full at Open | asked; Stay keeps the map, Discard switches |
| Fresh page after a switch with a late edit | the left map: saved copy, versions and its draft (which resumes, dirty, with the edit); the opened map: its saved copy |
| No edit in the wait (control) | as before: one draft, the next map clean |
| Edits that never stop during the leave | switch called off after 4 more writes; map stays with its Undo, newest draft stored |
| Two Opens in a row, edit in the wait | the second map open, clean; the first not left with a draft; the edit kept |
| Undo during the wait | the draft is the map as undone |
| MR04: only the current file missing | Open opens the newest kept version as unsaved changes, writes nothing; both versions restore dirty; the file stays missing |
| MR04: no kept version opens either | says so, with how many it tried |
| MR04: truncated (corrupt) file; truncated draft; unfinished map (no spawn) | unchanged and passing (`mapRecovery.test.ts`, "MR04: recovering when the current file does not open") |
| MR04: healthy file | opens as saved (the controls above) |
| e2e on the built fix: `mapmakerRecovery` (Stay, drafts, save-as-copy through the real page), `editor` | pass (37 s, 302 s) |
5. **A newer format is never written over.** Its bytes stay as they are; MapMaker offers Save a copy (a new id). The
   map's list row records `formatVersion`, so the check needs no file read; a row from before this reads it from
   the file once, inside the same transaction. (MR05)
6. **Editor opens unfinished maps.** Open from your library reads like Import and drafts do (`openWithErrors`):
   a map that fits the format opens even with errors, which MapMaker lists. Play and publishing stay strict. A save
   that replaces a file that couldn't be opened first keeps that file's bytes as a version marked "couldn't be
   opened", so Export can still take them. (MR04)
   **A missing file's versions open too** (QA48, MR04 again): Open read the versions only when the file was there but
   unreadable, so with the file row gone it said none of its kept versions opens while both did. It now reads the
   history first and opens the newest version that opens, as unsaved changes (nothing written until Save); when none
   does, it says how many it tried.
7. **The localStorage fallback keeps both copies.** A fallback save writes its file under a new key and the list
   last; the old file is removed only after the list write succeeded, so a failure leaves the old save whole. The move
   back into IndexedDB never drops a copy that differs from the database's: the newer save goes in as the map (the
   database's copy kept as a version), an older one as a draft of that map ("saved while browser storage was
   unavailable") for the maker to keep or discard, and it leaves localStorage only after the database write has
   committed. A save another tab makes while the move is under way is kept (QA48, 2026-12-17): when its write is
   done the move reads localStorage's list again and clears only entries still listed as it read them, with the same
   bytes; the rest stay listed and the move runs again for them. Map files no list names (left by that overlap
   before the fix) are offered back as drafts ("found in browser storage, on no list"), and leave localStorage once
   over a minute old, so another tab's write that isn't listed yet is left alone. A map saved without IndexedDB in the
   instant another tab clears that list can still come back this way: as a draft with its exact bytes, not as a saved
   map (every order of the two tabs' steps: docs/core-feel/2026-12-22-save-suites-joined.md). (MR06)
8. **No silent draft drops.** The draft cap no longer deletes; past it, MapMaker says how many drafts are kept and
   offers to clear old ones.
9. **Cards stay fresh.** Open… re-reads the list rows (cards only, no files) each time it opens; a BroadcastChannel
   message refreshes other tabs sooner. Correctness never depends on the message (rule 2 is the guard).

## What changes in stored data

No IndexedDB version bump and no new stores: older builds still open the database (an upgrade would block tabs left
open on an older build, and a blocked open falls back to localStorage today, which is MR06's way in).

- **Draft rows** (`draftMeta`, `draftFiles`): new rows keyed `<map id>~<document>` with `mapId`, `session`, `doc`,
  `base` (`updatedAt`, `bytes`) and `editRev`; a copy recovered from the fallback also has a `note`. Rows already there (keyed by the bare map id) stay as they are and are
  read as session "earlier": listed in Open… as before, never cleared by a Save.
- **Map rows** (`meta`): a new `formatVersion` field, written by each save; missing means "read the file". (Main's
  `matchDefaults` field, v78, is carried by both writers.)
- **Version rows** (`versionMeta`): an optional `note` (`"couldn't be opened"`); noted versions don't count toward
  the 10 kept.
- **localStorage fallback** (`cs.maps.index`, `cs.map.<id>`): a list entry may name its file's key
  (`cs.map.<id>.<n>`); entries without one read `cs.map.<id>` as today.
- **localStorage fallback deletes** (`cs.maps.deleted`, fix batch 2026-12-18): a list of `{ id, updatedAt, bytes?, at }`
  written by a delete in a tab without IndexedDB, kept 10 minutes and at most 50 (so a bulk delete can't fill
  localStorage), read by IndexedDB pages as they open. A row is deleted only on an exact id, `updatedAt` and bytes
  match; a corrupt or unparsable note is ignored, never thrown.
  Compatibility: an additive key; older builds ignore it, and the index and file formats are unchanged. It isn't a map
  file to the unlisted-file scan (`cs.map.` is their prefix).

- **Map rows and fallback list entries: a write token** (`rev`, MR05, 2026-12-19; `wip/fix-mr06-delete`): an optional
  random string, new with every write of the file (the `meta` row, a `cs.maps.index` entry; the move from localStorage
  keeps the file's). The editor's base for a Save (`SaveBase`) carries it too. A checked Save is refused as before on
  another time or size, and now also where the base and the stored copy both have a token and they differ: it only adds
  refusals. Not in the map file, so not in Exports or published maps. Compatibility: no database version, store or
  index change (an older build opens the database without an upgrade, tested); an older build ignores the field, and
  its own write leaves the row without one. Since MR06-L (2026-12-20, below) a base with a token finding a copy
  without one is asked about (an older build wrote it); a base without one goes by time and size.
- **Recovered drafts' keys** (2026-12-19): a map file found under no list, or a fallback copy kept as a draft, is keyed
  `<map id>~unlisted <time> <its localStorage key> <hash>` (`fallback …` for the second) instead of by map id and time
  alone. Draft keys are opaque to readers; drafts already recovered keep their keys.

## Migration: nothing a player has is lost

There is no migration step that rewrites data. Old drafts, maps and versions are read as they are. The only move is
the existing localStorage → IndexedDB one, which now keeps a differing copy instead of skipping it (rule 7) and
removes from localStorage only after the database has the copy. An older build that opens the database after this
one has written sees extra draft rows with longer ids: it lists and opens them (their file is an ordinary map), and its
Save clears only the bare-id row, so it can't delete them.

## What the player sees

- **Save, when the saved copy changed since this one was opened** (another tab, an import with the same id):
  "This map was saved somewhere else since you opened it (Tue 14:02)." Buttons: **Save as a copy** (default: a new
  map, the other save untouched), **Replace it** (the other save stays in Versions…), **Cancel**.
- **Save over a newer format**: "This map was saved by a newer version of Tile Trigger, and this one can't open it.
  It is left as it is." Buttons: **Save as a copy**, **Cancel**.
- **Switching maps when the draft can't be stored**: "Your changes to "Alpha" couldn't be kept in this browser's
  storage." Buttons: **Stay** (default), **Export, then continue**, **Discard them and continue**. No "kept as a
  draft" toast until it is.
- **Reload with a draft older than the saved copy**: the changes open, and MapMaker says "…your unsaved changes are
  here, and a newer save (14:02) is in your maps. Save asks before replacing it".
- **Past 10 drafts**: said once ("12 unsaved drafts are kept in Open…: delete the ones you no longer need there").
- **Open…**: drafts from another tab or an earlier visit say so ("… · another tab or an earlier visit"),
  and a recovered fallback copy reads "saved while browser storage was unavailable".
- An unfinished saved map simply opens, its problems in the issues list, as an import does.

## Files touched

- `packages/client/src/localMaps.ts`: session-keyed drafts; one checked save transaction (map, version, draft); the
  `formatVersion` field; the fallback's write order and its move back; the draft cap; card re-read.
- `packages/client/src/editor/storage.ts`: Save returns `conflict` / `newer-format` results; library open with
  `openWithErrors` for the editor; drafts written with session and base.
- `packages/client/src/editor/mapSaving.ts`: identity, base and session; `leaveCurrent()` and `switchTo()`; the dialogs' wiring;
  resume's choice; Save a copy.
- `packages/client/src/editor/topBar.ts` (Import), `main.ts` (Edit a copy in MapMaker), the editor's HTML (one
  question dialog, `ed-ask-dialog`), `editor/editorSession.ts` (the session id and its Web Lock;
  apart from `editorResume.ts`, which the menu loads). `main.ts` loads the library (`localMaps.ts`) with a dynamic
  `import()` as the menu starts, so it stays out of the menu's first JS (docs/LOADING.md, "The map library").
- Tests: `mapRecovery.test.ts` (every finding, now `it`, and the fix's own cases: the other save order, Save as a
  copy, Cancel, a distinct imported id, switching maps mid-save, an old build's draft, the same map opened twice, the
  draft count, a replaced unreadable file's bytes), `libraryWriters.test.ts` (LR01), and two tests updated for rules
  5 and 8 (`localMaps.test.ts`'s fallback key, `mapDrafts.test.ts`'s draft cap). The fake IndexedDB
  (`memoryIndexedDb.ts`) holds and aborts transactions in a browser's order.
- e2e: the flow `mapmakerRecovery` (e2e/run.mjs; e2e/flowMap.mjs runs it for MapMaker, localMaps.ts,
  editorResume.ts and the rest of MapMaker).

No map format change and no IndexedDB version bump. Lane B owns it.

## Risks

- **Web Locks and BroadcastChannel** are in every current browser; without them, a duplicated tab could share a
  session id (harmless now that drafts are keyed by document; only resume could pick the other copy's newest draft).
  A held Web Lock keeps the page out of the browser's back/forward cache once MapMaker has opened.
- **Saves can now be refused** (conflict, newer format). That is the point, but a wrong base (a bug) would stop
  every Save of a map: the dialog's Save as a copy always works, so nothing is stuck.
- **More drafts kept** (per session, no silent cap): Open… gets longer for people who close tabs with unsaved work.
- **Opening unfinished maps from the library** means My maps can hold maps that don't play yet; play and publish
  already refuse them, and the card should say "not ready to play".

## For the owner: architecture changes

1. Drafts become per editing session (a tab), not per map.
2. Save becomes a checked write that can be refused, with a new conflict dialog and "Save as a copy".
3. Switching maps waits for the draft (Open, New, Import, Restore, Quit become asynchronous).
4. MapMaker opens saved maps that don't validate yet (play and publish unchanged).
5. The localStorage fallback writes each save under a new key.

## MR06 delete, MR05 write token and recovery keys (2026-12-19, lane B, the core-feel session)

GPT QA48 (FINDINGS.md 18 Dec 13:18 and 17:24 UTC; MASTER.md "MR06 · B, urgent", "MR05 · P1 remains open", "Repair and
acceptance"), on `wip/fix-mr06-delete`. Each failing test was committed before its fix (packages/client/test/
mapRecovery.test.ts and localMaps.test.ts; the counts fail on main d6d5677b5).

- **A fallback delete acted on while another tab saves (MR06).** A page opening while a fallback delete note is kept
  (`honourFallbackDeletes`) went by the card it read as it opened, then deleted the map with all its versions, or put
  the version before it back. Another tab's Save in between (a checked Save over that very copy) was erased: a fresh
  page found nothing, or the older version over it. Now the stored row, the version list and the older version's file
  are read in the one readwrite transaction that deletes or restores, which acts only while the row is still the deleted
  copy (id, time, size); a version saved after it is never dropped. Tests: the Save as the page reads its drafts list and
  as it reads its versions list, on the delete and the restore paths (3 fail on main), and the controls: Save before
  the page opens, and no Save, where the delete or the restore is done.
- **A stale edit of the same time and size (MR05).** Two saves in one clock second of the same length passed the
  check by time and size, so a stale edit went over the save in between without a word (the fallback kept no copy).
  Now each write has a token (above). Tests: two MapMaker tabs in one second, equal lengths: the stale Save asks and
  the save in between stays, in IndexedDB and the fallback (2 fail on main); the token's mixed cases (same token
  saves, another refused, Replace writes, no token on either side leaves time and size, the token never lets through
  what they refuse), no database change, no token in the file.
- **Recovered files with the same map and time (recovery keys).** Map files under no list became drafts keyed by map id
  and time: two of one map saved in one second came back as one draft (one scan), or the second was skipped as already
  recovered (a later scan), and cleanup deleted both files. Now each file is its own draft (its key and bytes), one
  already recovered is compared with the stored draft's bytes in the move's write, and only files written or found
  there, still unlisted and unchanged, are cleared. Tests: one scan, across scans, a failed write keeps both files
  and the next page brings both back (3 fail on main); control a second apart (passes on both).

## MR06-L: older tabs without a write token (2026-12-20, lane B, the core-feel session)

GPT MASTER "MR06 recovery risk" ("older clients can still lack a revision token"); the lead's go 20 Dec 09:32 UTC;
`wip/fix-mr06-legacy-token`. Failing tests first (033ae9d1d, fbc8e53fe: 4 fail on main 280252986), fix ecd9e89c4
(`movedFrom` and `honourFallbackDeletes` in localMaps.ts only). No IndexedDB version, store or row shape change, no
protocol change, nothing in the map file.

- **An older build's Save of the same time and size.** A tab of a build before write tokens writes none. A current
  tab whose edit started from a copy with a token, finding the copy at that same time and size but without a token,
  went over it without a word (the check needed a token on both sides). Every write of this build gives a token and the
  move into IndexedDB keeps it, so a token-less copy under a tokened base was written by someone else: it now moved,
  and the Save asks ("saved somewhere else": Replace, Save As, or keep it), in IndexedDB and the fallback.
- **An older build's delete note.** A note without a token (id, time, length only) deleted any copy of that time and
  length, a newer Save of the same time and length included (a fresh page found nothing). Now a note without a token
  doesn't delete a copy that has one. **Trade-off:** a map an older build's tab deleted (without IndexedDB) can come
  back, when a current tab had moved that copy in; the player deletes it again. A Save is never lost for it. A note
  and copy both without a token go by time and length, as before.
- **No false question** (tests, all pass on main and with the fix): a copy from before tokens that nobody else wrote,
  opened and saved twice (both stores); a current tab's Saves after its own and after a reload (both stores); a
  fallback copy from before tokens moved into IndexedDB; the first Save after an upgrade from a draft whose base has
  no token, with and without a token on the copy.
- **Older builds keep working.** Nothing they read changed; their Saves are checked by their own code as before. A
  current tab may now ask where an older one saved in between, never refuses its own copy. One question that can
  still come without a real conflict: a build before MR05 moving a current build's fallback copy into IndexedDB drops
  its token (that older move didn't carry it), so a current tab still holding that copy as its base is asked once;
  Replace or Save As carries on.

## Save follow-ups from the editor's real-page checks (2026-12-20, lane B, the core-feel session)

From docs/core-feel/2026-12-19-mr06-browser-verify.md, "Verify B" (on `wip/fix-mr06-legacy-token`); the lead's order
of 20 Dec 11:02 UTC; `wip/fix-save-followups`, a failing test before each fix (mapRecovery.test.ts). Nothing was lost in
these; they said the wrong thing.

- **No draft equal to the save after a Save (o, q).** The autosave timer could fire while a slow Save waited: its draft
  (the edit being saved) landed after the Save's cleanup, and the next visit called the player's own save "a newer save"
  (its next Save then asked "Saved somewhere else"). After a Save, once draft writes in flight land, its own draft is
  cleared when no newer than the edit saved (`clearCoveredDraft`, checked in the deleting write); a later edit's draft
  stays. The localStorage fallback's Save now clears the drafts it covers, as IndexedDB's does (it cleared none).
- **A failed read says so (u, v).** `readLocalMapResult` tells a failed read from a missing file; Open… says "this
  browser couldn't read its saved file just now; the map may still be there". A missing file still says not found.
- **Working without the maps library is said (r–t).** With no IndexedDB, or one that would not open, MapMaker says
  once (and Open… says) that saves go to a small fallback and maps saved before don't show here, and that they aren't
  lost. No storage or flow change.

## MR06-W: the fallback's draft cleanup when the drafts list can't be written (2026-12-20, lane B, the core-feel session)
GPT's static review (MASTER f47a1cde5, "MR06 · possible loss on write failure"). Without IndexedDB, drafts live in
localStorage: the list `cs.editor.drafts`, and the single autosave key `cs.editor.autosave` older versions wrote (read
into the list). A Save's cleanup (`dropCoveredLegacyDrafts`, save follow-ups) and a discard (`deleteDraft`, also on
main) rewrote the list without the covered draft, ignored whether the write took, and then removed the autosave key.
- **Reproduced** (mapRecovery.test.ts, "the fallback drafts cleanup when the drafts list cannot be written"): draft A in
  the list, a different draft B only in the autosave key, the list's rewrite refused (quota). After a Save of A, and
  after A's discard, a reload found no B (`null`). Control: with the list writable, A goes and B stays.
- **Fix** (`keepLegacyDrafts`): the autosave key is removed only once the list holding what remains was written. When
  the rewrite is refused, both keys stay as they were, so the covered draft A also stays (it shows as unsaved changes
  again: kept rather than risk another draft). No format, key or row change.
- Tests: 133/133 across the save test files.
- **Real page** (Chrome, dev servers of both branches, `indexedDB` removed and `setItem` of `cs.editor.drafts` refused by
  an init script during the action only; seeded as above, then a reload; library calls in the page; a reload after):

  | Case | before (save follow-ups ab4d99039) | with MR06-W 0bae98ccf |
  |---|---|---|
  | Save of A, list refused | Save ok; after reload: A only, **B lost** | Save ok; A and B, B byte for byte |
  | Discard of A, list refused | A only, **B lost** | A and B, B byte for byte |
  | Control, list writable: Save of A | B only, B byte for byte | B only, B byte for byte |

