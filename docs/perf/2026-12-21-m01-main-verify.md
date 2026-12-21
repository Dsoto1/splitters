# M01-MAIN-VERIFY: the M01 retention series on main 6a977924c

Lane B, the weapons session, 2026-12-21 (the lead's ask 00:21 UTC; claim in HANDOFF). Verification only, no code.
Perf's probe and settings unchanged (docs/perf/2026-12-20-m01-recap-retention.md, M01-W: `m01w/probe2.mjs.txt`,
`series2.sh` / `cases2.sh`): 1 human + 15 live normal bots, 8 v 8, Team Deathmatch, 30 s warm, 30 s measured,
Home checked +4.5 s and +30 s after each return. A build of main 6a977924c itself (`pnpm --filter ./packages/client
build`), headless Chromium 1243, this container, one run per series and case, 02:44–04:14 UTC. Data:
docs/perf/2026-12-21-m01-main-verify/ (the run list `run.sh.txt`; `sum.mjs.txt` gives the table, and reproduces perf's
main 087009347 rows exactly from perf's files).

The Fort Wars pair is in docs/perf/2026-12-21-m01f-forts-held.md (M01f: matches with a status line stay held; perf's fix
`wip/fix-m01f-hud-observer` 74b6b782b). The series below is Team Deathmatch, which M01f doesn't reach.

| Build | Series or case | Visits | Ticks per 30 s measured | Old scenes held at Home | Workers at Home | WebAssembly MiB (first → 3 → last) | JS heap at Home MiB (first → 3 → last) | Heap growth visit 3 → last |
|---|---|---|---|---|---|---|---|---|
| main 087009347 (perf) | 12 Maple Court | 12 | 1822–1848 | 0 | 0 | 9.8 → 9.8 → 9.8 | 111.3 → 111.8 → 115.8 | 4.0 (0.44 a visit) |
| **main 6a977924c** | 12 Maple Court | 12 | 1823–1857 | 0 | 0 | 9.9 → 9.9 → 10.1 | 111.0 → 109.2 → 115.1 | 5.9 (0.66 a visit) |
| main 087009347 (perf) | 14 alternating | 14 | 1823–1878 | 0 | 0 | 10.3 → 10.3 → 10.3 | 109.8 → 118.3 → 125.3 | 7.0 (0.64 a visit) |
| **main 6a977924c** | 14 alternating | 14 | 1823–1873 | 0 | 0 | 9.8 → 9.8 → 10.0 | 111.1 → 119.1 → 125.7 | 6.6 (0.60 a visit) |
| **main 6a977924c** | case: open (key card, picker, range ×2) | 7 | 1812–1825 | 0 | 0 | 15.3 → 15.3 | 107.7 … 124.2 (087: 106.9 … 124.5) | as 087 visit by visit (±1.5) |
| **main 6a977924c** | case: closed | 2 | 1817–1830 | 0 | 0 | 10.6 → 14.9 | 79.4 → 121.2 (087: 79.8 → 121.3) | |
| **main 6a977924c** | case: fail (recap refused) | 3 | 1803–1829 | 0 | 0 | 15.3 → 15.3 | 107.3 → 106.1 → 133.9 (087: 107.6 → 109.9 → 133.2) | recap static, as 087 |

Every Home check: the old scene's weak reference cleared, no live worker, no page errors, no long tasks in the
measured windows.

**Reading it.** Main 6a977924c is where 087009347 was for Team Deathmatch: no scene or worker held, WebAssembly flat
(9.8–10.1 MiB), and Home heap growth of 5.9 and 6.6 MiB from visit 3 (0.66 and 0.60 a visit) against 4.0 and 7.0;
one run each, so the 1.9 MiB difference on R12 is within run noise (the last six R12 values: 113.1–115.1; A14's:
124.4–125.7, flattening as on 087). The heap diff visit 3 → last is DevTools' network records again
(`NetworkResourcesData` +2,882, `XHRReplayData` +1,224 on R12), as perf found on 087. Nothing grows here that M01d
and M01e didn't already account for; the only retention open on main is M01f (Fort Wars and other modes with a status
line), whose fix is perf's.
