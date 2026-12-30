# Gothic manor, step 5: weak lamps, warm pools

30 December 2026. A private preview for MERGER-FIVE. Nothing in `maps/` is touched, no format number. The map is made from a blank one with 1,671 of MapMaker's own steps (`steps.json`), plus the things and rules a map maker sets by hand (`setup.json`). It uses five new kit pieces that aren't on main yet ([PIECES.md](PIECES.md)).

![The board, step 4 on High, now on High, now on Low: library both ways, study, front from the gate](beside-board.jpg)

From the left: the board, step 4 on High, now on High, now on Low. Software renderer. Two soldiers in dark clothes stand in each view.

![Wine cellar, study, upper southeast room, upper west room, upper north room, the hole](other-rooms.jpg)

Now, on High: wine cellar, study, the upper southeast room; below them two more upper rooms and the hole in the study's floor.

## What changed since step 4

Step 4's lamps stood at up to 5. The shader adds all lamp light and cuts each colour at 1 before the texture, so strong warm lamps ended as flat white. Now no lamp is above 2.4.

| Asked for | Now |
|---|---|
| Study first | Torch 1.3, ceiling lamp 0.9. The wall has a warm pool with a falling edge, and the red is brick, no longer pink. The damask is the ivory one, tinted `#7c3430` |
| Paler floor and panelling | Cedar in `#ffe0d0`, panels in `#ffe0c8` |
| Library | Torches 1.3, table lamps 1.2, fire 1.4, aisles 0.9. The wide lamp in the middle is gone. The chandeliers stand at 1.5, not 0.5 to 0.8: at 0.7 the middle of the floor was nearly black. The stair got a lamp at its foot and cedar treads |
| Fighters at 17 m | Clear on Low before the fire and the books; before the tall windows weaker, but still readable |
| Study's hole | A warm lamp right under it. The joists show, hardly any glow comes up |
| From the gate | 12 pale blinds with a lit board behind them. The windows glow, more cream than amber |
| Posts by the entrance | The two in the way are 0.30 m thick, before 0.42 m. The nearest fills about an eighth of the view, before about a sixth |

## The plan

![Floor plan of the three levels](plan.png)

- **The trap:** lever 1 sounds a buzzer, shows a message and makes the study's lamp blink once a second. After 3 seconds a floor of 8 × 8 m drops into the wine cellar. It comes back after 20 seconds.
- **The way out:** the bookcase opens with the floor and stays open until the floor is back. The kitchen stair and the chapel stair are always open.
- **The bookcase alone:** a sconce in the study and a lever at the top of the stair each open it for 10 seconds.

## Measured on this map

| Check | Result |
|---|---|
| Ways between 24 places: at the start, bookcase shut, floor gone, floor back | every place reaches every other, each time |
| Draws, two soldiers in view | High: library 139 and 155, study 138, front 144. Low: 62, 79, 64, 80 |
| Bot matches of 12, one per mode, 5 minutes, same seed (step 4) | Team Deathmatch 65 to 56 (66 to 62), King of the Hill 154 to 87 (144 to 92) |
| First hit (step 4) | Team Deathmatch 5.7 s (5.7), King of the Hill 2.9 s (3.1) |
| Bots held up for a moment (step 4) | 26 and 14 times (28 and 11); no bot without a way |

Deathmatch was not run again. After the matches only lamps changed.

## Weak points, seen

- **The floor is still much darker than the board.** The pools read on the red walls, hardly on floor and shelves. Lamps can't lift a surface above its own texture, so more needs a paler floor. Oak planks were tried: bright enough, but yellow.
- The study's long wall is now a strong, even red; the board's is darker with small pools.
- The library's ceiling and the cellar's corners are nearly black.
- The blinds look greenish yellow from inside the southeast room.
- A strip of the cellar's ceiling is orange: the underside of the study's boards, which must match the study's floor.
- The study's lever still glows white; it is the game's own button.
- King of the Hill leans west (154 to 87). Left for that mode's pass, with Deathmatch's first hit.

Not tested: a real player, frame time on a real machine, import into MapMaker, two views on one screen, a full match's draws.

## What a player can't build today

- **A chandelier that falls and hurts.** The crusher's Look offers a steel press and falling rocks. A third look that shows `kit.manor.chandelier` (made to its size, 3 × 3 m) needs a new value in the map's schema and a few lines where the game draws it. The question is with the format's owner.
- **A falling floor without a red edge:** the game draws a red frame on every trapdoor block. The small boards beside the hole are plain blocks that vanish; the big one under the rug swings.

## Make the map again

Take `wip/pieces-20261230` at 664682df5, put `library-pieces.patch` and then `library-palette.patch` on it and run `node tools/content/kitprops.mjs`. Copy this folder to the same place in that checkout, then run there: `PLAY=setup.json node --experimental-transform-types --no-warnings make.ts steps.json map.json`. The map measured here was made on that commit with the same steps.
