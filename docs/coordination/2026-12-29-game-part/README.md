# GAME-PART: what the page's "game" part of a picture is made of

2026-12-29, core-feel session (lane B), main 839a512d35. Only measured, nothing built.

**How.** St. Jasper's, Chaos CTF, 64 fighters, High, at most 34 pictures a second; the player runs at the nearest foe and fires (middle distance 14 to 15 m).
Drawing calls do nothing, so the page isn't held up by software drawing. Every piece the picture's own function calls was timed by itself, three stretches of
60 s (`game3.mjs.txt`); in another match of the same kind functions were sampled, 60 s for time and 60 s for memory (`game1.mjs.txt`).
**Not the same fight replayed:** all pieces of a picture are timed in that same picture, so they compare with each other without it. For a before and after it will be needed.
The timing itself adds to the part: 2.8 to 3.05 ms with it, 2.46 without. The owner's recording says 1.49, about half of the timed figure, so **halve the table for the
owner's machine** (an estimate; the sounds' share may differ, the browser's sound parts are not our code).

## The table

| Piece of "game" | ms a picture here, three stretches | mean | memory, KB a picture |
|---|---|---|---|
| Sounds: reports on their way 0.32, steps of others 0.28, beds, engines, fires | 0.79, 0.73, 0.74 | **0.75** | 12 |
| Your own walking worked out ahead of the match (2.3 moves a picture 0.19, rays, put right 0.1) | 0.36, 0.36, 0.38 | 0.36 | 50 |
| Pickups turning and bobbing 0.23, dropped guns 0.09 | 0.33, 0.32, 0.33 | 0.33 | 15 |
| Shots in the air (a quarter to a third of it lying inverters' chunks) | 0.18, 0.19, 0.21 | 0.20 | 22 |
| Vehicles and turrets (two fifths of it rays for the ground under them) | 0.20, 0.16, 0.20 | 0.19 | 16 |
| Flags' marks, prompts, warnings | 0.19, 0.16, 0.17 | 0.17 | 8 |
| Breakable props: all of them looked through every picture | 0.11, 0.11, 0.12 | 0.11 | 0 |
| Inputs sent, others' places, splashes, pads, your gun's sway | 0.22, 0.20, 0.19 | 0.20 | 38 |
| Left over: the picture function's own lines (0.26 by the sampler), the HUD's small calls inside it, the timing | 0.67, 0.57, 0.66 | 0.63 | 3 |

Memory: about 160 KB of 1,400 KB a picture in all. Nothing to win there. (Memory by hand from the sampler's list, rounded.)

## What stands out: starting a sound

A sound costs **0.21 to 0.25 ms to start** here, and 3.6 to 4.4 a picture start in this fight: **0.87 to 0.91 ms a picture**. More than the table's row, because sounds start in
three places: 0.53 inside the picture's function (part of that with the effects' start), the rest where messages are read. Asking for a sound that isn't played costs next to nothing (6 a picture, 0.02).

Almost all of it is the browser making the sound's parts anew: the place in space (0.17 ms of itself, the larger half), a filter, two volumes, the player.
Tried alone in an empty page with the same parts and settings (`audiobench.mjs.txt`, three rounds in turns):

| | made anew | the finished sound's parts used again |
|---|---|---|
| ms a sound | 0.26, 0.22, 0.22 | 0.11, 0.06, 0.07 |

So about 0.15 ms a sound, **about 0.55 ms a picture here, by the same halving 0.25 to 0.3 for the owner**, of which about 0.6 shows under "game" and the effects' start, the rest under messages.

## Worth a change

1. **SOUND-REUSE** (0.2 ms or more): a sound that has ended gives its filter, volumes and place to the next one. Only the player is new each time, as the browser demands.
   File: `packages/client/src/audio/audio.ts`, `play` and the end of a voice, one name in `perfSwitches.ts`. The file's last work is lane A's lead's (12-27); no claim on it stands open that I found.
   To prove: the same list of sounds rendered both ways sample for sample (nothing of the last sound left in the parts), the voice limits, a sound cut short, a shared screen's ears; then the fight, replayed.
2. **Three small ones in `view.ts`** (together about 0.15 to 0.2 ms here, 0.1 for the owner, so below the line): breakable props only when the match changed one; no rays under a vehicle that stands still;
   inverters' chunks only near you. Not proposed unless someone is in those lines anyway.

Left alone: your own walking (it is the prediction, and 0.19 ms for 2.3 moves is what the physics engine takes), pickups (already copied less often far away).

## The three small ones: under the line (12-29, later)

Breakable props looked through only when the match changed one was built and measured: `wip/view-small` 9b836f6cc, switch `propstates`, 4 tests. St. Jasper's, 64 fighters, 24 stretches of 5 s in turns in one page: **0.096 → 0.007 ms a picture**, every prop drawn as the match has it. That is 0.09 here, **0.045 for the owner: under the 0.05 set as the limit**, so it is not proposed. The branch stays, it does not land.

The other two are smaller by the table above and were not built: rays under vehicles at most 0.08 here (0.04 for the owner, and only the standing ones would be saved), inverters' chunks at most 0.07 (0.03).
