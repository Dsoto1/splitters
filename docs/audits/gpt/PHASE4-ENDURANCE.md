# Phase 4 · Long play and repeated map changes

[Phase 4](PHASE4.md) · M01 follow-up · Integrated closeout · Retention alert · Pacing inconclusive

**M01 · A retired scene persisted in all three original sessions.** In the alternating series the same disposed scene remained reachable through 12 more matches. Workers exited on all 27 returns. The uninterrupted match covered 32 min 21.117 s. Pacing remains inconclusive on this renderer.

### Maple Court · 19 December 2026

[Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4), local production build, Chromium 156.0.8078.79, WebGL 2 via ANGLE SwiftShader. The Linux VM had a two-CPU quota on a Xeon Platinum 8573C and 8 GiB of memory. No GPU device or power-state reading was available. The foreground page was headless because this runtime had no display. Normal draws remained enabled. Low, Sharp, 960 × 540 at DPR 1, governor off. Unlimited TDM, normal bots, default offline seed unrecorded, no scripted travel. No external traffic.

- The run launched at 12:01:29 UTC. [Prewarm](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/view.ts#L2482-L2487) finished with zero pending resources by 12:05:33. Four warm-up windows preceded the **60 contiguous measured windows** from 12:07:38 to 12:40:00. Match ticks advanced from 21,107 to 137,478 without a pause or hidden window. All samples showed one human plus 15 bots, teams of eight. No forced collection occurred during play.
- The reader found 452 scene intervals, all at least one second, with a 10.223 s maximum. Each measured window had just 5–10 intervals against a minimum of 100. Two spanned 35.003 and 35.104 s, just over the 35 s limit. No page errors, context losses or visibility events were recorded. The same protocol needs a faster renderer for the pacing comparison. These software timings cannot establish device performance.
- First and last 20-window medians rose from 2,264 to 2,488 meshes and 1,029 to 1,143 materials. Both triggered the trend rule. Page heap rose from 338.30 to 349.09 MiB and backing storage from 177.99 to 182.31 MiB without meeting the full trend rule. Estimated GPU texture memory stayed at 276.2 MB. Counts in an active match cannot establish a leak.
- [Worker accounting](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/memoryReadout.ts#L43-L63) showed one worker at 59 of 60 checkpoints and two once. Playwright saw one worker target throughout. Home returned at 12:40:01. Two forced collections per check left **zero workers, zero worker targets and one reachable retired scene** at both +8.26 and +32.47 s. The observer was removed before exit and only a weak reference was kept by the scene probe. At the late check, three scenes remained registered, with five meshes, four materials, no unwrapped raw textures, 247.08 MiB of heap and 46.11 MiB of backing storage.

### Twelve returns to Home · 19 December 2026

From 13:28:52 to 14:13:59 UTC, one fresh tab played 12 Maple Court matches on [main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) under the same rendering, roster and match settings. All 12 had finished prewarm with zero pending resources at entry. Ticks advanced throughout. Each match had a warm-up window and a measured window of at least 30 s each. The probe removed its scene observer before exit and tracked each scene by a weak reference. At Home it requested two collections per check. Early samples fell at +5.66 to +7.82 s and late samples at +30.85 to +32.64 s.

**The same scene survived six checks.** Visits 1–9 left no reachable match scene at either check. The scene from visit 10 remained reachable at both checks on visits 10, 11 and 12, spanning at least 357 seconds between the first and last late checks. Visits 11 and 12 left no additional scene. The step in memory coincided with the survivor. The measurements cannot attribute all the extra bytes to that scene or establish unbounded growth.

| Late Home check | Reachable visit | JS heap (MiB) | Backing storage (MiB) | Listeners | DOM nodes |
|---|---|---:|---:|---:|---:|
| 9 | None | 121.22 | 21.92 | 108 | 2,741 |
| 10 | 10 | 233.43 | 46.16 | 340 | 4,727 |
| 11 | 10 | 235.83 | 46.16 | 340 | 4,768 |
| 12 | 10 | 238.07 | 46.16 | 340 | 4,768 |

- All 24 Home checks found zero counted workers, zero browser worker targets and zero unwrapped raw texture IDs. Each live window had one worker and one target. Home held at three registered scenes, 12 internal textures, five meshes and four materials. Those counts alone did not reveal the retained scene. This check concerns match scenes. It leaves the Phase 3 setup-screen and RawTexture conclusions intact.
- After two warm-up visits, the lower medians of visits 3–5 and 10–12 triggered the Home trend rule for heap (112.34 to 235.83 MiB), backing storage (21.92 to 46.16 MiB), listeners (108 to 340) and nodes (2,731 to 4,768). In play, meshes triggered the rule (1,717 to 2,025). Live heap and backing storage stayed below the full alert criteria.
- No browser incidents were logged. All 24 windows supplied only 6–8 scene intervals each, below the 100 required. The first measured window and the fifth warm-up exceeded 35 s. All 71 intervals in the ten retained measurement windows lasted at least one second. The pacing verdict is inconclusive. These intervals cannot predict hardware performance.

### Alternating Maple Court and Glasswork Office · 19 December 2026

**14:15:43–15:23:29 UTC · [Main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4).** A fresh tab ran seven matches on each map, starting with Maple Court. The same renderer, settings, match rules, one human and 15 bots, warm-up and collection schedule applied. This time the probe also copied disposal status, registration and resource counts from each surviving weak reference into plain values.

**A disposed scene from the first Office match stayed reachable for 57 min 19 s between late checks.** Maple Court returned cleanly on visit 1. Visit 2 left a scene marked disposed, absent from the engine’s registered scenes, with zero meshes, materials and textures in its own lists. The same identity appeared at every late check through visit 14. None of the next 12 matches left a second survivor. This reproduces the persistence seen in the Maple-only run. Disposal did not make the scene object collectible at these checks. The two maps switch at the first increase, so comparing the heap on visits 1 and 2 alone would confound retention with first-use cost.

All 28 Home samples showed zero workers, zero worker targets, zero unwrapped raw IDs and three registered scenes. Each live window had one worker and one browser worker target. On late checks from visits 2–14 the listener count held at 338. The heap rose from 251.37 to 278.09 MiB over those visits while backing storage stayed near 48.7 MiB.

Excluding the first two visits per map left five readings each. The table compares the lower medians of the first two and last two. Both Home heap series triggered the trend rule, as did live Maple meshes and live Office heap and materials. No backing series crossed the full threshold.

| Map | Home heap (MiB) | Home backing (MiB) | Live heap (MiB) | Live count alert |
|---|---:|---:|---:|---|
| Maple Court | 263.42 → 273.54 | 48.68 → 48.69 | 432.00 → 428.55 | Meshes 1,943 → 2,002 |
| Glasswork Office | 264.07 → 275.75 | 48.68 → 48.69 | 433.43 → 486.06 | Materials 841 → 916 |

**Limits.** There were no logged browser incidents. The early Home sample for visit 4 came at +11.39 s, outside the +4.5 to +9.5 s allowance. All 14 late checks were within bounds at +30.81 to +32.88 s. Visit 3’s warm-up and visit 4’s measurement exceeded 35 s. The 28 windows yielded only 5–8 intervals each, below 100. All 67 intervals from the ten retained measurements lasted at least one second. Timing remains inconclusive.

### M01 · Console and profiler control · 19 December 2026

**20:46:51–20:58:58 UTC · Same [main d6d5677b5](https://github.com/Dsoto1/splitters/commit/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4) and renderer.** A fresh browser ran Maple Court then Glasswork Office with one human, 15 bots, the simulation worker and two 30-second windows per visit. This diagnostic tests reachability only. Each Home observation followed two forced collections. Both worker counters reached zero on both returns. The Maple scene was gone at +8.41 and +30.90 s.

The same Office scene was still reachable at +7.30, +33.14 and +35.85 s. After discarding console entries and replacing the explicit heap profiler session, it remained at +38.30 and +45.74 s. At all five checks it was disposed, outside the engine registry and held zero meshes, materials or textures in its scene lists. The browser automation connection stayed open. The final 252.82 MiB reading measures the page heap as a whole.

**First capture.** The synthetic control passed. The first browser graph failed the size or empty-data check. The reachability observations above preceded that failure.

### M01 · A death recap stylesheet listener retained the disposed Office scene

**19 December 2026 · 22:37:46–22:52:15 UTC · d6d5677b5.** A new disposable browser repeated the two-map control above with higher in-memory snapshot limits and separate byte counters. Both maps reached live play with zero pending resources. Both worker counts returned to zero. The Maple scene was absent at +5.60 and +30.84 s. Office remained reachable on all six Home checks, each after two forced collections. It survived console clearing and profiler replacement at +37.25 and +44.31 s. After the snapshot at +101.36 s it was still disposed, unregistered and empty of meshes, materials and textures in its scene lists.

**Strong reference path.** The shortest observed path went through a DevTools global handle to the live document, then through a death recap stylesheet link in the page head, a registered event listener, its closure contexts, a callback, the session, its view and the tagged scene. The other inspected routes into the scene through its camera and materials shared that same listener path. The [recap import](https://github.com/Dsoto1/splitters/blob/d6d5677b5e77b224b8dd4c60667cfdcddb888ce4/packages/client/src/game/session.ts#L5030-L5056) creates a callback that uses the session. In the matching production bundle the dynamic import includes the recap stylesheet. The generated preloader adds load and error listeners to the link and keeps the import callback in scope. The graph identifies a retaining path, but does not distinguish the two events or establish a unique root.

**Checks and limits.** The probe kept weak references during play and marked the survivor only after the +44.31 s reading. The synthetic reader passed. In the browser graph the strong control was reachable and the weak control had cleared. The parser examined 13,481,688 nodes, excluding weak, shortcut and labelled ephemeron edges from traversal. The browser automation connection stayed active. The 250.53 MiB after capture measures the whole page heap. The graph cannot establish how many bytes the listener alone retains, whether the same path explains the earlier sessions or whether each match adds another scene.

**Next for B.** Compare a fresh production build with and without the first recap, then a second match using the already loaded stylesheet. Confirm that the recap actually appeared and verify the link and its listeners at Home. Test a loader that releases both handlers after success or failure, or isolate the import from the session closure. Require the old scene to clear while the recap still works on repeat visits and after a failed load. Preserve setup release and worker controls. The pacing comparison needs a renderer that meets the window requirements. The [later warm-up changes](https://github.com/Dsoto1/splitters/commit/8777589b915822550e140888343e71e2c9a03e62) are outside this matched series.

## Offline controls · 15 December

Run `node selftest.mjs` in the kit’s `soak` directory with Node 24. The test uses no project dependencies.

| Paired controls | Observed verdicts |
|---|---|
| Stable live play, different map plateaus, early survivors released late, one heap spike, warm-up hitch | 5 CLEAR. The warm-up hitch remains visible in its own list. |
| Progressive and stepped p95 regressions, measured freeze, frozen simulation tick, context loss, backing-store growth, retained scene, surviving worker, map-specific growth | 9 ALERT. Only the affected map tripped the mixed-map growth test. |
| Missing counters, intervals, readiness or visits, interrupted windows, wrong map, missing or mistimed return, hidden page, crash with truncated history, mismatched build | 11 INCONCLUSIVE. The crash remained in the incident list. |

The page collector was exercised on stand-ins to check interval continuity across boundaries, detachment, the object-valued prewarm marker and unwrapped raw texture identification. The browser driver was syntax-checked only.

**Historical sensitivity check.** For the [Phase 2 revision](https://github.com/Dsoto1/splitters/tree/066948e49c04dbc02879c09ba0fcf03947039b7f), `archive.json` records the SHA-256 of `returns.csv` and the settled Maple Court readings for visits 3–10. The detector flagged the script heap (105.65 to 119.34 MiB) and engine texture entries (15 to 21), comparing lower medians of the first and last two readings. Listeners stayed at 1,067, workers at zero and backing storage at 21.33 MiB. These earlier readings followed two requested collections near 4.5 seconds with draws suppressed. They exercise the trend rule only. They cannot diagnose a leak, test a subsequent fix or substitute for the future 30-second checks.

## Integrated protocol

Use the kit outside the checkout. After integration, prepare a clean detached build and loopback production preview of the selected current main. Set `MAIN_TREE`, `MAIN_SHA`, `CHECK_URL` and `VERIFY_LANDED=1`. Set `CHROMIUM` if needed. From `soak`, run `node collect.mjs play`, `node collect.mjs returns` and `node collect.mjs alternate` separately. The shared preflight checks remote main and source markers. The launcher requires matching asset tags, blocks off-origin page requests and closes WebSockets. Each case writes a timestamped JSON file beside the script. Run `node analysis.mjs <file>` for per-window p50, p95, p99, maximum, counts at 50/250/1,000 ms, resource trends, incidents and gaps. Exit codes are 0 for CLEAR, 1 for ALERT and 2 for INCONCLUSIVE.

- Each case uses a fresh foreground, headed Chromium context, 960 × 540 at DPR 1, Low, Sharp, governor zero, normal draws, one local player and 15 bots, two teams of eight, unlimited Team Deathmatch. The driver selects the map using the existing menu hook, starts Custom match and resets idle at checkpoints. No scripted travel. Record hardware, browser, renderer and power state alongside the archive. Repeat each case on the same device and distinguish an isolated spike from recurring drift.
- **Play** uses Maple Court for four 30-second warm-up windows followed by 60 measured windows, at least 30 minutes after warm-up. **Returns** plays Maple 12 times in one tab. **Alternate** plays 14 matches alternating Maple and Glasswork Office. In both repeated cases discard the first two visits per map from trends and warm each subsequent match for 30 seconds before measuring 30 seconds. Compare live and home readings separately within each map.
- Require playing phase, inventory, completed prewarm, zero pending scene resources at entry, matching worker/map/teams and advancing simulation ticks. Observe consecutive main-scene after-render timestamps. No forced collection in play. On every return to Home, request two collections at both 4.5 and 30 seconds. Compare page heap and backing storage separately, DOM listeners, nodes, engine counts, internal textures, unwrapped raw IDs, weak scene survivors, counted workers and browser worker targets. The collector saves checkpoints progressively. A stopped or partial run cannot clear.
- Flag measured intervals ≥1 second, stalled simulation, browser errors, context loss, retained scenes and workers at the late checkpoint. Warm-up freezes are kept separately. Windows require at least 100 intervals covering 30–35 seconds with matching counts, sums and continuous boundaries. Hidden or interrupted windows, missing data or mismatched exercises override the verdict to INCONCLUSIVE while preserving alerts.

## Decision rule and limitations

For each series of at least five points, compare the lower medians of the first and last third, rounded down with at least two observations each. Require the increase threshold plus either 70% of all chronological pairs rising or the entire ending block above the starting block by the threshold. Screening thresholds include 8 MiB heap, 4 MiB backing, three listeners or texture entries, and p95 up by both 8 ms and 50%. These are proposed investigation triggers. Inspect survivors and repeat matching routes before attributing causality. A steady but unacceptably slow rate can escape a drift detector.

The heap excludes separate worker heaps. Engine texture bytes are estimates, raw IDs can include intentional caches, forced GC changes timing and frame intervals include instrumentation. This does not establish GPU residency, presentation times, split-seat behavior, online travel or active movement under load. Revalidate the hook shapes and observed renderer before using the future adapter.

**Inspected sources** at `6842bdc8ba` include [memory and worker accounting](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/memoryReadout.ts#L43-L132), [match limits](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/shared/src/sim/matchSetup.ts#L984-L1002), [map selection](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/frontend/frontEnd.ts#L1815-L1827), [prewarm and frame observer](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/view.ts#L2372-L2389), [worker query hook](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/localTransport.ts#L360-L381) and [session hook retirement](https://github.com/Dsoto1/splitters/blob/6842bdc8ba80bcee9e5d90aa4a61658d440963ad/packages/client/src/game/session.ts#L2942-L2956).
