# Review of GPT's M1 baseline and Phase 4 plan

Lane B perf session, 2026-12-15. Source: `docs/audits/gpt/M1-BASELINE.md`, `PHASE4.md` and `STATUS.md` on
`wip/gpt-engine-audit` at 1fc9d4c9 (read only; not modified). Checked against the owner's four exports, the same
files GPT used (`maple-1/2`, `jasper-1/2`). The recordings are from 0.10.0 (cbbb441), before body culling and
skinonce. Nothing here measures current main.

## What I confirm

**Every number GPT gives reproduces exactly** from the four files: recorded frames per second (50.72 / 22.27 /
51.22 / 25.20), the stale first interval of three runs (99,396.1 / 139,083.2 / 125,726.4 ms), valid intervals (3,931 /
1,660 / 6,903 / 1,924), intervals over 50 ms (2 / 299 / 4 / 61), valid means (19.71 / 44.91 / 19.52 / 39.67 ms), means
with every interval over 50 ms removed (19.69 / **42.71** / 19.49 / **38.34** ms) and Jasper B's mean without the one
stall (38.93 ms). Frame-weighted draws (378.7 / 956.7 / 381.0 / 1,056.7), scene timer (7.91 / 20.73 / 8.47 / 20.80 ms)
and character timer (4.13 / 12.26 / 3.12 / 5.95 ms) match too.

### 1 · The 1,452.6 ms freeze: confirmed; main's report still has the wrong reading

The recorder's `render` field is `renderStart − startTime` of the long-animation-frame entry, so rendering *began*
1,415.9 ms into a 1,462.0 ms entry. About 46 ms remained from render start to the entry's end, including animation
callbacks. The 1.4 s came before rendering. The real-hardware report **on main** (6842bdc8) still says "render phase
1,416 ms … 1.4 s went to the browser's own render step". That is wrong. The corrected text ("rendering began 1,416 ms
in … 1.4 s of main-thread task time came before the frame's rendering") and the T01 withdrawal of "our script was
44 ms" are on `wip/perf-pass-2` → `wip/perf-recorder` → `wip/perf-splitanim`, which land in lane B's train. This
branch keeps them and also softens the M01 claim: the heap's once-a-second readings make a collection *unlikely* in the
pause, not ruled out. GPT's point: the readings can neither locate nor exclude one.

What fits 1.4 s of task time before rendering, with only ~45 ms of attributed script: a garbage collection, decoding
a large worker message (structured clone happens before the handler runs), a synchronous GPU call inside a task, or
an image decode. Telling them apart needs evidence the recordings don't hold (below).

### 2 · Sustained load: confirmed; it is the bigger problem

With every interval over 50 ms removed, two seats still average **42.71 ms (Maple)** and **38.34 ms (Jasper)**. Every
usable interval of both two-seat runs is over 20 ms. Removing the freezes won't fix two-seat play. In the two-seat
runs (frame-weighted, first row left out):

| | Maple split | Jasper split | Maple solo | Jasper solo |
|---|---|---|---|---|
| Scene render ms (of it mesh evaluation / shadows) | 20.73 (5.19 / 2.63) | 20.80 (5.59 / 2.50) | 7.91 | 8.47 |
| Draws a frame | 956.7 | 1,056.7 | 378.7 | 381.0 |
| Characters ms (clips + aim / skinning / hands) | **12.26** (7.82 / 1.93 / **5.01**) | 5.95 (3.01 / 1.25 / 1.12) | 4.13 | 3.12 |
| Characters animated / skinned a frame | 17.5 / **43.6** | 10.7 / 26.6 | 4.8 / 7.8 | 4.0 / 5.8 |

Two separate steady-state costs, each with work already aimed at it:

- **Rendering** (both maps, ~20.7 ms, ~2.6× solo draws). Per-camera body culling (on main since 6842bdc8) removes
  bodies a view can't see. Step 4 (draws by family, per camera) names the rest. Whether the 20.7 ms is our CPU or
  the GPU is open: the old recorder couldn't separate them (T01).
- **Characters** (Maple ~3× Jasper). 43.6 skeletons skinned a frame for 17.5 animated: each animated skeleton was
  worked out again for each camera and the shadow pass. That is exactly what **skinonce** (on `wip/perf-splitanim`;
  opt-in, `?skinonce=1`, until the lootlight finding is named: docs/perf/2026-12-15-skinonce-lootlight.md) removes:
  −40 % skinned on the cloud. The per-seat animation level (`?splitanim=1`, opt-in) cuts the
  animated count. **New: hands, 5.01 ms on Maple two-seat** against 1.12 on Jasper. Hand placement scales with the
  characters close by on a compact map, not with skinning. It is the largest single character cost not yet addressed.

### 3 · Player count: confirmed, and it settles the historical workload

The header's player count is `view.avatarCount + 1`. The host's own count, which every hitch sample carries as
`server.bots` (`match.combatants()` by kind, `matchHost.ts`), reads **63 bots in both solo runs** and **62 bots in
both two-seat runs**. Maple B's sample changes to 63 from 72.7 s, consistent with the second player leaving and a
bot taking the place. So all four were **64-participant matches** (63 + 1 solo, 62 + 2 split), not the 59/63 in the
headers and in our earlier docs. This branch corrects `2026-12-15-real-hardware.md` (a header row and a host-count
row) and `2026-12-15-m01-allocation.md`.

The Phase 3 workload stays **63 combatants: two players and 61 bots**. Verified on the cloud from the host's own stats
(not avatars), with the bench now printing them: `PERF_BOTS=63`, two seats, St. Jasper's → **2 humans, 61 bots**
(`roster (the host's count)`). The same run drew **63 avatars**, so the old header would have read 64 for this
63-participant match. The avatar count misses in both directions: low on the Mac (bodies not yet built), high here. `PERF_BOTS=64`, two seats → 2 humans, 62
bots (64 avatars): the setup that matches the Mac recordings, for the separate 64-participant control. Compare it with the Mac recordings
only as a separate 64-participant control (two players and 62 bots).

**Does the revised recorder fix the count? No.** `wip/perf-recorder` still writes `players: avatarCount + 1`. It adds
`seats`, but humans and bots stay in hitch samples only. Follow-up below.

## What I dispute or defer

- **Dispute (mildly):** "Timer nesting makes it unsafe to add culling to scene time." Agreed for adding. The
  breakdown above reads the nested timers as parts of their parents (mesh evaluation inside scene render, skinning
  inside characters), as the recorder nests them. That is safe.
- **Defer:** GPT's claim that A is solo and B is split is inferred from order. The bot counts (one player vs two)
  independently confirm it.
- **Defer:** GPU vs CPU for the steady 20.7 ms render. That needs the T01 recorder's busy/outside split on the
  integrated build, on the Mac.

## Is the pending recorder enough?

| Question | `wip/perf-recorder` (T01) gives | Still missing |
|---|---|---|
| What the 1.4 s pre-render gap was | Correct frame pairing; `renderStart` named for what it is; **all** scripts summed (`scriptMs`, `scriptCount`), not the top three; `longTaskMs`, `blockingMs` | The long-animation-frame entry's own start (one entry seen by two hitches, 9.03 and 9.12 s, is counted twice today), `styleAndLayoutStart`, each script's invoker type and forced-layout time, worker-message delivery lag. Even then, a collection or a message decode outside script is invisible to the browser's API: **a DevTools Performance trace on the Mac is required** for the freeze |
| Our JS vs waiting (GPU, compositor) in steady frames | `busy` and `outside` per frame, now paired correctly | GPU time (Chrome on Metal has no timer queries; `gpuTimer` records whether it's available) |
| Per-view rendering | `drawsCam1–4`, `meshesCam1–4`, render size, scaling | Draws by family (step 4) |
| The roster | `seats` | humans and bots from the host in the header and each second |

## Recommended assignments (none started; owners unchanged)

1. **Lane B perf (me): recorder follow-up "T01b"**, after `wip/perf-recorder` lands (no change to the branch in the
   train). Record:
   - the host's humans and bots in the header and each second (not avatars), and the match setup that ran: where it
     came from (quick, again or custom), team sizes and fill (the owner's 32v32 St. Jasper's ran the map's default
     12v12, fill 24, through Again: lane B's lead, T02);
   - the long-animation-frame entry's start, so one entry seen by several hitches counts once;
   - `styleAndLayoutStart`;
   - each script's invoker type and forced-layout time;
   - worker-message delivery lag.

   Small, recorder-only. The new fields go to GPT (through the owner) so its Phase 4 readers match.
2. **Owner, one Mac session on the integrated build** (after lane B's train). Combine what is pending instead of
   asking three times:
   - the benchmark pair (`docs/perf/2026-12-15-owner-benchmark.md`, body culling on/off), and two-seat play with and
     without `?skinonce=1`;
   - a DevTools Performance trace of a two-seat St. Jasper's match, 60 s from the start. Start recording a few
     seconds before the moment that matters: the profiler's own start paused the page 1.08 s in the owner's later
     trace (GPT's M1-JASPER.md). Ignore any stall in the trace's first seconds;
   - the 60 s allocation profile from M01.

   Run the Phase 3 workload (two players, 61 bots) and, separately, the 64-participant control.
3. **Lane B perf (me): hands cost in two-seat play** (5 ms on Maple). Measure it on the cloud first (characters'
   hands ms and the number of hand placements a frame, Maple, two seats in a fight), before proposing anything. It
   goes behind step 4 in my order.
4. **Unchanged:** step 3 (skinonce opt-in until its effect on the settled eye height is named; splitanim waits for
   review), step 4 (draws by family),
   step 6 (the freeze, now waiting on the owner's trace and T01b), L01 (startup benchmark).

## The same-window trace (T04, N11), for the owner's Mac session

GPT's leads from the owner's later Chrome trace:
- presentation alternates between 1 and 2 refreshes (mean 28.2 ms);
- all 23 gaps of about 50 ms follow more than 33 ms between compositor submissions, and 19 of the 23 had no
  collection;
- 2,219 of 2,314 worker messages were posted during a render callback and handled after it.

The recorder now has what joins a trace to a recording: each hitch's `frame` and `at`, each long frame's own `at`,
and the worker messages' age per second.

Procedure, on the integrated build: St. Jasper's, two seats, the Phase 3 workload (two people, 61 bots), Medium,
Auto. Do four runs in one sitting, in this order:
1. **Unprofiled control.** Record performance for 90 s with nothing else open (no DevTools). That gives frame times
   and worker-message age with no profiler cost.
2. **Same window.** Open DevTools → Performance, then start Record performance in the game. Wait 5 s (the profiler's
   start paused the page 1.08 s in the owner's later trace), then record a 60 s DevTools trace. Stop both and save
   both files. The recording's `at` values and the trace share the page's clock.
3. **The same two again with `?skinonce=1`.**
4. **The 64-participant control (two people, 62 bots)**, unprofiled.

What to read: whether the ~50 ms gaps line up with long worker-message ages (`msgAgeMax`) or with frames whose
`renderStart` comes late; and whether the control's frame times match the traced run's (if not, the profiler
changes what it measures).

## GPT's Phase 4 plan: compatible

- It keeps the Phase 3 workload (two players, 61 bots) and treats 64 as a separate control. It checks correctness
  (N07, N09, N03, N04) before timing, and wants clean detached builds of a verified main with the full recorder.
  All of this matches our order.
- It runs nothing until the recorder lands, and its scripts stay outside Git, so nothing conflicts with lane work.
- Two coordination notes:
  - (a) its live hardware trials and our owner benchmark use the same Mac. Fold them into one owner session (item 2)
    so the owner runs one procedure, and match the build.
  - (b) if T01b lands before its readers run, its split and loading readers should take the new fields, which go to
    GPT through the owner.
- Its "recorder-off control" is right: the recorder costs a little per frame.
