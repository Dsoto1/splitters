# The Cul-de-sac 2

The second file of [The Cul-de-sac](../cul-de-sac/README.md), with its own id (`map_c4ds2t9k5r`) and name. The first file is untouched. Starts, flags, pickups, homes, hedges and the boundary stand where they stood.

**It needs the delivery truck.** `kit.boxtruck.delivery` is on `wip/kit-boxtruck` 2dd2e0aaa5 only; no installed or released build has it yet, and without it the file doesn't load. It is saved in map format 83.

![Nine views](pictures.jpg)

## What is new

| | Now |
|---|---|
| Truck | the orange and cream delivery truck, in the middle, where the flatbed with the painted box stood |
| Teal's kitchen | a softer yellow; on Low the far wall is pale cream, not white |
| Pool | two sun loungers moved to the west side of the pool, so they no longer stand before the water |
| Back stairs | thin treads between two side boards, a rail with posts on the garden side; Coral's, the same stairs, too |
| Teal upstairs | grey-green walls; a white and a dark fighter both stand out. Coral upstairs: clay, no fighter pictured there |
| Two tall planters on the circle | a clipped hedge instead of loose shrubs round a dark block; as tall as before, 30 cm shorter and 20 cm wider |

## Not solved

- **The pool is not in full view from the back door.** From the doorway you see its left part; the stairs cover the right. From inside the kitchen only its edge shows, as before. More needs the pool or the stairs moved, which is layout.
- **One truck, not two.** The map has only one place with a truck; a second would be new cover.

## Checked

- **Stairs:** walked and sprinted up and down, Teal's and Coral's, on three lines: 24 of 24, with no stop and within 0.02 s of the first file's.
- **MapMaker, on Low:** imported, saved, played with 11 bots, left and opened again by a script, on a page built from this branch with the truck's tables made locally. No page errors. The same three warnings as the first file (one start a team near its flag, 42 small overlaps).
- **Cost, High:** 69 to 113 draws, 263,000 to 489,000 triangles. One frame of Coral upstairs counted 210 draws and 740,000 triangles; the next run had 109 and 425,000 there (first file: 117 and 435,000). Low: 43 to 78 draws, up to 222,000.

Bots, 6 against 6, both files on this code with the same seeds:

| | First file | This file |
|---|---|---|
| Team Deathmatch, 6 matches: first hit | 9.9, 8.8, 8.3, 7.7, 9.2, 9.4 s | 9.0, 10.4, 7.5, 6.7, 7.7, 7.1 s |
| Kills Embers : Tide | 233 : 223 | 225 : 218 |
| Capture the Flag, 12 matches: first hit | **4.7**, 9.6, 6.0, 10.1, 7.2, 9.2, **4.9**, 6.0, 6.1, 9.9, 10.0, 7.3 s | 9.6, 9.6, 6.0, 10.1, 7.2, 9.2, 10.0, 6.3, 6.3, 9.9, 10.0, 7.3 s |
| Captures Embers : Tide | 32 : 27 | 24 : 28 |
| Both flags away | 3 to 8 % of the time | 0 to 7 % |
| Deathmatch, 12 bots, 5 matches of 36 s: first hit | 3.8, 3.3, 4.4, 4.3, 4.5 s | **2.8**, 3.3, **2.5**, 4.8, **2.6** s |

Deathmatch meets a little earlier here (three of five under 3 s). The starts are the same, and five short matches are too few to say more.

Not tried: Custom Match, a controller, split screen, a full match in the browser.
