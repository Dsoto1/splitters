# The Annex: the build

Work on [the-annex.json](../the-annex.json) (Concrete Annex and Pump Tower). Only files in this folder change; nothing in `maps/`.

## Step 1: the draft against the boards

The draft as given, on main 45c6055ef: MapMaker's "Import file…" takes it (120 tiles, 237 entities, no issues) and
PLAY TEST starts a match in it, with no page errors ([picture](0-draft-played.jpg)). Drawn in software, High.

![Board left, draft right](1-draft-against-boards.jpg)

What differs, most visible first:

1. **Light.** The boards are dark concrete with warm lamps and shafts of daylight. The draft is evenly lit and nearly white, and the shaft is open to the sky: no roof, no skylights.
2. **Stripes.** Hazard stripes run round every opening and along every floor edge. On the boards they mark only a few edges.
3. **The middle isn't empty.** Four rusted pillars stand on the pump floor, a machine and pickups on the bridge.
4. **No big pipes in the shaft.** The boards' landmark is missing there. The hangars have one each, about 1.1 m thick, with a boxed bend.
5. **The climbs can't be seen.** On the board, stairs with solid sides run up the shaft's walls. In the draft they are closed stairwells at the outer corners, and the galleries have plain windows.
6. **Control.** No long slanted window with the lit room behind it, no 05 above and no 01 below.
7. **Hangar.** Orange walls on all sides instead of pale concrete with a green base. No skylights, no gallery across the hall, no stair in the hall; square posts instead of broad piers; the cable reel is grey.
8. **Tunnel.** White panels, no red pipe, no green base, no warm lamps.
9. **Size.** The draft's shaft is 16 m wide; the board's looks more than twice that. The boards are for the mood, so this is a choice for step 2, not a fault.

## Step 2: the build against the boards

![Board left, build right](2-build-against-boards.jpg)

High, drawn in software. Camera 1 stands just over the south gallery's railing. [More views](3-more-views.jpg): stairs and bridge, a way down, the east hangar, both starts, the tunnel's west run.

- **Shaft** 32 by 24 m clear under a skylight roof: tunnel at 0, pump floor at 4, galleries at 8, 12 and 16, control at 20. Nothing stands in the middle, and nothing lies on the bridge.
- **Climbs**, one a side: the two middle flights zigzag open on the shaft's walls between solid sides, one low (1.15 m) and one head-high (2 m); the first and the last run behind screens. Return walls at the landings.
- **Hangars** with a gallery, a hall stair and a tunnel stair. The tunnel joins the west hall's north side to the east hall's south side.
- **Colour tells the height:** orange-red only at the pump floor, blue only at control.
- **Numbers** 01 and 05 are made of small blocks. The palette has no large number.

Where the boards are still ahead, most visible first:

1. Warmth: their lamps glow on the concrete, and light shafts fall from the roof. Here the lamps are small and the concrete is greyer.
2. The pump pipes are about 2 m thick on their beds but have no valve with a hand wheel beside them.
3. The tunnel's pipe is one valve and one bend in a corner. The board has a long straight run: the palette has no straight pipe of this bore.
4. The hangar has no crane hook, and its walls are paler than the board's.

## The pipe bend

`kit.pipebend.floor`, `.rise` and `.level` (commit 3bc0b32d2f): one smooth quarter bend with a flange at each end, in the pipe valve's bore. A placed prop turns about the upright only, so the bend comes in the three ways it can lie.

## Checks

All on the file with the bend unless a line says otherwise.

- **MapMaker:** both files import with no issues and no face warnings, and PLAY TEST starts a match in each without page errors.
- **On foot:** 36 of 36 places reached; every pickup and start stands on the floor; at least 3.45 m of headroom on the eight flights. From the high start the bridge's west end is 76.0 m away and its east end 76.4 m.
- **Lines of sight:** none from one team's starts to the other's. The one place that sees most of both climbs sees 32 % of them.

**Matches, 12 bots, 4 minutes each:**

| Mode | Matches | Downs | First shot | Where, most first |
|---|---|---|---|---|
| Team Deathmatch, teams swapped for half | 12 | 622, low start 307, high start 315 | 15 to 24 s, middle 19 | west climb 42 %, east climb 20 %, hangars 13 %, south gallery 7 % |
| Deathmatch | 4 | 350 | 1 to 2 s | hangars 45 %, climbs 38 %, south gallery 9 % |
| King of the Hill (first hill on the bridge) | 3 | 288, low 150, high 138 | 10 s | climbs 50 %, bridge 36 % |

No down in the first 10 seconds in either team mode; 9 in Deathmatch, over four matches.

**Not as wanted, both in Team Deathmatch:**

- **First contact is late:** 8 to 12 s were wanted. From start to start is 135 to 152 m on foot. Starts 4 m nearer the doors changed nothing, so it would take a shorter way out of the start rooms.
- **The west climb sees more fighting than the east.** The size of the lean changes between rounds of 12 matches (50 to 21, 41 to 34, 42 to 20), but it was always west. The ways are equally long, and moving the ammo boxes to the other side didn't turn it. The cause is not found. In Deathmatch the two climbs were 21 and 17 %.

Bots also stop again and again at the big ammo boxes on the south gallery; the stops follow the box when it is moved.

**Cost beside the originals,** same build, drawn in software (compare the columns, not with a real graphics card):

| | The Annex | Pump Tower | Concrete Annex |
|---|---|---|---|
| Draws, High: mean of the tool's four views (most) | 81 (84) | 132 (153) | 115 (134) |
| Draws, Low: the same | 53 (62) | 74 (83) | 62 (67) |
| Draws, High: most at three wide views | 113 | 157 | 165 |
| Triangles, High: mean of the four views | 0.22 M | 0.40 M | 0.35 M |
| Frame, High: middle of three wide views | 1.94 s | 1.85 s | 1.77 s |
| Frame, Low: the same | 1.60 s | 1.40 s | 1.41 s |
| Page memory, High / Low | 333 / 300 MB | 352 / 315 MB | 344 / 303 MB |

The limit is 650 draws on High. The Annex draws less than either original, but a software frame takes 5 to 10 % longer on High and about 14 % on Low. It has not been tried on a real phone or graphics card. The tool's four views were counted on the build before shared faces were cleared (up to a few centimetres, two hidden blocks fewer).

Pictures are from just before that last tidying too; nothing visible moved.

## New look, in work (30 December)

`4-new-look.jpg`: the five cameras beside the boards (High). One concrete on walls, piers, parapets, stairs and ceilings (Bunker Concrete, warm tint); red, blue and green are the same concrete tinted dark; the hangars are pale grey smooth concrete over a green base; floors are plain dark concrete with joints. Lamps are caged strips built from three small blocks with a small warm light each (88 lights, as before). 9:15 in the morning: the sun comes through the roofs' glass, and the bars' shadows lie on the west climb and the floors. The pump bends are larger (scale 2.6) and stand beside the stair feet. Still to come: the straight pipe and valve stand, the tunnel's long pipe, Low, fighters, costs. The files under `play/` are still the ones from step 5.
