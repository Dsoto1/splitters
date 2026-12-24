# The gym, the locker rooms and the pool as one building (STJ-ACCESS)

St. Jasper's, 24 December 2026, for lane B's lead. **Built on the common copy only; nothing is on the map.** Three pieces have new
choices with today's look as the default, so no map changes by itself; `steps-ways.json` sets them on the copy, and `steps-gym-front.json`
paints the gym's own front. The one exception is the gym's roof (its own section below): it now stops shots on every map that has it.

**What gets longer.** The south bathroom's doorway to the lawn is walled up, as the owner asked. The last row has another reason: bots now
take the north lockers' new door and walk along the deck, though through the hall it would be 9.8 m.

| Shortest way, metres | Today | Copy |
|---|---|---|
| street to the south lockers | 25.4 | 28.9 |
| the lawn right outside that doorway to the south lockers | 7.5 | 20.2 |
| start (148, −25) to Tide's flag on the court | 71.9 | 77.0 |
| moved start (157, −4.4) to it | 49.5 | 55.8 |
| moved start (148, −4) to it | 54.9 | 63.7 |
| the north lockers to the strip beside the water, bots | 10.5 | 11.5 |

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

**Off, as you asked:** a pair of side doors from the south lawn into the court is a choice in the gym's entrance piece (`doors`:
`lockers_side`). The copy and the pictures of it are without them. They are now the wall's own Twin arches with the balcony's ladder
between them, one open, one shut, so the brick round them is the wall's ([picture](pictures/7-side-doors-off.jpg)). They cost 1 block, and
to Tide's flag it is then 54.5 m from start (148, −25), 36.2 from (157, −4.4), 43.1 from (166, −4) and 33.5 from (148, −4).

Every bank of lockers, bench, shower, toilet and sink is still there. Some moved to clear the ways. **The four showers are our own now,** one
two-stall pair in each room (`kit.sport.fittings`, showers) in place of a model from a pack that is leaving the game. They are 14 % larger, so
that the largest body steps in too, and a block inside each partition stops bodies and shots. The two toilets inside the new choice are
`prop.hh_toilet`, the model that stands there on the copy. The diving board stands 0.45 m further in, the damage boost 0.4 m.

## Tide's flag in the court's centre circle, (128, 0.05, 16)

This is the place in core-feel's step list (`gym-starts.steps.json`), with its seven starts. Within 3 m of the flag nothing stands, the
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

**The seven moved starts:** I need none of their places. For 2 m round each nothing is higher than a knee.

| Start | To the flag, today | Copy | The ground within 2 m of it |
|---|---|---|---|
| (100, 2) | 36.0 m | 36.0 m | 0.14 m down to 0.10 up |
| (96, 14) | 32.2 m | 32.2 m | flat |
| (100, 30) | 35.8 m | 35.8 m | 0.13 down to 0.14 up |
| (108, −6) | 42.1 m | 42.1 m | 0.09 down to 0.18 up |
| (166, −4) | 50.7 m | 50.2 m | 0.24 down to 0.16 up; my cobbled walk runs under it, level with the lawn |
| (157, −4.4) | 49.5 m | **55.8 m** | 0.36 down to 0.50 up, today as well |
| (148, −4) | 54.9 m | **63.7 m** | 0.35 down to 0.36 up, today as well |

**The last two were chosen for doors that aren't there:** (157, −4.4) for the doorway that is now walled up, (148, −4) for a door from the south lawn,
which core-feel's page counts on and which is off. For the first I recommend (163, −1): 49.0 m, and flatter (0.26 down to 0.18 up). For the
second, the place it leaves near (110, 52) is closer to the flag than the new one, 56.5 m. Who can see one there I haven't checked.

### Twelve matches of Capture the Flag there

Core-feel's match (`play3.ts`): the game's own rules, 12 against 12, bots dealt per side, seeds 1 to 12, the flag and the seven starts from their
list. Bots only. **The numbers here are from the copy before the pool's ladder moved and the hall's steps grew; the run on the finished copy replaces them.**

| | Embers | Tide |
|---|---|---|
| matches won | 7 | 5 |
| took the other flag from its place | 82 times | 51 times |
| brought it home | 20 times, in 9 matches | 16 times, in 8 matches |
| into the gym building by the west door, the street door | 527, 18 | 361, 104 |
| out by the west door, the street door | 360, 18 | 325, 36 |
| out with the flag | 75, **all by the west door** | |

- **Yes, both sides take the flag and bring it home.** Twelve matches don't say how even it is.
- **Embers still come and go by the west door: 97 of 100 times in, 95 out, every time with the flag.** The doors at this end don't change that and
  can't: the west door is 22 m from the flag and lies towards Embers' home, the street door is 43.7 m away and leads the other way. Tide
  comes in by the street door every fifth time, nearly always through the south lockers.
- **Nobody gets stuck on the new steps.** Three times a bot made less than 0.6 m in a second there, twice on the street door's five steps, once on
  the slope from the south lockers, and went on; on the whole map that happened 1,774 times. But few came there: 14 times on the
  five steps, once each on the hall's steps and on the ramp, 172 times on the slope. For those the walks further down say more.

## The gym's own front

[Today, and in the portal's stone](pictures/6-gym-front.jpg), from the street and from close by. **I chose the stone.** From close by the smooth
marble shows veins like doodles, and these 22 blocks are the only ones on the map that have it; the rough stone is on 631. In it both of the
building's doors belong together.
What speaks against it: it is browner and darker than the reference's pale limestone, on the round tower its joints break at every edge, and the
tower's head stays pale. `steps-gym-front.json` does it: MapMaker's Structure paint on 22 parts of the one Gym Front on the map, no block more,
the same solids. Leave the list out and the front stays marble. The board that sticks out beside the tower is there today too.

## Pictures

Each row is the same place today and on the copy, but for the ladder's, which has moved. Software pictures from this container; I looked at
every one.

- [Outside](pictures/1-outside.jpg), [court and locker rooms](pictures/2-court-and-lockers.jpg), [pool](pictures/3-pool.jpg),
  [from above](pictures/4-from-above.jpg), [the gym's own front](pictures/6-gym-front.jpg), all on High;
  [ten of the same places and the showers on Low](pictures/5-low.jpg)

What I don't like in them, and left:

- **From straight across the street two maples hide half the portal,** (167.4, −7.4) and (172.8, −1.5). From the walk it stands free.
  Architecture moves them aside with the grounds.
- **Both toilets stand in the open, as today;** the north room's is now right beside the steps. A panel beside each would cost 2 blocks. Say so if
  you want them.
- In the north locker room no skirting runs along the wall to the pool. One more block would give it one.
- At the south end of the hall's top step the deck's tiled side shows as a small white corner. At the other end the step runs on to the locker
  room's door, so there is none.
- In the south one a thin dark line shows just under the ceiling, below the course of brick that covers the old lintel.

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

**Your 23 was the version with the side doors. As ordered, without them, the same three matches gave 14, and with the ladder on the side 12; today
it is 16.** Such counts swing by ten after changes of centimetres, so I went by the ways, which hold still better:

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
| times a bot walked the strip between the hall's steps and the water | 98 | 80 |
| times one went into the water from it | 3 | 1 |
| into the water anywhere | 16 | 12 |
| at the ladder or within 1.5 m of it | 10 | 8 |
| out again, shot in it, still in it at the end | 8, 8, 0 | 6, 5, 1 |
| times a bot came or went between deck and hall, lockers, landing | 74 | 157 |

In the second match, nine of the twelve, I looked at each: three had their goal in the water itself (cover, or an enemy there), one in the far
corner, three slipped back in while climbing out, two stepped over the edge in a fight. None used the pool as a way to a door. What is left is the
bots' own: deep water costs them nothing, and one sent from mid-pool to the west deck jumps at the edge in vain three times first (15 s today,
14 on the copy).

## What it costs

| | Net | My share |
|---|---|---|
| Solid blocks | +41 (2,745 to 2,786): pool hall 22, portal 6, locker rooms 13; 11 of them are the steps' edges, 6 the showers' partitions | 70 |
| Lights | +2, on the portal | 10 |
| Props | −2 (1,491 to 1,489), the showers | 0 |
| Kinds, colours, tiles | 0 | 1 kind |

`steps-ways.json` holds 15 steps, `steps-gym-front.json` 22, all paint.

**The capacity session's check** (`check.sh`) runs on this commit; what it says follows in the next one.

## The gym's curved roof (commit a79ad675, now in `wip/campus-pieces`)

The roof carries its own solids, as Lantern Hall's does, so every map with it gains and St. Jasper's needs no step. **The campus session's
draft with blocks over the roof isn't needed any more.** Its glass block panes belong with the glass bands, if
you order those. On the common copy, shots as
a match fires them:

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

- **Against main 5b25bd824b** my work goes on cleanly, on a checkout of main:
  `git diff a79ad675 origin/wip/stj-athletics -- content/setpieces/campus.json packages/shared/test | git apply --3way`, then
  `node tools/content/setpieces.mjs`. The roof isn't in it, main has it. My branch itself holds no main, and I ran no `content:rebuild`; the
  palette pictures of Pool Hall, Pool Locker Wing, Gym Entrance and the new Stone Portal want making again.
- Then the two lists: `steps-ways.json` with SEED 200, `steps-gym-front.json` with SEED 201.
- **For other lists too:** a `move` across the ground lifts a prop to the ground under a building's floor. Both toilets floated 15 cm that way on my
  copy until this evening. A second `move` with only the height, `[null, 0, null]`, puts them back.
- The Stone Portal is a new piece, so the coverage map needs one: `steps-portal-coverage.json`, SEED 27. **Until then
  `coverageMap.test.ts` fails on my branch,** and only that among the 62 test files I ran (12 of them, those that
  see the new parts most, again on the final version).
- **`botPoolLadder.test.ts` reads the live map,** so its second case fails once this building is on it: from the ladder's old place a bot
  now jumps out over the edge instead of climbing. With its two points at the new ladder, from (169, 0.05, 29.5) to (165.6, 1.5, 29.5), it
  passes; I played both cases on the copy. The file isn't mine, so I left it.
- For the changelog: "New: the Pool Hall can be entered from the street, by steps or a ramp, through a new Stone Portal; the locker rooms
  have doors to the court and the pool." and "Fixed: shots and falling players no longer go through the gym's curved roof."

## Decided, and still open

| | |
|---|---|
| The ramp | stays (the lead, 18:42) |
| The gables under the gym's curve | stay open |
| The two maples before the portal | Architecture moves them |
| The gym's own front | **the portal's rough stone,** my choice as you asked; without `steps-gym-front.json` it stays marble |
| The pool's ladder | on the west side, for your point 3 |
| Moved starts (157, −4.4) and (148, −4) | **open,** see "Tide's flag" above |
| A panel beside each toilet, a skirting in the north locker room | **open,** 2 blocks and 1, see "Pictures" |

## Not proven

- How it plays for people. Bots and walking bodies only, on this container.
- Whether Capture the Flag is fair with the flag on this court: twelve matches show that it works, not how even it is.
- The whole test suite; I ran the files that have to do with set pieces.
- I haven't opened the pieces in MapMaker by hand.

## Scripts

In `scripts/`; each says at its top how to run it: `walkall.sh` (three bodies over `places.json`), `headroom.mts` (over `ways.json`),
`lengths.mts` (the metres above), `exits.mts` (from the flag to the open air), `free.mts` (is a place free and level), `pass.mts` (two bodies
meet on a strip), `climb.mts` (bodies jump out of the water), `match.mts` (bots in and round this building, with `match.json`) and `ctf.mts`
(Capture the Flag, with `ctf.json`: who takes the flag, by which doors, who is held up where). `check-places.json` is the places file for the
capacity session's `check.sh`.
