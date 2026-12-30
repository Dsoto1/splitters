# Void Decks

A map for Disc Arena (the Ricochet mode), from [Grid Rings](../../../../maps/grid_rings.json) and [Void Yard](../../../../maps/void_yard.json). Both stay as they are. The draft is on no list.

**To play it:** MapMaker, Import file…, [Void_Decks.cmap.json](Void_Decks.cmap.json), then play it in Disc Arena, or in Team Deathmatch with discs only. The file is format 80, written and reopened by the map code of the public version (v0.13.0). It was not tried on the public site itself.

## Pictures

![Board, High and Low](pictures.jpg)

**Missing: the planet and the wear on the plates.** The palette has no planet, and the public version would not know a new piece, so the play file has stars only.

## Plan

![Board and plan](plan.jpg)

An octagon 13 m across; four ring decks 6.5 m wide with rails at their outer corners only; a pad plate in each gap (1 to 2 m to jump); four low decks (y 1) with the starts; two high decks (y 6.5). It is the same mirrored left to right and front to back.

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
- **Bots**, four matches of 4 minutes each, every match shown:

| Rules | Knock-offs | Own falls | Seconds per life | Seconds to first hit |
|---|---|---|---|---|
| Disc Arena, 7 bots | 28, 67, 65, 51 | 1, 1, 2, 1 | 30, 14, 14, 17 | 8, 6, 6, 9 |
| Teams, discs only, 4 v 4 | 21, 27, 25, 10 | 2, 1, 1, 4 | 46, 38, 44, 60 | 20, 14, 12, 20 |
| The same, sides swapped | 17, 36, 14, 23 | 1, 2, 1, 2 | 84, 20, 98, 58 | 37, 13, 24, 22 |

- **Sides:** Embers 39 and Tide 44; swapped, Embers 51 and Tide 39. The east side has 95 of 173, within chance; one match (24 to 12) makes most of it.
- Bots spend 0 to 4 % of the time on the high decks. They use the pads, but rarely aim off walls on purpose.
- MapMaker's one remark: no health pickups. None needed with discs; with guns in Team Deathmatch it would matter.

## Cost, one picture with 2 bots in the match

| | Void Decks | Grid Rings | Void Yard |
|---|---|---|---|
| High, eye level on the middle deck: draws / triangles | 110 / 262,000 | 108 / 158,000 | 108 / 233,000 |
| High, overview | 79 / 251,000 | 64 / 171,000 | 54 / 181,000 |
| Low, eye level | 35 / 222,000 | 38 / 138,000 | 40 / 112,000 |
| Low, overview | 42 / 214,000 | 42 / 139,000 | 37 / 151,000 |
| File | 141 KB | 33 KB | 25 KB |

Frame time was not measured: this machine has no graphics chip.
