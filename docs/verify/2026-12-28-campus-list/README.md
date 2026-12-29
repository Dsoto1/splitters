# The owner's campus list: steps 107 to 116, and 118

The owner's map instructions of 28 December 2026, placed with MapMaker's steps on `wip/stj-walk-20261228`, one step file and one commit each. Steps 104 to 106 (road, parking, gate walls, gym path) are on [the entrance's page](../2026-12-28-entrance/README.md), step 117 (the brick walk) on [its own](../2026-12-28-brick-walk/README.md). All pictures: Low, noon; before on the left, now on the right, unless a line says otherwise.

| Step | What is there now |
|---|---|
| 107, planting | 19 trees and 33 low bushes: shade trees along the central lawns and beside Aldergrove, groups by the tennis court, the gym and the drive to the red chapel. Five maples of the avenue moved, so that every trunk stands 1 m or more off the asphalt. |
| 108, Brennock's roof stair | The west stair goes on from the top floor to the roof, into a low open well behind the battlements. No room stands on the roof. |
| 109, fountain corner | On the north-west corner of the avenue and the cobbled path, across from Brennock: a half-height wall round the bend, a small round fountain, three stone tiers to sit on, and a brick walk between them. Wall, fountain and tiers are one piece. |
| 110 | Three trees of step 107 that stood beside DeVarne stand beside Aldergrove, where they were meant to. |
| 111, five hills | King of the Hill has five more: the gym, the refectory's aisle, Lantern Hall, DeVarne's roof, the chapel. The three old ones stay first. |
| 112, Tide's flag | On the floor of Marchbank gym, in the middle of the painted circle. |
| 113, Brennock's corner tower | Brought down to a corner of the battlements, in the hall's own stone. |
| 114, gate walls | Their turned ends join the walls: the 2.2 m gaps trapped a bot in the buggy. |
| 115, offices | 25 desks and their office chairs are one piece each, the Officer's Desk with its Chair, in three looks: 24 props fewer. |
| 116, upper landings | The five bare landings 8 m up: a cadet room and a sofa nook in Harlan Pryce's west and Wexcombe's east, a lounge in Pryce's east, a sand table with a wall map and a bookcase in Brennock's east, an honours board over a bench in Brennock's west. |
| 118, Brennock again | The corner tower has narrow slits again, two on each outer face, in a pale surround. The open landing at the head of the roof stair is paved with dark flagstone. |

## 107 and 110: planting

![planting, before and after](planting.jpg)

## 108 and 113: Brennock's roof

![the roof stair, before and after](roof-stair.jpg)
![the corner tower as it was and as it is](brennock-tower.jpg)

- **The stair's well is open to the sky**, so rain and daylight fall on the last flight and the landing below it. The test that looks for holes in roofs has it on its list of places open on purpose.
- **The tower:** dark and a head higher than the hall, it stood out as a block of its own; in the hall's stone and at its height the corner reads as one building. What went with it: the lookout on top and its ladder. One looks out from the roof beside it now, which the new stair reaches.
![step 118: slits and paving](slits-and-landing.jpg)

- **Step 118** (lane A's lead) changed the two set pieces, not the map: no prop, and one block fewer. The slits are dark stone, not openings; the tower is hollow and closed behind them.

## 109: the fountain corner

![the fountain corner](fountain-corner.jpg)

(First row: before and after. The rest: as it is now.)

## 111 and 112: hills and flag

![Tide's flag in the gym](flag-in-the-gym.jpg)

- The hills measure 5 m like the old ones: (128, 14) in the gym, (40, -83) in the refectory, (-45, -52) in Lantern Hall, (44, -60) on DeVarne's roof, (-3, 56) in the chapel. No start, no scoring and no time changed.
- The gym's hill and the flag stand 2 m apart. They never show in the same match.
- From flag to flag it is 257 m on foot.

## 115: the offices

![three offices, before and after](desks.jpg)

The office chair as a kind is gone from the map; the new piece took its place. The visitor's chair before the desk behind the chapel is a leather armchair now. No desk, chair or lamp reaches into a neighbour or a wall.

## 116: the landings

![the landings](landings.jpg)

(Row 1: Harlan Pryce west before, now, its room, its nook. Row 2: Pryce east before and now, Brennock east before and now. Row 3: Brennock west before and now, Wexcombe east before and now. Row 4: Wexcombe's room and nook.)

- The way from the stair to the corridor is as wide as before on all five; only the blind end past the corridor is used. Brennock's west landing is the foot of the new roof stair, so there only the short wall beside the stair is.
- Each cadet room stands open and has the landing's middle window. Its landing's lamp would have hung beside the new wall, so each part has a lamp of its own.

## Checked, step 116 against the map before step 104

| | Before 104 | After 114 | After 116 | Limit |
|---|---|---|---|---|
| Props | 1,491 | 1,498 | 1,492 | 1,500 |
| Kinds of prop | 120 | 120 | 120 | 120 |
| Solid blocks | 2,983 | 2,978 | 2,986 | 3,000 |
| Lights | 225 | 225 | 227 | 256 |
| Paths | 61 | 64 | 64 | 64 |
| Map check, notes | 2 | the same 2 | the same 2 | |
| Starts free, three body sizes | 41 of 41 | 41 of 41 | 41 of 41 | |
| Places one can get into and not out of | 0 | 0 | 0 | |

Bots reach every flag, hill, pickup and vehicle from every start (2,093 ways with the new hills). Of 18 long drives 17 arrive; before step 104 it was 15. The one that fails, the hauler at the old gate arch, failed before too.

**Draws from the 41 starts, twelve ways round each** (High counted twice, Low once; before step 104 against after step 114):

| | Draws, mean | Dearest view | Triangles, mean |
|---|---|---|---|
| High | 356 → 361 (+1.4 %) | 667 → 660 | 1.61 → 1.64 million (+1.9 %) |
| Low | 182 → 181 (-0.4 %) | 340 → 336 | 0.93 → 0.93 million (+0.1 %) |

The count after step 117 is on the walk's page.

## Changed in tests

- `mountedRefresh.test.ts`: the bot in the buggy must get more than 35 m away in the test's time, not 40: it goes round the end of the gate's wall and gets 39 m.
- The list of roofs open on purpose has Brennock's stair well.
- `setPiecesAcademy.test.ts`: the climb up the corner tower is tried with the lookout only; as a corner of the battlements it has no ladder.

## Not tried

A match, a phone, and High pictures of the indoor steps. The entrance and the walk are pictured on High on their own pages.
