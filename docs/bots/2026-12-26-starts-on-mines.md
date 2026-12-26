# Starts on armed mines, with and without the 35 points (SPAWN-ON-MINE)

26 December 2026, weapons session. `wip/spawn-on-mine` 63d7d2582 (with the Rewind Mine; the first table is bbb02470e,
before it). Bots only, 16 a match, 3 minutes, same seeds in both arms, everybody carrying two mines, which no map does.

## Deathmatch: half as many

66 pairs, 11 maps, seeds 21 to 26, half Gravity Inverters, half Proximity Mines.

| | without | with |
|---|---|---|
| starts | 8957 | 8926 |
| on an armed mine | 38 | 19 |
| lifted within 1.5 s of starting | 49 | 28 |
| dead within 3 s / 5 s | 167 / 926 | 167 / 939 |

143 starts moved, 40 m at the median; 121 of them within 10 m of an enemy (105 at the old choice), 19 dead within 5 s.
The 19 left had free starts that scored worse all the same. Early deaths: no difference to see (the range over the
matches is 31 fewer to 61 more).

## Team modes: the choice of a start is no part of it

22 pairs of Team Deathmatch, 22 of Capture the Flag, 6 of King of the Hill with those mines: no start on one, matches the
same in both arms. With Rewind Mines, with the rule, seeds 21 and 22 on 11 maps: 2 of 3773 starts, none beside a teammate.

**King of the Hill on Halcyon Station with Rewind Mines, 12 pairs, seeds 11 to 22:**

| | without | with |
|---|---|---|
| starts, of them beside a teammate | 1225, 502 | 1221, 483 |
| on an armed mine | 17 | 14 |
| of them beside a teammate | 15 | 14 |

- They stand on it as they start (caught one tick later, not a step walked), 0.5 to 1.4 m from its middle.
- Nearly all start **beside a teammate** holding the zone, where the side has laid its mines. That place is found by
  `squadSpawnSpot` and `besideMate`, which the 35 points don't touch. At the ordinary starts the rule works: 2 before, 0 after.
- With Inverters and Proximity Mines the same mode had none in 6 pairs (276 such starts). Why isn't known.

## What a Rewind Mine does to somebody who has just started

Always only the refusal: 17 of 17 and 14 of 14 (and both in the other team modes) found no place, stayed where they
were, and the mine was used up. Nobody went back into an earlier life. Two who stepped on one 2.5 and 3 s after starting
went back to their start, the oldest place of this life, as the owner's rule has it. A test holds this too
(`spawnMines.test.ts`).

## The 368 matches (06:25 UTC 26 December)
Without the rule f0ecb6a8d, with it bbb02470e; raw results on `proto/som-368`. **367 of 368 pairs are the same in everything but computing time.**
One differs: Void Yard, Team Deathmatch, seed 2, 73 kills without and 70 with the rule. All 20 limits held on both sides. The suite has no Deathmatch
for all against all; what the rule does there is in the 66 pairs above.
