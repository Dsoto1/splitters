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

- MapMaker's validation: no issues, for both files. 36 of 36 places reached on foot; every pickup and start stands on the floor. At least 3.45 m of headroom on the eight flights.
- No open line from one team's starts to the other's. The one place that sees most of both climbs sees 34 % of them.
- **Team Deathmatch, 12 bots, 4 minutes, 12 matches, teams swapped for half:** 631 downs, 334 by the team at the low start and 297 by the team at the high one (53 to 47). None in the first 10 seconds.
- **First shot** after 12 to 22 s, middle 16. Wanted were 8 to 12. Starts 4 m nearer the doors changed nothing. Concrete Annex: 4.5 and 8.8 s; Pump Tower: 20 and 23 s.
- **Where the downs fall** in the same matches: west climb 50 %, east climb 21 %, the two hangars 8 %, the rest over lobbies, south gallery, bridge, middle and pump room.
- Bots stop again and again at the big ammo boxes on the south gallery. The stops moved with the box when it was moved, so they come from the pickup, not from the walls.
- After these matches a pipe was put in the tunnel's corner and the 05 was raised; ways and validation were run again, the matches were not.
