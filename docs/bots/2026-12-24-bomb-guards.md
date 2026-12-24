# Bomb and Hostage: guards at every site (24 December 2026)

Branch `wip/fix-bomb-guards`, from main 9f8429ea4.

## What was wrong
- Defenders took a site by slot number (`slot % sites`). The sides take turns at slots, so one side has every even slot
  and the other every odd one: all of a side's bots stood at the same site. Of 44 plants on ten maps, 41 were made with
  no living defender posted at that site, the other 3 with all of them there.
- Bots broke off nearly every plant and defuse by walking on: 0.6 m of movement cancels it.
- In Hostage Rescue the same rule left two of four hostages without a guard.

## What changed
- `sim/modes/guardPosts.ts`: a guarding bot takes the site (or hostage) with the fewest guards and keeps it for the
  round, whoever falls. A bot that joins later takes the emptiest place.
- `BombMode.botInput`: the carrier at a site, and one defender in reach of the planted bomb, stand still and crouch until
  it is done, still shooting. A person's press still takes the defuse from a bot.
- While somebody defuses, the other defenders cover within 6 m.
- No timer, fuse or radius of a site changed.

## Bomb: 13 maps, three whole matches each, bots dealt per side
| | main | branch | branch, defenders run to the bomb |
|---|---|---|---|
| rounds | 429 | 409 | 420 |
| attackers' wins | 48 % | **47 %** | 34 % |
| by half (won / played) | 117/234, 89/195 | 115/241, 77/168 | 86/245, 56/175 |
| plants | 144 | 192 | 195 |
| blasts | 121 | 140 | 73 |
| defuses | 5 | 24 | 69 |
| defuse tries broken off | 72 | 17 | 33 |
| plant tries broken off | 1927 | 28 | 25 |
| mean length of a round | 93 s | 96 s | 95 s |

Drawing the matches again (400 times), 95 % of the attackers' shares fall in 42–54 % on main, 39–55 % on the branch and
27–41 % with the run. The bar set beforehand was 40–60 %: the branch is kept, **the run is left out**.

Attackers' wins per map (30-odd rounds each, so only large steps mean anything):

| map | main | branch | with the run |
|---|---|---|---|
| Crossroads | 42 | 25 | 33 |
| Diamond Park | 58 | 61 | 45 |
| Fernwood Moon | 19 | 10 | 6 |
| Glacier Line | 17 | 20 | 11 |
| Iron Maw | 49 | 46 | 41 |
| Iron Tide | 63 | 73 | 53 |
| Ironhold Prison | 61 | 62 | 42 |
| Obsidian Orb | 24 | 30 | 18 |
| Riot Junction | 58 | 53 | 30 |
| Runway Nine | 72 | 84 | 72 |
| Sandgate | 52 | 56 | 31 |
| Serene City | 55 | 74 | 47 |
| Shingle Point | 53 | **5** | 9 |

## Shingle Point
Six more matches a side: over nine, the attackers win 55 of 94 rounds on main (59 %) and **6 of 65** on the branch (9 %).
It is the sharing: the trial with sharing alone shows it too. On main (32 rounds, seeds 1–3), by the site attacked:

| | all guards there | none there |
|---|---|---|
| A | 6 of 7 | 7 of 9 |
| B | 0 of 9 | 4 of 7 |

So B can't be taken when it is guarded, and main hid that by leaving it empty half the time. A is different: main's
attackers take it even from all the guards. With the guards shared they lost all nine rounds at A, 7.8 attackers down a
round against 5.3. In every case they fall on the open ground on top of the seawall (z 0 to 70), before and between the
sites, and mostly to a bot standing at neither. That both groups of guards reach that ground is the likely reason; it
was not tested on its own.

## Hostage Rescue: 7 maps, three whole matches each
| | main | branch |
|---|---|---|
| rounds | 228 | 235 |
| rescuers' wins | 46 % | 48 % |
| by half (won / played) | 63/126, 43/102 | 62/126, 51/109 |
| hostages led off / rescued | 305 / 134 | 338 / 138 |
| mean length of a round | 91 s | 92 s |

Rescuers' wins, main to branch: Crossroads 74 to 69 %, Dockside Depot 31 to 31, Glasswork Office 37 to 21, Iron Tide
16 to 24, Ironhold Prison 14 to 23, Runway Nine 79 to 85. Serene City has one hostage and plays the same, match for
match.

## The scorecard's own matches
Its 22 Bomb and 10 Hostage matches (seeds 1 and 2, 180 s) on 100c55735, put in place of main's among the 368: **all 20
limits hold.**

| | main | branch | limit |
|---|---|---|---|
| Bomb, idle out of a fight | 11.8 % | 11.6 % | 14 % |
| Bomb, plants a match | 0.7 | 0.6 | at least 0.2 |
| Hostage, idle out of a fight | 12.2 % | 15.3 % | 16 % |

**Hostage comes near its limit:** match by match +2.9 ± 2.3 points, nearly all of it guards standing at their posts (4.9 to
7.2 % of the time). Judged alone, the 32 matches are over one limit, "frozen" 2.02 % against 2.00 % (main's own 32: 1.7 %); that limit
is set for all 368 matches together, where it stands at 1.2 % on both sides.

## Guards at their posts, or bots that are stuck
The scorecard's rows keep each bot's idle seconds by reason, so its JSON is enough: `idlewhy.mts` beside this page, called
`node --experimental-transform-types idlewhy.mts <rows.json>[+<more>…] [<the other side's>]`. The ten Hostage matches, share of
the time alive:

| | main | branch |
|---|---|---|
| idle out of a fight | 12.24 % | 15.29 % |
| keeping watch at a post (`station`) | 4.86 % | 7.15 % |
| at a lookout (`post`) | 2.27 % | 2.33 % |
| stuck, all kinds | 3.66 % | 4.15 % |
| "frozen" | 1.87 % | 2.68 % |

"Frozen" is not a reason: it is any idle second out of a fight in which the view hardly turned, so a guard looking one way
counts as well.

## Run it again
From the repository's root, with the worktree's full path:
`node --experimental-transform-types docs/bots/2026-12-24-bomb-guards/bombcount.ts <worktree> all 1,2,3` (`ARM=P` adds
the run), `hostcount.ts <worktree> <map> <seed>`, `bombside.ts <worktree> <map> <seed>` (who guarded the attacked site).
