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
- **Not looked at here:** the trees outside the map beside the second player: neither map has any; the pictures for that are in
  docs/perf/2026-12-23-seat-shadows/ (St. Jasper's, on the part's own branch), and nothing joined since touches that code.
- **Missing pieces** (a refused file, exit, a change of guns, city fronts, Medium and High) were played on 4ab9ae168, this round's first two parts
  joined: docs/verify/2026-12-23-piece-refused/.
- **Still to come:** the sun strips in a real room (the performance session).
