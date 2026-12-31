# The Annex, fourth version, to play (private preview)

**The file: [the-annex-4.json](the-annex-4.json).** It has its own name and id ("The Annex — Pump Works 4"), so version 3 stays as it is. Like version 3 it needs the game's update of 30 December (8ac7b1ab5e) or newer. Not published.

**The two places from the play test, before and after** (High):

![Front and stairs, version 3 left, version 4 right](owner-views.jpg)

## What changed

**Nothing looks like a door any more unless it is one.** Version 3 had 14 false doors, each with a frame and a lamp over it:

- the four below the 05: now two wide vents above and two red pipes, one over the other, below;
- eight on the south side (three on each gallery, two on the pump floor): now six vents, 1.75 m over the floor;
- one in each hangar, with striped posts: now two vents in each, 2.3 m up.

No lamp hangs over a vent. The two real ways into control have a pale frame and a lit strip under its head, and can be seen from across the hall.

**No raw ends of concrete:**

- Every slanted stair guard ends in an upright post on its landing. Before, they ended in slanted stumps, and their tips came through the ceilings below.
- The stairs in the shaft are smooth underneath, with a beam where they meet the floor above.
- Parapet and gallery edge are one face, where there were three strips.
- Parapets, guards and free cover walls have a narrow steel cap. It is part of the wall's height, not on top of it.
- A narrow striped sill marks each end of the bridge.

[Six more places, before and after](close-ups.jpg) · [on Low](low.jpg)

Not touched: starts, pickups, hills, ways, the open centre. The lockers in the four start rooms stay: they read as lockers.

## To play

1. Download the file. On the main menu click **MAPMAKER**, then **FILE**, **Import file…**, and pick `the-annex-4.json`.
2. **FILE**, **Save**, **SAVE**.
3. Click the small **▾** beside PLAY TEST, set Bots to **11 bots**, and click **▶ PLAY TEST**.

## Checks

On this exact file, beside version 3, with the game at 8ac7b1ab5e; pictures and cost in the builds of f0cd4163d2 and d0e0db08f4, MapMaker in the latter. Format 83; 1,639 blocks, 75 lights, 52 props, 36 starts, 31 pickups, 3 hills. Built by [annex.mts](annex.mts).

- **Cover:** measured every 25 cm along all parapets and the four middle flights' guards, 1,101 places. 1,088 have the same height as before to 5 cm. The other 13 lie where a new post stands or a stair's side now closes a slot under it, and are higher.
- **Sight and shots:** of 60,000 pairs of places, none opened. At chest height none closed, at head height 13. No open line from start to start; the best view of both climbs at once is 32 and 34 % of them.
- **Ways:** all 36 places reached. Least headroom on the flights is 3.19 m, where it was 3.45 m, because of the beams.
- **Matches** (Team Deathmatch, 12 bots, 4 minutes, seeds 91 and 92, each both ways round):

| | Downs by opponents | Embers | Tide | First shot | Downs in the first 10 s |
|---|---|---|---|---|---|
| Version 3 | 260 | 129 | 131 | 9 to 13 s | 0 |
| Version 4 | 260 | 133 | 127 | 9 to 14 s | 0 |

- **MapMaker:** the built-in copy of the same content opened, saved, reopened and played: all 1,840 objects, no page error. Import, team switch and back were tried on the first form of this file, 31 December, 19:00 UTC, and not again.
- **Cost** at the three wide cameras, drawn in software, so the times only compare the two versions. On Low both versions stood open twice in one browser and took turns, nine rounds:

| Low | Hall from above | Pump floor | Hangar |
|---|---|---|---|
| Draws, version 3 and 4 | 51, 53 | 57, 58 | 73, 74 |
| Triangles, version 3 and 4 | 107k, 119k | 111k, 123k | 201k, 213k |
| Version 4 over version 3 | **+5.0 %** | **+1.6 %** | **+1.6 %** |
| Version 3 over itself (control) | -0.1 % | -0.1 % | +0.1 % |

On High one page at a time, three loads of version 3 and four of version 4: 1.97 / 2.00 / 1.74 s and 2.05 / 2.03 / 1.77 s. Single loads of version 3 differ by up to 11 %, so that shows no clear difference. **It has not been tried on a real graphics card or phone.**

**Lighter once more (31 December, 23:20 UTC):** one wide fill lamp over the shaft instead of four, one at half height instead of two, shorter reach in hangars and tunnel. It saves another 10 to 18 % on Low in three other views, so version 4 is now likely faster than version 3; the table above was measured before that and not repeated. Only lamps changed. More: [built-in/](../built-in/README.md).

**Made lighter on 31 December, after the first form of this file:** the long pipes are plain blocks (the twenty kit pieces were 24k triangles), the vents have fewer slats, all lamps reach 8 m as in version 3. Two tall screens on the galleries no longer poke 1 cm through the ceiling below; that was the thin bright line beside the stair.

## Larger teams

One bot match each, 4 minutes, Team Deathmatch, seed 91, on the first form of this file. No start was changed for this.

| | 6v6 | 16v16 | 32v32 |
|---|---|---|---|
| On the field in the first moment | 12 of 12 | 15 of 32 | 19 of 64 |
| On the field after 3 s | 12 | 32 | 64 |
| Closer than 0.7 m to another after 3 s | 0 | 0 | 2 |
| Later starts, and how many within 0.7 m of another | 67, 0 | 193, 0 | 325, 0 |
| Most bots on one flight at once | 3 | 4 | 9 |
| Time on stairs, and of it standing close behind another | 352 s, 0 s | 776 s, 3 s | 2,046 s, 25 s |
| First shot | 9.7 s | 11.4 s | **1.6 s** |
| Downs in the first 10 s | 0 | 0 | 1 |
| Downs by opponents, Embers and Tide | 34 and 34 | 73 and 103 | 131 and 151 |

- **Starts don't overlap** at any size: with too few free places the game holds the rest back for up to 3 s.
- **16v16 plays**, but the pump room becomes the main fight: 51 downs there, 0 to 2 at 6v6. 18 of the 32 first start in the four team rooms, the others elsewhere, some of them on the pump floor.
- **32v32 runs**, and bots do bunch up at the stairs: worst at the head of the first flight in the east. The first shot falls after 1.6 s. Only 15 of the 64 first start in the four team rooms, the others are spread over the map; that is the likely reason.
- Frame time with 32 or 64 fighters was not measured, nor whether every character looks different.
