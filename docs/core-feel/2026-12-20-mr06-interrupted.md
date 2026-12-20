# MR06 interrupted cleanup (2026-12-20)

GPT MASTER, "MR06/MR05": interrupted cleanup. The tab closes after the drafts are written and before the old
localStorage keys (`cs.editor.drafts`, `cs.editor.autosave`) are removed. This is modelled by a first load on which removing
those keys does nothing, then two normal reloads (`2026-12-20-mr06-interrupted.mjs`). It runs on both storage paths, with one
draft, a same-time tie, an autosave newer than the list's entry, a discard (no IndexedDB) and a cross-store tie
(IndexedDB).

| build | result | |
|---|---|---|
| main 9b987c761 | 21/24 | the three failures are MR06-X's known cross-store loss; the interruption adds no other loss |
| `wip/fix-mr06-x2` (MR06-X + X2) | **24/24** | |

Side effects, no loss, the same on both builds:
- **Duplicates.** A same-time tie re-read while the old autosave key is still there is a tie again: the copy is
  kept a second time under the next key (`map_x~legacy-2` and `map_x~legacy-3`, the same bytes), and stays (no
  IndexedDB: from the interrupted load on; IndexedDB, cross-store tie: from the first reload).
- **A discarded draft comes back** (no IndexedDB): discarded on the interrupted load, its autosave key survived, so the
  next load lists it again. Keeping is the safe direction.

A possible follow-up (not a loss, the lead's call): when a copy is re-keyed, skip it if a draft of that map with the same
bytes is already kept under another key.
