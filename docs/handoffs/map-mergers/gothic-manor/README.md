# Gothic manor, step 9: fighters easy to see

**Next on top of step 9:** the larger estate with a new front, Thornwick Manor: `estate/README.md`.

30 December 2026. A draft for the lead. `steps.json`, `setup.json` and `make.ts` build this step (id `map_6sugvwe3e9`). **The play file `gothic-manor.json` is still step 6** (its lists are at commit 5c627e6d5). Pictures and times come from the software renderer; the graphics preset was read back from the page for every contrast and time given here.

## A dark soldier at 14 and 18 m

![Soldiers in five places, step 6 on the left, now on the right, High](soldiers.jpg)

*Left step 6, right now. From above: library to the windows, library before the bookcases, library before the fire, study, end of the hall.*

How far the soldier's colours lie from what is right behind them, pixel by pixel (Lab distance; more is easier to see). Mean of four shots. The library was measured again after its runners went from pale red to crimson; the study and the hall were not, no runner lies there.

| Place | High, step 6 | High, now | Low, step 6 | Low, now |
|---|---|---|---|---|
| Library to the windows, 14 m | 19.2 | 22.8 | 21.4 | 24.1 |
| the same, 18 m | 16.1 | 16.8 | 18.4 | 17.6 |
| Library before the bookcases, 14 m | 12.1 | 13.4 | 14.1 | 14.8 |
| the same, 18 m | 10.5 | 10.2 | 11.7 | 12.3 |
| Library before the fire, 14 m | 24.2 | 27.9 | 25.2 | 29.9 |
| the same, 18 m | 28.5 | 27.3 | 29.0 | 27.6 |
| Study, 10 m | 17.2 | 18.9 | 19.4 | 21.1 |
| the same, 14 m | 10.0 | 9.8 | 11.7 | 11.6 |
| Hall, 14 m | 14.8 | 20.2 | 16.2 | 20.9 |
| the same, 18 m | 11.3 | 13.8 | 13.7 | 15.6 |

**14 of 20 are as good as step 6 or better. Six are 1 to 5 % below it**, all of them the far soldier. The study is too short for 18 m.

## What changed inside

- Floor, stairs and study tiles: Oak Planks in a red-brown stain, between step 6 and step 8. Posts and gallery fronts one step up, the ceiling dark as before
- A crimson figured runner with a gold edge down the middle of the library, a darker one along the north bookcases. Two trials with other reds and darker damask on the walls together put the far soldier before the fire 15 and 8 % below step 6; with the walls left as they are it is 4 %, so they stay
- The wall bookcases in their lightest oak
- Three more sconces with their flames on the library's posts, candles on a small table under the windows
- Fire light that stops short of the people before it, a brighter lamp in the study and in the music room behind the hall

## Library

![Mockup, step 6, now on High, now on Low, step 6 and now the other way](library.jpg)

*Above: mockup, step 6 on High. Middle: now on High, now on Low. Below, towards the fire on High: step 6, now.*

## Study

![Mockup, step 6, now on High, now on Low](study.jpg)

*Above: mockup, step 6 on High. Below: now on High, now on Low.*

## Entrance hall

![Step 6 and now, on High and on Low](hall.jpg)

*Left step 6, right now; above High, below Low.*

## Front

![Mockup, step 6, now on High, now on Low, from the gate](front.jpg)

*Above: mockup, step 6 on High (its gate stood elsewhere). Below: now on High, now on Low.*

As accepted; only the caps on the gate pillars are darker.

**What the gate view costs.** Step 6 seen from the same spot takes about 425 ms on Low, today's house about 595 ms. Each group switched off and on seven times in one page:

| Part | Now | Step 6 |
|---|---|---|
| The new stone front with its trim (wall blocks) | 91 ms | 5 ms |
| Lit windows, 21 pieces (`window_lit`, `window_lit_pointed`) | about 45 ms | - |
| Fence, bare trees, lamp posts | 38 ms | 8 ms |
| Hedges | 22 ms | - |
| Walk | nothing that shows | - |

The stone front is the piece that costs most, and it is the house itself. No small part gives much back: the windows are the largest single thing one could take off, 45 of 595 ms.

## Numbers

Picture time in software, the middle one of three, the same camera inside. Times, bots and flicker check are from before the runners' last colour change, which adds no thing and no lamp.

| View | Draws High / Low, step 6 | now | Now on Medium | Picture time High / Low, step 6 | now |
|---|---|---|---|---|---|
| Library to the windows | 128 / 55 | 115 / 51 | 85 | 1633 / 1367 ms | 1433 / 1117 ms |
| Library to the fire | 143 / 72 | 142 / 72 | 103 | 1533 / 1217 ms | 1317 / 1100 ms |
| Study | 126 / 59 | 126 / 59 | 100 | 1317 / 1000 ms | 1050 / 800 ms |
| Entrance hall | 137 / 68 | 138 / 69 | 104 | 1233 / 950 ms | 1117 / 900 ms |
| Gate (two different places) | 136 / 77 | 136 / 78 | 102 | 733 / 500 ms | 817 / 583 ms |

- Inside every view is faster than step 6, by 5 to 20 %. The gate is 11 % slower on High and 17 % on Low.
- Shadow casters on High: gate 300 (277), library 303 (280), 8 % more.
- Split screen on Medium, both views together: 173 to 222 draws.
- 1,528 things in the map (1,511 in step 8, 1,566 in step 7).

## Both sides swapped

Bots, 6 against 6, 5 minutes, seeds 1 and 2; then the same with the two teams' starts exchanged.

| West : east | As built | Starts exchanged | All four |
|---|---|---|---|
| Team Deathmatch, downs | 55:53, 59:76 | 60:61, 63:64 | 237:254 |
| King of the Hill, downs | 138:86, 100:92 | 107:97, 110:104 | 455:379 |

The west still has 55 % of the downs in King of the Hill, less than before; Team Deathmatch is even. Deathmatch meets after 1.9 s; one bot in one of its matches once found no way.

**Ways:** 28 places reach each other with the floor whole; the study's rim is cut off while the floor is down, as it should be.

**MapMaker:** the final file imports without a question, saves, reopens with the same id and the same 1,528 things, and plays.

## Flicker check

Measured with the game's own tool (`e2e/flicker.mjs`, WCAG 2.3.1) on this map, High, 30 pictures a second, with Reduce flashing on and off: before the hearth, down the library, from the gate in the rain (4 s each), and in the study while the lever's floor drops and its lamp blinks (6 s). **All eight pass**: no flash in any second, no red flash. The repository's own flashing flows were not run; they don't open this map. The front's lamps were set back afterwards; they are steady.

## What is weak

- The six far spots above. The bookcases stay dark behind a soldier: books and shelves hardly take a tint
- Right under the west chandelier the runner is still a little lighter and more orange, and the boards turn from red-brown to brown there: the game caps the light and the tint is lost
- No gleam on the floor, and the ceiling has beams, not carved squares
- The hearth plays `flame.campfire`, through the piece Small Wood Fire (`kit.hall.wood_fire`): the pink one
- Lit windows on the front are closed walls inside

Not tested: a real player, a real graphics card, prepush, the content check.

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
