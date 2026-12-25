# A walk through the nine front buildings

25 December 2026, Architecture session, for lane B's lead. I walked the stage that lands first (`962feb370edd`) as a player, inside and out: the old parish church with its
belfry, the farmhouse, the brick house, the cottage, the gable house, the long house, the rectory, the health centre and the student hall. I built none of them. **Nothing here is
on the map.**

**I found nothing that should stop them from landing.** Nobody is caught or shut in, every doorway and both stairs let every size through, no door stays shut, and I saw no hole
to look through.

- **Six small faults go away for nothing:** one list, `steps-front-mends.json`, 37 steps, SEED=211, for the campus session's `mends`.
- **Three are worth their price:** leaves for seven back doors (7 props), a head for the garage (1 block), clean paint on the houses' doors on High (one word in the piece).
- **The rest** waits for somebody else's work, or is a matter of taste.

## What I did

| | Result |
|---|---|
| Looked at, on Low | 366 pictures from the rooms and the ways in, 85 from round the houses, near and far |
| Looked at, on High | 78 from the same rooms, and all 85 from outside |
| Walked | 980 ways between 292 places ([on file](places-front.json)): each of the 37 doorways from either side, every floor, both stairs. **980 of 980 arrive** as the largest body (2.12 m), the middle and the smallest, and crouched as the largest and the middle |
| Room overhead | 2.60 m at the least, at the gable house's back door |
| Bodies running about at random for 20 seconds | 3,888, that is 144 in each building and size: nobody shut in, nobody caught |
| By numbers | No furniture stands in a wall, in another piece, in a doorway or off the floor. No window is covered but the low slit in the hall's tower |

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

The list changes the same 36 things on the stage of the first buildings, on Harlan Pryce's, on the gym's and with my seven outdoor lists on.

## What has a price, worst first

**[As it is and as it could be](99-front-costs.jpg)**

| | Place | What a player notices | What would mend it | Price |
|---|---|---|---|---|
| 1 | **Seven back doors:** one at each house, two at the long one | A dark frame with nothing in it; one looks right through the house | The open leaf that stands at the same house's front door, in the same colour: `steps-front-back-doors.json`, SEED=212. This is place 10 of [the second walk](WALK-2.md), and it no longer has to wait for a narrower door | 7 props: 1,451 of 1,500 after Harlan Pryce, 1,453 with my outdoor lists |
| 2 | **The houses' painted doors,** on High only | They look like scratched velvet: old, flaking paint lies over the colour. On Low they are clean | The kit's own gloss paint: `patches/painted-door.patch` | No block, no prop; eight small model files. No map of the game has this door yet |
| 3 | **Eleven doors without a walk:** at all six houses, the church by its belfry, the health centre's north door, three of the hall's five | One crosses the lawn to the front door of every house, and four metres of grass between the belfry and the church | Twelve short walks, brick at the houses, the campus' cobbles at the rest | Nothing: no block, no prop, the estimate stays. But no step can draw a path yet (PATH-STEP, lane A). [The points](#the-twelve-walks) are ready |
| 4 | **The long house's garage** | The way in is 5 m wide and goes right up to the ceiling, as if the wall were missing | One white board across the top: `steps-front-garage-head.json`, SEED=213 | 1 block |

**I would take 1, 2 and 4 with `mends`,** and 3 as soon as a step can draw a path.

## Others have it already

- **Twenty old lamp posts and two old cannons** still stand on this stage. Lane A replaces them throughout the game.
- **A lone fence panel** by the rectory (`prop_2856`): goes with the campus session's churchyard draft.
- **The rails round both stairwells** are two boards with 20 cm of air between them. MapMaker ends every rail 10 cm before its bay, also where two stand in one line (`wellRails` in
  `editor/building.ts`). A small thing for whoever has the building tool; it concerns every map.

## Small things I would leave

- The rooms show the houses' outside walls: raw brick, boards, rough stone. That is the look the owner knows from the pictures.
- Under the church's round windows the red boards' upper edges catch the sun, like a bright red sill.
- In the hall two walls miss each other by half a metre beside the corner room's doorway and leave a shallow niche without a skirting board.
- The hall's corner room measures 3.2 by 3 m and has the same large lamp as the dining room.
- The brick house's stair passes behind a window, and so does the gable house's.
- Behind the health centre, 8 m beyond the edge of the map, stands a ruined wall whose inside is black. It belongs to the wood round the map.

## The twelve walks

Where I drew them for the picture, as points (x, z). Houses 1.8 m wide, the others 2.4 m.

| Walk | Points |
|---|---|
| The farmhouse, to the drive | -137.9, 126 · -134, 126 · -130.6, 126 |
| The brick house, to the street | -26, 122.4 · -26, 108 · -26, 91.9 |
| The cottage, to the street | 58, 121.9 · 58, 106 · 58, 89.9 |
| The gable house, to the street | 109.9, 110 · 112.3, 109.3 · 113.2, 106 · 113.2, 98 · 113.2, 88.4 |
| The long house, to the street | 154, 118.1 · 154, 113.5 · 158.6, 106.5 · 159.4, 98 · 159.4, 86.9 |
| The rectory, to the street | 178, -85.9 · 178.6, -89 · 180.6, -93 · 181, -98.3 |
| The health centre's north door, to the walk | -54, -139.7 · -54.6, -138 · -57.5, -136.6 · -64, -136.4 |
| The hall's north door, west | -86, -111.9 · -86.8, -108 · -88.5, -104 · -88.5, -100.4 |
| The hall's north door, east | -76, -111.9 · -76, -106 · -76, -101 |
| The hall's south door, to the walk | -86, -144.1 · -85, -146.5 · -80, -147.8 · -70.4, -147.9 |
| The church, from the cobbled walk to the belfry | 102.4, -39.2 · 98.6, -44.5 · 91.6, -50.5 · 88.6, -55 · 89.4, -57.6 · 91.9, -58 |
| The church, between belfry and door | 96.1, -58 · 98, -58.7 · 99.8, -59.9 |

## What isn't proven

- Nobody has played it. The walkers are bots; opening a door by hand, shooting through the windows and two players in one doorway I haven't tried.
- Frames a second: this container draws in software. By the counts nothing changes with the free list.
- The two patches are tried on today's main with the tests of the pieces, not with all tests of the game.
