# "Save with 10 copies" on CI: 131 attempts by runner (PERF-MM-SAVE, 2026-12-20)

Lane B, the weapons session, for lane A, who holds the item (QUEUE Bugs, "S · A · MapMaker perf gate 'Save with 10
copies'", owner 2026-12-14). This is CI data only: no local profiling, no code, no gate change. The lead asked for it
after two reds today:
- the save stack's first attempt: 905 and 744 ms;
- the weapons batch: 738 and 751 ms.

**Data.** Every perf (mapmaker) job of the last 150 CI runs (18–20 Dec), one row per gate attempt: 131 attempts.
- Raw rows: [rows.tsv](../verify/2026-12-20-mapmaker-save/rows.tsv). Collector: [collect.sh](../verify/2026-12-20-mapmaker-save/collect.sh).
- Read from each `MAPMAKER_TIMES` line:
  - `design_save_ms`: the Save's redraw, the median of TIMES_ROUNDS undo/redo rounds;
  - `gate_scale`;
  - the six `bench_ms` rounds.
- How the budget is set: `TIMES_MAX_DESIGN_SAVE_MS=600 × gate_scale`, where `gate_scale = clamp(median(bench) / 1800, 1, 1.5)`
  (tools/perf/runnerSpeed.mjs `speedScale`; package.json `perf:mapmaker`).

## Runners come in four speeds, and the scale treats them unevenly

The runners are grouped by the median of the last three bench rounds; the first three are often higher, see below.

| Runner | Attempts | Bench | Scale | Save median | Save p90 | Save max | Budget | Over |
|---|---|---|---|---|---|---|---|---|
| A fast | 14 | 1,457 | 1.00 | 429 | 533 | 542 | 600 | 0 |
| B usual | 43 | 1,631 | 1.00 | 475 | 643 | 878* | 600 | 5 |
| C | 33 | 1,880 | 1.06 | 565 | 611 | 634 | 636 | 0 |
| D slow | 41 | 2,213 | 1.26 | 696 | 801 | 905 | 756 | 5 |

\* B's max and three of its five over-budget attempts are the 18 Dec trim regression on `check/mapmaker-dress-3b`
(782/878: a real cost, fixed at 2a73c2f75) and 674 on `check/fix-driver-fit-budget`.

1. **The floor at 1.0 with "usual" = 1800 is set above most runners.** A and B (57 of 131) bench at 1,450–1,650, below
   1,800, so they get the full 600 for a save of about 430–475: about 26 % headroom at the median.
   D gets 756 for a median of 696: about 9 % headroom, and its p90 (801) is over. **Every unexplained red of these
   three days is on a D runner.**
   - 12-20 00:24 train 002418: 655 and 818;
   - 12-20 06:35 n01: 818 on one of its two gate attempts (the job passed on the other, 719; gate.mjs takes either);
   - 14:43 the save stack: 744 and 905;
   - 17:14 the weapons batch: 738 and 751.
2. **The save grows faster than the bench.** Normalised to the bench (save ÷ bench × 1800):
   A 534, B 520, C 535, **D 573**. On D the save is 1.47× B's while the bench is 1.36×. The bench is a GPU shader plus
   worker sorts; the save is main-thread JavaScript and garbage collection. On the slow runners those slow down more than
   the bench does, so the scale under-corrects exactly where the reds are.
3. **The bench is disturbed early on some D runners.** The first three rounds are 2,400–2,800 against 2,200 for the
   last three (median gap +4 %, up to +25 %): another job starting beside it. Those attempts get the higher scale (up to
   1.48) and pass easily (scale 1.3–1.5: save ÷ scale median 466). So part of the scale reflects the neighbours, not the
   runner.
4. **A creep, on B and D but not A.** Save medians per day:
   - A: 427 → 431 → 420;
   - B: 416 → 443 → 495;
   - C: 579 → 543 → 587;
   - D: 615 → 699 → 719.

   B's and D's rise over 18–20 Dec is about 15 %. A's flat line argues against a code slowdown; so does core-feel's
   local 261 vs 266 ms on the save stack. But A is only 14 attempts. It's worth one A/B run of main 12-18 against main
   now on one machine (lane A's call: the local profile is theirs).

## What would make the measure honest (no higher budget, no skip)

These are proposals for lane A to choose from.

- **(a) Gate the ratio to a reference measured in the same page.** Time an operation of the same kind on the same
  runner just before the 10-copy Save: main-thread JavaScript plus garbage collection, for example the same Save with
  1 copy, or the designer's undo of a fixed edit. Then gate `save10 / reference`, or scale by the reference instead of
  the GPU bench. That cancels the runner class (2) and the noisy neighbour (3) together.
- **(b) Drop the first bench rounds, or take the bench beside the save.** The bench today is taken once, at the page's
  start. A bench round right before and after the save rounds (their median) tracks the neighbour actually present
  during the save.
- **(c) Set "usual" to the runner the budget was tuned on.** 600 was set on B-class runners (bench about 1,650), but
  `TIMES_USUAL_BENCH_MS` is 1800. With the floor at 1.0 this only matters on C and D, and moving it alone would *raise*
  their budgets. So (c) only makes sense together with (a) or (b), and with 600 re-derived from B's own spread. Listed for
  completeness; not recommended alone.

Recommended: (a) with (b) as its fallback. Both keep 600 as the budget on the usual runner.
