# A walk through the nine front buildings

25 December 2026, Architecture session, for lane B's lead. I walked the stage that lands first (`962feb370edd`) as a player, inside and out: the old parish church with its
belfry, the farmhouse, the brick house, the cottage, the gable house, the long house, the rectory, the health centre and the student hall. I built none of them. **Nothing here is
on the map.**

**I found nothing that should stop them from landing.** Nobody is caught or shut in, every doorway and both stairs let every size through, no door stays shut, and I saw no hole
to look through.

- **Six small faults go away for nothing:** one list, `steps-front-mends.json`, 37 steps.
- **Four more are worth taking:** leaves for seven back doors, a head for the garage (1 block), clean paint on the houses' doors on High (one word in the piece), proper windows in the
  hall's tower (free, but a new look).
- **Thirteen short walks** to doors that have none are written as a list and wait for lane A's step that draws a path.

**Decided by the lead, 25 December, 12:20 and 13:21 UTC:** the free list, the garage's head and the clean paint go on the map in a small landing
of their own, `walk`. The campus session has built it (steps 1 to 39 of its `draft-front-walk.json`, SEED=159, with a sash window at the garage's
back). The walks follow once PATH-STEP is on main; on that train's own commit (2160f24416) all 13 apply without a refusal (14:07 UTC). The back
doors' leaves not as props, all lists together would pass the limit of 1,500: [as boards they come](#an-open-leaf-without-a-prop) (15:25 UTC). The
tower's windows are still open.

## What I did

| | Result |
|---|---|
| Looked at, on Low | 366 pictures from the rooms and the ways in, 85 from round the houses, near and far |
| Looked at, on High | 78 from the same rooms, and all 85 from outside |
| Walked | 980 ways between 292 places ([on file](places-front.json)): each of the 37 doorways from either side, every floor, both stairs. **980 of 980 arrive** as the largest body (2.12 m), the middle and the smallest, and crouched as the largest and the middle |
| Room overhead | 2.60 m at the least, at the gable house's back door |
| Bodies running about at random for 20 seconds | 3,888, that is 144 in each building and size: nobody shut in, nobody caught |
| By numbers | No furniture stands in a wall, in another piece, in a doorway or off the floor. Nothing hides more than a seventh of a window; before one low slot in the hall's tower stand stacked chairs, whose backs just reach its sill |

The pictures come from this container's software renderer. The walks run inside a real match, where doors open; the walkers are bots.

## Gone for nothing

**[Before and after, Low and High](98-front-mends.jpg)**. No block, prop, light or kind more or less.

| Place | What a player notices | What the list does |
|---|---|---|
| **The porches of all six houses** | The white posts and beams look like hammered metal from close by, and grey from the street: they wear a wall's rough render | The smooth white paint of the houses' own window frames, on 29 blocks |
| **The health centre,** on two gables | The same render behind the green crosses | The same paint, on 2 blocks |
| **The long house's garage** | Its east window is an empty hole in the wall | A sash with panes, like all the others |
| **The student hall,** by the corner room | A dark slot along the ceiling, 3.4 m long: the ceiling board stops short of the wall | The board 38 cm wider |
| **The farmhouse,** by the hearth | Two bookcases part the room, and both turn their plain backs to the armchairs | One of them turned round. Now each side sees one with books and one plain back |
| **The rectory's kitchen** | The stove stands in the corner, its door 28 cm before the sink's side | Stove and cupboard change places |

It makes no new piece, so it goes under any seed and can simply be appended to the 52 steps of `mends` (`dd44a47de`). It changes the same 36 things on every ground:

| Ground | Its number with the list | Blocks, props, kinds, lights, estimate |
|---|---|---|
| The first buildings, `962feb370edd` | `3d6dbfd1a422` | 2,765 · 1,415 · 120 · 210 · 131 |
| Harlan Pryce, `9b5f34d45962` | `bb2b15b8c292` | 2,782 · 1,444 · 120 · 221 · 131 |
| Harlan Pryce, the 52 steps of `mends` and these 37 in one file, SEED=157 | `134c7dcd1950` | the same |
| The gym, `109cb06a6b35` | `828306191a6d` | 2,820 · 1,444 · 120 · 223 · 131 |
| Harlan Pryce and my seven outdoor lists, `773efbf1f535` | `edff410873d2` | 2,869 · 1,446 · 120 · 223 · 133 |

All counts are as before. The team's check passes on the first and the third of these grounds (there with the 46 steps `mends` had until noon; the six since then move lamps in the
chapel): 980 of 980 walks in each size, none of the bots' 1,888 ways a centimetre longer or
shorter, no trap, the map check with the same four remarks as without the list.

## What has a price, worst first

**[As it is and as it could be](99-front-costs.jpg)**

| | Place | What a player notices | What would mend it | Price |
|---|---|---|---|---|
| 1 | **Seven back doors:** one at each house, two at the long one | A dark frame with nothing in it; one looks right through the house | The open leaf that stands at the same house's front door, in the same colour: `steps-front-back-doors.json`, SEED=212. This is place 10 of [the second walk](WALK-2.md), and it no longer has to wait for a narrower door | 7 props: 1,451 of 1,500 after Harlan Pryce, 1,453 with my outdoor lists. [Or 7 solid blocks](#an-open-leaf-without-a-prop) |
| 2 | **The houses' painted doors,** on High only | They look like scratched velvet: old, flaking paint lies over the colour. On Low they are clean | The kit's own gloss paint: `patches/painted-door.patch` | No block, no prop; eight small model files. One such door is on today's map already, at the small gable annex near (−20, −15), and one on the test map: it would change there too |
| 3 | **Twelve doors without a walk:** at all six houses, the church by its belfry, the health centre's north door, four of the hall's five | One crosses the lawn to the front door of every house, and four metres of grass between the belfry and the church | Thirteen short walks, brick at the houses, the campus' cobbles at the rest: `steps-front-walks.json`, SEED=214 ([more](#the-thirteen-walks)) | Nothing: no block, no prop, the estimate stays. But the step that draws a path is only on lane A's `wip/path-junctions` (PATH-STEP): the list waits until that is on main |
| 4 | **The long house's garage** | The way in is 5 m wide and goes right up to the ceiling, as if the wall were missing | One white board across the top: `steps-front-garage-head.json`, SEED=213 | 1 block |
| 5 | **The hall's tower** | Its ground floor has two low slots, 3 m wide and 35 cm high, that read as letterboxes | Sash windows under the two on the floor above: `steps-front-tower.json`, SEED=201, my list of the 24th, which still fits | Nothing. It changes how the tower looks, so it is a choice and not a mend |

**I would take 1, 2, 4 and 5 with `mends`,** and 3 as soon as lane A's branch is on main.

**Checked:** 1, 4 and 5 on Harlan Pryce's stage with `mends`: the team's check passes, 980 of 980 walks in each size, one of the bots' 1,888 ways half a metre
longer and the rest as they were (`455436b10a35`: 2,783 blocks, 1,451 props). 1 and 4 also crouched, and 3,024 bodies at random in the
seven buildings they touch: nobody shut in, nobody caught. All proposals together, on top of my seven outdoor lists: 2,870 blocks, 1,453 props, 120 kinds, 223 lights, estimate 133.

## An open leaf without a prop

**Decided by the lead, 25 December, 15:25 UTC: yes.** `steps-front-back-doors-board.json`, 7 steps, SEED=226, goes with the map landing after the next one. Not on the map yet.

![Today, with the leaf as a prop, and as a panelled board](107-back-doors-board.jpg)

Each leaf is one solid block, a panelled board in dark wood, close to the colour of the door frames. It stands to the centimetre where the painted leaf collides,
and it is wood of the same 7 cm, so a body and a shot meet the same thing. (The painted leaf's scratches go with `patches/painted-door.patch`.)

- **Price: 7 blocks,** 2,789 of 3,000 after Harlan Pryce, and no prop, light or kind; the estimate stays at 131. With everything all four sessions have ready it would be 2,932 blocks
  and still 1,499 props (2,925 and 1,499 by the campus session's count of 14:12 UTC).
- **The garage's leaf hangs on the other side,** away from the car. On the first side it left the bots too little floor between door and car: 4 of the 980 walks fell away.
- **Checked** on Harlan Pryce's stage with my mends (`73e44cff0803`): the team's check passes, 980 of 980 walks in each size, crouched too; one of the bots' 1,888 ways is 60 cm longer,
  the rest as they were. On top of the campus session's `walk` it goes on without a refusal, and all 980 walks arrive there as well.
- **Flaws:** no handle and no hinges. The panels are only in the picture on the wood, and their cross rail sits at another height in each house. The same houses' front doors are blue or
  red, the back doors brown.

I tried four coats: plain blue or red paint looks like a sheet of plastic, and the same colours on dark wood or on oak planks turn very dark, blue almost black. The bare dark wood is the best.

## The thirteen walks

The list is written with lane A's new step and tried on lane A's branch (`35b377278`), on the first buildings' stage, on Harlan Pryce's and on the ground with my seven outdoor lists. It
fits all three: no walk crosses a bed, a tree, a prop or another drive, and at the houses the walks pass through the gaps in the hedges of my `planting`.

- **Joined:** eleven of the thirteen run into the street, drive or walk they lead to, with rounded corners, and the twelfth starts from the campus' cobbled walk. The two that serve the
  belfry end at its floor, on purpose.
- **The hall** gets four: two from its north doors to the walk along the road, one from the south door round the corner to the drive, and a short one that joins it from the door in the
  inner corner. The small side door in the west stays on the lawn.
- **Walked** from inside each door along the new walk and back, every 5 m: 328 of 328 on either ground, in each of the three sizes. All counts stay as they are.
- **On the joined paths** nothing hangs or sinks because of them, with everything else on the map as well (the campus session, 14:12 UTC).
- **Their flaw:** the bricks are as large as on every brick path today (about 60 cm long); lane A has that (PATH-BRICKS).

## Others have it already

- **Twenty old lamp posts and two old cannons** still stand on this stage. Lane A replaces them throughout the game.
- **A lone fence panel** by the rectory (`prop_2856`), and tiny white points under the boards of the church's gable: both go with the campus session's churchyard draft.
- **The rails round both stairwells** are two boards with 20 cm of air between them. MapMaker ends every rail 10 cm before its bay, also where two stand in one line (`wellRails` in
  `editor/building.ts`). A small thing for whoever has the building tool; it concerns every map.

## Small things I would leave

- The rooms show the houses' outside walls: raw brick, boards, rough stone. That is the look the owner knows from the pictures.
- Under the church's round windows the red boards' upper edges catch the sun, like a bright red sill.
- In the hall two walls miss each other by 25 cm beside the corner room's doorway and leave a shallow niche without a skirting board.
- The hall's corner room measures 3.2 by 3 m and has the same large lamp as the dining room.
- The brick house's stair passes behind a window, and so does the gable house's. The brick house's has no railing at the bottom.
- On the walls of rough stone the same brown stone comes round every two metres. From close by the round arches show that their stones are straight.
- Behind the health centre, 8 m beyond the edge of the map, stands a ruined wall whose inside is black. It belongs to the wood round the map.

## The bed round the cairn

Not one of the nine buildings, but asked in the same message: whose are the plain coloured boxes in it? **They belong to the piece itself** (`kit.monument.island_bed`): 36 clumps
drawn as boxes, which come with the bed. None of my lists makes them; my 44 real flowers stand between them, east and west of the cairn.

**[With them and planted](100-cairn-bed.jpg)**, once the owner has said yes to the third set. Two parts, after the landing `beds`:

- `patches/island-bed.patch`: a third look for the piece, `planted`, the same stones, kerb and mulch without the boxes. The two older looks stay as they were.
- `steps-cairn-bed.json`, 68 steps, SEED=219: the bed takes that look, and 64 more red and white flowers and three clumps of grass fill the soil between my 44. No prop, block,
  light or kind more: plants of the surroundings don't count. The estimate stays at 133.

## The two patches

Both are cut from today's main and hold only the sources. After applying, `node tools/content/kitprops.mjs` (half a minute) makes the model files, their lock and the table again:
eight files for the doors, one new one for the bed. With both in, all 134 tests of the kit's pieces pass.

## What isn't proven

- Nobody has played it. The walkers are bots; opening a door by hand, shooting through the windows and two players in one doorway I haven't tried.
- Frames a second: this container draws in software. By the counts nothing changes with the free list.
- The two patches are tried on today's main with the tests of the pieces, not with all tests of the game.
