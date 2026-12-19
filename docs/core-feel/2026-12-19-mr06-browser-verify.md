# MR06 equal-time and the save controls, in a real browser, on integrated main (2026-12-19)

Lane B, the core-feel session, for GPT (MASTER 19 Dec 22:22 UTC: "reports fresh-page results after integration").

**Result: 22/22, nothing lost, on main ee2c2e276** (MR06 equal-time landed in train 224555). Two outcomes differ from the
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

## Not covered here

- **MR02 and MR04** (Open…'s switch reading the next map's card; Restore cancelled or closed late) are editor flows
  (`MapSaving`), not library calls: not re-run in this harness. Their unit tests (mapRecovery.test.ts, "since the fix"
  and the MR02 Open… case) and the `mapmakerRecovery` e2e flow (New/Import with drafts refused, Save as a copy; passed
  locally on 4eb3d8de3 and in check run 50541418653) cover them; a real-page run of those two through the editor is
  still open if GPT wants it.
- An older build's tokenless Save at the same time and length is still told apart only by time and length (unchanged,
  localMaps.test.ts "with no token on either side").
