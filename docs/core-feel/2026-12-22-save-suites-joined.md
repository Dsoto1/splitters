# The save suites on the joined code, and a save made during the move (2026-12-22)

Code: `wip/lane-b-next-2` b6ad727fb8 (the client's Vite dev server from a clean checkout), Chromium 1243, software
rendering, each case in a fresh profile. The save code (`localMaps.ts`, `editor/storage.ts`, `editor/mapSaving.ts`) is
byte for byte main's at 104c7b02d.

## My structures: `2026-12-22-my-structures-save.mjs`, 17/17
A structure from My structures is placed (its version goes into the map), changed five times, saved with Ctrl+S, the page
closed, the map opened on a fresh page: all five changes in the file and on screen, the copy in My structures the same
bytes. The same again with a Save the browser refuses after the third change: it says "Not saved", the map stays
unsaved, and the next Save has all five.

## A save in one tab during the move in another: `2026-12-22-mr06-move-orders.mjs`
Tab A has no IndexedDB (localStorage fallback) and saves a new map, or over an old one, while tab B moves localStorage's
library into IndexedDB. A run of the library suite with other browsers beside it was red here once: "saved" was said, and
a fresh page had no such saved map. The probe needs no lucky timing: one tab is held just before its localStorage step k,
the other runs to its end, then the held one goes on; every step, both tabs, both kinds of save, 30 orders.

- **Lost: 0 of 30** (on the next page, and on one two minutes later; exact bytes; the older save always there too).
- 18 end as the saved map. **12 end as a draft in Open…** ("found in browser storage, on no list"): B's clean-up, from
  its last reading of the list to its removal, takes A's entry off the list with it. A's file is never touched, and the
  next page's scan for files on no list finds it.
- The reading shows B only what has reached its process: a save finished just before it can still be missed when B is
  busy. The red run fits this, but its drafts weren't printed, so that it was this isn't proven. The suite prints them now.
- **No fix (the lead, 15:48 UTC): nothing is lost and the draft says where it came from.** Possible: take such a file in as the saved map when nothing else is known of its id (no map, no delete
  note). The catch: what a half-done delete left would then come back as a saved map, not as a draft.

## The library suite brought in line
"A note without a token deletes by time and length" is the rule from before MR06-L (ecd9e89c4): such a note now keeps a
copy that has a token. The case demands that, with exact bytes. The move cases pass on the saved map or a recovered
draft with this save's exact bytes, print which, and are red only on neither; which order gives which is held exactly by
the 30 orders.
