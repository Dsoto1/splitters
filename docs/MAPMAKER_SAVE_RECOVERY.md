# MapMaker: keeping every save and draft (design for review)

Status: **design, for the owner's review before it is built** (lane B, branch `wip/fix-map-recovery`). It answers GPT's
audit "MapMaker · Keeping and recovering work" (MR01–MR06, `docs/audits/gpt/MAP-RECOVERY.md` on `wip/gpt-engine-audit`)
and builds on E01 (`wip/fix-mapmaker-logic-caps`: a save or draft that would not open again is refused; an unreadable
save opens its newest readable version).

## What goes wrong today

All reproduced in `packages/client/test/mapRecovery.test.ts` (each loss is an `it.fails`; the fix turns it into `it`).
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

1. **Drafts belong to the session.** A draft row is keyed `<map id>~<session>` and carries the map id, the session,
   the base revision and the editor's history revision it covers. Two tabs never share a draft. (MR03)
2. **Save is checked inside its write.** The one IndexedDB transaction that writes the map and its version also reads
   the stored row and the session's draft. It goes ahead only if the stored copy is still the base revision (or there
   is none and this copy has no base), and the stored format is not newer than this build's. Otherwise nothing is
   written and MapMaker asks (below). Transactions on the same stores run one after another, so no other write can
   slip in between the check and the write. (MR01, MR03, MR05)
3. **A draft is cleared only for what the save covered, in the same transaction**: the session's draft goes only if
   its history revision is not newer than the one saved. A later edit's draft stays, its timer stays scheduled. Other
   sessions' drafts are never cleared by a save. (MR01)
4. **Switching waits for the draft.** Open, New, Import, Restore (of another map) and Quit call one
   `leaveCurrent()` that awaits the draft write. Only when it is stored does the next map replace this one, and only
   then does MapMaker say "kept as a draft". If it fails, the current map and its Undo stay. (MR02)
5. **A newer format is never written over.** Its bytes stay as they are; MapMaker offers Save a copy (a new id). The
   map's list row records `formatVersion`, so the check needs no file read; a row from before this reads it from
   the file once, inside the same transaction. (MR05)
6. **Editor opens unfinished maps.** Open from your library reads like Import and drafts do (`openWithErrors`):
   a map that fits the format opens even with errors, which MapMaker lists. Play and publishing stay strict. A save
   that replaces a file that couldn't be opened first keeps that file's bytes as a version marked "couldn't be
   opened", so Export can still take them. (MR04)
7. **The localStorage fallback keeps both copies.** A fallback save writes its file under a new key and the list
   last; the old file is removed only after the list write succeeded, so a failure leaves the old save whole. The move
   back into IndexedDB never drops a copy that differs from the database's: it comes in as a draft of that map ("saved
   while browser storage was unavailable") for the maker to keep or discard, and leaves localStorage only after the
   database write has committed. (MR06)
8. **No silent draft drops.** The draft cap no longer deletes; past it, MapMaker says how many drafts are kept and
   offers to clear old ones.
9. **Cards stay fresh.** Open… re-reads the list rows (cards only, no files) each time it opens; a BroadcastChannel
   message refreshes other tabs sooner. Correctness never depends on the message (rule 2 is the guard).

## What changes in stored data

No IndexedDB version bump and no new stores: older builds still open the database (an upgrade would block tabs left
open on an older build, and a blocked open falls back to localStorage today, which is MR06's way in).

- **Draft rows** (`draftMeta`, `draftFiles`): new rows keyed `<map id>~<session>` with `mapId`, `session`,
  `base` (`updatedAt`, `bytes`) and `editRev`. Rows already there (keyed by the bare map id) stay as they are and are
  read as session "earlier": listed in Open… as before, never cleared by a Save.
- **Map rows** (`meta`): a new `formatVersion` field, written by each save; missing means "read the file".
- **Version rows** (`versionMeta`): an optional `note` (`"couldn't be opened"`, `"another tab's save"`, `"saved while
  storage was unavailable"`).
- **localStorage fallback** (`cs.maps.index`, `cs.map.<id>`): a list entry may name its file's key
  (`cs.map.<id>.<n>`); entries without one read `cs.map.<id>` as today.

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
  storage." Buttons: **Export**, **Discard them and continue**, **Stay** (default). No "kept as a draft" toast until it is.
- **Reload with a draft older than the saved copy**: "You have unsaved changes from 13:58, and a newer save from
  14:02." Buttons: **Open the save**, **Open the changes** (the other is kept in Open…).
- **Open…**: drafts from another tab or an earlier session say so ("Unsaved draft (Alpha, 13:58) · another tab"),
  and a recovered fallback copy reads "saved while browser storage was unavailable".
- An unfinished saved map simply opens, its problems in the issues list, as an import does.

## Files touched

- `packages/client/src/localMaps.ts`: session-keyed drafts; one checked save transaction (map, version, draft); the
  `formatVersion` field; the fallback's write order and its move back; the draft cap; card re-read.
- `packages/client/src/editor/storage.ts`: Save returns `conflict` / `newer-format` results; library open with
  `openWithErrors` for the editor; drafts written with session and base.
- `packages/client/src/editor/mapSaving.ts`: identity, base and session; `leaveCurrent()`; the dialogs' wiring;
  resume's choice; Save a copy.
- `packages/client/src/editor/topBar.ts` (Import), `editorApp.ts` (page-hide flush, session lock), the editor's HTML
  (two small dialogs), `editorResume.ts` (the session id).
- Tests: `mapRecovery.test.ts` flipped to `it`, plus cases for reverse order, switching documents mid-save, a distinct
  imported id and old-build rows. One e2e flow (below).

Size: about 450–600 lines of code and 300 of tests; two to three days, one branch, one check run. Lane B owns it;
lane A shares no file with it (MR05 needs no map format change, so no format number is claimed).

## e2e step (not written yet)

Unit tests can't reach the New dialog, the Import file input, a real browser's localStorage quota or a tab's
page-hide. One flow, `mapmakerRecovery`: abort the draft transaction (a page script wraps IndexedDB) and click New,
then Import, and check the map and its Undo stay; fill localStorage to the brim and Save in the fallback; open two
pages on one origin and save in both.

## Risks

- **Web Locks and BroadcastChannel** are in every current browser; without them, a duplicated tab could share a
  session id (both copies are still kept by rule 2's check; only their drafts would share a row, as today).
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
