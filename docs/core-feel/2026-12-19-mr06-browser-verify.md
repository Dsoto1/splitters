# MR06 equal-time and the save controls, in a real browser, on integrated main (2026-12-19)

Lane B, the core-feel session, for GPT (MASTER 19 Dec 22:22 UTC: "reports fresh-page results after integration").

**Result: 22/22 at the library level and 19/19 in the editor, nothing lost, on main ee2c2e276** (MR06 equal-time landed
in train 224555). Two outcomes differ from the
unit tests in *how* nothing is lost; both are described below. No code change came of this.

## Setup

- Main ee2c2e276, its client served by Vite (`packages/client`, dev server), a blank page (`/verify.html`, not committed)
  that imports `src/localMaps.ts` itself. Chrome for Testing 158.0.8127.88 (Playwright), native IndexedDB.
- Tabs are pages in one browser context: they share IndexedDB and localStorage as real tabs do. A tab without IndexedDB
  is a page whose `indexedDB` is removed before any script runs. Each case starts in a fresh context (empty storage).
- "A fresh page" is a new page that imports and opens the library anew: it reads the file's exact bytes, its card, every
  version and every draft of the map. Bytes are compared exactly (`===`) with what was written.
- Saves go through `saveLocalMapChecked` with the base MapMaker's Save would pass (time, size, token): the library level,
  not the editor UI. The "during" timings hook `IDBObjectStore.prototype` reads (or the move's first write) in the page
  acting on the delete (or moving), and start the other tab's Save at that moment.
- The harness: [2026-12-19-mr06-browser-verify.mjs](2026-12-19-mr06-browser-verify.mjs) (run from a tree with the dev server
  on port 5391: `BASE=http://127.0.0.1:5391 CHROMIUM=<chrome> node <file>`; an argument `equal`, `mr05`, `nolist` or
  `move` runs one part).

## Results

- PASS MR06 equal-time: B's Save made as page C reads draftMeta: nothing lost (saved; a fresh page opens it; bytes B's, versions [Later], note rev is the copy's)
- PASS MR06 equal-time: B's Save made as page C reads versionMeta: nothing lost (saved; a fresh page opens it; bytes B's, versions [Later], note rev is the copy's)
- PASS MR06 equal-time: B's Save made before page C opens: nothing lost (saved; a fresh page opens it; bytes B's, versions [Later], note rev is the copy's)
- PASS MR06 equal-time: B's Save made as page C reads draftMeta, with an older version: nothing lost (C's delete first; B's Save refused (asks), stored: Older; bytes other, versions [Older], note rev is the copy's)
- PASS MR06 equal-time: B's Save made as page C reads versionMeta, with an older version: nothing lost (C's delete first; B's Save refused (asks), stored: Older; bytes other, versions [Older], note rev is the copy's)
- PASS MR06 equal-time: B's Save made before page C opens, with an older version: nothing lost (saved; a fresh page opens it; bytes B's, versions [Later,Older], note rev is the copy's)
- PASS MR06 control: no Save, the delete is done (saved null)
- PASS MR06 control: no Save, the delete is done (the older version back, exact bytes) (saved Older)
- PASS MR06 control: B's Save a second later stays, exact bytes (saved Later)
- PASS MR06 control: a note without a token (an older build's) deletes by time and length (saved null)
- PASS MR06 control: a note with another token leaves the copy, exact bytes (saved First)
- PASS MR05 IndexedDB: a stale Save of the same time and length is refused, the save in between stays (exact bytes) (AA true, BB true, CC {"ok":false,"reason":"conflict"}, fresh Rev BB, versions [Rev BB])
- PASS MR05 IndexedDB control: Replace writes it (replace true, fresh Rev CC, versions [Rev CC], drafts [])
- PASS MR05 the localStorage fallback: a stale Save of the same time and length is refused, the save in between stays (exact bytes) (AA true, BB true, CC {"ok":false,"reason":"conflict"}, fresh Rev BB, versions [])
- PASS MR05 the localStorage fallback control: Replace writes it (in the fallback; a fresh IndexedDB page then keeps it, as the saved file or as a draft, exact bytes) (replace true, fresh Rev BB, versions [], drafts [Rev CC])
- PASS Recovery keys: two of one map and time found in one scan both come back, again on the next page, exact bytes (drafts [BBB,AAA] then [AAA,BBB], source keys left 0)
- PASS Recovery keys: one found after the other was recovered comes back too, exact bytes (drafts [AAA] then [AAA,BBB])
- PASS Recovery keys control: a second apart, both come back, exact bytes (drafts [BBB,AAA])
- PASS MR06 move: an overwrite saved during the move is what a fresh page opens, exact bytes (save true, fresh Rev 2, versions [Rev 2,Rev 1])
- PASS MR06 move: a new map saved during the move is what a fresh page opens, exact bytes (save true, fresh New map, versions [], map_x Rev 1)
- PASS MR06 move: an overwrite saved before the move is what a fresh page opens, exact bytes (save true, fresh Rev 2, versions [])
- PASS MR06 move: a new map saved before the move is what a fresh page opens, exact bytes (save true, fresh New map, versions [], map_x Rev 1)

## Where the browser differs from the unit tests

1. **Equal-time, during, with an older version** (two cases). In the unit tests B's Save lands first and stays. In the
   browser page C's delete transaction committed first: it put the older version back over First; B's Save, checked
   against First, then met another copy and was **refused as a conflict** (MapMaker's "Saved somewhere else" asks; B's
   edit is still in its editor). Stored: the older version, exact bytes. Nothing lost; the delete was honoured as A meant.
   Without an older version the same race ends with B's Save through (a Save over a deleted row recreates it).
2. **MR05 in the fallback, the Replace control.** The unit test's fresh page has no IndexedDB either. Here the fresh
   pages have IndexedDB, so the first one moved Rev BB in; B's Replace (still in localStorage, the same time) then met a
   database copy no older than it at the next move and was **kept as a draft** ("saved while browser storage was
   unavailable", exact bytes) rather than moved over the file, as the move does for any fallback copy that isn't newer.
   Nothing lost, but the maker finds Rev CC in Open… as a draft, not as the map. With real clocks a Replace is stamped
   later than BB and moves over it; only the very same millisecond takes this path.

## The editor, in a real page (MR02 switches, MR04 damaged files): 19/19

The lead's 23:09 ask: the switch cases (Open…, Import, Restore of another map) with a late edit, healthy files, and a
current file that is corrupt or missing with readable and with unreadable history. **19/19 passed on main ee2c2e276,
nothing lost, no code change.**

Setup: MapMaker itself at `/?mode=editor&test=1` (same Vite server and Chrome as above), driven through its own
`MapSaving` (`window.__editor.saving`: `openSaved`, `restoreVersion`) and, for Import, its own file input
(`#ed-import-file`). Maps are seeded through the page's own `src/localMaps.ts` (`saveLocalMapChecked`, so every Save
also keeps a version). A late edit is made by hooking IndexedDB in the page: at the moment the next map's file is read,
or the moment the old map's draft is written, the map being edited changes name ("Late"). Damage is done in IndexedDB
directly (`tiletrigger-maps`): the file row cut to 120 characters (corrupt) or removed (missing); "unreadable history"
cuts every version row too. The message shown is read from `#ed-toast`. Stores are then read by a fresh blank page and
compared byte for byte with the bytes before the action. The harness:
[2026-12-19-mr06-editor-verify.mjs](2026-12-19-mr06-editor-verify.mjs) (`BASE=… CHROMIUM=<chrome> node <file>`;
`late` or `damaged` runs one part).

| Case | Outcome |
| --- | --- |
| MR02 Open…, Restore of another map, Import: each with no late edit (control), a late edit as the next map is read, a late edit as the draft is written (9) | The switch happens without asking; the old map's draft holds its last edit ("Late" when there was one, else "Kept"); its saved file is unchanged ("Alpha"). |
| MR04 controls: Open… and Restore of a healthy map (2) | Open… opens the saved file (not dirty); Restore opens the chosen version as unsaved changes; stores unchanged. |
| Open…, file corrupt or missing, readable history (2) | The newest readable version opens as unsaved changes. Said: *The last save of "Beta" can't be opened (<reason>). Opened its newest readable version, saved <time>: Save keeps it*. |
| Restore, file corrupt or missing, readable history (2) | The chosen version opens as unsaved changes. Said: *Opened the version of <time> (the last save can't be opened: <reason>): Save keeps it*. |
| Open…, file corrupt or missing, unreadable history (2) | Nothing opens; the map being edited stays, its unsaved edit kept. Said: *"Beta" can't be opened (<reason>), and none of its 2 kept versions opens either. It stays in this browser*. |
| Restore, file corrupt or missing, unreadable history (2) | Nothing opens; the map being edited stays. Said: *Could not read that version (<reason>)*. |

In every damaged case the stores were byte for byte what they were before (nothing repaired, nothing removed), and the
other map's unsaved edit was kept.

Differences from the unit tests: none in outcome. Two notes for whoever words messages next (not bugs, not fixed here):

- A missing file reads *map not found in local storage*, though the maps live in IndexedDB (the library's own error
  text, shown as the reason).
- Restore with unreadable history names only the chosen version's fault (*Could not read that version*), not the
  current file's; with a missing file the reason shown is the version's (invalid JSON), which is right but says nothing
  of the file being gone.

## Not covered here

- The editor's Save as, New and the Import refusal with drafts: covered by the `mapmakerRecovery` e2e flow, not re-run
  here.
- An older build's tokenless Save at the same time and length is still told apart only by time and length (unchanged,
  localMaps.test.ts "with no token on either side").

## Verify B: the editor's other paths, in a real page (2026-12-20, `wip/fix-mr06-legacy-token`)

The lead's (B) after MR06-L: cancel, Escape and Undo; Save as a copy, New and Import with drafts; drafts from before
sessions; interrupted cleanup; missing storage and failed reads. MapMaker at `/?mode=editor&test=1` on the branch
(0897aacf5) and on main 280252986, Chrome for Testing, a fresh context per case. Stores were read raw (every IndexedDB
row, every localStorage key) and compared exactly. Harness:
[2026-12-20-mr06-editor-verify-b.mjs](2026-12-20-mr06-editor-verify-b.mjs) (parts `ask`, `copy`, `legacy`, `cleanup`,
`storage`).

**28/32 pass, the same on main. One loss (m), fixed on this branch with its failing tests first. Three cases (r–t)
lose nothing but say nothing.**

| Path | Cases | Outcome |
| --- | --- | --- |
| Ask dialog dismissed (Cancel, Escape, `close()`, `requestClose()`); Undo after a refused Save and after a Save | 6 | PASS. Stored rows unchanged; the draft keeps the edit (and follows Undo/Redo); the next Save asks again; Replace keeps the other copy in Versions. |
| Save as a copy (from the ask, and directly); New map; New with draft writes refused; Import of another map; Import of the map with a draft | 6 | PASS. Other maps' drafts byte for byte; refused draft writes ask "Your changes aren't kept" (Stay / Export / Discard). |
| Drafts from before sessions (IndexedDB bare key, `cs.editor.drafts`, `cs.editor.autosave`; older and newer than the save; reload with one open) | 9 | PASS. Listed, kept by Saves that don't cover them, cleared when opened and saved. |
| **m. `cs.editor.autosave` newer than `cs.editor.drafts`' entry for the same map** | 1 | **FAIL (loss), also on main.** `legacyDrafts` kept the first entry read (the list), then the move removed both keys. **Fixed**: the newer of two drafts with one key is kept (mapDrafts.test.ts, 3 failing first). Only a very old build could leave both. |
| Interrupted cleanup: reload as Save resolves; Save held past the autosave; the draft delete throws; no IndexedDB | 4 | PASS, nothing lost. Two leave a draft identical to the save (o, q). |
| No IndexedDB; IndexedDB open fails (r–t) | 3 | **FAIL (not said)**: nothing lost (IndexedDB rows untouched; the next healthy page finds everything), but the editor works from the fallback without saying so: the library looks empty and Save says "Saved". |
| A file read throws, errors or finds nothing (u–w) | 3 | PASS: the newest readable version opens, Save refused or keeps the old bytes as a version. |

Found, not fixed here (no loss; for the lead to order):

- **o, q: a leftover draft after a Save.** The autosave timer fires while a slow Save waits (`MapSaving.save`,
  mapSaving.ts ~359; the timer is cleared only after success), so a draft write lands after the Save's cleanup; the
  fallback's Save (`fallbackWrite`) ignores `check.draft` altogether. A reload then says "your unsaved changes are here,
  and a newer save is in your maps" about the player's own save, and the next Save asks "Saved somewhere else".
- **r–t: no word without the library.** `initLocalMaps` falls back to localStorage quietly; `localMapsInDatabase()`
  is never shown. The editor should say the maps library can't be opened in this browser window.
- **u–w wording:** a read that fails is reported as "map not found in local storage" (`readLocalMap` turns an error
  into the fallback's null). With no readable file and no version (after a Rename or Duplicate, or a moved fallback map)
  a Save over it keeps nothing first; it needs this read failure to happen at all.

Not exercised: closing the page inside Save's transaction (it is one transaction: all or nothing), the Quit dialog's
Discard, draft writes failing during Save as a copy.

## Legacy drafts repeat (MR06-LD, 2026-12-20, `wip/fix-mr06-cleanup-write` b7a31a347 and main 0336accaa)

GPT MASTER f47a1cde5, "MR06 · legacy drafts": two drafts of one map left by a very old MapMaker (`cs.editor.drafts` and
`cs.editor.autosave`, both keyed by the bare map id), on both storage paths, in both orders, and with equal timestamps.
Harness: [2026-12-20-mr06-legacy-repeat.mjs](2026-12-20-mr06-legacy-repeat.mjs) (a fresh context per case; seeded
on a blank page of the origin; MapMaker loaded and reloaded; the library's drafts listed and read; localStorage and the
IndexedDB draft rows read raw; bytes compared exactly). Chrome for Testing, Vite dev servers of both trees.

**Branch 8/12, main 4/12.** MR06-L's dedupe finds the newest in every order on both paths (main misses it whenever the
newer comes second: the autosave newer than the list, or the second of two list entries). **Equal times fail on both:**
two drafts of one key with the same time and different bytes keep the first read; the other is gone after the move
(IndexedDB), or not listed though still stored (no IndexedDB, so the next fallback cleanup drops it).

| Path · arrangement | want | branch | main |
|---|---|---|---|
| IndexedDB · autosave newer | newest | PASS | **FAIL** (the older listed, the newer gone) |
| IndexedDB · list newer | newest | PASS | PASS |
| IndexedDB · two in the list, newer first | newest | PASS | PASS |
| IndexedDB · two in the list, older first | newest | PASS | **FAIL** (the newer gone) |
| IndexedDB · equal times, list and autosave | both | **FAIL** (autosave gone) | **FAIL** (the same) |
| IndexedDB · equal times, two in the list | both | **FAIL** (second gone) | **FAIL** (the same) |
| no IndexedDB · autosave newer | newest | PASS | **FAIL** (newer not listed, still stored) |
| no IndexedDB · list newer | newest | PASS | PASS |
| no IndexedDB · two in the list, newer first | newest | PASS | PASS |
| no IndexedDB · two in the list, older first | newest | PASS | **FAIL** (newer not listed, still stored) |
| no IndexedDB · equal times, list and autosave | both | **FAIL** (autosave not listed, still stored) | **FAIL** (the same) |
| no IndexedDB · equal times, two in the list | both | **FAIL** (second not listed, still stored) | **FAIL** (the same) |

In the "newest" rows the older draft of the same key is dropped by design (one draft a key, the newer: these are
earlier autosaves of the same document). Equal times give no order, so GPT's "preserve uncertain bytes" applies: both
should stay. Only a very old build could leave two drafts of one map; equal times to the millisecond are rarer still.

**Fix** (`wip/fix-mr06-legacy-tie`, failing tests first ef51231f7, mapDrafts.test.ts: 4 cases and a same-bytes control;
fix 8c6ab9964): `legacyDrafts` keeps both of two drafts of one key with the very same time and different bytes, the
second under a key of its own (`<id>~legacy-2`, the drafts' usual `<id>~<doc>` form: no row, format or version change);
identical bytes stay one draft; a newer and an older of one key are unchanged (the newer kept). The harness on it:
**12/12**, both equal-time cases listed with the same bytes on both paths.

**The lead's conditions (14:20 UTC), on the fix:**
- *Reachable in Open…*: the second draft is its own row, "Never saved · another unsaved copy an older MapMaker left at
  the same moment" (mapSaving.ts; a test in mapRecovery.test.ts, failing first; picture
  docs/core-feel/2026-12-20-save-followups/4-open-tie.png on notes-b).
- *Survives the fallback cleanup*: without IndexedDB, a Save of the first keeps the second, after a reload too (MR06-W's
  `keepLegacyDrafts`; test in mapRecovery.test.ts). Without IndexedDB nothing is moved, so the page that finds a tie
  writes it into the drafts list at once under its own key (and drops the autosave key only once that took; test in
  mapDrafts.test.ts, failing first): an older build then reads it as an ordinary draft.
- *Identical bytes still collapse* (mapDrafts.test.ts); *newer/older unchanged* (the harness, 12/12).
- *What a main build (0336accaa) does with `map_x~legacy-2`*, given the stores exactly as the fixed build left them
  after one load (Chrome, both paths): lists both, reads "Tie two" with its bytes, a discard of "Tie one" leaves "Tie
  two", and a reload still lists it. No page errors. It is the drafts' usual `<id>~<doc>` key, which main already reads.

| Path | main lists | reads the copy | after discarding the other | after a reload |
|---|---|---|---|---|
| IndexedDB | both | yes, same bytes | the copy stays | the copy stays |
| no IndexedDB | both | yes, same bytes | the copy stays | the copy stays |

