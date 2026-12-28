# When a kept shadow square is drawn again (28 December 2026)

Part of the owner's 45 frames a second, and fewer stutters, at St. Jasper's on High (STJ-FRAMES). Switches: `?perfoff=shadowadd`, `?perfoff=proxyjoin` (each as before). Code: `packages/client/src/game/shadowCache.ts`, `stillCasters.ts`, `shadowProxy.ts`, one call in `view.ts` behind the loading screen.

## What was wrong

High keeps the sun's shadows of everything that stands still in three squares round the player (18, 51 and 277 m) and draws only what moves on top. Now and then a square is drawn again whole: when the player has walked far enough, every 240 pictures to be safe, and whenever something came to rest or moved off in it, a door anywhere on the map for the largest square.

Measured in a Chaos fight of 64 at St. Jasper's (High, 2400 × 1197, 150 seconds, 5,707 pictures; draw calls counted, not made): 224 pictures drew a square again. They kept the page busy for 35.6 ms on average against 22.4 for the others.

| Square | Why | Times | Draws each time |
|---|---|---:|---:|
| near | the player walked | 87 | 49 |
| near | the 240 pictures were over | 14 | 44 |
| middle | the player walked, or looked through another field of view | 42 | 127 |
| middle | the 240 pictures were over | 16 | 133 |
| far | something came to rest or moved off | 53 | 174 (at most 203) |
| far | the 240 pictures were over | 15 | 182 |

A picture of that fight had about 340 draws, so a far square drawn again made it half as dear again, once every three seconds.

## What changed

**What comes to rest is taken in alone (`shadowadd`).** The kept depth is still right then, it only lacks the new thing. So the thing is drawn on top of it and the result is kept; nothing else is drawn again. A thing that isn't ready to be drawn yet comes a picture later.

**Fewer pieces in a square (`proxyjoin`).** The still casters are merged per 48 m square, but in up to nine batches as the level's parts arrived while loading, and once for each way a triangle is wound: 205 meshes on 80 places. They are joined into one set behind the loading screen now, with every triangle wound the same way.

## Afterwards, in a second fight of the same kind

Same place, setting and length (150 seconds, 5,311 pictures). Two fights are never alike: the player walked more in this one.

| | Before | Now |
|---|---:|---:|
| Far square drawn again because something came to rest or moved off | 53 times, 174 draws each | 14 times, 101 draws each (only for what moved off) |
| Things that came to rest, taken in alone | – | 28 |
| Merged shadow meshes | 205 | 84, on the same 80 places |
| Middle square, the player walked | 127 draws | 107 |
| Draws for squares drawn again, spread over all pictures | 4.3 a picture | 3.5 a picture |

So the dear ones, a far square in one picture, come about once in ten seconds instead of once in three, and cost less. How many milliseconds
that is on a graphics card isn't known; the draws are what carries over.

## Is the picture the same?

Compared inside one Chaos fight of 64 on High, with the clock held: four directions from one place with the squares as kept, then every square
drawn anew on the same ground, and the four directions again (2400 × 1197 points; a point counts as changed from 4 of 255 on).

| | Places | Taken in | Places with a changed point | Most in one direction |
|---|---:|---:|---:|---:|
| Nothing had been taken in | 9 | 0 | 5 | 174 points, 188 of 255 |
| Things had come to rest and were taken in | 7 | 29 | 2 | 74 points, 68 of 255 |

So a kept square differs from a fresh one by a few dozen points of 2.9 million with or without this step. What those points are wasn't found
(small things that cast only near the player are a guess: the square was drawn from where they stood then); a third run meant to name them ran out
of time.

**Not built:** letting a thing that moves off often (a door people keep using) wait longer before it is taken in again. Worked out on this
fight's own list, it would have saved 2 of the 14.
