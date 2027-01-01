# Thornwick Manor: the estate round the Gothic Manor

1 January 2027. A private preview. Nothing in `maps/`, no code, format 83. All pictures and times come from a software renderer.

| | |
|---|---|
| Play file | `thornwick-manor.json`, "Thornwick Manor (private preview)", id `map_7hgl8pvz44`, release revision 2, 2,126 things |
| Needs | the manor's kit pieces on main and the willow (`../willow.patch`, `../PIECES.md`) |
| Starts from | step 9 (`../steps.json`), with the gallery's sconce and two corner posts |
| Made by | `PLAY=setup.json node --experimental-transform-types make.ts steps.json out.json` in this folder: 2,489 of 2,489 MapMaker steps. Built again from the files here: the same but for the release stamp (`FROM=<the file before>` counts its revision on) |
| Modes | Team Deathmatch, Deathmatch, King of the Hill; 8 to 14 players, as before |

## Look at
- `before-after.jpg`: step 6, step 9 and the new estate from the same five spots (High).
- `step-2-low.jpg`: north side, garden door and marsh before and after revision 2 (Low).
- `walk-high.jpg`, `walk-low.jpg`: the rest of the grounds, as in revision 1.
- `see.jpg`: soldiers up the drive and behind a willow.
- `plan.png`: the plan at scale.

The step 6 map stays as it is, as the fallback.

## Revision 2
- **North side:** seven warm lit windows stand over the open ones. From inside, those windows now look onto black, and nobody shoots through them. From a flat angle on Low a thin pale edge of the old window still shows.
- **West and garden doorways:** walnut to the top on the wall one sees from outside, frames without the red, the lamp inside at about half. The porch ceiling has no red either.
- **Corner posts** by the two doors, and the others on the west, north and east sides: the wall's dark stone.
- **Bridge and ruins** a step lighter, by tint alone.
- **Marsh:** the river's liquid is water, no longer swamp. On Low its edge is clear from the bridge and from the gate side; the blue there is strong. On High it has more ripple and foam. One wades at 85 % of full speed, no longer 60 %. A river takes no colour of its own. A lake does, but tinted grey-blue it cost 13 more draws on High in one count, stayed murky on Low and drew a hard white rim on High.
- **Cost, right flank, two rounds** (step 9 / revision 1 / revision 2): High draws 142 and 101 / 110, 110 / 113, 110 (the 142 is a stray: 107 and 100 before); Medium 106, 105 / 113, 113 / 114, 111. Casters as in revision 1. Frame High 533, 517 / 600, 633 / 617, 633 ms; Medium 450, 450 / 550, 550 / 533, 567 ms.
- **Checked again:** flicker at the willow and on the bridge, Reduce flashing on and off; import and reopening in MapMaker's window, and a match starts (both before the north windows were made 9 % larger); all routes; starts; one bot match (62 and 58 deaths). Everything else on this page was measured on revision 1.

## New since the form
- **Steps, cheek walls, porch** in the house's dark stone, trim only as a thin edge. **Gate** lower and further apart.
- **Marsh:** the bridge is the quick dry way; wading is the slow covered one. Three willows. A low broken wall closes the dry strip by the hedge.
- **West side:** red band and white windows gone. **Behind and beside:** a ruined kitchen garden, broken walls, bare trees.
- **Hedges** by the drive have a second step; three low ones before the gate and fountain give cover.
- **Lamps** before the house are cooler; the front still glows.
- **To save draws:** candles on shelves for the two torches in the wine cellar; the drive lies on the level court and the marsh bed is the ground's own earth.

## Cost: step 9 against the estate, same eye, same direction
Draws, two rounds each:

| View | High, step 9 | High, estate | Mean | Medium, step 9 | Medium, estate | Mean |
|---|---|---|---|---|---|---|
| Before the gate | 104, 104 | 107, 110 | +4 % | 101, 102 | 101, 101 | 0 % |
| At the old gate | 120, 120 | 125, 128 | +5 % | 101, 101 | 101, 101 | 0 % |
| Drive | 121, 121 | 126, 129 | +5 % | 103, 102 | 105, 106 | +3 % |
| Left flank | 116, 116 | 119, 122 | +4 % | 111, 110 | 111, 112 | +1 % |
| Right flank | 107, 100 | 110, 113 | +8 % | 106, 107 | 114, 114 | +7 % |

- **Inside the 10 % in every view, as a mean.** A single round swings by up to 7 draws with the flames and the rain; the worst pairing on the right flank (100 against 113) is over.
- Shadow casters: High 292–300 → 302–310 (+3 %), Medium 220 → 230 (+5 %).
- Library, fire corner, study and hall on Medium: 77 to 96 draws (counted one version earlier).

Time for one frame, ms, two rounds each (step 9's own two rounds are the control):

| View | High, step 9 | High, estate | Medium, step 9 | Medium, estate |
|---|---|---|---|---|
| Before the gate | 533, 533 | 550, 533 | 450, 450 | 467, 483 |
| At the old gate | 667, 633 | 633, 633 | 583, 600 | 567, 567 |
| Drive | 633, 617 | 600, 583 | 567, 550 | 533, 550 |
| Left flank | 567, 533 | 567, 550 | 483, 500 | 467, 483 |
| Right flank | 533, 517 | 617, 600 | 450, 467 | **550, 550** |

**The marsh is slower:** about 16 % on High and 20 % on Medium, well beyond the control. Whether a player notices needs a real graphics card.

Two players on one screen, Medium, one run (one version earlier): 188 to 205 draws, step 9 175 to 230.

## Starts
- Teams: seven in the court, seven in the house. None of the 49 pairs see each other; the shortest way between them is 94 m.
- The court has three ways out: gate, west wicket, east wicket. Court to front door 66 m, west door 82 m, garden room over the bridge 71 m from the wicket. Wading is 70 m, half of it slow.
- Deathmatch: sixteen starts over house and grounds, all reached; two pairs see each other, 88 m and 54 m apart.

## Bots, Team Deathmatch, 300 s, 14 bots, three matches a side

| | Embers in the court | Sides swapped |
|---|---|---|
| Deaths, embers : tide | 71:51, 70:59, 71:44 | 104:45, 95:52, 97:42 |
| First hit | 8.5 to 8.9 s | 6.6 to 7.8 s |
| Dead within 5 s of a start | 1, 1, 4 | 12, 6, 11 |
| Dead within 5 s of leaving the court | 0, 0, 0 | 3, 0, 1 |
| Time with over 60 % of the court side still in it | 0 % | at most 8 % |

- **The court is no trap.** Of the deaths, 56 % fall on the house side.
- **Embers lose more on either side.** They did in step 9 too, so part of it is the faction and not the map.
- With tide in the court the fight sits on the drive (about three deaths in four); the other way round it is in the house.
- Doors: four or more bots at one door for at most 1 % of the time. In King of the Hill up to 5 % at the front door.

## Also checked
- **Import:** exported, imported and reopened in MapMaker's own window, same id, 2,117 things, a match starts. The only differences are the release stamp and three empty tint fields.
- **Flicker:** gate, drive, willow, bridge lamp and library pass, with Reduce flashing on and off.
- **Routes:** every room and the grounds reached with the bookcase open and shut. With the study floor dropped only its rim is cut off, as in step 9.

## Seeing a soldier
How far a dark soldier's colours stand off what is right behind, as in step 9's page (higher is easier; mean of four):

| | High | Low |
|---|---|---|
| Up the drive, 18 m | 14.7 (step 9: 24.6) | 15.5 (21.6) |
| By the steps, 30 m, half behind a low hedge | 27.1 | 27.8 |
| Behind a willow, 15 m | 11.9 | 16.5 |
| On the marsh path, 27 m | 10.7 | 10.8 |
| Graveyard, 19 m | 14.0 | 13.8 |

- Up the drive a soldier is harder to read than in step 9, but still plain (`see.jpg`).
- No step 9 figure for the flanks: my two soldiers weren't drawn there, so there is nothing to compare.
- Behind a willow the soldier is seen between the shoots; on High one has to look, because the wall behind is dark too. The trunk hides one who stands right behind it.

## Faults I see
- On Low the marsh is a strong blue, livelier than the rest of the grounds.
- The ruined walls and the bridge are still dark close by.
- The grass is slightly yellow near the wings; headstones are plain slabs.
- Right at the eye the willow's leaves are broad plain slips; the water's edge is stepped.
- The marsh runs out to the east through a gap in the park wall. An invisible wall stops players there.

## Not proven
- Nothing was played by a person or seen on a real graphics card.
