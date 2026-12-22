# Which worker stood at Home in 0.12.0's failed check (RELEASE-WORKER-ID)

Lane B's lead, 2026-12-22. Asked by the owner and GPT (MASTER, SCENERET-SPARE): confirm the worker's identity and timing
before ruling out a leak. Read-only: the release's exact build (2e41ed041) and its own `sceneretention` case, with every
worker's maker, messages and end recorded (`probe.diff.txt`). Software rendering, 4 cores.

**The failure:** run 50912461192, attempt 1, e2e 2/16: "the key card and the range picker: no worker left at Home
(1,0,0)". CI's log has the count only, not the worker.

**Answer: a texture decoder, almost certainly. Not a leak, and not the menu's spare match worker.** The decoder is one of
Babylon's KTX2 pool (`KhronosTextureContainer2`), which ends a decoder 1 s after its last texture. The page's count takes
every kind of worker, so one still finishing as you get Home is counted.

| Suspect | What was measured | Verdict |
|---|---|---|
| **The menu's spare match worker, made late** (SCENERET-SPARE) | This case plays the map the menu preloads (Sand Gate), so the preload can't end after the match has started: in at 3–12 s on all 45 pages timed, 28 s or more before leaving. 14 spares were made, and the first match took all 14. | Ruled out for this case |
| **The first match's worker, leaked** | Nothing ends it later, so it would read (1,1,1). `terminate()` is called as you leave, on every visit. | Doesn't fit |
| **The first match's worker, slow to end** | Gone, as the test sees it, 0.01–2.3 s after leaving; the count came 1.1 s or more after that. | Unlikely |
| **A texture decoder** | On loaded pages (3 or 4 at once; the first match took 50–84 s to reach, 53 s on CI) a decoder was still alive after leaving in 29 of 42 first returns. The closest ended 0.2 s before the count. With only the last decoder's own start-up script held until Home, the unchanged case fails **word for word, (1,0,0)**, 2 of 2; the worker counted is that decoder, gone 0.3 s later. | Fits, reproduced |

**What is not proven:** CI's own worker can't be named after the fact, and no page miscounted by chance here (0 of 42).
**How rare:** one failure of this check in at most 87 CI attempts that ran the flow since 20 December.

**What follows**
- SCENERET-SPARE's wait (858cf7cd3, on main) is still right for the Fort Wars case, whose map isn't the preloaded one. It
  does **not** cover this race.
- **SCENERET-DECODER** (test only, lane B): the count names each worker. A decoder is known by its own code, not by coming
  from a blob (the bundle also holds Babylon's meshopt, Draco and navigation workers; GPT's review), and shares the wait
  the scenes already have in the same step. Any other worker must be gone at the first look. The check stays at zero.
- 0.12.0 needn't wait for it. If its check fails on this line again, it is this race: one re-run.

Files: `probe.diff.txt` (against the release's e2e/run.mjs), `first-returns.txt` (each page: preload, spare, leaving, count, last
decoder). Switches: `PROBE_FIRST=1` (first return only), `PROBE_PAR=n` (pages at once), `PROBE_DEC=5` (hold the 5th decoder's start-up).
