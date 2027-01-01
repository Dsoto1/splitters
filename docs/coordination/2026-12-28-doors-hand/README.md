# MODULAR-DOORS, core-feel's first part: doors by hand

`wip/doors-hand` 928a2095c, two commits on main 1758f7774. (A third, 6fdad4a93, the vehicles, waits for the owner's choice and does not land with them.) No swing size, shot collision, default, map format or message changed.

**What was already right** (now held by tests): one press leaves the door as set, with nobody near; a door never shuts on a player or NPC in its doorway, it waits and shuts once they are out.

**What was wrong, and is mended**
- The prompt went by how far the door is, Use by the way it was last set going. While a door moved, and as long as somebody held a shutting one open, it said Close while Use opened it. It now says what Use will do, also for whoever joins while a door moves.
- The shutting was heard when it was told, not when it happened. Held open, it is now heard once it really begins to shut.
- A door worked by hand clicked like a button as well. It is heard itself; a refused one still sounds refused.
- One sound for every look. Saloon, oak and arched doors now have wood, vault and portcullis iron; sliding and blast keep theirs. All were in the game already (Sonniss, provenance recorded), no new file. A map loads only its own doors'.

**The list of what is near.** Only a map's doors and buttons are looked through, found once, not all its things for every picture. They stand still, so the list needs no renewing as you walk. The same answer as before at 60 places round every door and button of four maps, two of them with moving platforms. A call on my machine:

| map | things | before | now |
| --- | --- | --- | --- |
| St. Jasper's | 5,995 | 0.065 ms | under 0.001 ms |
| Neon Galleria | 1,017 | 0.015 ms | under 0.001 ms |
| Sandfall Colosseum | 609 | 0.009 ms | under 0.001 ms |

**Played in the page** (Low, one player, Sandfall Colosseum's gate, as it is and as oak): open, shut, left alone 7.5 s, told to shut with me in the doorway, pressed again, stepped out. Prompt and sounds were right at each step, and the door's sounds were loaded before the first press. Oak, after I stepped out:

![The oak door shut](oak-shut.jpg)

**Checked:** 73 neighbouring test files, all right after the two mends below; 15 new tests, 6 of which fail on the old code; types clean on both packages. No prepush, no check.

**To know**
- The first commit (949301691) was pushed with five failing tests of mine; the second mends them. Take the two together.
- `audio.test.ts` keeps a list of sounds that may load late because the match asks for them. The doors' sounds are added to it, as the engines' and clocks' were.
- I cannot listen here: the sounds are chosen by name, length, onset and level. Somebody should hear oak, saloon, arched, vault and portcullis once; swapping one is a word in `game/doorSounds.ts`.
- Pressing Use again on a door held open plays its opening sound, though it never moved: kept as the answer to the press.
- **Vehicles, 6fdad4a93 (22:50 UTC):** a door, by hand or automatic, waits for a vehicle standing where its leaves go. Before, it shut through one at rest and threw one that had just stopped into the wall. One beside the doorway, or a wreck, holds nothing. The vehicles are asked for only while a door shuts. Nine tests, eight fail without it.
- **Open with the owner (VEHICLE-DOOR, QUEUE, choices of 22 December, number 5):** with this, one empty buggy holds a gate open for as long as it stands. The pick put to the owner then was to roll an empty one out and wait only with somebody aboard or both sides blocked. Not answered; the lead asks now (23:37 UTC).

**Files:** `sim/scenario.ts` (`pickUsable`), `game/{doorSounds,scenarioState,usePrompt,sessionAudio}.ts`, `session.ts` (three lines and an import), tests, SCENARIO.md, AUDIO.md, CHANGELOG.
