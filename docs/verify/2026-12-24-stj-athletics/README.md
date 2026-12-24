# The gym, the locker rooms and the pool as one building (STJ-ACCESS)

St. Jasper's, 24 December 2026, for lane B's lead. **Built on the common copy only; nothing is on the map.** Three pieces have new
choices with today's look as the default, so no map changes by itself; `steps-ways.json` sets them on the copy. The one exception is the
gym's roof (its own section below): it now stops shots on every map that has it.

**What gets longer:** the south bathroom's doorway to the lawn is walled up, as the owner asked. From the street to the south lockers it
is 28.9 m instead of 25.3 (the plan had said 6 m more, not 3.6), and from the lawn right outside that doorway 21 m instead of 7.5.

![Today and on the copy, from above](plan-today-and-built.png)

## What is new

1. **An entrance from the street.** A 3 m doorway in the pool hall's south end, in a stone portal with a round arch, two lamps, a paved
   step, and the cobbled walk carried on to it. Inside, a landing and five steps straight up to the dry deck. The portal follows the
   owner's photo of the gym's front, which I looked at: rough squared limestone, a ring of pale stones, brick in the arch. It is low and
   wide because a tall one cut through the windows beside and above it.
2. **A way without a step from the street to the deck:** beside the five steps a ramp 2.2 m wide along the south and east walls, 11.6 m
   long. The south lockers reach it without a step too. **It works and I recommend keeping it.** It takes 30 m² of the deck's south end,
   where nothing stood. It is 1 in 9.3; a real one for wheelchairs would be 1 in 12, and that doesn't fit before the water begins.
3. **A door from the court into each locker room and a small one from each to the pool,** all 2.0 m wide. The south one to the pool is
   level, the north one is four steps up.
4. **Upright everywhere.** The hall's steps start earlier and climb only 1 m under the spectators' seats. The largest body used to be
   stopped there.
5. **A dark edge on every step,** in the lockers' maroon. Without it the white steps behind the street door looked like a flat tiled wall on
   Low, and the hall's speckled ones melt into one surface today.
6. **2.0 m of deck between the hall's top step and the water.** Today it is 3.75 m, my plan had 1.3 m, and you asked me to look hard. Two
   of the largest bodies side by side need 1.9 m, and two that meet can't push each other in: players pass through one another in this game.
7. **A pair of side doors** from the south lawn, by the balcony's ladder: one open, 2.0 m, straight into the court; one shut. One door in
   the middle would look better, but the ladder stands there, and moved aside it caught the bodies going to the lockers.

Every bank of lockers, bench, shower, toilet and sink is still there. Some moved to clear the ways. The four showers are 14 % larger, so
that the largest body doesn't catch on the curtain rail when it steps in. The diving board stands 0.45 m further in, the damage boost 0.4 m.

## The flag's place and the ways into the court

(132, 0.05, 16) is free and the court's floor is untouched. Every way in is as wide as today: the front door and its three openings, the
hall's 5 m opening, the two ladders from the balcony, the mezzanine. New are the two doors from the lockers and the side door.

| Bots' shortest way to the flag's place, metres | Today | Copy |
|---|---|---|
| start (121, −24) | 84.4 | 62.7 |
| start (148, −25) | 67.9 | 58.5 |
| start (189, 0) | 67.1 | 61.3 |
| start (110, 52) | 60.5 | 60.5 |
| start (172, 1) | 48.6 | 43.0 |
| the street (170, −13) | 56.5 | 48.2 |
| the south lawn (150, 1) | 46.6 | 24.9 |

## Pictures

Each row is the same place today and on the copy. Software pictures from this container; I looked at every one.

- [Outside](pictures/1-outside.jpg), [court and locker rooms](pictures/2-court-and-lockers.jpg), [pool](pictures/3-pool.jpg),
  [from above](pictures/4-from-above.jpg), all on High; [nine of the same places on Low](pictures/5-low.jpg)

The last outside row was taken before the steps got their dark edges; a few pixels of the steps show there without them.

What I don't like in them, and left:

- **From straight across the street two maples hide half the portal,** (167.4, −7.4) and (172.8, −1.5). From the walk it stands free. The
  trees belong to the grounds, so I moved none.
- The brick round the side doors is larger and has paler joints than the wall it stands in.
- In the south locker room the old doorway's pale lintel still shows over the wall that fills it, and no skirting runs along that wall.
- The toilets stand in the open, as today; the north room's is now right beside the steps.
- In the first outside row a cut runs through the sky, and I cropped a plain blue corner off the lower right. Both show today as well, from
  (152, 0.9, −12.5) looking north-east; looking east from the same spot the street is drawn as it should be. I haven't looked into it.

## Measured

"Today" is the common copy without my steps. The building there is the one on the map but for four toilets, swapped for our own model.

| | Today | Copy |
|---|---|---|
| Street (170, −13) to the pool's deck | 40.8 m | 22.5 m |
| Street to the south lockers | 25.3 m | 28.9 m |
| Court, by the south door, to the south lockers | 15.2 m | 7.5 m |
| Court, by the north door, to the north lockers | 14.9 m | 7.8 m |
| South lockers to the pool's south end | 18.7 m | 11.1 m |
| Walks that arrive, both ways, walking and running: small and usual body | 840 of 840 each | 1,512 of 1,512 each |
| the same, large body | 529 of 840 | 1,512 of 1,512 |
| Least room over the ways, for a large body (2.12 m) | 2.00 m | 2.24 m |
| Out of the water with a jump at the wall, at the 8 places the bots use, three bodies each | 24 of 24 | 24 of 24 |
| Bots' ways from starts to goals | 1,888 | 1,888 |
| Traps for bots | 0 | 0 |
| Three matches of 3 minutes with 12 bots: into the water | 16 | 23 |
| of those beside the hall's steps | 3 | 1 |
| out again, shot in it, still in it at the end | 8, 8, 0 | 14, 9, 0 |
| times a bot came or went between deck and hall, lockers, landing | 74 | 147 |

The walks are between 21 places today and 28 on the copy, which has more doors. Of the 1,888 ways three grow by more than 5 m, the worst
from start (172, 1) to the explosive ammo, 312.4 to 322.7: it went through the south bathroom. On average they are 0.23 m shorter. In a match
every new way was used.

**More bots go into the water than today.** I played the three matches three times on the copy, each time after a change of centimetres:
27, 17 and, on the copy as it is now, 23, so 22 on average against 16. Most go in at the ladder, 14 of the 23 (today 11 of 16): the bots'
shortest way from the north deck to the south end leads down it and through the pool, today as well. One went in beside the new steps. Why
there are more I can't say for certain; about twice as many bots cross the deck. All who weren't shot got out, but for one still in the water
when the first series ended. A price on deep water in the bots' own map would keep them on the deck; that isn't mine to change.

## What it costs

| | Net | My share |
|---|---|---|
| Solid blocks | +36 (2,745 to 2,781): pool hall 22, portal 6, locker rooms 5, side doors 3; 11 of them are the steps' edges | 70 |
| Lights | +2, on the portal | 10 |
| Props, kinds, tiles | 0 | 0 props, 1 kind |

`steps-ways.json` holds 13 steps.

**The capacity session's check** (`check.sh` on commit ebd85d43, 18:31 UTC): content 9db1741a2b17; draws 127, model files 206, both as before;
solid boxes after joining 14,566 to 14,648; no way lost; no trap; least headroom 2.24 m; nobody caught or shut in. Two of its lines say
"failed", and both do so on the common copy without my steps too:

- 81 of the 96 double partitions stand. The common copy itself has 81.
- 260 of 264 walks arrive, for each body. The other four go from the north deck to the landing and the street, through the pool, and stop at
  the wall, because that walker never jumps. `scripts/climb.mts` shows that all three bodies get out there with a jump.

## The gym's curved roof (commit a79ad675)

The roof carries its own solids, as Lantern Hall's does, so every map with it gains and St. Jasper's needs no step. **The campus session's
draft with blocks over the roof isn't needed any more.** Its glass block panes I take up with the glass bands. On the common copy, shots as
a match fires them:

| | Went through before | Now |
|---|---|---|
| straight down, 31,115 | 30,602 | 0 |
| from the court out, 20,000 | 16,101 | 0 |
| from outside in, 20,000 | 18,747 | 0 |

It isn't free: after the physics joins what it can, the map has 15,096 boxes instead of 14,826. The bots' floor gains 1,065 m² on the roof,
joined to nothing, no trap.

**A correction:** I had told you I would close the two gables under the curve in the pieces. That doesn't work without changing their look:
the drawn gable is a sheet 2 cm thick, and blocks would cover it. Shots pass there only from the locker wing's own roof, where no way leads.
Closing them cleanly means a second roof model with solid gables, which is my one kind. I'd leave it.

## For whoever joins this

- Order: the pieces with their tables, then `steps-ways.json` with SEED 200. The palette pictures of Pool Hall, Pool Locker Wing, Gym
  Entrance and the new Stone Portal want making again; I ran no `content:rebuild`.
- The Stone Portal is a new piece, so the coverage map needs one: `steps-portal-coverage.json`, SEED 25. **Until then
  `coverageMap.test.ts` fails on my branch,** and only that among the 62 test files I ran (12 of them, those that
  see the new parts most, again on the final version).
- For the changelog: "New: the Pool Hall can be entered from the street, by steps or a ramp, through a new Stone Portal; the locker rooms
  have doors to the court and the pool." and "Fixed: shots and falling players no longer go through the gym's curved roof."

## For the lead to decide

| | My recommendation |
|---|---|
| The ramp | keep it |
| The two maples before the portal | move or drop them with the grounds, not here |
| The gym's own front has smooth white marble round its arch; the owner's photo shows the rough limestone the portal has now | give it the same stone. It changes what is on the map today, so the owner should see it first |

## Not proven

- How it plays for people. Bots and walking bodies only, on this container.
- Core-feel's trial with a flag on the court has not been run on this copy.
- The whole test suite; I ran the files that have to do with set pieces.
- I haven't opened the pieces in MapMaker by hand.

## Scripts

In `scripts/`; each says at its top how to run it: `walkall.sh` (three bodies over `places.json`), `headroom.mts` (over `ways.json`),
`lengths.mts` (the metres above), `climb.mts` (bodies jump out of the water) and `match.mts` (bots in and round this building, with
`match.json`). `check-places.json` is the places file for the capacity session's `check.sh`.
