# EFFECTS-REUSE and EFFECTS-SPIKE

`wip/bodies-cost`, off our round 922d7c1b8. St. Jasper's, High, software browser with the draw calls left out. My machine is not the owner's: read what falls against what, not the milliseconds.

**In short:** the spike comes from several blasts in one picture, and the dearest thing in them is not the explosion but the **marks they lay on the ground**, above all the burning patches of fire bombs. Both changes together take four fire bombs in one picture from 34 to 8 ms, seven from 49 to 16. One part of the owner's 121.7 ms picture they can't mend: a picture in which the page waits for the graphics card also shows its wait as "effects".

## What a spike is made of

The 32v32 Chaos fight with the eye put into the thick of it every four seconds, 80 to 90 s, four runs. Effects take 4 to 5 ms a picture, 13 to 18 in the worst one in a hundred, 48 to 81 at the very worst. The owner's case, about 30 effects playing with 16 lasting ones, came up by itself, at 17 to 50 ms.

Two kinds:

1. **Real work.** Up to seven blasts in one picture (near the camera all of them are drawn at once, by design). One such picture: 50 ms, of it 18 marks 16.5, 35 puffs of dust 9, new meshes 4. A mark costs 1.2 to 1.9 ms, two thirds of it finding the surfaces under it. The ground marks of blasts were already spread over pictures; the burning patches were not: three a fire bomb.
2. **Waiting.** Pictures with nothing new in them and 23 to 33 ms in a single function; in a quiet match, once in a while, up to a second. A profile puts all of it in one call to the graphics card (filling a buffer or a texture). It comes without the changes too (in runs of the same length the five longest waits were 0.7 to 1.1 s without them, 0.3 to 1.0 with). Effects fill more buffers than anything else in a picture, so a wait often lands there.

The owner's picture had 67 ms outside the page's own work besides the 28 in effects. That fits the second kind, or both at once; the recording can't tell them apart.

## What was built

- **An ended explosion's parts make the next** (`godotVfx.ts` `PiecePool`, `?perfoff=fxreuse`): its meshes, their shapes on the card and the buffers. Parts of one shape serve any effect. At most 256 are kept, 32 of a kind, outside the scene; they go with the scene and with a lost graphics context.
- **Burning patches over a few pictures** (`blastMarks.ts`, `?perfoff=patchspread`): in each picture a sixth of those waiting at least, more while the picture's time for marks lasts. One bomb's three lie within three pictures, seven bombs' within twelve. They are for the eye only: what burns a player is the match's.

## The same bursts, before and after

A quiet match (2 bots), fire bombs 9 m round the eye in one picture, five rounds each, medians, both in turns in one page:

| fire bombs in one picture | effects in that picture, before | after | over 12 pictures, before | after |
| --- | --- | --- | --- | --- |
| 1 | 9.3 ms | 6.0 | 29 | 34 |
| 4 | 34.2 | 7.9 | 67 | 40 |
| 7 | 49.2 | 15.8 | 98 | 69 |

Meshes made for four: 32 before, none after. A single one is no lighter over twelve pictures, only its first picture is.

## The picture

Four fire bombs, pictures 1, 2, 3, 4 and 6, 10, 20, 45 at 30 a second; in each pair before above, after below. After is shown at its slowest (no time left for marks in any picture): 2 of 12 patches lie in the first picture, all by the tenth.

![Before and after](four.jpg)

Tests: every effect of three packs draws the same numbers from used parts as from new ones, picture by picture (`fxReuse.test.ts`); the eleven packs' stored pictures match as before (`godotVfxReuse.test.ts`).

## Not done

- Oil, goo and fire areas lay their mark at once too (2 to 11 ms). They are in the weapons session's file (`arsenalVisuals.ts`).
- Finding the surfaces under a mark is the largest single cost left: a blood drop of 20 cm asks some 30 meshes.
