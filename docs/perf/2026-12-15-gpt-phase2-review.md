# Review of the GPT audit, phase 2 (2026-12-15)

Lane B's performance session, for the owner. Phase 2: `wip/gpt-engine-audit` at 66b0ba65f, `docs/audits/gpt/`
(STATUS, PHASE2-SIMULATION, PHASE2-MEMORY, PHASE2-RETURNS, PHASE2-VISIBILITY). Checked against main 051c48a51 and the
active branches. Phase 1's review: docs/perf/2026-12-15-gpt-audit-review.md.

## Verdict

**Careful and mostly right; one framing to correct, nothing rejected.** Every code claim I checked on current main
holds. Phase 2 measures more than it concludes, which is the right way round for software rendering.

| # | Finding | Verified on main | Verdict |
|---|---|---|---|
| 1 | A driving bot's route refresh runs 3,000+ physics queries in one tick | `brain.ts:5462–5475`: a driver re-paths when its route is over `TICK_RATE * 2` old and runs `vehicleRouteFits(…, FIT_AHEAD)` **synchronously** (`vehicles.ts:345`, `runFit`); boarding uses the incremental `FitCheck` with the 400-a-tick budget | **Confirmed.** Real and fixable with machinery that exists. Its share of tail latency is still unmeasured (5 ticks picked after the fact); the fix needs its own timer first. |
| 2 | St. Jasper's page reaches ~2 GB | Their own data: 1,967.5 → 933.8 MiB **before** any forced collection; the 32-player run fell 810 MiB across two collections; texture estimate flat | **Confirmed as a number, reframe the conclusion:** the 2 GB is mostly **garbage waiting for a full collection**, not retained memory. What is retained is ~0.8–0.95 GB (geometry 257–337 MiB identifiable, textures ~620–720 MiB estimated). The performance target is the **allocation rate that fills ~1 GB between major collections**, which makes long major GC pauses (313 ms measured here). That is the first suspect for the owner's 1.45 s M1 freeze, still unproven. |
| 3 | Babylon `RawTexture.clone()` leaks one engine texture per clone | Babylon 9.32 `rawTexture.js` `clone()` constructs `new RawTexture(null, …)` (allocates and caches an internal texture), then overwrites `_texture` without releasing it; the game clones in `scenarioVisuals.ts:1713` (water ripples) and `:1794` (field bands, gravity motes) | **Confirmed.** Small (85 KiB each, one per liquid/field surface per match, never freed until the page closes) but a true leak with a one-place workaround. |
| 4 | +18.79 MiB script heap over ten warmed returns | No old match root reachable at the second checkpoint; the menu's Custom-match screen is kept (reduce-flashing listener added per visit at `frontEnd.ts:1966`, `setupPanel` held at `:2312`) | **Confirmed as a signal, cause open.** ~2 MiB a return; the setup-screen retention is real but small (it explains listeners and nodes, not the heap). Not urgent; worth one heap-snapshot comparison. |
| 5 | Per-camera visibility: 278 of 1,686 selected draws were depth-rejected; one mesh hidden for one seat, visible for the other | Matches lane B's design: body culling is per camera; the still-mesh grid stays shelved | **Confirmed; keep as research.** It supports what we already do (decide per camera, never share one seat's rejection) and argues against a shared occlusion shortcut. 16 % of selected draws depth-rejected is a ceiling, not a saving: finding them costs work. Behind step 4's family counts. |

**What phase 2 under-weights:** the memory result is the most important one for the M1 freeze, more than its "P1
observability" label suggests. A two-seat, 63-player match producing ~1 GB of collectable garbage between major
collections is a direct cause candidate for multi-hundred-millisecond pauses on any machine. **What it over-weights:**
the 96-bot seed-42 overruns (28 → 0 across three replays with no code change): process history and JIT warm-up move
single-run tails a lot, as it says itself.

## What existing Claude work already covers

| Phase 2 item | Covered by | Status |
|---|---|---|
| Per-camera decisions (5) | `wip/perf-pass-2` body culling (per camera, never shared) | green, landing |
| Aligning memory and GC with the long frame (2) | `wip/perf-recorder` (T01 frame pairing, long tasks, blocking, tab, pose reports) | built, waiting for a check slot |
| Memory checkpoints (2, 4) | M01, assigned to lane B's perf session in phase 1's review | not started |
| Driver route refresh (1) | S03/S04, assigned to lane A's bots helper | not started on this item |
| Ripple clone (3), setup screen (4) | nobody yet | new |

## Ranked remaining work

| Rank | Work | Impact | Confidence | Size | Regression risk | When |
|---|---|---|---|---|---|---|
| 1 | **Allocation rate in a two-seat, 63-player match** (what fills ~1 GB between major collections), then cut the top source | High (long GC pauses on every machine) | Medium (cause candidate) | M | Low to measure, depends on the fix | Now: measurement |
| 2 | **Driver route refresh through `FitCheck`** (incremental, budgeted), after a timer shows its share | Medium (host/server tick tails with vehicles) | High (mechanism), medium (share) | S–M | Medium (bots must not drive unchecked routes) | Now: timer first |
| 3 | **RawTexture clone workaround** (own RawTexture per surface from the same pixels) | Low (85 KiB a surface a match) | High | S | Low | Next fix batch |
| 4 | **Setup screen retention** (module-level reduce-flashing callback; drop `setupPanel` on leave) | Low | High | S | Low | Next fix batch |
| 5 | Heap growth across returns: three matched heap snapshots | Low–medium | Low (cause open) | S | None (measurement) | After 1 |
| 6 | Visibility selector counters on whole batches | Unknown | Low (benefit) | M–L | High if it ever culls | Research, after step 4 |

The P0s stay first: E01 (lane A, urgent), A01 first pose (lane B, waiting for a check slot), T01 recorder (lane B).

## Execution order

1. P0s as they are (E01, A01, T01): no change.
2. Lane B perf session: M01 allocation-rate measurement (rank 1) alongside step 3/4 work; it needs no game-code change.
3. Lane A bots helper: driver route-fit timer, then the `FitCheck` change if it earns it (rank 2), with S03/S04.
4. Lane A fix batch: ripple clone and setup screen (ranks 3–4).
5. After the owner's next M1 recordings: rank 5, then visibility research (rank 6).

## For GPT's phase 3

1. Re-run the 63-player memory census on the integrated build with an **allocation profile** (bytes by source-mapped
   stack) across one full major-collection cycle: which allocations survive minor collections.
2. Re-run its depth-query fixture with body culling on, to see what is left per camera.
3. Verify the route-fit timer and change once lane A lands it, on the same seeds and tick indices.
4. Verify the ripple and setup-screen fixes with its own fixtures (zero extra cache IDs; no old setup screen).
