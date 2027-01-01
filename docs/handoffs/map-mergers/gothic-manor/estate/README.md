# Thornwick Manor: the estate round the Gothic Manor

1 January 2027. A private preview. Nothing in `maps/`, no code, format 83. All pictures and times come from a software renderer.

| | |
|---|---|
| Play file | `thornwick-manor.json`, "Thornwick Manor (private preview)", id `map_7hgl8pvz44`, release revision 4, 2,252 things |
| Needs | the manor's kit pieces on main and the willow (`../willow.patch`, `../PIECES.md`) |
| Starts from | step 9 (`../steps.json`), with the gallery's sconce and two corner posts |
| Made by | `PLAY=setup.json node --experimental-transform-types make.ts steps.json out.json` in this folder: 2,614 of 2,614 MapMaker steps. Built again from the files here: the same but for the release stamp (`FROM=<the file before>` counts its revision on) |
| Modes | Team Deathmatch, Deathmatch, King of the Hill; 8 to 14 players, as before |

## Look at
- `before-after.jpg`: step 6, step 9 and the new estate from the same five spots (High).
- `drive-lamp.jpg`: the new lamp post on the drive, revision 3 and 4, High and Low, and the marsh. The other sheets show revision 3, the same but for that lamp.
- `marsh-low.jpg`: the marsh from the bridge and from the gate side, revision 1 and revision 3 (Low).
- `walk-high.jpg`, `walk-low.jpg`: the rest of the grounds.
- `see.jpg`: soldiers up the drive and behind a willow.
- `plan.png`: the plan at scale.

The step 6 map stays as it is, as the fallback.

## Revisions 2 and 3
- **North side:** seven warm lit windows stand over the open ones, a strip of dark stone at each side covers the old frames. From inside, those windows look onto black, and nobody shoots through them.
- **West and garden doorways:** walnut to the top on the wall one sees from outside, frames without the red, the lamp inside at about half. The porch ceiling has no red either.
- **Corner posts** by the two doors, and the others on the west, north and east sides: the wall's dark stone.
- **Bridge and ruins** a step lighter, by tint alone.
- **Marsh:** swamp, as in revision 1 (revision 2 had plain water: a pool's blue on Low, and too quick to wade). Its edge is now marked by low reeds, 0.75 to 1 m high, and rough stones about 0.1 to 0.25 m high, where one steps in: both ends of the bridge, the gate side, the strip by the hedge. Near by it reads on Low; from the gate side at a distance it reads less well. The stones are nearly black.

Measured on revision 3, this very file:
- **Right flank, two rounds, step 9 / revision 3:** High draws 144, 145 / 113, 110; Medium 102, 105 / 110, 114 (+8 %). Shadow casters High 294 / 305, Medium 220 / 231. Frame High 533, 533 / 633, 617 ms, Medium 450, 433 / 533, 533 ms: 17 and 21 % slower.
- **Step 9 has two states on High** in this view: 100 to 107 draws in some loads, 142 to 145 in others. I don't know why. Against the lower one revision 3 is 3 to 13 % up, against the higher one 20 % down.
- **Flicker** on the bank, at the willow and on the bridge, Reduce flashing on and off: no flash. **Import**, reopening in MapMaker's window and a match starting: pass.
- **Routes** all found, starts as before, one bot match: 59 and 61 deaths, one within 5 s of leaving the court.

The tables below are from revision 1; only the right flank was counted again.

## Revision 4
One lantern post and its light beside the drive (x 8.9, z -36.5); nothing else changed.

- **Soldier up the drive, 18 m, from the gate:** 14.9 to 24.1 on High, 15.4 to 24.7 on Low (step 9: 24.6 and 21.6). The lamp is right behind that soldier; other spots weren't measured.
- **Cost, revision 3 / 4, one run each:** Medium draws gate 101 / 98, drive 105 / 101; High 110 / 110 and 129 / 129. Shadow casters the same. Frames within one step of the clock.
- **Flicker** at the gate, drive, bank, willow and bridge: no flash. **Import**, reopening, a match starting: pass. Routes and starts as before. One bot match: 53 and 53 deaths, none within 5 s of a start.

**Why the marsh view is slower** (Medium, three rounds in turn): step 9 450 ms, revision 3 550 ms, 22 % more. Parts were taken out one at a time; no one part carries it. Every reed and every outdoor lamp together is 56 ms, so thinning them can't bring it within 10 %. The willows, the swamp's surface, the rain and the hedges cost too little to measure.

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
| Up the drive, 18 m | 24.1 in revision 4, 14.7 before (step 9: 24.6) | 24.7, 15.5 before (21.6) |
| By the steps, 30 m, half behind a low hedge | 27.1 | 27.8 |
| Behind a willow, 15 m | 11.9 | 16.5 |
| On the marsh path, 27 m | 10.7 | 10.8 |
| Graveyard, 19 m | 14.0 | 13.8 |

- Up the drive a soldier is harder to read than in step 9, but still plain (`see.jpg`).
- No step 9 figure for the flanks: my two soldiers weren't drawn there, so there is nothing to compare.
- Behind a willow the soldier is seen between the shoots; on High one has to look, because the wall behind is dark too. The trunk hides one who stands right behind it.

## Faults I see
- On Low the swamp is still dark green beside dark grass: away from the reeds its edge is hard to see.
- The ruined walls and the bridge are still dark close by.
- The grass is slightly yellow near the wings; headstones are plain slabs.
- Right at the eye the willow's leaves are broad plain slips; the water's edge is stepped.
- The marsh runs out to the east through a gap in the park wall. An invisible wall stops players there.

## Not proven
- Nothing was played by a person or seen on a real graphics card.
