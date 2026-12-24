# Lane A's walk repair, looked at on three maps (2026-12-23)

`wip/fix-walk-under-floor`: a walk or road no longer shows through the floor laid over it, nor its lines through the road that
crosses over it. Looked at: the first version, 7299fd16b, and the setting of the second, ab6ef2043, on main 04b5b43ac +
329b7f8a7. High, software rendering; Medium once for the first version. In one page of the game every camera was drawn at the
same frozen moment with three settings of the walks' depth bias: **main** (slope share -2), **+0.5** (7299fd16b), **0**
(ab6ef2043). No map was changed.

Most pictures behind the table are 960 x 540; the sheet's are 1,920 x 1,080 but for its second and fifth rows. The size matters: a walk
that comes through its floor from some distance on does so from twice as far on a picture twice as high.

![Six places, each with main, +0.5 and 0](sheet.jpg)

## What was seen

| Where | main | +0.5 | 0 |
|---|---|---|---|
| St. Jasper's, six junctions, near, far and from above | wrong, from near at two of them, from 26 m at five: the lower road's edge lines and dashes run through the road over it | right | right |
| St. Jasper's, the porches and halls where a walk runs under a floor, 5 to 40 m and from above | wrong: strips of cobbles on the paving, patches of them on two floors seen from above | right | right; at the porch at (-34, 59) a thin tongue of cobbles stays, 4 by 40 px from 10 m, none at 1,920 x 1,080 |
| St. Jasper's, roads and walks over the brow of a slope | right | **wrong:** a line one pixel high and up to 100 px wide, ground or its painted border through the walk | right |
| St. Jasper's, the main gate, from both sides, 1,920 x 1,080 | a light bar in the dark walk at 2 m, none from 4 m on | **wrong:** the bar, up to 8 m | **wrong:** the bar, thinner, up to 6 m (below) |
| Iron Maw, the road through the tunnel at both ends, 5 and 10 m | wrong: the earth path lies over the road, all across it | right | better than main: a quarter of the earth stays at 5 m, at 10 m as much as on main |
| The same at 1,920 x 1,080 | wrong at both ends; at 5 m only the nearest quarter of the road is free | right | 5 m: right. 10 m: at one end right but for a narrow strip, at the other half the road stays under the earth |
| Iron Maw, three other floors at 20 m | wrong at two: earth over the floor's edge | right | as on main |
| Backwoods, the porch with the stair, 5 to 20 m | wrong: the path over the boards | right | right but for a hand's breadth |

## Why +0.5 drew a line

The slope share multiplies how fast a surface's depth changes from one pixel to the next. For a surface seen almost edge-on,
just before a crest hides it, that has no limit. With any share above 0 the walk's last visible row is pushed so far back
that the ground under it, or the painted border on it, wins that row. Two level planes, one on the other, never show it.
With a share of 0 or less it can't happen. What 0 gives up: the level's floors have a share of 1, so a floor hides a walk
under it only up to a distance. For 0 that is its height over the walk divided by a pixel's width at 1 m, whatever the eye's
height; for main a third of that, for +0.5 twice as far:

| The floor lies over the walk by | main | 0 | +0.5 |
|---|---|---|---|
| 1 cm | 3.5 m | 10 m | 21 m |
| 2 cm | 7 m | 21 m | 42 m |
| 5 cm | 17 m | 52 m | 105 m |
| 10 cm | 35 m | 105 m | 210 m |

(On a picture 1,080 rows high; half as far at 540 rows.)

## How much walk lies how far under a floor

Square metres, measured every 10 cm on the built level:

| The floor lies over the walk by | St. Jasper's | Iron Maw | Backwoods |
|---|---|---|---|
| 0 to 1 cm | 2.3 | 18.0 | 1.1 |
| 1 to 2 cm | 2.1 | 0.5 | 1.1 |
| 2 to 3 cm | 1.9 | 8.0 | 0.8 |
| 3 to 5 cm | 4.1 | 14.4 | 0.8 |
| 5 to 10 cm | 12.8 | 6.3 | 0.4 |
| 10 to 20 cm | 16.0 | 9.5 | 1.7 |
| **0 to 20 cm** | **39.2** | **56.7** | **5.9** |

Iron Maw's 18 m² under 1 cm are the road through the tunnel, at (-91, -153) and (-45, -152).

## The numbers

Worked out from the built meshes, a pixel at a time, with `scripts/walk-depth.test.ts`; it agrees with the pictures where both
were made. **Lines:** ground, a border or a floor drawn through the walk over it. **Strips:** a walk drawn through the floor
over it. Two more settings were tried in the count only: +0.5 for the triangles with a floor less than 20 cm over some part of
them and 0 for all others; and 0, with the triangles that lie wholly under such a floor left out of the drawing.

Along every walk, road and track, from standing height, every 4 m both ways, 13 columns of a 960 x 540 picture, up to 100 m:

| | main | +0.5 | 0 | 0, +0.5 under floors | 0, wholly covered left out |
|---|---|---|---|---|---|
| St. Jasper's, 1,504 views: with a line | 0 | 19.2 % | 0 | 0.5 % | 0 |
| px of strips | 1,065 | 233 | 377 | 241 | 327 |
| Iron Maw, 1,016 views: with a line | 0 | 26.6 % | 0 | 0.2 % | 0 |
| px of strips | 4,749 | 969 | 1,994 | 996 | 792 |
| Backwoods, 158 views: with a line | 0 | 8.2 % | 0 | 0 | 0 |
| px of strips | 869 | 172 | 377 | 172 | 342 |
| Sandsweep (track), 448 views: with a line | 0 | 22.8 % | 0 | 0 | 0 |

No line and no strip in any setting: Serene City, Neon Spire, Undergate Transit, Apex Ring. At 1,920 x 1,080 the lines are in
11.1 % of St. Jasper's views with +0.5 and in none with 0.

From all round each place where a walk runs under a floor (12 directions; only strips more than 4 px from the walk's true
edge): views with a strip, and the most pixels in one view:

| | main | +0.5 | 0 | 0, +0.5 under floors | 0, wholly covered left out |
|---|---|---|---|---|---|
| St. Jasper's, 5 m, 119 views | 87; 3,006 | 22; 1,653 | 40; 2,352 | 26; 1,653 | 32; 2,325 |
| 10 m, 120 views | 43; 588 | 14; 108 | 22; 117 | 15; 111 | 15; 78 |
| Iron Maw, 5 m, 94 views | 74; 55,365 | 12; 1,110 | 22; 10,908 | 15; 1,131 | 22; 4,080 |
| 10 m, 79 views | 53; 3,777 | 11; 741 | 14; 3,777 | 12; 753 | 14; 984 |
| Backwoods, 5 m, 24 views | 11; 11,268 | 10; 954 | 10; 2,697 | 10; 954 | 10; 2,673 |
| 10 m, 24 views | 10; 1,539 | 5; 183 | 8; 603 | 5; 183 | 7; 441 |

What leaving out takes away: 69 of St. Jasper's 46,026 walk triangles (7 of the 73 m² that run under floors), 148 of Iron
Maw's 70,921 (21 of 98 m²), 17 of Backwoods' 4,573 (2 of 10 m²). So it is as good as +0.5 from 10 m on and draws no line, but
close by the triangles that are half covered stay. Only cutting the walk at the floor's edge would take those away too.

## The main gate of St. Jasper's

At (-112, -60) the dark flagstone walk ends 30 cm inside the hall, 0 to 7 mm under its light floor. Main draws the walk's end
over the floor from a few steps off: one clean edge. The repair lets the floor win where it lies 7 mm higher but not where it lies 1 mm
higher, so the floor shows as a light bar between the walk and its own end. The floor on top is the truth; the repair only
uncovers how the walk was laid. It is the one place of the campus's ten where 0 shows more than main in a way that catches the
eye.

The cure is one map step: the walk ends at the floor's edge. Tried on a scratch copy (last row of the sheet): no bar in any
setting from 2 and 4 m, and in the count up to 8 m only one thin line, with +0.5. The step was held and never applied. **It isn't needed any more**
(24 December): on main with lane A's repair the walk ends exactly at the floor's edge, looked at on High from 2 and 6 m, from the side and from inside.

## The map's own, the same before and after

- By (-61, -98) a side road ends on the middle of the other and covers half a centre dash; two walks end there too.
- By (84, -11) two roads meet end to end at an angle, and the outer corner between their ends stays open: a dark wedge of lawn,
  13 cm deep.

Both are on the campus list. No map edit.

## Again

- `scripts/walk-depth.test.ts`: copy it into `packages/client/test/` of a checkout; the settings to compare are at its top. A
  map takes about a minute a way of looking.
- `scripts/settings.mjs`: the pictures, on a served build of the repair (`BASE`, `VIEWS`, `MAPFILE` for a scratch map).
