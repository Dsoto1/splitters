# S04: bots at the wheel, before and after (vehicle comparison)

GPT's ask (docs/audits/gpt/MASTER.md, "S04 and CI05", B · vehicle coverage): Iron Maw CTF, Capitol Mall TDM and Iron Tide
TDM, seeds 1–4, then Iron Maw 5–12; stalls per boarding try, wedging, exits and vehicle kills. Measurement only (lane B,
the core-feel session, 2026-12-19); no code change.

## What was run

`pnpm bot-report <map> --mode=<mode> --seeds=… --seconds=240`, the bot-report defaults (32 bots), each code version in its
own worktree with its own install:

- **before**: 3930f828b, main just before S04 (the base of docs/perf/2026-12-18-driver-route-fit.md);
- **S04**: a4fb5e636, the S04 fix alone on that base;
- **integrated**: 7a6df0c22, main after train 031434. It also carries the bot changes that landed beside S04 (five files
  under packages/shared/src/bots, sim and nav), so it is not S04 alone.

a1cbce268 (the train's merge before S04's) can't serve as "before": it already holds a4fb5e636 through the notes merge.
The "before" rows match the 2026-12-18 note's before rows exactly (same harness, same seeds), which checks the setup.

## Results

Stalls: times / ticks. Boarding: tries (given up). Tanks: drives, back-outs, given up stuck, bailed. Vehicle kills:
kills by a mounted gun, a tank cannon or roadkill, of all kills.

| Map, mode, seeds | Version | Wedged | Stalls | Stalls per try | Boarding | Tanks | Vehicle kills |
|---|---|---|---|---|---|---|---|
| Iron Maw CTF, 1–12 | before | 1 | 24 / 2,615 | 0.16 | 148 (7) | 8, 0, 0, 0 | 4 of 710 |
| | S04 | 0 | 38 / 3,992 | 0.18 | 206 (16) | 7, 0, 2, 0 | 13 of 671 |
| | integrated | 1 | 33 / 3,516 | 0.17 | 196 (23) | 16, 2, 4, 0 | 13 of 797 |
| Capitol Mall TDM, 1–4 | before | 1 | 28 / 2,960 | 0.27 | 104 (33) | none | 3 of 450 |
| | S04 | 0 | 35 / 3,567 | 0.30 | 115 (22) | none | 2 of 465 |
| | integrated | 0 | 35 / 3,567 | 0.30 | 115 (22) | none | 2 of 466 |
| Iron Tide TDM, 1–4 | before | 0 | 4 / 391 | 0.05 | 77 (13) | 4, 0, 0, 0 | 15 of 313 |
| | S04 | 0 | 3 / 314 | 0.03 | 87 (11) | 6, 0, 0, 0 | 15 of 290 |
| | integrated | 0 | 4 / 404 | 0.06 | 65 (11) | 7, 0, 0, 1 | 2 of 242 |

## Reading it

- **Stalls per boarding try** hold. Iron Maw 0.16 → 0.18 (z ≈ 0.5), Capitol Mall 0.27 → 0.30 (z ≈ 0.5), Iron Tide 0.05 →
  0.03. None is significant. Stalls rise with driving: bots board more (Iron Maw 148 → 206 tries), as the 12-18 note found
  for the earlier version of this fix (38 / 4,019 in 189 tries there, 38 / 3,992 in 206 here).
- **Wedged**: 2 → 0 with S04 alone, the same as the 12-18 note. Integrated main has 1, on Iron Maw.
- **Exits**: no tank bailed about to blow on S04. Integrated main has 1, on Iron Tide. Tanks given up stuck: 0 → 2 with S04
  (Iron Maw seeds 3 and 10, once each), 4 on integrated main (seed 6 three times, seed 12 once), with 2 back-outs. Tank
  driving rises with it (16 drives against 8), so these are few, but they are new. Boarding given up on Iron Maw rises too:
  7 → 16 → 23 (z ≈ 1.2 for before → S04).
- **Vehicle kills** follow the seeds more than the code: Iron Maw 4 → 13 → 13; Capitol Mall 3 → 2 → 2; Iron Tide 15 → 15
  → 2. The Iron Tide drop is on integrated main against S04 alone, so it comes from the later bot changes, not from S04.
- Capitol Mall is the same with S04 alone and on integrated main, to the tick: the later changes don't reach its matches.

**Open (for the leads / GPT):** tanks given up stuck on integrated Iron Maw (4, of them 3 in seed 6) and the Iron Tide
vehicle kills (15 → 2 between S04 and integrated main) are worth a look at the later bot changes, not at S04. Nothing
here argues for changing S04. Measured on one machine, 4 cores, two runs at a time.
