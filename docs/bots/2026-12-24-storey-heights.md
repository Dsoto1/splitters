# Each storey at its own height (STOREY-HEIGHTS)

Lane B's lead, 24 December 2026. Branch `wip/fix-storey-heights`, from main 6a523e4c2. Software measurements on one machine; no map is edited.

## What was wrong

Bots that get stuck do so at the same dozen places in every match (JAM-SPOTS, docs/QUEUE.md). Six of those places are stair
towers: Saltmarsh Harbor's lighthouse (-21, 40), Market Town's outside stairs (-21, 23), (-21, -33) and (11, 23), Vinefall
Sanctum's watch towers (-45, 40) and (45, -39). A bot up there hopped against the wall until it gave up, and began again.

The stairs in these tiles turn back above their own foot: Lighthouse, Outside Stair, Watchtower, Bell Tower, Watch Tower. Recast
builds the bots' floor from regions, and such a climb is one region from foot to head, lying over itself. When it works out the
heights inside a floor polygon it takes, in every column, the first floor of that region it meets: the lowest. So the polygons of
the upper flights had their corners at the right height and the lowest flight's height along their walls, up to 7.4 m off (Market Town).

Two things went wrong with that:

- A jump off the first flight was tied to the third, because that one seemed to lie there.
- A bot on the third flight was then sent down through the stair to a jump it could never reach.

## The repair

`packages/shared/src/nav/storeyHeights.ts`, called once in `nav/solo.ts` right after Recast's detail mesh: every inner point is held
against the surface of its polygon's own corners. Where it is more than a metre off, it gets the height of another floor of the same
region in the cells round it, if that lies nearer by more than a metre. Nothing else is touched.

## What changes on the maps

87 maps with the counting script beside this page (`storeys.ts`; three private maps left out):

| | Before | With the repair |
|---|---|---|
| Jumps, ladders and pads tied to a floor on another storey | 18 of 8,299 (Qasr Medina 8, Market Town 5, Saltmarsh Harbor 3, Vinefall Sanctum 2) | **0 of 8,296** |
| Floors more than 1.5 m off their own corners | 647 | 556 (what is left are bumps of the ground on slopes) |
| Time to build all of them | 104.6 s | 102.2 s |

**79 of the 87 floors are the same to the last byte.** The eight that change: Citadel, Ironworks, Market Town, Qasr Medina, Saltmarsh
Harbor, St. Jasper's, Vinefall Sanctum and the coverage map.

## What it does in matches

The three maps with the towers where bots jammed, 36 matches a side (seeds 1 to 4, 180 s each), the same seeds with and without the repair:

| Mode | Map | Matches | Stuck moments a bot-minute | The worst bot | Idle out of a fight, s a bot-minute | Kills |
|---|---|---|---|---|---|---|
| Team Deathmatch | Market Town | 4 | 2.84 → **0.86** | 91 → **11** | 5.5 → 4.1 | 435 → 483 |
| Team Deathmatch | Saltmarsh Harbor | 4 | 1.95 → **1.90** | 40 → **44** | 3.6 → 3.7 | 322 → 357 |
| Team Deathmatch | Vinefall Sanctum | 4 | 2.56 → **1.30** | 59 → **14** | 5.4 → 4.8 | 348 → 322 |
| Capture the Flag | Market Town | 4 | 1.42 → **1.38** | 22 → **11** | 2.1 → 2.4 | 584 → 592 |
| Capture the Flag | Saltmarsh Harbor | 4 | 6.36 → **1.96** | 113 → **23** | 4.9 → 2.3 | 390 → 500 |
| Capture the Flag | Vinefall Sanctum | 4 | 1.93 → **1.46** | 72 → **14** | 3.0 → 3.1 | 384 → 414 |
| King of the Hill | Market Town | 4 | 1.24 → **1.35** | 19 → **19** | 0.7 → 0.7 | 1040 → 1052 |
| King of the Hill | Saltmarsh Harbor | 4 | 4.48 → **4.11** | 44 → **29** | 0.6 → 0.5 | 563 → 602 |
| King of the Hill | Vinefall Sanctum | 4 | 3.64 → **3.54** | 51 → **31** | 1.3 → 0.9 | 564 → 593 |

Together: 7,003 stuck moments before, 4,667 with the repair (2.95 and 1.98 a bot-minute), 4,630 kills and 4,915, and 5.1 % of the time idle
out of a fight against 4.2 %. The reports name the twelve worst places of each match: at the six towers they count 2,344 stuck moments
before and **19** with the repair.

King of the Hill changes little, because its hills lead few bots up those towers (100 of the 2,344, none with the repair); on Market Town it
reads a little higher (1.24 and 1.35), less than one seed differs from the next. What is left there are other fixed places (JAM-SPOTS).

## Tests

`packages/shared/test/storeyHeights.test.ts`: the five tiles in all four turns; every inner height within 0.6 m of its polygon's corners.
All five fail without the repair (up to 7.4 m). The 19 test files that name the navigation pass (269 tests), the winding stairs,
ladders and jump pads among them.

**Not run yet:** the 368 matches with the 20 limits; they come with the next gameplay round, which this rides in.
