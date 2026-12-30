# Gothic manor, step 8: the front finished, and the inside

30 December 2026. A draft for the lead. `steps.json`, `setup.json` and `make.ts` build this step (id `map_6sugvwe3e9`). **The play file `gothic-manor.json` is still step 6** (its lists are at commit 5c627e6d5). Two soldiers in dark clothes stand in every picture. Software renderer.

## Library

![Mockup, step 6, now on High, now on Low, step 6 and now the other way](library.jpg)

*Above: mockup, step 6 on High. Middle: now on High, now on Low. Below, towards the fire on High: step 6, now.*

- Dark red-brown boards on floor, stairs and gallery: Cedar, tinted red, instead of Oak Planks. Pillars, beams and casings in dark panelled wood instead of grey walnut
- Fewer overlapping lamps, so candles and hearth make warm pools
- A carved stair: newel post, a baluster to every step, a moulded string board; the hall's stair has the same rails
- Two reading tables with candles, carved chairs and a rug, red leather chairs by the fire, a carpet half as wide again, a portrait over the hearth (it was hidden in the wall before)

## Study

![Mockup, step 6, now on High, now on Low](study.jpg)

*Above: mockup, step 6 on High. Below: now on High, now on Low.*

The same wood, also on the falling floor; deeper red walls; a chair to read in beside a candle, clear of the lever.

## Entrance hall

![Step 6 and now, on High and on Low](hall.jpg)

*Left step 6, right now; above High, below Low. The mockup has no picture of the hall.*

A runner from the door to a wall of books between two flames, a longcase clock, a chair by a candle.

## Front

![Mockup, step 6, now on High, now on Low, from the gate](front.jpg)

*Above: mockup, step 6 on High (its gate stood elsewhere). Below: now on High, now on Low.*

- Windows amber: two new pieces, [window-pieces.patch](window-pieces.patch) and [PIECES.md](PIECES.md)
- Trim sandy instead of white; the walk in lighter, mid-toned stone, so a dark soldier stands out
- A bookcase where the red wall looked like a door
- No more objects: 1,511 things in the map (1,566 in step 7, 1,283 in step 6). The four lamps at gate and door are two now

## Numbers

Picture time in software, the middle one of three. Inside it is the same camera in both steps.

| View | Draws High / Low, step 6 | now | Now on Medium | Picture time High / Low, step 6 | now |
|---|---|---|---|---|---|
| Library to the windows | 128 / 55 | 118 / 51 | 90 | 1633 / 1367 ms | 1400 / 1033 ms |
| Library to the fire | 143 / 72 | 144 / 72 | 109 | 1533 / 1217 ms | 1300 / 950 ms |
| Study | 126 / 59 | 128 / 59 | 102 | 1317 / 1000 ms | 1133 / 767 ms |
| Entrance hall | 137 / 68 | 141 / 70 | 105 | 1233 / 950 ms | 1133 / 883 ms |
| Gate (two different places) | 136 / 77 | 137 / 78 | 103 | 733 / 500 ms | 883 / 600 ms |

- **Inside every view is faster than step 6**, by 7 to 24 %. **The gate is slower, by 20 %**, at the same draws. Its outdoor lamps make up much of it: without all six, Low took 550 ms; two of them were joined into one at the gate and two at the door.
- Shadow casters on High: gate 300 (277), library 304 (280): 8 and 9 % more, inside the 10 % allowed.
- Split screen on Medium, both views together: library 170 and 216 draws, gate 224.
- The gate's Medium and split-screen counts: Medium was taken before the lamps were joined, split screen after.

**Ways:** 28 places reach each other with the floor whole. While the study floor is dropped, its rim is cut off, as it should be. Library to gate 42 m.

| Bots, 6 against 6, 5 minutes, seeds 1 and 2 | Step 6 | Now |
|---|---|---|
| Team Deathmatch, west : east | 62:59, 73:78 | 68:59, 56:77 |
| Deathmatch, downs | 120, 137 | 123, 130 |
| Deathmatch, first hit | 2 and 1.5 s | 1.9 and 1.9 s |
| King of the Hill, west : east | 162:79, 139:115 | 120:88, 117:95 |
| No way found | 3 in one Deathmatch | none |

King of the Hill leans west less than it did, and still leans. Deathmatch still meets within 2 s.

**MapMaker:** the file imports without a question, saves, reopens with the same id and the same 1,511 things, and plays (11 fighters seen).

## What is weak

- **In the library a dark soldier at 14 to 18 m is harder to see than in step 6**, because the floor behind is darker. Stronger chandeliers don't help: the game caps the light, and the floor only turns brown.
- The library is still darker and flatter than the mockup, and nothing shines: no gleam on the floor.
- The ceiling has beams, not carved squares. The tables are plain trestles.
- The fire in the hearth burns pink; that is the game's own fire effect at this size, the small torches are orange.
- Under the brightest lamps the boards turn from red to brown.
- Lit windows on the front are closed walls inside.
- The amber windows' lead bars thin out unevenly from the gate.

Not tested: sides swapped, a real player, a real graphics card.

## For lane A: 12 panes that hold bots up

[panes-case.json](panes-case.json) is step 6 with 12 blocks of Bulletproof Glass, 6 cm thick, close behind the arched windows of the east and south walls, both floors (`window_amber_1` to `window_amber_12`). Step 6 without them is `gothic-manor.json`.

| Deathmatch, 5 minutes, 6 against 6 | Seed 1 | Seed 2 |
|---|---|---|
| Hold-ups with the panes | 84 | 82 |
| of these within 2 m of (-25, 9) and (-25, 11), behind the shut bookcase | 33 | 43 |
| Hold-ups without the panes | 38 | 48 |

Seeds: 1 and 2 of the bot script, one match of 300 s each, on 664682df5 with the library pieces. The bookcase stands 31 m from the nearest pane. The cause is not known. The map needs the five library pieces.

---

# Step 6: storm dusk, oak floor, deep red

30 December 2026. A private preview for MERGER-FIVE. Nothing in `maps/` is touched, no format number. The map is made from a blank one with 1,654 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`). It uses five new kit pieces that aren't on main yet ([PIECES.md](PIECES.md)).

![The board, step 5 on High, now on High, now on Low: library both ways, study, front from the gate](beside-board.jpg)

From the left: the board, step 5 on High, now on High, now on Low. Software renderer. Two soldiers in dark clothes stand in each view.

![Wine cellar, study, upper southeast room, upper north room, front, the hole](other-rooms.jpg)

Now, on High: wine cellar, study, the upper southeast room; below them the upper north room, the front, and the hole in the study's floor. Rain inside a room is a fault of the still camera; it isn't there in the pictures with soldiers.

## The play file

**[gothic-manor.json](gothic-manor.json)**: "Gothic Manor (private preview)", for Team Deathmatch, Deathmatch and King of the Hill, 8 to 14 players.

- **Needs** five kit pieces that are not on `main` yet: bookwall, chandelier, curtains, library ladder and longcase clock ([library-pieces.patch](library-pieces.patch)). Map format 83. Hold the file back until they are in the owner's version.
- **To play:** in MapMaker choose File, "Import file…", then ▶ PLAY TEST.
- **Its own id.** Until now the build gave it the id of the River Gallery files, which the owner may have saved; it would have landed on top of them. It is built again with a new one; things and rules are the same.
- **Import tested** beside both River Gallery and both new Dyers' Landing files: imported and saved without a question, opened again with the same id and the same things, then a play test with bots began.

## What changed since step 5

| Asked for | Now |
|---|---|
| Hour of day | 19:48 with heavy cloud (0.9). 18:18, 18:48 and 19:18 were tried in one page load. The sky is violet-blue instead of black. **Dusk does nothing for the rooms:** the sky's light is 0.52 at every hour tried |
| Floor | Oak planks in `#dc9480`. This is what made the library readable. Red-brown at the edges; where the lamps overlap it is honey yellow, because full light washes the tint out |
| Red walls | Damask in `#5c2624`. Floor and books come first now; only the wall over the fireplace is still bright |
| Entrance | The two posts between the door and the room are gone; the gallery stands on the other nine. All 24 places still reach each other |
| Amber blinds | Yellow, not amber. The engine adds a tint to a glowing material, so it can't darken the pale yellow. **Amber glass in front was tried and taken out:** with 12 more panes, bots got stuck behind the shut bookcase, 25 to 39 times a match |
| Darker, less green grass | Ground theme "Woodland" |
| Chandeliers | 1.2, before 1.5, because the new floor is brighter |

No lamp is above 2.4 since step 5. The shader adds all lamp light and cuts each colour at 1 before the texture, so stronger lamps only turn white.

## The plan

![Floor plan of the three levels](plan.png)

- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds.

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Draws, two soldiers in view | High: library 131 and 146, study 127, front 138. Low: 57, 74, 59, 77 |
| Fighters at 17 m on Low | Clear before the fire, the books and the tall windows |
| Team Deathmatch, 12 bots, 5 minutes, two seeds | 62 to 59 and 73 to 78 |
| Deathmatch | 120 and 137 kills |
| King of the Hill | 162 to 79 and 139 to 115 |
| First hit | Team Deathmatch 5.7 and 8 s, Deathmatch 2 and 1.5 s, King of the Hill 2.6 and 2.9 s |
| Bots held up for a moment | 26 and 32, 38 and 48, 9 and 5 times; in one Deathmatch bots found no way three times |

The draws and pictures of library and study are from the build with the amber panes; nothing else changed after them. The front and the bot matches are from the final map.

## Weak points, seen

- The library's floor is yellower than the board's dark red-brown.
- The library's ceiling and the cellar's corners are nearly black.
- The blinds stop short, so red wall shows under them from the gate.
- The hole in the study shows lit joists, but no glow.
- A strip of the cellar's ceiling is orange: the underside of the study's boards, which must match the study's floor.
- The study's lever still glows white; it is the game's own button.
- King of the Hill leans west (162 to 79 and 139 to 115). Left for that mode's pass, with Deathmatch's first hit.

Not tested: a real player, frame time on a real machine, two views on one screen, a full match's draws.

## What a player can't build today

- **A chandelier that falls and hurts.** The crusher's Look offers a steel press and falling rocks. A third look that shows `kit.manor.chandelier` (made to its size, 3 × 3 m) needs a new value in the map's schema and a few lines where the game draws it. The question is with the format's owner.
- **A falling floor without a red edge:** the game draws a red frame on every trapdoor block. The small boards beside the hole are plain blocks that vanish; the big one under the rug swings.

## Make the map again

Take `wip/pieces-20261230` at 664682df5, put `library-pieces.patch` and then `library-palette.patch` and `window-pieces.patch` on it and run `node tools/content/kitprops.mjs`. Copy this folder to the same place in that checkout, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`. The map measured here was made on that commit with the same steps.
