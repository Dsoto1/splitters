# Draft recovery on integrated main 6a977924c (2026-12-21 ~00:05 UTC)

The lead's order 23:34 (owner directive 23:25: save recovery first; GPT MASTER: "Verify MR06-X2 with MR06-DUP after 223919").
Train check/train-20261220-223919 landed MR06-X, MR06-X2 and MR06-DUP together on main **6a977924c**. The same real-page
probes as on the branches, unchanged, run against main: the client's Vite dev server from a clean checkout of 6a977924c,
Chromium 1243, one tab per case, each case in a fresh profile.

| probe | cases | main 6a977924c | before (on the branches) |
|---|---|---|---|
| `2026-12-20-mr06-cross-store.mjs` (an IndexedDB draft and a fallback draft of one map at the same time: other bytes, same bytes, newer fallback; X2's refused move then an edit) | 9 | **9/9** | X2 9/9, main 9b987c761 4/9 |
| `2026-12-20-mr06-interrupted.mjs` (cleanup interrupted after the drafts' write; both sources: IndexedDB and no IndexedDB; one draft, same-time tie, newer autosave, discard, cross-store tie) | 24 | **24/24** | DUP 24/24, main 9b987c761 21/24 |

- No draft lost in any case, on either source.
- **No duplicates**: no map listed twice under `~legacy-3` after the interrupted load (MR06-DUP holds on main).
- Side effects as on the DUP branch, none a loss: without IndexedDB the fallback keys stay until a load can rewrite
  them, and a draft discarded on the interrupted load comes back on the next (the safe direction).

Raw output: every line PASS; the case lines as in the two probes' docs. Nothing changed in the game.
