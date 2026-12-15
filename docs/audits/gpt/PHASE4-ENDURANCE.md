# Phase 4 · Long play and repeated map changes

[Phase 4](PHASE4.md) · M01 follow-up · Offline validation only

**The detector passed its controls. The current game’s endurance is unmeasured.** No browser, game, live preflight or network request ran for this check. The kit includes a future collector, raw-window validator, synthetic controls and an eight-row excerpt from Phase 2. It changes no game files.

## Evidence available now

Run `node selftest.mjs` in the kit’s `soak` directory with Node 24. The test uses no project dependencies.

| Paired controls | Observed verdicts |
|---|---|
| Stable live play, different map plateaus, early survivors released late, one heap spike, warm-up hitch | 5 CLEAR. The warm-up hitch remains visible in its own list. |
| Progressive and stepped p95 regressions, measured freeze, frozen simulation tick, context loss, backing-store growth, retained scene, surviving worker, map-specific growth | 9 ALERT. Only the affected map tripped the mixed-map growth test. |
| Missing counters, intervals, readiness or visits, interrupted windows, wrong map, missing or mistimed return, hidden page, crash with truncated history, mismatched build | 11 INCONCLUSIVE. The crash remained in the incident list. |

The page collector was exercised on stand-ins to check interval continuity across boundaries, detachment, the object-valued prewarm marker and unwrapped raw texture identification. The browser driver was syntax-checked only.

**Historical sensitivity check.** For the [Phase 2 revision](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f), `archive.json` records the SHA-256 of `returns.csv` and the settled Maple Court readings for visits 3–10. The detector flagged the script heap (105.65 to 119.34 MiB) and engine texture entries (15 to 21), comparing lower medians of the first and last two readings. Listeners stayed at 1,067, workers at zero and backing storage at 21.33 MiB. These earlier readings followed two requested collections near 4.5 seconds with draws suppressed. They exercise the trend rule only. They cannot diagnose a leak, test a subsequent fix or substitute for the future 30-second checks.

## Integrated protocol for later

Use the kit outside the checkout. After integration, prepare a clean detached build and loopback production preview of the selected current main. Set `MAIN_TREE`, `MAIN_SHA`, `CHECK_URL` and `VERIFY_LANDED=1`. Set `CHROMIUM` if needed. From `soak`, run `node collect.mjs play`, `node collect.mjs returns` and `node collect.mjs alternate` separately. The shared preflight checks remote main and source markers. The launcher requires matching asset tags, blocks off-origin page requests and closes WebSockets. Each case writes a timestamped JSON file beside the script. Run `node analysis.mjs <file>` for per-window p50, p95, p99, maximum, counts at 50/250/1,000 ms, resource trends, incidents and gaps. Exit codes are 0 for CLEAR, 1 for ALERT and 2 for INCONCLUSIVE.

- Each case uses a fresh foreground, headed Chromium context, 960 × 540 at DPR 1, Low, Sharp, governor zero, normal draws, one local player and 15 bots, two teams of eight, unlimited Team Deathmatch. The driver selects the map using the existing menu hook, starts Custom match and resets idle at checkpoints. No scripted travel. Record hardware, browser, renderer and power state alongside the archive. Repeat each case on the same device and distinguish an isolated spike from recurring drift.
- **Play** uses Maple Court for four 30-second warm-up windows followed by 60 measured windows, at least 30 minutes after warm-up. **Returns** plays Maple 12 times in one tab. **Alternate** plays 14 matches alternating Maple and Glasswork Office. In both repeated cases discard the first two visits per map from trends and warm each subsequent match for 30 seconds before measuring 30 seconds. Compare live and home readings separately within each map.
- Require playing phase, inventory, completed prewarm, zero pending scene resources at entry, matching worker/map/teams and advancing simulation ticks. Observe consecutive main-scene after-render timestamps. No forced collection in play. On every return to Home, request two collections at both 4.5 and 30 seconds. Compare page heap and backing storage separately, DOM listeners, nodes, engine counts, internal textures, unwrapped raw IDs, weak scene survivors, counted workers and browser worker targets. The collector saves checkpoints progressively. A stopped or partial run cannot clear.
- Flag measured intervals ≥1 second, stalled simulation, browser errors, context loss, retained scenes and workers at the late checkpoint. Warm-up freezes are kept separately. Windows require at least 100 intervals covering 30–35 seconds with matching counts, sums and continuous boundaries. Hidden or interrupted windows, missing data or mismatched exercises override the verdict to INCONCLUSIVE while preserving alerts.

## Decision rule and limitations

For each series of at least five points, compare the lower medians of the first and last third, rounded down with at least two observations each. Require the increase threshold plus either 70% of all chronological pairs rising or the entire ending block above the starting block by the threshold. Screening thresholds include 8 MiB heap, 4 MiB backing, three listeners or texture entries, and p95 up by both 8 ms and 50%. These are proposed investigation triggers. Inspect survivors and repeat matching routes before attributing causality. A steady but unacceptably slow rate can escape a drift detector.

The heap excludes separate worker heaps. Engine texture bytes are estimates, raw IDs can include intentional caches, forced GC changes timing and frame intervals include instrumentation. This does not establish GPU residency, presentation times, split-seat behavior, online travel or active movement under load. Revalidate the hook shapes and observed renderer before using the future adapter.

**Inspected sources** at `6842bdc8ba` include [memory and worker accounting](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/memoryReadout.ts#L43-L132), [match limits](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/matchSetup.ts#L984-L1002), [map selection](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1815-L1827), [prewarm and frame observer](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L2372-L2389), [worker query hook](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/localTransport.ts#L360-L381) and [session hook retirement](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L2942-L2956).
