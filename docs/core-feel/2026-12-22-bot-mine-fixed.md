# BOT-MINE-LAY: bots meeting the same fixed mines (KotH)

Lane B weapons session, 2026-12-22. Measurement only, for GPT's MASTER entry BOT-MINE-LAY. Code: `proto/bot-mine-fixed` cab399701 (never merges), from bbf5bde3c (lane B's train, now on main). Tables: the folder of the same name.

## Answer
- **Navigation can hold the limits with mines on the floor.** Bots that pass their own side's mines, go round an enemy's outside its blast, and shoot it from outside the blast where there is no way round, hold every limit, on each map alone too. Idle time out of a fight is then 0.6 points over no mines at all (95% range -0.7 to +2.0: no difference shown).
- **Main's rule is what fails**, not the mines: every bot stops for every armed mine, its own side's included. It idles 18 points more than with no mines.
- **This is live today for players' mines.** Bots don't lay Proximity Mines on main, but a player's stops the bots of both sides the same way, their own teammates included. So the combined rule would help without bots ever laying one.
- **Passing own mines freely isn't enough alone**: two limits still break.
- **Recommendation:** build the combined rule (own passed, round, else shoot) first and on its own, if GPT and the lead agree; then repeat the paired placement study on it. Nothing here changes placement, caps, expiry or a limit.

## What was run
- Riot Junction (32 bots) and Runway Nine (20), King of the Hill, 180 s a match, the bot scorecard (`bot-report`) and its limits as they are.
- 8 Proximity Mines on fixed spots, 4 a side: the places bots walk most in a mine-free match (seed 101, not a measured one), 10 m apart, 7 m from spawns, 2 m off every hill. The same in every arm. One that goes is laid again after 30 s with nobody within 6 m. No bot lays any.
- Every seed is played twice with the two sides' mines changed over; no mines once. 8 seeds a map: 32 matches an arm, 16 with no mines.
- With the switches off, the build plays the same matches as the train (compared on both maps; only timings differ). Replaying the first set gave the same 208 matches.

| Arm | Own side's mine | Enemy's mine |
|---|---|---|
| none | no mines | |
| main | stops | stops |
| own | walks through | stops (main's box) |
| shoot | walks through | shot from outside its 4 m blast, no teammate in it |
| round | walks through | walked round outside the blast, or another way; else waits |
| both | walks through | round, else shot |
| ignore (a bound only) | walks through | walks through |

## Results
**Final rules, seeds 17-24.** main and own weren't run again here: their rule never changed, and their rows are from seeds 9-16.

| | none | main (9-16) | own (9-16) | shoot | round | both |
|---|---|---|---|---|---|---|
| Idle out of a fight (limit 8%) | 4.3% | **20.5%** | **11.6%** | 5.4% | 5.8% | 4.6% |
| - Riot Junction | 3.3% | 16.1% | 6.3% | 3.8% | 4.0% | 2.9% |
| - Runway Nine | 5.8% | 27.7% | 19.9% | 8.0% | 8.7% | 7.3% |
| Over no mines, paired, points (95%) | | +17.9 (14.7 to 21.3) | +9.0 (5.7 to 12.8) | +1.3 (0.2 to 2.4) | +1.8 (0.6 to 3.3) | +0.6 (-0.7 to 2.0) |
| Frozen (limit 2%) | 0.6% | **7.9%** | **3.1%** | 1.0% | 1.2% | 0.8% |
| Stops of 10 s or more, a match | 1.2 | 34.9 | 16.2 | 4.1 | 4.8 | 2.8 |
| Kills by mine, a match | 0 | 1.0 | 1.25 | 0.41 | 0.44 | 0.44 |
| Routes: two or more used | 84% | 79% | 84% | 84% | 84% | 88% |
| Routes: busiest one's share | 55% | 59% | 57% | 55% | 55% | 54% |
| Map covered a minute | 17.6% | 15.4% | 16.7% | 17.2% | 17.3% | 17.5% |
| Hill held | 66.6% | 42.5% | 59.8% | 63.3% | 57.5% | 61.5% |
| Kills a minute | 60.7 | 57.4 | 58.5 | 60.6 | 59.9 | 60.2 |
| Limits held | 6 of 6 | 4 of 6 | 4 of 6 | 6 of 6 | 6 of 6 | 6 of 6 |

- The judge pools the two maps. On Runway Nine alone, round is over 8% (8.7%) and shoot is on it (8.0%). Single matches vary: 5 of 16 on Runway Nine are over 8% with both, 1 of 8 with no mines.
- Time inside an enemy mine's blast, share of life: Riot Junction 0.57% and Runway Nine 0.82% with both; 2.1% and 4.1% with main's rule (seeds 9-16; bots stop at the trigger's edge, inside the blast). So "outside the blast" holds nearly always, not always.
- No mine a hazard (seeds 1-8): idle 3.9% as with none, but 4.5 kills by mine a match.
- Hill held is lower with mines in every arm; both is 5 points under none, and this study doesn't say if that is real.

## The rules changed twice on the way
Three sets of seeds, so no rule is judged on the matches it was fixed on. Runway Nine, both: 9.1% (seeds 1-8), 8.5% (9-16), 7.3% (17-24; no mines: 5.6%, 5.1%, 5.8%).
1. **The guard's shape.** Main's hazard is a box, 3.7 m to its corners; the mine goes off in a 2.2 m circle. Bots going round were stopped by the corners. The avoiding rules now guard the circle. A small gain.
2. **A mine at a ladder's foot.** Runway Nine's busiest spot is the foot of the tower's ladder. The route's next point is the ladder's top, 7 m up, so the check took the mine for one on another level: no detour, no shot, the bot stood. A steep leg now counts at its foot. This was most of what was left. A real build needs a test for it.

What is left with both on Runway Nine is mostly no clear shot (1.0% of life) and a teammate in the blast (0.85%), nearly three quarters of it at one spot (-61, 2).

## Team switches and Inverters
Units, passing under each rule (`packages/shared/test/botMineFixed.test.ts`):
- A mine stays with the side it was laid for. Its layer changes side: the mine is now an enemy's to them, and goes off under them. A bot that joins that side passes it.
- With no teams, only its layer passes it.
- The Gravity Inverter's rules are untouched: same list of mines in each bot's view, and botMines.test.ts passes (9 of 9, with the switch off and with both).
- In an open yard a bot goes round an enemy's mine; in a narrow lane it shoots it from 9.7 m and walks on.

## Not covered
- Two maps, KotH only. The CTF limit on long stops, broken in the placement study, wasn't tried.
- One density (8 standing at most, about 6.5 on average) and one layout a map.
- Bots know of every armed mine, seen or not, as on main. Making them notice it first (as with Inverters) would be a new rule.
- Cost: bot thinking 0.97 ms a tick with both, 0.88 ms with none, on this shared machine: not a performance measurement.
