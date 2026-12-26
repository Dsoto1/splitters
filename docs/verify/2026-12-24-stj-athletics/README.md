# The gym, the locker rooms and the pool as one building (STJ-ACCESS)

**Laying the finished lists? Order, commands and numbers: [TO-LAY.md](TO-LAY.md).**

St. Jasper's, 24 December 2026, for lane B's lead. **Built on the common copy only; nothing is on the map.** Three pieces have new
choices with today's look as the default, so no map changes by itself; `steps-ways.json` sets them on the copy, `steps-gym-front.json`
paints the gym's own front, and `gym-starts-six.steps.json` holds Tide's flag with six starts. Two things change on every map that has the
piece: the gym's roof now stops shots (its own section below), and the corner at the Gym Front's round tower is mended.

**The washrooms of the four other halls** are four more step lists with a section of their own, near the end.

**[Ready to land in one go](GYM-LANDING.md):** the gym and the pool on top of the chain that really lands, as one command for the campus session's script.
It waits for the owner's yes.

**[A walk through the halls](WALK-INSIDE.md):** the ten weakest places indoors, with an idea and its cost for each. What you chose from it is built on
a copy, one list for each building: **[seven lists for the halls, indoors](INDOORS.md),** with the washrooms' and their numbers on the map as it
will be after the gym's landing, and [one command that lands them](INDOORS.md#how-they-land). And, finished as a patch: **[the cadet rooms' washstands, two rooms' as one prop](SINKS.md),** 50 props back.

**[Stalls, doors and gaps a player can't get into](OPENINGS.md):** every indoor floor looked through for the three bodies, my own lists mended, and one patch for lane A: classrooms, two stalls, the registrar's desks. With bots' matches in the classrooms. **[Two things that hold a bot](BOTS-HELD.md),** measured for lane A: behind an open door, and a way back straight down through the floor.

**[A walk through Harlan Pryce as it lands](WALK-PRYCE.md):** every room, High and Low, standing and small. A list and a patch that cost nothing, four hidden lamps, the stair halls priced, and a count of everything planned, and on Low a stair that loses its steps.

**[The chapel and the nine front buildings from the small body's height](WALK-FRONT-SMALL.md):** only what the two walks before didn't have. Nothing comes off the map; three small finds, one mended by a list that costs nothing.

**[The sun indoors on Low](LOW-SUN-INDOORS.md), with a prototype as a patch and pictures:** on Low half the indoor walls and nearly every indoor floor are lit through the building. How much on six maps, who draws it, and the cure: a small picture in space the pixels ask, as a patch with pictures and numbers (second round, 26 December). Nothing of it is in the game.

**A slow test of lane A's, with a patch as a proposal** ([`patches/stair-floor-test.patch`](patches/stair-floor-test.patch), only `setPiecesShells.test.ts`). `setpiece.stair_end_bay_3` has nine variants. For each, the test looks straight down from
about 7,450 spots, and every look tries every drawn face of the piece: the test leaves out faces that turn their back only as long as the spot stays the same. With the same trick for the direction it takes 3.1 s instead of 10.3 s,
`stair_end_bay_roof` 3.1 instead of 8.0 s, the whole file 61 instead of 75 s (25 December, 11:56 UTC, both side by side on a busy machine). All 65 tests stay green, and with the floor of one room taken out both versions name the same 6,085 spots.

**What gets longer.** The south bathroom's doorway to the lawn is walled up, as the owner asked. The last row has another reason: bots now
take the north lockers' new door and walk along the deck, though through the hall it would be 9.8 m.

| Shortest way, metres | Today | Copy |
|---|---|---|
| street to the south lockers | 25.4 | 28.9 |
| the lawn right outside that doorway to the south lockers | 7.5 | 20.2 |
| start (148, −25) to Tide's flag on the court | 71.9 | 77.0 |
| moved start (163, −1) to it | 46.6 | 49.0 |
| the north lockers to the strip beside the water, bots | 10.5 | 11.7 |

**A correction:** from my plan you have 10 m more for a person and 18 m for a bot from (148, −25). It is 5 m for both. My script had asked a
simpler bot map than the one a match builds. Every length on this page now comes from the match's own.

![Today and on the copy, from above](plan-today-and-built.png)

## What is new

1. **An entrance from the street.** A 3 m doorway in the pool hall's south end, in a stone portal with a round arch, two lamps, a paved
   step, and the cobbled walk carried on to it. Inside, a landing and five steps straight up to the dry deck. The portal follows the
   reference for the gym's front: rough squared limestone, a ring of pale stones, brick in the arch. It is low and wide because a tall one
   cut through the windows beside and above it.
2. **A way without a step from the street to the deck:** beside the five steps a ramp 2.2 m wide along the south and east walls, 11.6 m
   long. The south lockers reach it without a step too. It takes 30 m² of the deck's south end, where nothing
   stood. It is 1 in 9.3; a real one for wheelchairs would be 1 in 12, and that doesn't fit before the water begins.
3. **A door from the court into each locker room and a small one from each to the pool,** all 2.0 m wide. The south one to the pool is
   level, the north one is four steps up.
4. **Upright everywhere.** The hall's steps start earlier and climb only 1 m under the spectators' seats. The largest body used to be
   stopped there. The lower three run from wall to wall, the opening in their middle. Until this evening they ended 1 m before the south
   wall and the flight looked lopsided; the owner spotted it in a picture.
5. **A dark edge on every step,** in the lockers' maroon. Without it the white steps behind the street door looked like a flat tiled wall on
   Low, and the hall's speckled ones melt into one surface today.
6. **2.0 m of deck between the hall's top step and the water,** 1.7 m beside the bunting's post, which stands there today too. Today it is
   3.75 m, my plan had 1.3 m, and you asked me to look hard: see "The strip beside the water".
7. **The pool's ladder hangs on the west side, 3 m from the north end, not on the end wall.** There it made the water the bots' shortest way
   from the deck behind it to the street, 35 m against 38 on foot. That is your point 3; see "Bots in the water".
8. **The gym's own front in the portal's rough stone,** my choice of the two you asked for: "The gym's own front" says why.
9. **Nobody in the hall sees a toilet.** A piece of the shower wall's tiles stands beside each: in the south room it closes the gap next to the
   doorway, in the north room it stands beside the steps. A panel next to the south one, as I had offered, would have hidden nothing: one looked
   in past it. The north room has its skirting. 3 blocks.
10. **The corner at the gym's round tower.** The mezzanine's floor ends inside the tower now. A rectangle can't go round a tower, so the same five
    floor parts, with their numbers, share the floor anew; not one more. At the tower's foot the ground floor's boards lay open on the lawn in the
    same way. You hadn't named that one; one stone slab under the tower covers it ([before and after](pictures/8-tower.jpg)). 1 block.

**Off, as you asked:** a pair of side doors from the south lawn into the court is a choice in the gym's entrance piece (`doors`:
`lockers_side`). The copy and the pictures of it are without them. They are now the wall's own Twin arches with the balcony's ladder
between them, one open, one shut, so the brick round them is the wall's ([picture](pictures/7-side-doors-off.jpg)). They cost 1 block, and
to Tide's flag it is then 54.5 m from start (148, −25), 36.2 from (157, −4.4), 43.1 from (166, −4) and 33.5 from (148, −4).

Every bank of lockers, bench, shower, toilet and sink is still there. Some moved to clear the ways. **The four showers are our own now,** one
two-stall pair in each room (`kit.sport.fittings`, showers) in place of a model from a pack that is leaving the game. They are 14 % larger, so
that the largest body steps in too, and a block inside each partition stops bodies and shots. The two toilets inside the new choice are
`prop.hh_toilet`, the model that stands there on the copy; the south one stays where it is today. The aisle to the showers is
1.0 m wide in the south room, 1.9 in the north one: all three bodies walk both to the end. Bots stop at the start of both; today they get
one metre further in. The diving board stands 0.45 m further in, the damage boost 0.4 m.

## Tide's flag in the court's centre circle, (128, 0.05, 16)

This is the place in core-feel's step list (`gym-starts.steps.json`). Within 3 m of the flag nothing stands, the
floor is flat, and the lowest thing overhead is 5.6 m up. I changed nothing on the court, and every way in is as wide as today: the front
door with its three openings, the hall's 5 m opening, the two ladders from the balcony, the mezzanine. New are the two doors into the
lockers.

**From the flag to the open air,** each way run by all three bodies:

| Way out | Today | Copy | Seconds running: small, usual, large |
|---|---|---|---|
| west door | 22.0 m | 22.0 m | 2.7, 2.8, 3.0 |
| south lockers, landing, street door | | **43.7 m** | 5.5, 5.7, 6.2 |
| hall, south lockers, their door to the lawn | 44.6 m | walled up | 5.5, 5.8, 6.2 |
| hall, its steps, the deck, five steps, street door | | **52.2 m** | 6.5, 6.8, 7.4 |
| north lockers, the deck, street door | | **58.5 m** | 7.3, 7.7, 8.3 |
| hall, the deck, the ramp, street door | | **71.3 m** | 8.8, 9.4, 10.3 |
| ladder to the balcony, the seats, their stair to the north lawn | 77.7 m | 77.7 m | 10.6, 11.1, 11.8 |
| (the side door, off) | | (26.9 m) | (3.3, 3.5, 3.7) |

**A carrier can leave by all of them but the first without passing the west door.** The four new ones all end at the same street door, though.
It is 3.0 m wide, like the bathroom's doorway it replaces.

**Six moved starts,** as you decided: `gym-starts-six.steps.json` is core-feel's list with (163, −1) instead of (157, −4.4), and without the
seventh, which stays near (110, 52), 56.5 m from the flag. I need none of their places, and for 2 m round each nothing is higher than a knee:

| Start | To the flag, today | Copy | The ground within 2 m of it |
|---|---|---|---|
| (100, 2) | 36.0 m | 36.0 m | 0.14 m down to 0.10 up |
| (96, 14) | 32.2 m | 32.2 m | flat |
| (100, 30) | 35.8 m | 35.8 m | 0.13 down to 0.14 up |
| (108, −6) | 42.1 m | 42.1 m | 0.09 down to 0.18 up |
| (166, −4) | 50.7 m | 50.2 m | 0.24 down to 0.16 up; my cobbled walk runs under it, level with the lawn |
| (163, −1) | 46.6 m | 49.0 m | 0.26 down to 0.18 up; the walk brings the ground 16 cm down there, so this list goes on after mine |

Who can see (163, −1) nobody has checked yet; core-feel will. Since 25 December it looks 20° further left, towards the road:
straight ahead the small maple would stand 4 m before its eyes once the grounds move it.

### Twelve matches of Capture the Flag there

Core-feel's match (`play3.ts`): the game's own rules, 12 against 12, bots dealt per side, seeds 1 to 12. Bots only. **Played on the copy of
76cbd9d7 with core-feel's seven starts,** before the walls beside the toilets, the tower's corner and the six starts; you said to keep that run.

| | Embers | Tide |
|---|---|---|
| matches won | 8, two of them after overtime | 4, one of them after overtime |
| took the other flag from its place | 81 times | 58 times |
| brought it home | 20 times, in 11 matches | 13 times, in 8 matches |
| into the gym building by the west door, the street door | 601, 4 | 368, 146 |
| out by the west door, the street door | 399, 4 | 345, 66 |
| out with the flag | 75, **all by the west door** | |

- **Yes, both sides take the flag and bring it home.** Twelve matches don't say how even it is: on the version before this one it was 7 to 5.
- **Embers still come and go by the west door: 99 of 100 times, both in and out, and every time with the flag.** The doors at this end don't
  change that and can't: the west door is 22 m from the flag and lies towards Embers' home, the street door is 43.7 m away and leads the other
  way. Tide comes in by the street door 28 times in 100, nearly always through the south lockers.
- **Nobody gets stuck.** 245 times a bot in the building made less than 0.6 m in a second: 210 times on the court, where they fight, 25 times on
  the new ways through the south lockers, never for more than two seconds in one place. On the whole map it happened 2,015 times. On the new
  steps nobody was held up, but few came there: 20 times on the five steps, 4 on the others, never on the ramp. For those the walks further
  down say more.

## The gym's own front

[Today, and in the portal's stone](pictures/6-gym-front.jpg), from the street and from close by. **I chose the stone.** From close by the smooth
marble shows veins like doodles, and these 22 blocks are the only ones on the map that have it; the rough stone is on 631. In it both of the
building's doors belong together.
What speaks against it: it is browner and darker than the reference's pale limestone, on the round tower its joints break at every edge, and the
tower's head stays pale. `steps-gym-front.json` does it: MapMaker's Structure paint on 23 parts of the one Gym Front on the map, no block more,
the same solids. Leave the list out and the front stays marble. The board that
stuck out beside the tower is gone (point 10).

## Pictures

Each row is the same place today and on the copy, but for the ladder's, which has moved. Software pictures from this container; I looked at
every one.

- [Outside](pictures/1-outside.jpg), [court and locker rooms](pictures/2-court-and-lockers.jpg), [pool](pictures/3-pool.jpg),
  [from above](pictures/4-from-above.jpg), [the gym's own front](pictures/6-gym-front.jpg), [the corner at its tower](pictures/8-tower.jpg),
  all on High;
  [ten of the same places and the showers on Low](pictures/5-low.jpg)

The grain on props can come out finer or coarser from one picture to the next, by which prop loaded first; lane A mends that (GRAIN-SCALE).

What I don't like in them, and left:

- **From straight across the street two maples hide half the portal,** (167.4, −7.4) and (172.8, −1.5). From the walk it stands free.
  Architecture moves them aside with the grounds.
- At the south end of the hall's top step the deck's tiled side shows as a small white corner. At the other end the step runs on to the locker
  room's door, so there is none.
- In the south one a thin dark line shows just under the ceiling, below the course of brick that covers the old lintel.
- Under the new stone at the tower's foot the hall's own brick edge still shows, a hand high, like a footing.
- Where the side doors would be (they are off), a strip of the inner brick shows at the doorsill, and a tree stands before them.

## Measured

"Today" is the common copy without my steps. The building there is the one on the map but for four toilets of another model.

| | Today | Copy |
|---|---|---|
| Street (170, −13) to the pool's deck | 40.8 m | 22.5 m |
| Court, by the south door, to the south lockers | 15.2 m | 7.5 m |
| Court, by the north door, to the north lockers | 14.9 m | 7.8 m |
| South lockers to the pool's south end | 18.7 m | 11.1 m |
| Walks that arrive, both ways, walking and running: small and usual body | 840 of 840 each | 1,512 of 1,512 each |
| the same, large body | 529 of 840 | 1,512 of 1,512 |
| Least room over the ways, for a large body (2.12 m) | 2.00 m | 2.24 m |
| Out of the water with a jump at the wall, at the 8 places the bots use, three bodies each | 24 of 24 | 24 of 24 |
| Bots' ways from starts to goals | 1,888 | 1,888 |
| Ways between 27 places round the pool, in the rooms and outside that lead through the water, of 702 | 12 | 7 |
| Traps for bots | 0 | 0 |

The walks are between 21 places today and 28 on the copy, which has more doors. Of the 1,888 ways six grow by more than 5 m and 29 shrink by more
than 5 m. The worst two lead from start (172, 1) to the explosive ammo and the troop buggy beside it, 10.3 m on over 310: they went through
the south bathroom.

### The strip beside the water

**Two of the largest bodies going opposite ways on it, in a match:** both arrive, neither is pushed aside, neither goes in. The same for two
small and two usual ones; on one line and each keeping to its side, walking and running, 12 tries in all. Side by side two large ones need
1.9 m. Players pass through one another in this game, so nobody can be pushed in.

### Bots in the water

**Your 23 was the version with the side doors. As ordered, without them, the same three matches gave 14, with the ladder on the side 12, and on
the finished copy 14; today it is 16.** Such counts swing by ten after changes of centimetres, so I went by the ways, which hold still better:

| Ways that lead through the water | Today | Copy, ladder on the end wall | Copy now |
|---|---|---|---|
| from the starts to the goals (1,888 without the two from flag to flag) | 0 | 0 | 0 |
| between 27 places: 20 round the deck, 7 in the rooms, on the street and the lawn, of 702 | 12 | 17, counted again 14 | **7** |
| of these, to or from a room, the street or the lawn | 0 | 4 | **0** |

The ladder is the bots' only way down into the water; out they jump anywhere. On the end wall it opened a short cut through the pool. On the
long side they walk along anyway it saves them nothing. The exact place matters little: z 28 to 30.5 all give 7, and I took 29.5. Further along
it matters much: at z 26 it is 46. The seven left lead from the north and west deck to the far corner under the diving board. The other two entries of the Pool Hall
keep their ladder, so the hall on today's map doesn't change.

**Three matches of three minutes** with 12 bots, all starting in and round the building:

| | Today | Copy |
|---|---|---|
| times a bot walked the strip between the hall's steps and the water | 98 | 83 |
| times one went into the water from it | 3 | 2 |
| into the water anywhere | 16 | 14 |
| at the ladder or within 1.5 m of it | 10 | 5 |
| out again, shot in it, still in it at the end | 8, 8, 0 | 8, 4, 2 |
| times a bot came or went between deck and hall, lockers, landing | 74 | 154 |

On the version before this one I looked at each of the nine in the second match: three had their goal in the water itself (cover, or an enemy
there), one in the far corner, three slipped back in while climbing out, two stepped over the edge in a fight. None used the pool as a way to a
door. What is left is the bots' own: deep water costs them nothing, and one sent from mid-pool to the west deck jumps at the edge in vain
three times first (15 s today, 14 on the copy).

## What it costs

| | Net | My share |
|---|---|---|
| Solid blocks | +45 (2,745 to 2,790): pool hall 22, portal 6, locker rooms 16, gym front 1; 11 of them are the steps' edges, 6 the showers' partitions | 70 |
| Lights | +2, on the portal | 10 |
| Props | −2 (1,491 to 1,489), the showers | 0 |
| Kinds, colours, tiles | 0 | 1 kind |

`steps-ways.json` holds 13 steps, `steps-gym-front.json` 23, all paint, `gym-starts-six.steps.json` 7 moves.

**The capacity session's check** (`check.sh`) on 0a955b6a, with all three lists: no trap, none of the 1,888 ways lost, nothing too low on 132
ways, 264 of 264 walks for each of the three bodies, and of 144 small and 144 large bodies let loose for 20 s none shut in or caught. It ends
with FAILED for one thing, 81 of 96 double partitions. **The common copy alone gives the same, pair by pair:** the others stood round Harlan
Pryce's old middle, which that copy replaces. The one commit since changes a test, no piece and no list.

## The gym's curved roof (commit a79ad675, on main)

The roof carries its own solids, as Lantern Hall's does, so every map with it gains and St. Jasper's needs no step. **The campus session's
draft with blocks over the roof isn't needed any more.** Its glass block panes belong with the glass bands, if you order those. On the
common copy, shots as a match fires them:

| | Went through before | Now |
|---|---|---|
| straight down, 31,115 | 30,602 | 0 |
| from the court out, 20,000 | 16,101 | 0 |
| from outside in, 20,000 | 18,747 | 0 |

It isn't free: after the physics joins what it can, the map has 15,096 boxes instead of 14,826. The bots' floor gains 1,065 m² on the roof,
joined to nothing, no trap.

**The two gables under the curve stay open.** Closing them doesn't work without changing their
look: the drawn gable is a sheet 2 cm thick, and blocks would cover it. Shots pass there only from the locker wing's own roof, where no way
leads. Closing them cleanly means a second roof model with solid gables.

## For whoever joins this

- **The building is joined:** its pieces are in the second set (`wip/campus-pieces-2` b553868a) with one Stone Portal on the coverage map,
  and its three lists are on the common copy (seeds 131, 132 and 133). Only the washrooms' four lists, below, wait to go on.
- **For other lists too:** a `move` across the ground lifts a prop to the ground under a building's floor. A toilet floated 15 cm that way on an
  earlier copy. A second `move` with only the height, `[null, 0, null]`, puts it back.
- **Bots' floor goes by squares of 20 cm.** A handle 3 cm deep that reached into the next square closed a lane of 1.83 m for them; shifted by
  9 cm the same lane is open and 2 m wide. When a way closes for no visible reason, try the piece a few centimetres to either side.
- **Tests of the finished building:** on main 5b25bd824b with my patch 17 files, 459 tests, all green. On my branch, now with the common
  copy's code, I ran the four files that see the pieces and the coverage map: 134 tests, all green.
- **`botPoolLadder.test.ts` reads the live map,** so its second case fails once this building is on it: from the ladder's old place a bot
  now jumps out over the edge instead of climbing. With its two points at the new ladder, from (169, 0.05, 29.5) to (165.6, 1.5, 29.5), it
  passes; I played both cases on the copy. The file isn't mine, so I left it.
- For the changelog: "New: the Pool Hall can be entered from the street, by steps or a ramp, through a new Stone Portal; the locker rooms
  have doors to the court and the pool." and "Fixed: shots and falling players no longer go through the gym's curved roof."

## The washrooms of the other halls (four step lists)

**Built on the common copy of 24 December, 23:44 UTC (1ee9ff6f, content b39e97c6f9f0). No piece changed, nothing on the map.** One family in four
halls, eight rooms: white tile 2.2 m high behind stalls, showers and sinks, one stall shut and one open, navy doors with pale handles, our
cabinet with the mirror. [Before and after on one sheet](pictures/9-washrooms.jpg): ten rows on High, two on Low.

**Changed on 25 December, 10:20 UTC,** because the largest body didn't get into 11 of these 14 showers ([the page](OPENINGS.md)): they are 15 to 17 % larger now and stand up to 17 cm elsewhere, Aldergrove's sinks stand
closer together, Wexcombe's two side by side. The lists have 62, 74 and 72 steps now; blocks, props, kinds and lights are the same as below. The sheet shows the older state.

| List, seed | What it does | Blocks | Props | Kinds | Lights |
|---|---|---|---|---|---|
| `steps-washroom-wexcombe.json`, 48 steps, 221 | **Wexcombe, second and third floor.** A tiled wall between the two windows: on its west side the stalls and a bench, on its east side the showers and two sinks | +4 | −2 | −1 | 0 |
| `steps-washroom-aldergrove.json`, 68, 222 | **Aldergrove, ground and second floor.** Stalls and showers in one row on one tiled wall, three sinks on another, a bench. The thin west wall runs to the end now, so no bare stone shows in the corner | +10 | +2 | −1 | +2 |
| `steps-washroom-pryce.json`, 60, 223 | **Harlan Pryce, three floors.** A door on each stall. The sinks stand a metre further from the stalls, on white tile | +15 | 0 | 0 | 0 |
| `steps-washroom-brennock.json`, 27, 224 | **Brennock, top floor.** A wall with a doorway 2.1 m wide in a walnut frame across the empty end of the stair hall; behind it two stalls, two sinks and a window. The landing keeps its lamp and its east window | +13 | +4 | 0 | +1 |
| **Together, of what I may spend** | | **+42 of 45** | **+4 of 5** | **−2** | **+3 of 3** |

**New seeds since 25 December:** 221 to 225 instead of 200 to 204. Architecture's lists for the grounds use 201 to 205, and two lists with the same
seed give their pieces the same names, so the second one stopped. With these numbers all ten apply one after the other.

**One wish more than my share: a lamp for each of Wexcombe's two rooms.** You wrote "light in every one", and three lights are Aldergrove's two
and Brennock's one. By day the two windows and the corridor's lamp light them, but the stall doors stand nearly black in the shade (the
sheet's tenth row shows it without and with them). `steps-washroom-wexcombe-lamps.json` (2 steps, seed 225, after the four) hangs one before
the stalls on each floor. It isn't in any number here.

**How the stalls work**

- **The open one can be used.** Bodies of all three sizes walk in and out again, walking and running, in all eight rooms.
- **No toilet is in sight from a corridor,** from none of 5,687 places on a 25 cm grid. In Harlan Pryce it was 130 of 839 on the ground floor.
  Only the foot of one shows there through the gap under the open door. From inside a room one does see the toilet of the open stall.
- **The shut one is solid behind its door, so nobody can be caught in it.** Over a thin door of the same height the usual body got in, in 5 to 8
  of 96 tries, jumping with its legs tucked up, and a large one set down in Brennock's didn't get out in 96. The price: standing on a sink one
  sees a navy lid.
- **The doors are painted navy,** the blue of our shower curtains. Walnut's grain would run across on a block, and MapMaker can't turn it.
  It is one more colour on the map, on a material that is there already.
- **2 m lanes and 1.5 m free before every door** hold in all eight rooms, measured on the solids.

**Checked** with the capacity session's `check.sh` (44e4bff9) on that common copy with the four lists, content 223699774f32:

| | Common copy | With the four lists |
|---|---|---|
| Solid blocks, props, kinds, lights | 2,823, 1,492, 118, 225 | 2,865, 1,496, 116, 228 |
| Model files, its estimate of draws | 212, 131 | 210, 129 |
| Walks from the lawn to the corridors and from there to every stall, sink, shower and bench, both ways | | 156 of 156 for each of the three bodies; least headroom 2.59 m |
| Bodies let loose for 20 s, 144 of each size in one room of each hall | | none caught, none shut in |
| Bots | 1,888 ways | the same ways, none longer; no trap; no new floor out of their reach. They come up to every stall, sink and shower, but not into a stall |
| Double partitions, pieces of the two old packs, map check | 93 of 93 asked for, 26, OK | the same |

It ends with "nothing failed".

**What I don't like in the pictures, and left:**

- Wexcombe's stall doors are dark without the two lamps.
- Wexcombe's shut stall is 78 cm wide, narrower than the others, to leave 2.1 m of room round the tiled wall's end.
- The walls opposite Aldergrove's sinks and round Wexcombe's windows are bare plaster.
- The partitions' and doors' paint is quite even, without wear.
- The toilets are the household pack's until lane A's own come.

**For a later set of pieces.** The lists hide these parts, so nothing of them shows on the copy:

- `setpiece.dorm_corner_bay` (Aldergrove): toilets 58 and 60 and showers 62 and 63 are the old models; its thin walls, 21 and 22, end half a
  metre before the corner.
- `setpiece.dorm_bay_end` (Wexcombe): showers 37 and 38 are the old model.
- `setpiece.pool_locker_wing`, my own: with `ways: stair` parts 26 and 37 still name the old toilet.

**DeVarne and Ravelstone stay as they are.** No cadet room is emptied, and Ravelstone's corridor runs level to Harlan Pryce's.

## Decided, and still open

| | |
|---|---|
| The ramp | stays (the lead, 18:42) |
| The gables under the gym's curve | stay open |
| The two maples before the portal | Architecture moves them |
| The gym's own front | **the portal's rough stone,** my choice as you asked; without `steps-gym-front.json` it stays marble |
| The pool's ladder | on the west side, for your point 3 |
| Moved starts | six: (163, −1) for (157, −4.4), and the one near (110, 52) stays |
| A wall beside each toilet, a skirting in the north locker room, the tower's floor | built (the lead, 21:00) |
| The washrooms of the other halls | four step lists, built; DeVarne stays as it is |
| The pool ladder's test (`botPoolLadder.test.ts`) | the campus session changes its two points when the building goes on the map |

## Not proven

- How it plays for people. Bots and walking bodies only, on this container.
- Whether Capture the Flag is fair with the flag on this court: twelve matches show that it works, not how even it is.
- The whole test suite; I ran the files that have to do with set pieces.
- Who can see the start at (163, −1): core-feel looks later.
- I haven't opened the pieces in MapMaker by hand.
- The washrooms: how the stalls feel to people, and what the new navy costs on a real graphics card; the 129 draws are `check.sh`'s
  estimate. The pictures come from this container's software renderer. No piece and no code changed for them, so there is no new test.

## Scripts

In `scripts/`; each says at its top how to run it: `walkall.sh` (three bodies over `places.json`), `headroom.mts` (over `ways.json`),
`lengths.mts` (the metres above), `exits.mts` (from the flag to the open air), `free.mts` (is a place free and level), `pass.mts` (two bodies
meet on a strip), `climb.mts` (bodies jump out of the water), `match.mts` (bots in and round this building, with `match.json`) and `ctf.mts`
(Capture the Flag, with `ctf.json`: who takes the flag, by which doors, who is held up where). `check-places.json` is the places file for the
capacity session's `check.sh`.

For the washrooms: `walkin.mts` (three bodies walk into each open stall and out, with `washroom-stalls.json`), `toiletsight.mts` (from how many
places in a corridor one sees a toilet) and `washroom-places.json` for `check.sh`.

For the six indoor lists: `inside-places.json` (80 pairs of places for `check.sh --places`), `office-places.json` (the gym's office),
`floor-shots.mts` (do rounds meet the same things in the upper floors on two maps), `inside-draw-views.json` (the 39 places for the capacity session's
`draws.sh`), and `places-inside.json` beside this page (where the pictures were taken from).
