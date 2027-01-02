# The Annex: the build

Work on [the-annex.json](../the-annex.json) (Concrete Annex and Pump Tower). Only files in this folder change; nothing in `maps/`.

**Newest step:** [revision 7, the hangar stairs' side](stairs/README.md), a patch on revision 6, not landed.

**To play it:** [play/README.md](play/README.md), with the exact clicks.

## As it is now (30 December)

![Board left, High in the middle, Low right](6-five-places.jpg)

Drawn in software, with two fighters (light and dark clothes) put in for the pictures only. Control's three lamps were set brighter just after.

- **Look:** one smooth concrete everywhere, darker on the thick piers; red only at the pump floor, blue only at control, a green base in hangars and tunnel. Dark neutral floor with thin joints. 9:15 in the morning: the roof bars' shadows lie on the west climb and the floors.
- **Control:** one lit window, 16.2 m long (it was 11.6 m). It can't be longer: the room's two doors stand at its ends. 05 is wholly in view from the gallery.
- **Pipes:** two pump bends with a hand-wheel valve each, and a 20 m pipe along the tunnel.
- **Lamps:** 88 lights. The lamps on the climbs reach 12 m, the other wall lamps 8 m: the long reach everywhere cost about a quarter more frame time on Low. The climbs are as bright as in the accepted picture; both start rooms are brighter: all twelve team starts were looked at from a player's eyes.
- **Team Deathmatch comes first** in the map's modes, so PLAY TEST starts with the low and the high team start. Deathmatch and King of the Hill are still there.

Two files, one map. Today's game has no pipe pieces, so there the pipes are made of plain blocks, sixteen-sided, without the hand wheels:

![Today's file: gallery, pump floor, tunnel](7-todays-file.jpg)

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

## Step 2: the first build against the boards

The layout below still holds; light, colours and pipes are now as above.

![Board left, build right](2-build-against-boards.jpg)

High, drawn in software. Camera 1 stands just over the south gallery's railing. [More views](3-more-views.jpg): stairs and bridge, a way down, the east hangar, both starts, the tunnel's west run.

- **Shaft** 32 by 24 m clear under a skylight roof: tunnel at 0, pump floor at 4, galleries at 8, 12 and 16, control at 20. Nothing stands in the middle, and nothing lies on the bridge.
- **Climbs**, one a side: the two middle flights zigzag open on the shaft's walls between solid sides, one low (1.15 m) and one head-high (2 m); the first and the last run behind screens. Return walls at the landings.
- **Hangars** with a gallery, a hall stair and a tunnel stair. The tunnel joins the west hall's north side to the east hall's south side.
- **Colour tells the height:** orange-red only at the pump floor, blue only at control.
- **Numbers** 01 and 05 are made of small blocks. The palette has no large number.

## The pipe pieces

`kit.pipebend.floor`, `.rise` and `.level` (commit 3bc0b32d2f): one smooth quarter bend with a flange at each end, in the pipe valve's bore. A placed prop turns about the upright only, so the bend comes in the three ways it can lie. `kit.pipebend.straight` (4 m), `.short` (2 m) and `.stand` (a hand-wheel valve) follow in bc0be3a78d.

## Checks

Validation, walks, floors, faces and warnings are from both files as they are now. The matches are from before the new look, the larger pump bends and the tunnel's long pipe; one Team Deathmatch match since then went normally (46 downs).

- **MapMaker:** both files have no issues, no face warnings and no warning for low stairs. Today's file was imported and played without page errors, and so was the other before its last lamp changes.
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

The two outermost low starts look at a wall 2 to 3 m ahead; starts were left as they are.

Bots also stop again and again at the big ammo boxes on the south gallery; the stops follow the box when it is moved.

**Cost beside the originals,** same build and sitting, three wide views, drawn in software (compare the columns, not with a real graphics card):

| | The Annex, with the pieces | The Annex, today's file | Pump Tower | Concrete Annex |
|---|---|---|---|---|
| Draws, High | 92 to 112 | 93 to 113 | 150 to 157 | 160 to 165 |
| Draws, Low | 54 to 75 | 55 to 76 | 69 to 71 | 82 to 88 |
| Triangles, High, most | 0.27 M | 0.26 M | 0.43 M | 0.42 M |
| Frame, High, middle | 2.16 s | 2.15 s | 1.93 s | 1.88 s |
| Frame, Low, middle | 1.92 s | 2.31 s | 1.47 s | 1.46 s |
| Page memory, High / Low | 343 / 308 MB | 339 / 305 MB | 351 / 314 MB | 343 / 302 MB |

The limit is 650 draws on High. The Annex draws less than the originals on High, but its frame takes about 12 to 15 % longer there and 30 % (today's file nearly 60 %) longer on Low. Each number is one run, taken before control's three lamps were set brighter, and software drawing punishes lamps more than a graphics card should. **It has not been tried on a real phone or graphics card**; if Low is slow there, the lamps' reach is the first thing to shorten.

**Third version to play (30 December):** [play-3](play-3/README.md): real pipe bends, flat concrete with board marks, darker floors, warmer lamps. It needs the game's update of 30 December.

**Fourth version to play (31 December):** [play-4](play-4/README.md): no more false doors, clean stair ends, steel caps on the concrete. Everything else as in the third.

**In the game, in Pump Tower's place:** [built-in/](built-in/README.md), one patch against main, with its checks. Not landed.
