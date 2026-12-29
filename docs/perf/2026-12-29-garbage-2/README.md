# STJ-GARBAGE-2: what the page throws away on St. Jasper's

St. Jasper's, 32v32 CTF, Chaos weapons, High; the lead's round (10b692796), software browser with the draw calls left out, the player standing still. Two samples of 30 s (`a / b`), everything made counted, collected or not. No game code changed.

**In short:** the page makes 46.5 MB a second here, 1.25 to 1.3 MB a picture. (core-feel saw 34 at about 30 pictures a second; this ran at 37.) It has no single source. The biggest that is ours to mend is the packs' effects, a tenth. **And it is not what makes the long pictures:** a collection falls on one long picture in eight or nine.

## By part, the dearest first

| part | MB a second | share | whose |
| --- | --- | --- | --- |
| drawing the meshes (Babylon: lights, shadows, matrices bound for each) | 7.0 / 7.8 | 15 to 17 % | Babylon |
| hands and guns posed on the bodies | 5.4 / 5.7 | 12 % | lane A |
| clips playing and starting | 5.1 / 4.6 | 10 to 11 % | lane A (`wip/clips-kept-20261229`) |
| the packs' effects (`godotVfx.ts`) | 4.4 / 5.4 | 9 to 12 % | **ours** |
| many small ones in the frame (projectiles, minimap, steps, the liquids' wake), none over 0.3 | 5.3 / 4.7 | 10 to 12 % | mixed |
| bodies (`updateAvatars`), a third of it in the function itself | 3.6 / 3.4 | 8 % | lane A |
| the rest of the effects (fires, blood) | 2.3 / 1.6 | 4 to 5 % | mostly **ours** |
| choosing what to draw | 1.9 / 2.2 | 4 to 5 % | lane A |
| debris and ragdolls (STJ-BODIES) | 1.8 / 2.1 | 4 to 5 % | **ours** |
| impacts and blasts as they begin | 1.7 / 2.3 | 4 to 5 % | mixed |
| shadow maps and other pictures made first | 1.6 / 1.4 | 3 % | mixed |
| messages from the match | 1.3 / 1.2 | 3 % | core-feel |
| marks (`splatDecals.ts`) | 1.1 / 1.2 | 2.5 % | **ours** |
| the rest | 3.2 / 2.1 | 5 to 7 % | |

## By function, only what is ours

| function | MB a second | why (read in the code, not proven) |
| --- | --- | --- |
| `step` and `sampleCurve` (`godotVfx.ts`), once and up to nine times a particle | 3.0 / 4.0 | fractions passed in and handed back: the browser puts each in a small object of its own |
| moving the debris boxes (`view.ts`, `updateEffects`) | 1.1 / 1.3 | a new turn, and places read as new objects, for every chunk, lying still or not |
| going through the marks (`splatDecals.ts` `refresh`) | 0.6 / 0.7 | an object a mark a picture |
| `heatHaze.ts` `update`, itself | 0.4 / 0.2 | not looked into |

## Collections and long pictures

30 s without the sampler, 1,331 pictures, median 19 ms:

| | |
| --- | --- |
| collections | 47, all small ones, 5.4 ms each, the longest 9.1; no big one |
| their share of all time | 0.8 % (0.19 ms a picture) |
| pictures over 33.3 ms | 162; a collection in 19 of them; 12 would have stayed under without it |
| pictures over 50 ms | 4; a collection in 1 |
| of the time the pictures over 33.3 ms lose against the median | 4 % is collections |

So all the garbage gone would give 0.2 ms a picture and take away about one long picture in fourteen here. One stretch on my machine; the owner's Chrome may collect at another pace.

## What I would change

1. **The effects' particles:** `step` and `sampleCurve` keep their numbers in one shared array instead of passing them. 3 to 4 MB a second (7 to 9 %), the same picture to the last number (a test compares the buffers). Small and safe.
2. **The debris boxes:** a chunk asleep is not read again, and the turn is filled into the one it has. About 1 MB a second, and part of the 0.2 ms in STJ-BODIES' third row. It goes with that task.
3. The marks' object a picture: 0.6. Only along with other work there.

None of it for the 45 pictures a second by itself; STJ-BODIES gives more.

## Built (12-29, `wip/bodies-cost`): 1, and 2 with STJ-BODIES

The same measurement after it, on the round with the seven new characters: `step` and its curves 3.0 / 4.0 MB a second before, 0.3 / 0.4 now; the packs' effects as a whole 3.6 / 4.7 before, 0.8 / 1.1 now. The page as a whole makes 46.5 / 44.1 MB a second: what is saved hardly shows in it, as other parts differ by as much from fight to fight. Every effect gives the same buffers as before, to the last digit.
