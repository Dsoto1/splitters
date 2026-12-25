# Where roads and paths meet: the rule, and what it changed (session, 24 and 25 December 2026)

PATH-JUNCTIONS, built in two steps on `wip/path-junctions`. Roads, streets and walks that meet run into one another, at any angle. Every join is worked out from the paths as they lie: no map file changed, and there is no new field and no new format number.

Where it is: the shapes in packages/shared/src/map/pathJoins.ts and pathLines.ts, drawn by packages/client/src/pathMeshes.ts; the ground's order in packages/shared/src/map/paths.ts; the snapping in packages/client/src/editor/pathTool.ts. What a map maker needs of it: docs/MAPMAKER_TERRAIN.md, "Roads and paths that meet are joined".

## What there was

All 90 maps were read as the game reads them. Nine have paths: 55 drawn paths with 96 open ends. Every place is in [places.csv](places.csv) (119 rows: map, paths, point, angle, widths, pavings, tiers, heights, distance to the other's middle and edge; a tight bend of Iron Maw's haul roads has a row for each of its points).

| | St. Jasper's | Iron Maw | Backwoods | others | all |
|---|---|---|---|---|---|
| an end on another path's side | 39 | 8 | 0 | 0 | **47** |
| … of them 0.3 to 2 m short of it | 3 | 0 | 0 | 0 | 3 |
| two paths that cross | 5 | 0 | 0 | 0 | **5** |
| two ends by one another | 7 | 1 | 1 | 0 | **9** |
| an end that only comes within 4 m of a third path, edge to edge | 4 | 3 | 0 | 0 | 7 |
| a bend of 45° or more at one point | 8 | 5 | 1 | 18 | **32** |
| a bend tighter than the path is wide: its paving folded over itself | 1 | 6 | 0 | 0 | 7 |

- 26 of the 47 come in nearly square (75° or more), 12 between 45° and 75°, 9 flatter, down to 22°. 30 times the narrower path ends on the wider, 16 times both are as wide, once the wider ends on the narrower.
- Of the 9 places of two ends only two are ends that go on into one another ((84, −11) and (−198, −93), streets on St. Jasper's). At the others a third path lies there too, and the ends come in at its side.
- All are laid into the ground on St. Jasper's and Backwoods, none on Iron Maw.
- The campus session's list of the same day (JUNCTIONS.md and its sheet 50, on wip/stj-architecture) has the same 39 places on St. Jasper's, 16 of them wrong.

## What was wrong

Each path was a ribbon of its own over the ground. Where two overlapped, the greater road (or the later one in the list) lay 3 cm over the other, and nothing was trimmed. In the order of how much it showed:

1. **Two streets that meet** (St. Jasper's, −61, −98): the one that ends lay over the other up to its middle, its white edge lines across the near lane.
2. **Two streets that cross** (−62, 88 and 86, 84): the upper one's edge lines ran straight across like a barrier.
3. **Two street ends that make a corner** (−198, −93): a staircase, each square end 3.5 m out past the other.
4. **Ends that stop short**: the drive to the cairn (34, −9 and 61, −9) almost 2 m before the road, a walk (−140, 87) 30 cm.
5. **A drive onto a slope** (78, −101): it pressed its own height into the street, a bank of 58 cm across it. This is the ground, not the drawing.
6. **Two street ends on a bend** (84, −11): a wedge of grass outside, a broken edge line.
7. **Iron Maw's concrete apron** (−50, 130 and 19, 134): a square end, 12 m wide, on the haul road.
8. **Bends tighter than the path is wide** (a walk at 7, −66; Iron Maw's two haul roads): the paving folded over itself.
9. **Walks that meet at a flat angle** (32, −35 and −86, −64): a hard line through the cobbles.
10. **One paving on another** (−112, −53): the square end lay on top.
11. **Streets that floated**: four of St. Jasper's lay 13 to 16 cm over the ground that is walked and driven on.

## The rule

![The rule in six drawings](rule.jpg)

**What counts as joined.** An open end whose line, run straight on or cut back by at most 1 m (or half its own width, if that is more), comes to the edge of another drawn path, at 12° or more. Two lines that cross are joined too. Where one of the two is in a tunnel, or their lines are more than 2 m apart in height, they have nothing to do with one another. On our maps this finds the 47 ends, the 5 crossings and the two pairs of ends, and nothing else. Four of them bridge a gap: the two ends of the cairn's drive (1.2 and 1.6 m), the walk above (0.3 m) and the pair at −198, −93 (0.7 m). None looks meant: no door, no parking bay. The next ends that stay open are 2.1 m off (Backwoods 48, −63) and more.

**What is drawn.**
- The one that goes on keeps its ribbon to the last vertex. The greater goes on (street or race track, then road, then walk), and of a kind the later one in the list.
- The one that ends stops along the other's edge, level with it (1.5 cm under it, so that nothing flickers; 1.2 cm deeper where two come in at the same place), and runs on for 20 cm below that edge.
- Both corners are rounded: half the narrower path's width of each edge, whatever the angle; less where a path is short.
- A street's edge line opens only for another street, and goes round both corners into that one's. Past a drive or a walk it goes on. The middle line of the one that ends stops 30 cm before the edge.
- **Two ends by one another** are one path that bends there: both come to the line between them, at one height, and the edge and middle lines run through. A narrower one widens over its last metres. Of unlike ones the lesser comes in at the greater's edge, or runs on from its end where they turn by less than 45°; two of a kind with another paving meet on the line between them. Three ends at one point make one fork.
- A bend tighter than the path is wide: each line along the inside is cut where it crosses itself, and the outside goes round in more pieces.
- A race track's kerbs stop where another path opens into it, and its paving stays whole.
- A path is cut only where the other one is whole. Where two joins are in one another's way, the greater road's stands and the rest is drawn as before.
- Bullet holes lie on the paving there too, on a rounded corner as anywhere.

**What the ground does** (a commit of its own). Paths are laid into the ground in the order of their rank: walks, then roads, then streets, and of a kind the one that ends on another before that one. So the one that goes on keeps its own height, and the other comes to it over that one's soft shoulder. Rivers keep their turn in the list. A match needs no new version for it: the host sends the ground already laid.

**What MapMaker does.**
- An end that is dragged or put within reach of another path goes right where the two are drawn joined: to that one's end, else to its edge. A white ring shows where, before the click and during the drag, and the line below the map says onto what. One undo step.
- With Alt held it stays under the pointer; the ring still tells that it is drawn joined. **For a gap leave more than 1 m** (or more than half the path's own width).
- A click on another path still picks that one. An end gets onto a path by being dragged there, with Shift, or by a click beside it.
- After an edit only the path it changed and those joined with it are built again.

## What it looks like

Before on the left, now on the right, same camera, on High unless it says otherwise: the game's own pictures from a software renderer. (Some pictures of before are the campus session's own; the sun stands differently there. Trees missing in a picture had not loaded yet.)

**Two streets that meet** (−61, −98). The through street's edge line opens and goes round both corners, its dashes go on, no square end.
![Two streets that meet](1-streets-that-meet.jpg)

**Two streets that cross** (86, 84 and −62, 88). An open crossing with four round corners. One street's dashes run through, the other's stop on both sides.
![Two streets that cross](2-streets-that-cross.jpg)

**The drive to the cairn** (34, −9 and 61, −9). Both ends reach the road.
![A drive that stopped short](3-drive-that-stops-short.jpg)

**The campus session's 16 places.** From its own cameras ([the list](#the-campus-sessions-16-places)).
![All 16, before and now](4-the-campus-places.jpg)

**Walks at a flat angle** (32, −35 and −86, −64). One cobbled surface without the dark line. The courses of the two still meet at an angle.
![Walks at a flat angle](5-walks-at-a-flat-angle.jpg)

**A walk's bend of 1 m radius** (7, −66). Round outside, nothing folded inside. The stones still fan out from the inside of the bend.
![A tight bend of a walk](6-tight-bend-of-a-walk.jpg)

**Iron Maw** (−50, 130 and the haul road's switchback). The concrete apron ends along the haul road's edge; the switchback no longer folds over itself.
![Iron Maw](7-iron-maw.jpg)

**One paving on another** (−112, −53; −28, −60; −28, −48; and the campus session's draft of walks round the flagpole). They meet flat, with one clean joint.
![One paving on another](8-one-paving-on-another.jpg)

**Two ends by one another** (−198, −93; 84, −11). One street that bends, its lines carried round.
![Two ends by one another](9-two-ends.jpg)

**Low, and MapMaker with its ring.** The same joins.
![Low and MapMaker](10-low-and-mapmaker.jpg)

**The ground** (places 1 to 3 of the campus session). The road keeps its height, the drive and the walks come to it.
![The ground](11-the-ground.jpg)

## What it costs

| | before | now |
|---|---|---|
| St. Jasper's in a match: vertices · triangles · meshes of its paths | 66,142 · 54,562 · 35 | 66,194 · 53,029 · 27 |
| Iron Maw | 67,089 · 68,000 · 8 | 68,077 · 68,591 · 6 |
| Backwoods | 4,872 · 4,513 · 5 | 4,940 · 4,565 · 5 |
| St. Jasper's paths built from nothing, as when the map is opened: the first time · once the code is warm | 241 · 81 ms | 415 · 134 ms |
| Iron Maw's | 269 · 78 ms | 382 · 103 ms |

**One edit in MapMaker on St. Jasper's**, with a real mouse, from letting the button go (median of 8; the limit is 200 ms):

| | map drawn again: before | now | first new picture handed to the graphics card: before | now |
|---|---|---|---|---|
| a walk's end | 221 ms | 133 ms | 242 ms | **147 ms** |
| a street's end | 246 ms | 165 ms | 268 ms | **179 ms** |
| a long street's end, the most one edit draws again (13 paths) | not measured, about the same | 175 ms | not measured | **188 ms** |
| a click that adds a point to a walk | 276 ms | 172 ms | 304 ms | **199 ms** |

- Two things made it quicker. Only the path that moved and those joined with it are built again (9 ms for the walk, 21 for the street, 38 for the long one, instead of 77 every time). And the balls on the paths' points, 306 of them, all drawn again after every edit that lays the ground anew, share one shape (9 ms with the lines between them, instead of 47).
- The largest part of what is left is the plants (45 ms): they grow anew after every edit that paints the ground; see "Filed for later".
- While a point is being dragged the paths themselves aren't drawn again, as before; where the ring goes takes 6 to 8 ms a pointer step on St. Jasper's while the end is near a path, and next to nothing elsewhere.
- The click was timed while other programs ran on the machine, before and now alike; the other rows on a quiet one.
- Not measured: the time a frame takes in a match (it draws fewer meshes than before).

## The ground

Before, the paths were laid in the order of the map's list, and the last one won, whatever its rank: a drive or a walk pressed its own height right through the road it ends on. It was the campus session's fault A, and the only one that was felt in play.

| St. Jasper's, 48 joins on laid paths | before | now |
|---|---|---|
| the one that goes on is more than 5 cm off its own height | at 31 | at 1 |
| … more than 13 cm | at 19 | at 1 |
| … at most | 58 cm | 20 cm |
| the one that ends is steeper than 15 % within 13 m of the join | at 0 | at 4 |
| … at most | 14 % | 21 % |

- The one place left is a short walk with both ends on the same other walk (−73, −65): 17 cm became 20.
- **What moved.** St. Jasper's: 410 of its 19,481 ground points, by at most 63 cm; 272 of 3,207 m of paths by more than 5 cm, a path's middle by at most 50 cm (75, −101). Backwoods: one ground point, by 1 cm. Every other map: nothing, to the last bit. Two painted cells changed, one at each of the two streets that bend, and with them the places where St. Jasper's loose grass tufts grow (the last wish on this page says why). What the map check says stays the same, and so does the bots' audit.
- **What has to be put down once** on St. Jasper's (not done here: no map file was touched): the lamp post `prop_fgmp14ivs9` at (63.5, −12.5). It was set by hand on the old dent and hangs 20 cm in the air now. Everything else that stands on the ground went along by itself.
- Of two of a kind that cross, or come in beside one another, the later in the map's list still has the last word: with St. Jasper's list turned round 130 ground points differ, at most 15 cm (before: 606, at most 63 cm). With every path's points turned round none does.
- MapMaker's quick laying after an edit (`relaidPaths`) keeps the same order: the same ground as laying it all from nothing, point by point.

## The campus session's 16 places

| | Place | Now |
|---|---|---|
| 1, 2, 3 | (79, −102), (−62, −65), (154, −15) | right: the road keeps its height, the drive and the walks come to it |
| 4, 5 | (82, −9), (−197, −92) | right: one street that bends; the drive beside 4 opens into it |
| 6, 7 | (−62, 88), (86, 85) | right: edge lines open and go round the corners, one height |
| 8, 9 | (−62, −98), (−192, 92) | right: no line or dash runs into the other road |
| 10, 11, 12 | (35, −9), (61, −11), (90, −141) | right: the ends reach the road's edge and stop there |
| 13 | (6, −65) | the paving no longer folds over itself; the stones still fan out |
| 14, 15, 16 | (32, −34), (−29, −101), (−28, −49) | right: no dark line, no open wedge; the courses still meet at an angle |

Their steps 10 to 12 of `steps-walks.json` (which run the cairn's drive into the road) aren't needed any more; done anyway, they do no harm.

## Where maps look different, and where not

- St. Jasper's: 42 ends, 5 crossings and the walk's bend at 7, −66. Its streets lie 3 to 9 cm lower, as nothing is stacked on them any more.
- Iron Maw: 8 ends, and 6 bends of its two haul roads. Backwoods: 1 end.
- The other six maps with paths: nothing. A path that meets nothing and bends gently keeps its ribbon to the last vertex; a test holds that.
- What players and vehicles stand on is the ground, not the paving, so it changes only where the ground does (above). Map files, saving and the server: nothing changes.

## Checked

- **Tests**, each seen to fail without the piece it is for: the shapes, the ground's order and the snapping (packages/shared/test/pathJoins, paths, pathEdit), and what is drawn, drawn again, dragged and hit (packages/client/test/pathJoins, pathsRedraw, pathTool, holeOnRoad, editorRedraw; the browser flow `editorux` has a step for the ring). With them the 99 test files that use the ground, the paths, the maps or MapMaker's view pass (1,767 tests).
- **The list turned round, and each path's points turned round**, on all nine maps: nowhere a gap, a fold or two pavings at one height. With the list turned the corners at one slanting crossing (−62, 88) swap (13 m² more, 3 less); with the points turned the picture is the same.
- **Sharp bends, T and cross joins, unequal widths and pavings, slopes, a road over another, a race track**: 28 places on a ground made for it, looked at in a match from above and from inside on High (56 pictures), and ten of those on Low.
- **Near and far**: every place above from close by, four places on the streets from 60 to 125 m, at eye height, from roofs and from a tower, on High and on Low.
- **Saved and opened again** in MapMaker: an end dragged onto a street, saved, another map opened, that one opened again: every ribbon the same to the last vertex. Host and guest have the same ground, paint, plants and paths, also when one of the two is an older page.
- **What stands on ground that moved** by 5 cm or more, seven pieces on St. Jasper's, looked at before and after: all stand on the ground but the lamp post named above.
- **No flicker**: the camera moved by 2 to 9 mm over 19 joins (10 on St. Jasper's, 9 on the ground made for it), five frames each. Nowhere does a patch of paving change; what changes from frame to frame is the edges and the grain, as much as before (the same 10 places on main's code).
- **Browser flows** on the finished code: `editorux` (271 checks) and `traffic` (15), all passed.
- **No white dot where a street's middle line stops** (12:20 UTC 25 Dec, after the pictures): the stub of a dash with less than half a metre to go is left out; where a street goes on into another the dash across the two stays whole.
- Everything was drawn by a software renderer; on a real graphics card nobody has looked at it yet.

## Left as it is

- Two ends that turn back into one another by more than 150° stay two.
- From more than about 50 m straight above (MapMaker zoomed far out) the hidden 20 cm of five of St. Jasper's joins show over the other's edge, about 2 pixels wide.
- Random maps with paths in every direction (3,000, with 2,205 pairs of ends and 8,094 other joins): no crash, and two flaws, both between the arms of a hairpin (143° and 148°) of wide roads. At the one 0.4 m² of two pavings lie at one height and could flicker, at the other a sliver of grass up to 35 cm wide shows. On our own maps there is no such place.
- An end put deep in a wide road goes back to that road's near edge: that is where it is drawn to stop.

## The seven questions, answered (lane A's lead, 25 December)

1. Rounded corners everywhere, half the narrower path's width: yes. 2. A street's edge line opens only for another street: yes. 3. An end within 1 m, or half its own width, is joined: yes, with a test that a gap a hair wider stays as it is. 4. The ground's new order: yes, a commit of its own. 5. Of two equal streets the later in the list runs through: yes. 6. MapMaker snaps only within the reach of the join, not from 1.5 m: so the ring shows what is drawn anyway, and a click does what it did. 7. No crossing for walkers now.

## Filed for later

- **PATH-FOLLOW (S · A):** a road that is moved, all of it or one point, takes the ends joined to it along, in the same undo step: each as far as the road moved where it ends on it.
- For the owner: snapping from further off (1.5 m), and a marked crossing where a walk goes over a road (the campus session's wish at place 2; a flat piece in the palette would need no new field in the map file).
- MapMaker grows a map's plants anew after any edit that paints the ground, a path's among them. One row of random numbers runs through the whole map, so one cell painted otherwise moves every plant after it. A row of its own for each patch of ground would let it grow only those by the path; it would also move the plants of every map once.
