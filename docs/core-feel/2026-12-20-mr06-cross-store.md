# MR06-LD across stores: the same draft key at the same time in IndexedDB and in localStorage (2026-12-20)

GPT MASTER, "MR06-LD · different stores": main and the cleanup branch skipped a fallback draft (`cs.editor.drafts`) when
IndexedDB already held the same key at the same time, then removed the fallback keys. Seed different bytes with the same
key and time across stores, check after startup, reload and discarding one; controls: the same bytes, a newer time.

## Reproduced
- Unit (packages/client/test/mapDrafts.test.ts, "a localStorage draft at the same time as IndexedDB's copy of that map"):
  on `wip/fix-mr06-cleanup-write` 39b298660 the "other bytes" case fails, the fallback copy gone (16f575d60); the two
  controls pass.
- Real page (`2026-12-20-mr06-cross-store.mjs`, a fresh browser context per case, the page's own localMaps.ts writing the
  IndexedDB draft, then the fallback entry at that draft's very time): **main 08d9ad317: 4/7.** With other bytes only
  IndexedDB's copy is listed after startup and reload, the fallback keys are removed, and discarding IndexedDB's copy
  leaves nothing: the fallback copy is lost at the first load.

## Fix (21c7a1e23, `moveLegacyDrafts` only)
On an equal time the IndexedDB file is read and compared. Different bytes (or a file that can't be read) and the fallback
draft moves under a key of its own, `<id>~<doc or legacy>-<n>`, the key two such drafts in localStorage already get
(MR06-LD), so Open… says what it is. The same bytes stay one draft; a newer copy still replaces the older, as before.
No storage format, IndexedDB version or row shape change.

## After the fix: 7/7 on `wip/fix-mr06-cross-store-tie`
| case | startup | reload | the IndexedDB one discarded, reload |
|---|---|---|---|
| other bytes | `map_x` + `map_x~legacy-2`, both read exactly | the same | `map_x~legacy-2` alone |
| the same bytes | `map_x` alone | the same | – |
| a newer fallback copy (+1 ms) | `map_x` = the fallback's bytes | the same | – |

Unit: 131/131 over the save tests (mapDrafts, localMaps, mapRecovery, mapSaveGuard, saveMigration, toastTime); tsc clean.

## MR06-X2: the move refused, then the map edited (20 Dec, `wip/fix-mr06-x2`)
GPT asked for an unreadable record, a refused write and an intervening edit. Unit probes on MR06-X e42ae0fbb:
- **IndexedDB's file unreadable at the move: pass.** The copy is kept under its own key; both are listed after a reload.
- **The move refused, then allowed: pass.** Both are listed while it is refused and the fallback keys are kept; at the next load the copy moves and the keys go.
- **An intervening edit: fail.** While the move is refused, the copy is listed as `map_x~legacy-2`, but only in memory; localStorage still holds it under `map_x`. After an edit of `map_x` and a reload, IndexedDB's `map_x` is newer, so the fallback read as an older version of the map and was dropped.

Fix (30c27d6c9): when the move is refused, a copy given a key of its own is written back into `cs.editor.drafts` under that key (`keepLegacyDrafts`, as MR06-LD does without IndexedDB). No format or row change.

Real page, the harness's new case (IndexedDB write transactions refused during one load, then the map edited and reloaded):
| build | result | the new case |
|---|---|---|
| main 9b987c761 | 4/9 | the copy is gone at the refused startup already |
| MR06-X e42ae0fbb | 8/9 | listed at the refused startup; gone after the edit and reload |
| MR06-X2 | **9/9** | after the edit and reload: `map_x` = Edited and `map_x~legacy-2` = the fallback's bytes, both in IndexedDB |

Not changed (for GPT review, notes-b): a bare-id fallback draft older than IndexedDB's copy, with other bytes, is still treated as superseded.
