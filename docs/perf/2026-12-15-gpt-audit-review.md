# Review of the GPT engineering audit (2026-12-15)

Lane B's performance session, for the owner. The audit: `wip/gpt-engine-audit` at 5db4818fd, `docs/audits/gpt/`
(STATUS, AUDIT with 32 findings, BENCHMARKS), written against main 066948e49c. Checked against current main
(cf93faba3, nine commits on, none touching the audited files), the active branches and the approved six-step plan
(docs/perf/2026-12-15-real-hardware.md). Source checks were done by reading the code (the MapMaker and simulation
items by a read-only helper agent); the skeleton figures by the cloud benchmark. Nothing was merged from the audit
branch.

## 1. How accurate is it

**Accurate and careful.** Every finding I or the helper checked against the code holds, with its file and line;
several are wider than it says. It states its limits honestly (software rendering, no raw M1 files, single seeds) and
doesn't claim FPS gains it can't show. Its strongest part is correctness: a MapMaker save that can't be reopened
(E01), a scenario rule that misses its first true event (E02), the T-pose's actual mechanism (A01) and the recorder
pairing a frame's interval with the wrong frame's work (T01). Those four were unknown to us and are real.

**Where it is weaker:**
- Some proposals are heavier than the problem (C01's typed frame/body/bundle records, R02's visibility sidecar); fine
  as research, not as next steps.
- R03 leans on GPU timer queries; Chrome on macOS (the owner's machine) doesn't expose them. The resolution A/B
  (Sharp vs Performance) is the practical CPU/GPU test there.
- A03's caution against a "blind frame-ID shortcut" (stale hands, shadow divergence) doesn't apply to the code as it
  is: hands and guns are placed in the after-animation step, before any camera; a seat's own body is hidden by layer
  masks, not by bone edits. Its test matrix (palette hashes in both camera orders, forced reads) is still the right
  acceptance.

**What it missed or got slightly wrong:**
- A split view is half the screen's height, but the animation bands read a body's share of its view: every body in
  a split view animated as if its view filled the screen (A05 found the nearest-distance/narrowest-FOV mix, not this).
- Babylon moves its render id on for each camera **and after the shadow maps**, so a skeleton is worked out up to
  three times a frame even in solo play (A03 counts the duplication across cameras; the shadow-pass part matters for
  one player too).
- My recorder keeps only a long animation frame's three longest scripts, so "45 ms of script" in the 1.45 s frame was
  never a total; with T01, the per-hitch attribution in my real-hardware report is withdrawn (section 2 there).
- E01 is wider: + Rule, + Variable, + Timer and + Objective are uncapped too, not only + IF / + DO. E05 is wider: every
  "any" target gets a false warning, and zones get `zone.unused` as well. S01 is worse: a dead bot never coasts or
  waits, so it runs `think` every tick, not only when due. E07 misses `heat-haze-pictures.mjs` (`#ed-new`).
- The heap is large on St. Jasper's split (1.8–2.06 GB in the owner's file); worth M01's checkpoints.

## 2. Findings: confirmed, rejected, unresolved

Verdicts against current main. "Done/in flight" means already addressed on a branch.

| ID | Finding | Verdict | Notes |
|---|---|---|---|
| T01 | Hitch interval paired with the next frame's work | **Confirmed** | `perfProbe.endFrame`: dt = this start − last start, with this frame's spans. Real, not yet fixed. |
| T02 | Restart boundary, counter meanings | **Confirmed; mostly done** | Stale first frame, `meshesAlive`, `renderStart`, per-camera counts fixed on `wip/perf-recorder` (47a6ac086). `last` reuse and an "unavailable vs zero" convention remain. |
| T03 | Camera two's triangles include camera one's | **Confirmed** | Tool-only (`client-perf.mjs`); my baseline doc's triangle column is cumulative for camera 2. Small fix. |
| N01 | The `seats` message after each snapshot defeats coalescing | **Confirmed** | `matchHost.ts:417` posts it per snapshot; `snapshotMerge.push` flushes on any non-snapshot. In split, a backlog is applied pair by pair. |
| N02 | The 1-second warning counts quantity | **Confirmed** | And its cause on the owner's machine remains unresolved. |
| A01 | First pose: clips skipped while loads are pending, body shown anyway | **Confirmed (source)** | Babylon `animate()` returns before the first clock start while `_pendingData` is non-empty; `afterAnimations` still counts a pose (`characterAnimator.ts:2035`). Matches the 20 reports (fresh, first life, mostly jump, far, smoothed, under 4 s). The likely root cause of the owner's T-pose. |
| A02 | The pose watcher samples one camera, counts render ids, `rigidAlike` true for zero/NaN | **Confirmed** | `checkPoses` uses `scene.activeCamera` only. |
| A03 | Skeleton matrices repeated across cameras | **Confirmed; built** | `skinonce` on `wip/perf-splitanim`: skeletons skinned per frame 23–28 → 13.8–16 (−40 %) with two seats ("Measured" below). |
| A04 | A long frame releases many body builds at once | **Plausible, unmeasured** | Policy confirmed by reading (`floor(dt/16)` turns); field impact needs a recording with the new recorder. |
| A05 | Nearest distance and narrowest FOV combined | **Confirmed; folding into step 3** | Replace with the largest real per-seat share (each seat's distance, FOV and view height). |
| A06 | Baked distant animation | **Agree: research only** | After A03/A05 are measured. |
| S01 | Dead bots count against the think cap | **Confirmed, worse** | Helper: they run `think` every tick and fill cap slots. Lane A. |
| S02 | `moveOwed` crosses a death | **Confirmed** | Not cleared in `kill`/`spawn`. Lane A. |
| S03 | Bench timing includes non-tick work | **Agree** | Tool-only. |
| S04 | Outlier ticks before cadence changes | **Agree** | Jasper 96 clump p95 17.4 ms: needs per-tick cause first. |
| R01 | Validate body culling | **In flight** | `wip/perf-pass-2` green (run 49434105243), on Ready to land; owner's on/off recordings planned. |
| R02 | Room/portal visibility sidecar | **Agree as research** | Already in QUEUE's research topics; count-only first. |
| R03 | Identify the limiting resource | **Agree, adjust** | Use the Sharp/Performance resolution pair on the M1; timer queries where available. |
| R04 | Pass cost under effects/shadows | **Agree, later** | After R03. |
| M01 | Allocation vs caches vs retention | **Agree** | Add checkpoints; large Jasper heap supports it. |
| E01 | Logic edits can make a save unreadable | **Confirmed, wider** | Data loss: treat as an urgent fix. |
| E02 | Rule budget charged before IF | **Confirmed** | `scenario.ts:1040–1046`. |
| E03 | Sculpt undo keeps whole height arrays | **Confirmed by its measurement** | 300 MiB for 500 strokes on Iron Coast; overlaps the terrain track's T1b. |
| E04 | Objective selectors multiply the Logic panel | **Confirmed by its counts** | 75k nodes at 32 objectives; after E01 (same file). |
| E05 | "Any" targets warn falsely | **Confirmed, wider** | Small. |
| E06 | Rechecks after non-spatial edits | **Plausible** | Editor speed; after E01/E04. |
| E07 | Probes click a hidden File → Open item | **Confirmed (+1 script)** | Tool-only. |
| C01 | Explicit frame/body/bundle identities | **Agree in part** | Only where a fix needs it (T01, N01, A01); no broad refactor now. |
| C02 | Forced WebGPU skips its own loss probe | **Not checked** | Low priority (opt-in path). |
| C03 | Circular chunk re-exports, cold start | **Not checked** | Build warning; a cold-start capture first. |
| C04 | One validation from edit to transport | **Agree** | E01 is the urgent instance. |
| C05 | Node 24 flips signed zeros in conifer normals | **Confirmed (source)** | CI pins Node 22; document it (or pin `engines`). |

**Rejected outright:** none. **Unresolved:** the cause of the 1.4 s main-thread block (needs T01 fixed, then a trace),
A04's real-world impact, C02, C03.

## 3. Revised roadmap

The approved six steps stand; the audit adds two urgent correctness fixes and reorders inside the steps.

| Order | Work | Why now |
|---|---|---|
| **Now, urgent** | **E01** MapMaker Logic saves (caps on every add/duplicate, validate before writing, keep the last readable version) | Data loss for map makers. |
| **Now** | **E02** rule budget after IF; **E05** wildcard warnings | Small, shared, correctness. |
| **Now (step 5, root cause found)** | **A01** first pose: start the animation clock at match start (`scene.resetLastAnimationTimeFrame()`), and only count a pose when clips actually wrote; keep a body hidden until then (the existing `awaitingPose`), seed the smoothing history from that first pose | The T-pose, without waiting for a report. |
| **Step 1b** | **T01** frame attribution, **T03** per-camera triangles, the LoAF script total, A02's watcher fixes | Before any per-hitch claim. Extends `wip/perf-recorder`. |
| **Step 2** | Land `wip/perf-pass-2` (body culling, tools, docs) | Green; next lane B train. |
| **Step 3** | `skinonce` (built) + split-aware animation level reworked as A05 (max of real per-seat shares) | Measured −40 % skinnings; lower animation work in split. |
| **Step 4** | Draws by family on the M1 (the new recorder), then the largest family | Draws are about 20 ms of a split frame. |
| **Step 6** | Trace the long block (after T01) and N01's paired coalescing | Needs a correct recorder first. |
| **Then** | S01/S02 (bots), E03/E04/E07, M01 checkpoints, R03 resolution pair, C05 note | Lane A and tooling, parallel. |
| **Research** | R02 visibility, A06 baked animation, R04 passes, C01 identities, four seats | After real-hardware numbers. |

## 4. Assignments (suggested; the leads confirm)

| Agent / lane | Work |
|---|---|
| **Lane B, performance session (this one)** | A01 (+A02) T-pose fix; T01/T03 recorder; A03 `skinonce` and A05 split share (step 3); step 4 draws by family; step 6 trace; M01 checkpoints; R03 resolution pair (with the owner). |
| **Lane B, split-screen session** | N01 coherent seat bundles (it owns `seatPlayer.ts`, `session.ts` seat paths), after its couch stack lands; four-seat contracts later. |
| **Lane A, fix batch helper** | E01 (urgent, may land alone), E02, E05, S02, E07 + heat-haze script, C05 note. |
| **Lane A, bots** (the bot-notice/senses helper) | S01 dead-bot accounting, S03/S04 bench and outlier attribution. |
| **MapMaker session ("Splitters FABLE 5.2")** | Review E01's Logic-panel fix (its area); E04 after E01; E06. |
| **Terrain track** | E03 compact undo for sculpt (alongside T1b's redraw work). |
| **Renderer/lighting owners** | R04 later; C02 when WebGPU is revisited. |

## 5. What can run at the same time

- E01/E02/E05 (editor and `scenario.ts`) don't touch rendering: parallel with everything in lane B.
- S01/S02 (`match.ts`) are separate from client work; serialize with other `match.ts` branches (weapons).
- A01 and step 3 both touch `characterAnimator.ts`/`view.ts`: one session (this one), in sequence: A01 first.
- T01 (recorder files) is independent of A01's files: can be built alongside, landing after `wip/perf-recorder`.
- N01 waits for the split-screen couch stack (shared `session.ts`/`seatPlayer.ts`).
- E03 with the terrain track; E04 after E01.

## 6. Benefits, risks, acceptance

| Work | Benefit | Risk | Accept when |
|---|---|---|---|
| E01 | No unreadable saves | Blocking legitimate edits | Duplicate/add at every cap stays valid; save → reopen identical; an already broken save is reported with the last readable version kept. |
| E02 | Rules fire on their first true event | Loops less bounded | The audit's N=31/32 fixtures complete; an overactive rule still hits the budget. |
| A01 | No first-life T-pose | A body hidden a frame longer; pending loads | The audit's held-load fixture gives zero bind reports; pose check silent on cold starts and late joins (recorder's pose reports); characters e2e flows. |
| T01 | Correct per-hitch attribution | HUD figures shift one frame | The audit's 88/90 ms table reproduces correctly; no negative idle. |
| skinonce | Up to two thirds fewer skeleton computations (split) and half (solo shadows) | A bone change between passes missed | Skinnings per frame −40 % (measured); same pixels in both camera orders; characters/splitscreen e2e; the owner's recording. |
| A05 share | Less animation work in split | Far bodies step a rung slower in motion | No visible pop; animated per frame and hands ms down on `PERF_SEATS=2`; owner sees it. |
| N01 | A backlog applied once in split | Seat state out of step | Replay invariants; no prediction divergence. |
| Body culling | Fewer body draws per camera | Clipped limbs at edges | Owner's on/off pair on the M1. |

## Measured: once-a-frame skinning and the split share (cloud machine, Maple Court, 32 players)

Same build, `client-perf.mjs PERF_SEATS`, Medium, runs alternated; counts a frame from the probe (`animated`: bodies
whose clips were evaluated, `skinned`: skeleton computations). Counts carry over to a real machine; the times here
swing ±30 % between identical runs, so only the counts are read.

| Run | Skinned a frame (pair 1 / pair 2) | Animated a frame (pair 1 / pair 2) |
|---|---|---|
| Two seats, before (`?perfoff=skinonce`) | 23.0 / 28.1 | 11.6 / 10.3 |
| Two seats, `skinonce` | 13.8 / 16.0 (**−40 %**) | 9.2 / 9.9 (same within noise) |
| Two seats, `skinonce` + `?splitanim=1` | 13.6 / 15.2 | 7.4 / 7.6 (**−25 %**) |
| One seat, before / `skinonce` | 4.2 / 3.7 | 1.6 / 1.3 |

Skinning time (ms here) fell 2.2–2.4 → 1.2–1.8. On the M1 the split frame's skinning was 1.9 ms and hands 5.0 ms;
animation-level work (clips, aim, hands) is what the split share reduces. The share will be redone as A05 (largest
real per-seat share) before its check.

## 7. For GPT's next independent investigation

1. **Verify the fixes, not the code:** re-run its A01 held-load fixture, the T01 table and the E01/E02 fixtures
   against the branches once built (A01 and T01 on lane B's branches; E01/E02 on lane A's fix batch).
2. **Real-hardware attribution:** with T01 fixed and the new recorder, analyse the owner's next M1 recordings
   (body culling on/off, Low, Performance scale): what the ~1,000 draws are by family per camera, and whether the
   frame is CPU- or GPU-bound by the resolution pair.
3. **The 1.4 s block:** from a Chrome trace on the owner's machine, name it (GC, message deserialization, GPU).
4. **96 combatants:** per-tick cause of St. Jasper's clump outliers (S04), across seeds, on a quiet host.
5. **Memory:** M01's ten-cycle return test with retainer paths; why St. Jasper's split holds 1.8–2 GB.
6. **Four seats:** the contracts (input, visibility masks, HUD, prediction, cleanup) as a fixture, no performance
   claims yet.
