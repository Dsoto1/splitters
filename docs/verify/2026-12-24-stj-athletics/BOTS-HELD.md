# Two things that hold a bot, measured

25 December 2026, Athletics session, for lane B's lead, who asked at 13:43 UTC. **Numbers and a failing test only.** The bots' code is lane A's; nothing here changes it.

## In short

- **Straight down through the floor: lane A has mended it already,** in their joint bots' round (`wip/bots-round-20261225`, 6897b1ffd). It happens on other maps too, as they counted themselves. Nothing left to do but land it.
- **Behind an open door: their round doesn't reach it.** It is rare, far below your 1 %. But the cause isn't the door, and it is there on other maps too. So it is one for lane A, small and without hurry,
  best after their round has landed: that round is measured with 368 matches as it stands.

## Your questions

| | Behind an open door | Straight down |
|---|---|---|
| Where on the campus | 22 of 191 open door leaves can hold a small body: Brennock's twelve north classrooms, five in DeVarne, three in Harlan Pryce's middle, two in a corner of Aldergrove | from 38 of 572 indoor places off the bots' floor (each counted for the bodies that fit), 21 of them upstairs in Brennock |
| The standard body | only at Harlan Pryce's three doors, and the large one too | yes, all three |
| In play, starts inside Brennock, my new rows: 8 matches, 505 minutes of bots' time | twice, 12 and 11 s: **0.08 %** | never |
| The same eight seeds without my rows, 506 minutes | three times, 25, 8 and 4 s: 0.12 % | not counted |
| In play, the map's own starts: 8 matches, 554 minutes | never | never |
| The same door again and again? | no: five times, five doors, each time a small body | |
| Set down there on purpose | a small body: 14 of 22 longer than 5 s, 2 still there after 20 s | with the route it had: 27 out after 1 to 11 s, 11 killed first. If it has to plan there: in the worst of three places not out in 40 s, three tries of three; in the other two it lets go of that way after a second |
| What the bot does | runs at the door and hops, once a second | hops on the spot, once a second, or stands with no way at all |
| How it ended | all five got free by themselves | in the worst place not at all |
| Other maps | such doors only here; the cause, yes (below) | yes: 741 of 1,791 ways led through a floor, lane A's count on all 90 maps |
| **With lane A's round** | **no better:** 14 of 22, 1 still there after 20 s | **gone:** from none of the 572; out in under a second in the worst place |

The worst place lies between two rows of desks upstairs in Brennock, where only the small body gets in today. With my new rows everybody does. In the eight matches bots came between two rows nine times, 8 seconds in all, and none was held there,
so I wouldn't wait with the pieces. But it is one more reason to be glad of lane A's round.

## Why their round doesn't reach the door

Their bot looks for a way round when the nearest floor lies behind something. Behind the door it finds none. `wayRound` feels for the ground 3, 6 and 9 m away in twelve directions, and starts each ray **4 m above the bot's feet.**
In a building with storeys of 4 m that is inside the floor of the storey above. Three metres off, all twelve rays are stopped right there, in all twelve rooms. Under a ceiling lower than 4 m it finds nothing at all.

To be sure that this is the cause I let a second ray start 2 m above the feet, on a throwaway copy, wherever the first one meets something within 1.9 m. **How many bots were there longer than 5 seconds** (in the first two rows they begin their life there, without a route; in the others they are thrown there with the route they had):

| | Main | Lane A's round | With the second ray |
|---|---|---|---|
| Begin behind a north room's door, small body | 35 of 40 | 38 of 41 | **0 of 65** |
| Begin before the board, all three bodies | 32 of 108 | 15 of 129 | 6 of 135 |
| Set down in every indoor place off the bots' floor, 572 on the campus | 43 | 38 | 23 |
| of these the 61 behind an open door | 14 | 16 | 3 |

Seven of eight matches in Brennock are the same to the last number with and without that ray; the eighth is the one where a bot got behind a door. The bots' own tests pass with it (70 files, 455 tests).

**The test:** [`patches/way-round-test.patch`](patches/way-round-test.patch), on 6897b1ffd, only `botPerches.test.ts`: lane A's own dead end once more, with a ceiling over it. Today that bot never gets out, and the test is red. With the second ray it is green.

**On all 90 maps,** with lane A's round: on 14 of them there are places under a low ceiling where a search from 2 m up would find a way and today's finds none: here, on the test map and on twelve others. Of 46 bots set down there 17 were held longer than 5 seconds.
With the second ray 12, and ten of those are on Eagle Spires.

## Also seen, for lane A

- **Eagle Spires has a cause of its own.** Ten small and standard bots, set down at places like (−10.3, 43, −13.9), (50.7, 20, 57.4) and (−9.6, 20, 83): not one gets out in 20 seconds, with or without that ray. I didn't look for the reason, nor whether anybody gets there in play.
- **Before the board** in two classrooms on Brennock's ground floor a bot finds no way round and stands still. With the second ray `wayRound` finds a way from 52 of 91 spots there; with 1.5 and 4.5 m among its distances as well, from 89. That is counted, not tried with bots.

## Not proven

- Bots among bots, in Node; no player, no browser. How often it happens with players I can't say.
- Whether anybody comes to the places on the other maps.
- The two states of the code differ in more than these two things, so matches are compared by their sums.

The scripts: `scripts/leaves.mts` (the doors), `scripts/held-map.mts` (whole matches), `scripts/pockets.mts` and `pockets-out.mts` (every indoor place), `scripts/rooms-out.mts` (one kind of place in each classroom), `scripts/spots-maps.mts` (all maps).
