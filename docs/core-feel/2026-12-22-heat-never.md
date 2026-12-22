# HEAT-NEVER: the guns that should overheat (2026-12-22, lane B weapons session)

Measurement only: no number and no text changed. The owner decides. Study, rows and tables: `proto/heat-never` 42cfc77d8
(from main ec1602666; never merges), docs/core-feel/2026-12-22-heat-never/. Lane A's finding and proposal: QUEUE on wip/notes-lead, HEAT-NEVER.

## Short answer
- **Lane A is right: held for 60 s, the Mounted MG, the Speeder Blasters and the Tank Cannon never overheat on main.** One exception: with the Rapid Fire power they do.
- **Lane A's numbers would take about 18% of the shots from someone who never lets go.** In a mounted fight that was about 10% of the damage and kills.
- **Bots would play exactly as now.** So the change is only for players, and only for those who hold on for 8 s (MG) or 6 s (Speeder).
- **The Stormvolt's note is wrong:** it says about five bursts, and it takes 33.

## Held for a minute
| Gun | Today: hottest | Today: overheats | Proposed: overheats after | Then cools for | Shots a minute, today → proposed |
|---|---|---|---|---|---|
| Mounted MG (turret and jeep the same) | 2% | never | 8.07 s, 122 shots | 2.08 s | 900 → 732 (−19%) |
| Speeder Blasters (Speeder and Skyfighter the same) | 5% | never | 6.07 s, 53 shots (lane A says 6.5 s) | 1.67 s | 515 → 421 (−18%) |
| Tank Cannon (shells topped up for the test) | 25% | never | not part of the proposal | | 45 |
| Freeze Ray | 2% | never | not part of the proposal | | 1,200 |

**With Rapid Fire**, on main: the MG overheats after 2.33 s, the Speeder after 3.2 s, the Tank Cannon after 5.33 s, the Freeze Ray after 4.1 s. The power raises the rate of fire, not the cooling.
**The proposal would nearly cancel Rapid Fire on these guns:** the MG would overheat after 1.37 s and fire 746 shots a minute against 732 without the power (today 994 against 900); the Speeder after 1.33 s, 420 against 421. If the owner wants the guns paced, this needs settling with it.

## A mounted fight
One gunner on a turret MG who never lets go, six bots coming back again and again, 60 s, 16 seeds each way. The gunner can't die here and always aims at the nearest one, so these are upper bounds, not what a player gets.

| | Today | Proposed | Difference (95%) |
|---|---|---|---|
| Damage a minute | 4,480 | 4,009 | −471 [−764, −147] |
| Kills a minute | 42.2 | 37.9 | −4.2 [−7.1, −1.2] |
| Overheats a minute | 0 | 5.7 | |

The Speeder's fight was not run; its loss of shots is the same size.

## Real play
Five vehicle maps (Iron Maw, Iron Tide, Coldwater Gulch, Norman Shores, Frost Basin), bots only, Team Deathmatch, 6 seeds each way: **in all 30 matches every count we took (kills, and these guns' shots, damage, kills and time manned) is the same under both sets of numbers.** No gun came near its limit: the hottest would have been 8%.
- Bots seldom fire these guns: 116 MG shots and 147 Speeder shots in the 30 matches, 3 kills of 1,072. Their longest spell of fire was 4.1 s, with gaps.
- So these matches say nothing about how often a **player** would overheat; there is no record of players' trigger times to measure.

## The Stormvolt's text
Its design note says "about five bursts from cold". Clicking as fast as it fires, it overheats after **33 bursts (99 bolts), 11.87 s**. Held, it fires one burst a pull, so it never gets there. With Rapid Fire: 26 bolts, 1.53 s. The note is for us; the text players read ("Fires lightning bolts in threes…") says nothing about heat.

## For the owner
1. **Leave the guns, correct the notes** (weapons session's recommendation): nobody has said these guns are too strong, bots can't tell the difference, and the one text players see that promises it is the turret's ("overheats instead of reloading").
2. **Lane A's pacing** (8 s MG, 6 s Speeder): the texts become true and a turret can't hold a street without a break. Costs a steady gunner about a tenth of the kills, and Rapid Fire on those guns unless that is changed too.
3. **The Stormvolt:** correct its note to 33 bursts, or make it hotter. Five bursts would be under 2 s of fire, a large cut; not recommended without a balance pass.
