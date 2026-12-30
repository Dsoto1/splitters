# Void Decks

A map for Disc Arena (the Ricochet mode), from [Grid Rings](../../../../maps/grid_rings.json) and [Void Yard](../../../../maps/void_yard.json). Both stay as they are. The draft is on no list.

## How to play it

You need [Void_Decks.cmap.json](Void_Decks.cmap.json) on your computer.

1. On the main menu, **MAPMAKER**.
2. **FILE**, then **Import file…**, and pick the file. The top bar now says Void Decks.
3. **FILE**, then **Save**. The first time, a window "Save your map" asks for a name: **SAVE**.
4. The small **▾** beside **PLAY TEST**: set Bots to **7 bots**. It then says "you and 7 bots".
5. **▶ PLAY TEST** (or F5). It opens in Disc Arena by itself; the clock at the top says DISC ARENA.
6. To leave: **Esc**, then **BACK TO MAPMAKER**.
7. Another day: **MAPMAKER**, **FILE**, **Open…**, then **VOID DECKS** at the top of the list.

![In play, from a ring deck](play.jpg)

These clicks were made once from start to finish with this file, in a built page of main from 29 December: imported, saved, played with 7 bots, landed from two pads, shot B thrown with the mouse and hit off one wall, left, page loaded again, the saved map opened. For the pads and the shot the script set the player at the pad and in its flight, and held a bot at the target. It was not tried on the public site itself. The file is format 80; the map code of v0.13.0 also reads and plays it.

## Pictures

![Board, High and Low](pictures.jpg)

The plates are worn concrete in a warm tint, with thin seams. The orange walls have a dark back and sides.

**Missing: the planet.** The palette has none, so this file has stars only. A piece for it is a proposal of its own (branch `wip/planet-piece`).

## Plan

![Board and plan](plan.jpg)

An octagon 13 m across; four ring decks 6.5 m wide with rails at their outer corners only; a pad plate in each gap (1 to 2 m to jump); four low decks (y 1) with the starts; two high decks (y 6.5). The decks, walls, pads and starts are the same mirrored left to right and front to back; the power discs match under a half turn.

| | Void Decks | Grid Rings | Void Yard |
|---|---|---|---|
| Jump pads | 26 | 16 | 10 |
| Bank walls | 20 (the board shows 3) | | |

Ten walls lean back 12 degrees and send a level throw up at whoever is in the air. Eight are upright. Two boards hang in the void beyond the north and south gaps.

## The two shots, thrown in a real match

| Shot | From | Aim (yaw, pitch) | Way | Nearby aims that also hit |
|---|---|---|---|---|
| A, two walls across the gap | north-east ring deck (4.9, 14.4), standing | 250, -1 | north-west upright wall, hanging board, a player behind cover at (12.9, 8.1), 1.73 s | 2 of 25 |
| B, from the air round cover | flight of the pad from the north-east low deck, (9.8, 8.9), 3.4 m up | 354.5, -27 | leaning wall, a player behind cover at (4.4, 12.8), 0.42 s | 8 of 25 |

"Nearby" is within 1.5 degrees sideways and 2 degrees up or down. A is a hard trick shot; B is the one people will find.

## Checks (simulation)

- **Pads:** all 26 land on a deck from standing, from a run and with forward held. A disc hit in the middle of a flight, from either side, sends the player into the void in 24 of 52 cases: that is how the mode scores.
- **Starts:** no start sees an enemy start. Every deck has a pad or a short jump to it and from it.
- **Bots**, matches of 4 minutes, every match shown:

| Rules | Knock-offs | Own falls |
|---|---|---|
| Disc Arena, 7 bots | 71, 58, 67, 54 | 2, 3, 2, 3 |
| Teams, discs only, 4 v 4 | 32, 30, 24, 19 | 4, 3, 3, 1 |
| The same, sides swapped | 24, 28, 22, 23 | 3, 1, 3, 0 |

- In Disc Arena a life lasts 14 to 21 seconds, with the first hit after 6 to 7 seconds.
- **Sides:** the east side scored 358 of 653 knock-offs (55 %) in 28 team matches: 8 in the table, 20 more on the finished file, 14 of the 28 with the teams swapped. The two halves are the same block for block, pad for pad and start for start (checked by the corners of all 424 blocks), so the layout doesn't favour a side. Why the bots lean east was not traced.
- Bots spend 0 to 5 % of the time on the high decks. They use the pads, but rarely aim off walls on purpose.
- Bots that miss a deck open a parachute, as they do on Grid Rings (35 times in 2 minutes here, 44 there); all of them got back to a deck.
- MapMaker's one remark: no health pickups. None needed with discs; with guns in Team Deathmatch it would matter.

## Cost, one picture with 2 bots in the match

| | Void Decks | Grid Rings | Void Yard |
|---|---|---|---|
| High, eye level on the middle deck: draws / triangles | 110 / 262,000 | 109 / 159,000 | 113 / 261,000 |
| High, overview | 79 / 254,000 | 65 / 171,000 | 55 / 181,000 |
| Low, eye level | 37 / 224,000 | 40 / 139,000 | 38 / 98,000 |
| Low, overview | 42 / 217,000 | 42 / 139,000 | 37 / 151,000 |
| File | 192 KB | 33 KB | 25 KB |

Frame time was not measured: this machine has no graphics chip.
