# Performance: tried and rejected (read before starting a performance investigation)

Ideas that were measured and turned down, with the evidence and what would reopen them. Check here first, so the
same investigation isn't run twice. Add a line whenever a measured idea is turned down (the date, the numbers, the
branch if code exists, and what new evidence would change the answer).

Where the numbers come from: the cloud machines agents run on draw in **software** (SwiftShader, 4 cores). Counts
(draws, meshes, triangles, allocations, DOM nodes) carry over to a real computer; times only as ratios, and anything
that competes with rendering for the CPU (the match worker) is starved there. A real machine's answer comes from the
owner's recordings (docs/PERF_TOOLS.md; the split-screen check: docs/perf/2026-12-15-owner-benchmark.md).

## Split screen and visibility

| Idea | Result | Evidence | Reopen if |
|---|---|---|---|
| Cache `worldPlanes()` / `worldCameras()` each frame (outside audit P0-B) | Not worth it | 1–2 calls a frame, ~30 small objects; not in the top 15 allocators; risk to shake, FOV, zoom (split baseline, "The audit, checked") | a profile shows them hot |
| Remove the small per-frame allocations (`corpses.filter`, `new Set` in updateAvatars, …; audit P1-A) | Not worth it | none among the top allocators in either profile (same) | a profile shows them |
| One visibility walk for both views: a grid of the still meshes (32 m cells) | Shelved | trims each camera's walk 10–17 % (Maple Court, Jungle Steps), 17–23 % (St. Jasper's, two seats): about 10–15 % of mesh evaluation, medium risk (split baseline, plan A step 1; counts on `wip/perf-viewcull`) | a real recording shows mesh evaluation as the limit; see the backlog's room and portal visibility first |
| Freeze the still meshes nobody froze (city tiles, facades, glass) | No measurable gain | 60–70 meshes a camera move from "moving" to "still", mesh evaluation unchanged within noise (`wip/perf-viewcull`, parked; `?perfoff=placedfreeze`) | a real recording shows world-matrix work mattering |
| Medium's shadow map split per seat (two tight boxes) | Not a performance change | 2 × 40–53 casters ≥ today's grown box (67–99 shadow draws); it would only sharpen far-apart seats' shadows (split baseline, plan B) | shadows' quality is wanted; the split-screen session owns it |
| Low graphics: props' detail and plants' range at 75 % (`lowreach`) | Too small | 0–5 % fewer draws, 2–5 % fewer triangles, no visible change (Maple Court, St. Jasper's, one view; `wip/perf-lowreach`, parked; split baseline, "The second pass", 5) | never by itself: a prop at its lighter level is still a draw |
| Low graphics cuts more draws by itself | It doesn't, by design | Low's saving is the shadow map; the main pass is ~10 % lighter; the level's props, tiles and scenario pieces are drawn at every level (same, 5) | a Low-specific content budget is wanted (the backlog's research) |

## Memory, the DOM and the page

| Idea | Result | Evidence | Reopen if |
|---|---|---|---|
| "The minified `render` allocates the most: fix it" | Nothing to fix | it is `GameView.render` (`view.ts`), the frame itself: Babylon's draw work, mostly the start's one material-freezing pass and animation curves (split baseline, "The second pass", 1; `PERF_SOURCEMAPS`) | a profile with source maps names one of our functions per frame |
| Materials thaw and freeze in a loop (`freezeStaticMaterials`) | No churn | 0 freezes or thaws in 40 s on Maple Court; St. Jasper's trees' bark and leaf 2 in 20 s (`PERF_FREEZES`) | a map with many plants added during play shows more |
| Key the handguard cache by gun model, not by hold (`guardUnderside.ts`) | Not worth it yet | a few ms a pickup of a gun with an underbarrel attachment here, once per gun in a hand | recordings show hitches at pickups |
| The DOM grows from ~5,000 to 12,500–16,400 nodes: a leak | Not a leak | 14,905 → 6,309 after one full collection: the scoreboard's thrown-away text nodes while a slow start keeps the board up (`PERF_DOM`; same, 2) | the count after a full collection grows over a match |

## The match and the network

| Idea | Result | Evidence | Reopen if |
|---|---|---|---|
| A slow machine reaches 120 unacknowledged inputs (`MAX_PENDING`): change prediction or the sim | No change | the host's 32-input queue keeps acknowledging: with the sim starved to 4–8 ticks a second, 26–56 pending; 120 needs ~2 s with no acknowledgement (a stalled host or a ~2 s round trip) (`PERF_TRACE`; same, 3) | a real recording's overlay shows "unacked input" near 120 in play |
| St. Jasper's two-seat start stall is the game's | It is the cloud machine's | the sim headless: 4.9 ms a tick (p95 7.4, budget 16.7); software rendering takes the cores the match worker needs (same, 4) | the owner's recording shows it on a real machine |

## MapMaker

| Idea | Result | Evidence | Reopen if |
|---|---|---|---|
| Keep the city kit's facades and model tiles when an edit left them alone (`cityVisuals.ts`, asked again after every edit) | Not worth a change in code every match runs | an edit on Maple Court 2.5 → 0.8 ms, St. Jasper's 2.8 → 2.0 ms, 0.1–0.3 ms elsewhere (2026-12-22, script only; commits `dc5586527`, taken out again in `258090237` on `wip/fix-mm-save`) | a map with thousands of city facades edits slowly |
| A warm-up edit before the five openings the times gate counts (MM-EDIT-WARM) | Not worth it, and the owner keeps the gate as it is | cold 73 ms, warmed 62 ms (middle of five runs each, limit 200); by position the first is as quick as the next three; in CI's 197 measurements the median is 154 ms with the first edit and without it (docs/perf/2026-12-22-mapmaker-edit-times.md) | the first edit turns out to be the slow one on CI's machines |

## How to measure (so the numbers compare)

`tools/perf/client-perf.mjs` (its header lists every option): `PERF_SEATS=2` for real split screen; `PERF_ALLOC=1`
with `PERF_SOURCEMAPS=<a build made with vite build --sourcemap>`; `PERF_CPU=1`; `PERF_DOM=1`; `PERF_FREEZES=1`;
`PERF_FAMILIES=1` (draws by mesh family per camera); `PERF_CENSUS=1` (the walk's still and moving candidates);
`PERF_TRACE=<s>` / `PERF_THROTTLE=<n>` (unacknowledged inputs a second, a slowed CPU); `PERF_DIST=<a build folder>`
for a before and after on one machine, runs alternated, nothing else running. Pictures: `tools/perf/split-shots.mjs`
(`SHOTS_SEATS=1`, `SHOTS_TOP=<m>` for top-down). The sim alone: `pnpm bench <players> <seconds> maps/<id>.json`.
Earlier performance work and what it turned down: the other files in docs/perf/, docs/PERF_96.md and
docs/PERF_TOOLS.md.
