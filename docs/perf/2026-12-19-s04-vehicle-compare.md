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

**Routing correction (lead, 18:02 UTC).** The bot changes between a4fb5e636 and 7a6df0c22 are all lane B's, not lane A's
as this note first said: pad flight 764955867 and 72d5f85b2 (`wip/fix-bot-pad-flight`, the weapons session), floors that go
c39ed9a45, 65644c040 and e4c779532 (`wip/fix-bot-crumble-floor`, the weapons session), and the stuck-wedge fix 631e74674
(`wip/fix-bot-stuck-wedge`, the core-feel session).

## Follow-up: is it real, and which commit (measurement only)

Iron Tide TDM, more seeds, and three variants of 7a6df0c22 with one group of commits reverted each (`git revert`; the only
conflict, in tools/bots/walkoffs.ts, doesn't run in bot-report). Each version in its own install.

| Iron Tide TDM | Seeds 1–4: vehicle kills | Seeds 5–16: vehicle kills | Seeds 1–16 |
|---|---|---|---|
| S04 alone (a4fb5e636) | 15 of 290 | 26 of 800 | 41 of 1,090 (3.8 %) |
| integrated (7a6df0c22) | 2 of 242 | 21 of 732 | 23 of 974 (2.4 %) |
| integrated without pad flight | 4 of 284 | 28 of 784 | 32 of 1,068 (3.0 %) |
| integrated without floors that go | 2 of 242 | 21 of 732 | the same as integrated, to the tick |
| integrated without the wedge fix | 2 of 281 | 21 of 716 | 23 of 997 (2.3 %) |

- **15 → 2 is seed noise, not a regression.** Over seeds 5–16 the two are level (26 of 800 against 21 of 732: 3.3 % and
  2.9 %). Over all 16 seeds, 3.8 % against 2.4 % (z ≈ 1.8, not significant). Seeds 1–4 happened to hold most of S04's
  vehicle kills.
- No commit group moves it on its own. Floors that go changes nothing on Iron Tide or in Iron Maw seed 6 (identical to the
  tick: neither map's matches reach that code). Without the wedge fix: the same vehicle kills. Without pad flight: 3.0 %,
  between the two, and its matches differ from the first tick a bot nears a pad.

**Iron Maw CTF seed 6, tanks given up stuck:** S04 alone 0; integrated 3; without floors that go 3 (identical); without
the wedge fix 2; without pad flight 0. All of them at one spot, (-130, 0, 125), on the open ground near the west vehicle
park: the same driver gives up there again and again.

- This doesn't bisect to a cause. The pad-flight commits touch only bots on foot near a jump pad (no driver, seat or
  vehicle code; Iron Maw's nearest pad is about 120 m away at (-91, -24, 7)). Reverting them changes the match's history,
  so the tank never reaches that spot. Across all seeds, tanks given up stuck are 2 of 7 drives (S04, Iron Maw 1–12) and
  4 of 16 (integrated), and on Iron Tide 5–16 2 and 2.
- What is real is the spot: a tank driver at (-130, 0, 125) can give up three times in one match. That is a driving
  weakness at one place, reached only by some match histories, not a change in the code since S04.

**Open (for the lead):** the tank spot at (-130, 0, 125) on Iron Maw is worth a reproduction (a tank driven there on its
own, outside a match) before anyone calls it a bug. It is lane B's to look at (vehicle driving), not lane A's, and nothing
here argues for changing S04 or the later commits. Measured on one machine, 4 cores, several runs at a time (bot-report's
results don't depend on load: the same code gives the same match to the tick).

## Reproduction: the tank give-ups at (-130, 0, 125) (measurement only, the lead's go 18:19 UTC)

Reproduced on 7a6df0c22, Iron Maw CTF seed 6 (`pnpm bot-report iron_maw --mode=core.ctf --seeds=6 --seconds=240`): 3 give-ups,
at the same places, with temporary logging (no change landed; the probe and log patch were scratch). On current main
3b61cfdfd the same seed has none: its match goes another way before then. Three drivers, two causes, both in the driving
code; neither in S04's mounted refresh or vehicle entry.

**1. Driver 15, tick 4332, at (-125, 131): a false "getting nowhere".** It was driving well: 11 m/s, 41 m → 26 m to its goal
(-150, 140) over the 100 ticks before. The progress check (brain.ts, `routeLeft = pathLength(this.path)`) measures the
whole stored route from its first point, (-60, 94), not from where the tank is: about 101 m, against 109 when the 12 s
window began. That is under the 10 m it must gain, so the check calls it stuck. The stored route never changed in those
12 s because every 2 s refresh came back "doesn't fit" (SETTLE fits false at ticks 3979, 4099 and 4217): the route into
the vehicle park doesn't fit to its end, so the driver keeps the route it has, as designed. S04 spreads that check over
ticks; before S04 the same refresh kept the old route the same way (3930f828b's code: `else if (fits || this.path.length
< 2)`), and the progress check is the same line. So the false give-up needs only a drive of 12 s or more on a kept route.

**2. Drivers 3 (tick 5705) and 16 (tick 9752), at (-130, 125.4): driving into a wall along a road.** Both follow the drawn
road `nw_spur` (width 10, (-105, 81) → (-128, 112) → (-150, 132)): `followGuide` aims at (-129, 109) on it, straight
south. The way there runs into the north-west HQ set piece's wall at z ≈ 124 (x -132 to -120; blocked from 0.15 m to
3 m up; sp_nw_hq_5 and sp_nw_hq_6 beside it). The tank pushes at full throttle (3.8 m/s on its tracks, 0.1 m moved in
1 s), backs out once, pushes again, and gives up. The navmesh route it holds goes round to the west ((-132, 125) →
(-133, 124) → (-162, 73)), but the road's aim point wins (`aimPt = guided?.aim ?? path`). followGuide doesn't check that
the line to its aim point is clear for the vehicle.

**Whose:** both are vehicle driving in lane B's code (bots/brain.ts drive section, bots/guides.ts), older than S04 and
unchanged by it. Nothing goes to lane A. A fix would start with a failing test per cause (a tank on a long kept route
that is closing on its goal must not read as stuck; a tank whose road aim point is behind a wall must not drive into
it), only on the lead's word.
