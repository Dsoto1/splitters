# LANE-B-NEXT-9 on its joined build (2026-12-23)

Lane B's lead, 20:50 to 21:09 UTC. `wip/lane-b-next-9` e56aa89af: main d776f57f8 with SEAT-DEPTH and SCENERY-SECOND-EYE (cce8d1741), PIECE-REFUSED
(6da46bc25), ROCK-REPEAT (02b05d4c1) and SUN-STRIP-ENDS (551c5d0e4). Headless Chromium 158, software rendering: no hardware numbers here.

- **The four parts share no file.** Whole local test (`pnpm prepush`): types, content check, 217 test files, 2,043 tests pass. The check on GitHub will
  run all 132 browser tests on 20 machines.
- **Big rocks with two players on one screen** (`scripts/seats.mjs`), beside player 2 and then beside player 1, the other one 124 and 167 m off: the same
  view either way, no repeating spots, no page error.

| Map, level | Nearest rock | Pictures |
|---|---|---|
| Coldwater Gulch, High and Medium | a shard of 4.8 m, 7 m away, two small rocks beside it | [coldwater.jpg](coldwater.jpg) |
| Canyon, High | a boulder of 3.4 m, 24 m away, two small ones near it | [canyon.jpg](canyon.jpg) |

- The pale plate under the gun at the player's feet in Canyon is the pad every waiting gun has (`pickupVisuals.ts`), not a fault of this round.
- **The trees outside the map with two players on one screen** (St. Jasper's, High, `scripts/seats.mjs`; [trees.jpg](trees.jpg)): one player stands at the
  western wall, the other 375 m away among the spruces in the east, then the other way round. Whoever stands among them sees full trees with their
  shade (14 full, 68 and 263 simpler, 544 flat ones in both orders); no page error.
- **Missing pieces** (a refused file, exit, a change of guns, city fronts, Medium and High) were played on 4ab9ae168, this round's first two parts
  joined: docs/verify/2026-12-23-piece-refused/.
- **The sun strips in real rooms** (the performance session, looked at by the lead at 21:26 UTC): docs/perf/2026-12-23-sun-dots/, Maple Court, Medium and
  High, noon and a low sun: no new dark line on a house wall, nothing lighter.
- **On lane A's small set-piece batch** (c2641a290) it joins without a conflict; the whole local test passed on that commit (22:14 UTC, 217 files, 2,043 tests); its check went out at 22:19 UTC (run 51451716402).
- **The ten browser tests nearest to it**, here on e56aa89af with GitHub's browser (141) and clock, one after another, 21:27 to 22:07 UTC: `visual`, `environment`, `scenery`, `canyon`,
  `splitposeshadow`, `splitsun`, `splitwater`, `splitlamps`, `warmvariants` and `sceneretention` all passed at the first try.
