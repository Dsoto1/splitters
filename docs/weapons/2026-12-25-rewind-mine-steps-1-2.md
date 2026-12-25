# The Rewind Mine, steps 1 and 2: the memory, going back, the flag and the bomb (weapons session, 25 December 2026)

Branch `wip/rewind-mine-1` from main 692049b8a. Step 1 is 1cc1db3fa, step 2 is fdd4cf080. **There is no mine yet, and nothing in the game calls this**: `Match.rewinds` is off
and only the tests turn it on. The [plan](https://github.com/dsoto1/splitters/blob/wip/rewind-mine-plan/docs/weapons/2026-12-24-rewind-mine-plan.md) and the
[cases](https://github.com/dsoto1/splitters/blob/wip/rewind-mine-plan/docs/weapons/2026-12-22-group2-choices.md) are on `wip/rewind-mine-plan`.

## What is there
- **`sim/rewind.ts`**: `Past`, one person's last 180 ticks (place, pose, on foot or swimming, health), and `settle`, which finds a place for everybody a tick sends back.
- **`Match.rewind(on)`**: each person with the mine they stepped on. All of a tick's people are decided together, before anybody moves. Whoever finds no free place keeps everything as it was.
- **`ModeLogic.rewound(c, at)`**: the mode is asked once the new place is certain, before the move. Capture the Flag and Fort Wars: the flag. Bomb and Breakthrough: a plant or a defuse ends.

## The rules and their proof
66 tests: 38 in `rewindMemory.test.ts`, 28 in `rewindObjectives.test.ts`, named by case. Every rule was taken out of the code on its own, 32 in step 1 and 20 in step 2, and each time at least one test failed.
The first pass missed three; those tests were wrong, were mended, and now fail as they should.

| Rule | Cases |
|---|---|
| Place and health of 3 s ago, never dead, never above today's most | R1 to R5, R9 |
| Ammunition, gun, reload, armour, burning as they were; speed, fall, float and a harpoon's pull end | R6 to R8 |
| Two at once, in every order; two wanting one place; one who finds none; two mines in one tick | R12, N2 |
| Skipped: foam, sandbags, a vehicle (both kinds of driving), a shut door, another body, a floor that has gone, a seat, a ladder, a jump, out of play, inside a wall | R13 to R17, R21, O1 |
| No free place: nothing changes | R18, N1, F14, M6 |
| A short life goes back to its start; each new life starts empty | R19, F15 |
| Crouched and prone places, walled-in places, water | P1 to P5, A1, W1, W2 |
| The flag: 179 ticks dropped at the mine, 180 kept; a lost one never given back | F1 to F11, F13, F16 to F18 |
| That carrier must leave its reach once; nobody else waits | F12, F12a to F12i |
| The bomb goes along, plant and defuse end | M1 to M7 |

Not covered here, as they need the mine: R10, R11, R20 and R22, and F19 (a change of host).

## What it costs
Mean time of a tick, the same match in turns of 60 ticks off and on (3,600 ticks each):

| Players, map | Off | On | The memory alone |
|---|---|---|---|
| 16, Iron Coast | 1.642 ms | 1.638 ms | 0.0005 ms |
| 16, Backwoods | 1.328 ms | 1.307 ms | 0.0005 ms |
| 64, Iron Coast | 1.993 ms | 2.009 ms | 0.0024 ms |
| 64, Backwoods | 2.393 ms | 2.458 ms | 0.0022 ms |

The differences between off and on are the noise of the measurement: the memory itself is about a thousandth of a tick. Off, it is one question a tick. It takes about 6 kB a player (the plan said 4: full
precision, so that a place comes back to the millimetre and never a hair inside a wall).
Looking for a place, nine maps with 16 bots: 0.011 to 0.021 ms each time a mine goes off; 0.42 ms on Skyward (below).

## The 368 matches
Played on main 692049b8a and on fdd4cf080 (`bot-report --suite=all --seeds=1,2 --seconds=180`), then compared value by value: **identical**. Of 682,462 recorded values only the three timings of each match differ. All 20 limits held in both.

**The tick time there read 0.86 ms on main and 0.93 ms with step 2.** The two sets ran an hour apart, so I timed both in turns, one at a time, two minutes of play each:

| Match | Pairs | Main, middle value | Step 2, middle value | The mode's own part |
|---|---|---|---|---|
| Team Deathmatch, Iron Coast | 4 | 1.96 ms | 1.97 ms | |
| Team Deathmatch, Backwoods | 4 | 1.65 ms | 1.69 ms | |
| Capture the Flag, Citadel, first set | 4 | 1.16 ms | 1.39 ms | |
| Capture the Flag, Citadel, second set | 8 | 1.18 ms | 1.17 ms | 0.0200 and 0.0200 ms |
| Capture the Flag, Apex Ring | 8 | 2.36 ms | 2.57 ms | 0.0199 and 0.0235 ms |

The first Citadel set had step 2 slower in all four pairs; eight more pairs didn't bear it out. On Apex Ring one and the same code ranges from 2.05 to 2.81 ms, and the only part of a tick step 2 adds to there, the mode's own, is at most
0.004 ms slower. So I find no cost that stands out from this machine's noise; I can't rule out one smaller than that noise.

## Where I decided, and what is open
1. **Who comes first when two want one place** (the rules don't say): whoever's memory of it is older, then the lower slot. The other gets their next place.
2. **A glider is kept.** The plan listed it among what is cleared, but it is an item somebody carries, not a state.
3. **A flag lost earlier may lie exactly where they were 3 s ago.** Then they touch it and take it, as anybody would. It isn't given back by the rewind, and F12 doesn't bar them, since no mine made them drop it. I left it so.
4. **For step 3:** a bot keeps the route it had before it was sent back. It should think anew; `bots/` was not mine to touch here.
5. **Skyward, on main already, not from this branch:** in a 60 s match with 16 bots (seed 3) the out-of-play watch put bots back 19 times, off ordinary platforms inside the map's bounds. Its towers are reached only by jump
   pads, so probably the watch finds no walking way back; I haven't traced it, nor tried it with people. Such places also count as out of play for the mine: only 69 % go back to the very spot there, against 88 to 97 % on the other eight maps.
