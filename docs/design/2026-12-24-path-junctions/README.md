# Where roads and paths meet: what is wrong, a rule, and a trial (session, 24 December 2026)

PATH-JUNCTIONS, step 1. Nothing of this is in the game. The trial draws the two commonest cases on the branch `wip/path-junctions` (the shapes: packages/shared/src/map/pathJoins.ts; drawn by packages/client/src/pathMeshes.ts). No map file changed; there is no new field and no new format number: every join is worked out from the paths.

## What there is

All 90 maps were read as the game reads them. Nine have paths: 55 drawn paths with 96 open ends. Every place is in [places.csv](places.csv) (119 rows: map, paths, point, angle, widths, pavings, tiers, heights, distance to the other's middle and edge; a tight bend of Iron Maw's haul roads has a row for each of its points).

| | St. Jasper's | Iron Maw | Backwoods | others | all |
|---|---|---|---|---|---|
| an end on another path's side | 39 | 8 | 0 | 0 | **47** |
| … of them 0.3 to 2 m short of it | 3 | 0 | 0 | 0 | 3 |
| two paths that cross | 5 | 0 | 0 | 0 | **5** |
| two ends by one another | 7 | 1 | 1 | 0 | **9** |
| an end that only comes within 4 m of a third path, edge to edge | 4 | 3 | 0 | 0 | 7 |
| two that run side by side | 0 | 0 | 0 | 0 | 0 |
| a bend of 45° or more at one point | 8 | 5 | 1 | 18 | **32** |
| a bend tighter than the path is wide: its paving folds over itself (all but one are among the 32) | 1 | 6 | 0 | 0 | 7 |

- An end that lies on two paths counts twice: the 47 are 45 separate ends (37 on St. Jasper's, 8 on Iron Maw). A 46th, the drive at (82, −8), lies on a street's side just where two streets' ends meet; the table has it among the 9, and the rule joins it too.
- 26 of the 47 come in nearly square (75° or more), 12 between 45° and 75°, 9 flatter. The flattest is 22°.
- 30 times the narrower path ends on the wider, 16 times both are as wide, once the wider ends on the narrower. 21 have the same paving on both.
- 36 of the 47 stop right on the other's middle line, within 10 cm (St. Jasper's came from a street map, whose ways share their points).
- All are laid into the ground on St. Jasper's and Backwoods, none on Iron Maw. 9 of the 47 are laid more than 10 cm apart in height, at most 36 cm.
- The two commonest cases, and so the trial: **an end on another path's side** (crossings came with it) and **a sharp bend**.

**The campus session's list** (JUNCTIONS.md and its sheet 50, on wip/stj-architecture, the same day): 39 places on St. Jasper's where paths meet, 16 of them wrong. It is the same 39: my 55 rows of ends and crossings there lie at 39 places when what is within 7 m of one another is one place, and all their 16 are among them. Where the lists differ:
- They count what looks wrong at eye height. I count two more as wrong: the walk at (−140, 87), which stops 30 cm short, and the flagstone end on the cobble at (−112, −53).
- Streets that float (11 below) and paving that folds over itself are in my list only; the missing crossing for walkers is in theirs only (a question below).
- They give a road's hump over 16 m (46 cm at 79, −102), I the most its ground lies off its own height anywhere in the join (58 cm there). Both name the same worst places.

## What is wrong today

Each path is a ribbon of its own over the ground. Where two overlap, the greater road (or the later one in the list) lies 3 cm over the other. Nothing is trimmed. In the order of how much it shows, on High, from beside it and from above (Low shows the same):

1. **Two streets that meet** (St. Jasper's, −61, −98). The one that ends lies over the other up to its middle: its two white edge lines run across the near lane, its square end hides the middle line, the other's edge line stops dead at it. The corners are knife sharp.
2. **Two streets that cross** (−62, 88 and 86, 84). The lower one disappears under the upper. The upper one's edge lines run straight across the crossing like a barrier.
3. **Two street ends that make a corner** (−198, −93). A staircase: each square end sticks 3.5 m out past the other, one's edge line lies across the other's lane.
4. **The drive to the cairn** (34, −9 and 61, −9). Its two ends stop 1.95 and 1.75 m short of the road, cut off square, with a wedge of grass between. A walk (−140, 87) stops 30 cm short and leaves a strip of grass.
5. **A drive onto a slope** (78, −101). A bank runs across the street. The drive is laid into the ground after the street and presses its own height into it, 58 cm; the street's 9 % is 27 % there. This is the ground, not the drawing.
6. **Two street ends on a bend** (84, −11). A wedge of grass on the outside, a broken edge line, an offset middle line.
7. **Iron Maw's concrete apron** (−50, 130 and 19, 134). Its square end, 12 m wide, lies on the haul road up to the middle. The dirt spurs do the same, but dirt on dirt hardly shows it.
8. **Bends tighter than the path is wide** (a walk at 7, −66; Iron Maw's two haul roads). Outside a coarse polygon; inside the paving is folded over itself and the stones are squeezed.
9. **Walks that meet at a flat angle** (32, −35 and −86, −64). A hard line through the cobbles and a pinched corner. Mild.
10. **One paving on another** (flagstone on cobble, −112, −53). The square end lies on top of the other one. Cobble on brick and brick on brick are nearly fine.
11. **Streets that float.** Each path that meets another is drawn 3 cm higher than it. Four of St. Jasper's streets are 13 to 16 cm over the ground that players walk and drive on: a dark gap under their edges, and feet and wheels sink in.

## The rule

![The rule in six drawings](rule.jpg)

**What counts as joined.** An open end whose line, run straight on or cut back by at most 1 m (or half its own width, if that is more), lies on another drawn path, at 12° or more. Two lines that cross are joined too. Where one of the two is in a tunnel, or their lines are 2 m or more apart in height, they have nothing to do with one another. (Less than 2 m says nothing: a path lies on the ground wherever its line was drawn, and St. Jasper's lines are up to 1.15 m off it.) On our maps this finds those 46 ends and all 5 crossings, and nothing else.

**What is drawn.**
- The one that goes on keeps its ribbon to the last vertex. The greater road goes on (street, then road, then walk), and of a kind the later one in the list, as today.
- The one that ends is lengthened or cut so that it stops along the other's edge, never out on the far side. It comes level with it there (1.5 cm under it, so that nothing flickers) and runs on for 20 cm below that edge. Its paving stops there, the other's goes on.
- Both corners are rounded: half the narrower path's width of each edge, whatever the angle; less where a path is short.
- A street's edge line opens only for another street, and goes round both corners into that one's edge lines. Past a drive or a walk it goes on. The middle line of the one that ends stops 30 cm before the edge.
- A bend tighter than the path is wide: each line along the inside is cut where it crosses itself, and the outside goes round in more pieces. No fold, no spike.
- Joined paths all lie at one height, 4 cm over the ground. Only paths that really lie on one another are drawn one over the other, as today.
- A path is cut only where the other one is whole. Where two joins are in one another's way, the greater road's stands and the rest is drawn as today.
- Where two come in at the same place of a road, the lower one goes 1 cm deeper there, or it would show through the upper one.
- Step 2: two ends by one another are drawn as one path that bends there (drawing 5). A race road's kerbs stop at a mouth.

**What the ground does** (step 2, a landing of its own; [measured below](#the-ground)). Paths are laid into the ground in the order of their rank: walks, then roads, then streets, and of a kind the one that ends before the one it ends on. So the one that goes on keeps its own height, and the other comes to it over that one's soft shoulder (4 m beside a street, about 2 m beside a walk).

**What MapMaker does while drawing** (step 2; drawing 6).
- An end dragged or clicked within 1.5 m of another path snaps to that one's end, else to its edge. A ring shows where. Alt keeps it from snapping.
- Today a click on another path picks that path, so an end gets onto it only with Shift, or by dragging it there afterwards. That is how ends stop short.
- A road that is moved, all of it or one point, takes the ends joined to it along, in the same undo step: each as far as the road moved where it ends on it. Copies and mirrored paths join by themselves, as nothing is stored.

## The trial

The two commonest cases, drawn on the branch: an end on another path's side (with crossings), and a bend tighter than the path is wide. Today on the left, the trial on the right, same camera, on High unless it says otherwise. The game's own pictures from a software renderer. (The last picture of today in 2, 6 and 9 is the campus session's own; the sun stands differently there. Trees missing in a picture had not loaded yet.)

**Two streets that meet** (−61, −98). The through street's edge line opens and goes round both corners, its dashes go on, no square end.
![Two streets that meet](1-streets-that-meet.jpg)

**Two streets that cross** (86, 84 and −62, 88). An open crossing with four round corners. One street's dashes run through, the other's stop on both sides.
![Two streets that cross](2-streets-that-cross.jpg)

**The drive to the cairn** (34, −9 and 61, −9). Both ends, cut off almost 2 m short today, reach the road.
![A drive that stops short](3-drive-that-stops-short.jpg)

**Walks at a flat angle** (32, −35 and −86, −64). One cobbled surface without the dark line. The courses of the two still meet at an angle.
![Walks at a flat angle](5-walks-at-a-flat-angle.jpg)

**A walk's bend of 1 m radius** (7, −66). Round outside, nothing folded inside. The stones still fan out from the inside of the bend.
![A tight bend of a walk](6-tight-bend-of-a-walk.jpg)

**Iron Maw** (−50, 130 and the haul road's switchback). The concrete apron ends along the haul road's edge; the switchback no longer folds over itself.
![Iron Maw](7-iron-maw.jpg)

**One paving on another** (−112, −53; −28, −60; −28, −48; and the campus session's draft of walks round the flagpole, 13 new steps). They meet flat, with one clean joint. No step, no dark edge.
![One paving on another](8-one-paving-on-another.jpg)

**Not in the trial: two ends by one another** (−198, −93; 84, −11). As today, but for the drive beside the second one.
![Not in the trial](9-not-in-the-trial.jpg)

**Low, and MapMaker.** The same joins. MapMaker draws them by itself, and a map that is saved and opened again has the very same ones, point by point (St. Jasper's, Iron Maw and Backwoods compared).
![Low and MapMaker](10-low-and-mapmaker.jpg)

**The rule for the ground** (not on the branch; places 1 to 3 of the campus session). On the left the trial on today's ground, on the right on a copy of the map with the new one: the road keeps its height, the drive and the walks come to it. (Two on the left, place 1 from the road and place 3, are from the trial one commit earlier; what changed since are corners, not the road.)
![The ground](11-the-ground.jpg)

## What it costs

| | today | trial |
|---|---|---|
| St. Jasper's: vertices · triangles of its paths | 66,007 · 54,921 | 68,914 · 57,770 (+4 % · +5 %) |
| … materials · meshes as merged in a match | 14 · 35 | 9 · 27 |
| … all its paths built from nothing, as when the map is opened | 78 ms | 119 ms |
| Iron Maw: vertices · triangles | 66,476 · 67,989 | 67,563 · 68,686 (+2 % · +1 %) |
| … materials · merged meshes · built from nothing | 4 · 8 · 85 ms | 2 · 6 · 113 ms |

- One edit in MapMaker on St. Jasper's, in the browser, median of 8: a walk's end moved takes 187 ms today and 188 in the trial, a street's 198 and 187. That is the same within what such a measure wavers (what is known of the paths that didn't move is kept), and close to the limit of 200 ms; so step 2 should build only the path that moved and those joined with it, not all.
- While a point is being dragged nothing more is drawn than today: the paths are built again when it is let go.
- Paving over paving, which is drawn twice, goes from 578 to 46 m² on St. Jasper's and from 733 m² to almost none on Iron Maw. The rounded corners add 100 and 83 m² of paving.
- Not measured: the time a frame takes in a match.

## The ground

Today `layPathsIntoTerrain` lays the paths in the order of the map's list, and the last one wins, whatever its rank: a drive or a walk presses its own height right through the road it ends on. It is the campus session's fault A, and the only one that is felt in play. The rule above, tried on copies of the maps (nothing of it is on the branch):

| St. Jasper's, 48 joins on laid paths | today | greater road last | … and of a kind the one that goes on last (the rule) |
|---|---|---|---|
| the one that goes on is more than 5 cm off its own height | at 30 | at 9 | at 1 |
| … more than 13 cm | at 19 | at 6 | at 1 |
| … at most | 58 cm | 39 cm | 20 cm |
| humps more than 5 cm above the road's own (the campus session's measure, over 16 m) | at 20 | at 6 | at 0 |
| the one that ends is steeper than 15 % within 13 m of the join | at 0 | at 5 | at 4 |
| … at most | 14 % | 21 % | 21 % |

- The one place left is a short walk with both ends on the same other walk (−73, −65): 17 cm become 20.
- The campus session's places: 1 goes from 46 to 7 cm, 2 from 27 to 18, 3 from 26 to 6: each what the road has when it is laid alone.
- A longer ramp for the one that ends (4 to 12 m) was tried too: no gentler, 26 % at the worst, as the road's own shoulder comes on top of it.
- **What moves.** St. Jasper's: 409 of its 19,481 ground points, by at most 63 cm; of 3,204 m of paths 483 m by more than 1 cm and 273 m by more than 5 cm, a path's middle by at most 50 cm (75, −101). Backwoods: one ground point, by 1 cm. The other seven maps with paths: nothing (their paths aren't laid into the ground, or don't meet).
- **What stands there.** Six props of St. Jasper's stand on ground that moves by 5 cm or more; no building, step, door, spawn or pickup. Five go along by themselves. A lamp post (64, −13) was set by hand on today's dent and would hang 20 cm in the air: it has to be put down once.
- **Bots.** Their navigation is made from the ground when a match starts, nothing of it is stored. The audit says the same on both grounds: no trap, the same 50 cut-off roofs and floors, all 41 spawns on the main area (109,412 and 109,413 m²). The map check has the same two remarks.
- MapMaker's quick relaying after an edit (`relaidPaths`) has to keep the same order.

**Why not together with the drawing:** the drawing changes pictures only; this changes the ground that is played on. They need different checks (drives and doors walked and driven, bots), and one should be able to come back without the other. My pick: the drawing first, this right after it.

## The campus session's 16 places

| | Place | In the trial |
|---|---|---|
| 1, 2, 3 | (79, −102), (−62, −65), (154, −15) | joined cleanly, but the road still sinks and heaves: that is the ground (above) |
| 4, 5 | (82, −9), (−197, −92) | as today: two ends by one another come in step 2. The drive beside 4 is joined |
| 6, 7 | (−62, 88), (86, 85) | right: edge lines open and go round the corners, one height |
| 8, 9 | (−62, −98), (−192, 92) | right: no line or dash runs into the other road |
| 10, 11, 12 | (35, −9), (61, −11), (90, −141) | right: the ends reach the road's edge and stop there |
| 13 | (6, −65) | the paving no longer folds over itself; the stones still fan out |
| 14, 15, 16 | (32, −34), (−29, −101), (−28, −49) | right: no dark line, no open wedge; the courses still meet at an angle |

![All 16, today and in the trial](4-the-campus-places.jpg)

(On the left the campus session's own pictures, on the right mine from the same cameras; the sun stands differently.)

Their steps 10 to 12 of `steps-walks.json` (which run the cairn's drive into the road) aren't needed with the trial; done anyway, they do no harm.

## Where maps look different, and where not

- St. Jasper's: 38 ends, 5 crossings and the walk's bend at 7, −66. Its streets lie 3 to 9 cm lower, as nothing is stacked on them any more.
- Iron Maw: 8 ends, and 6 bends of its two haul roads.
- Backwoods and the coverage map: the very same meshes, compared point by point. Race tracks are drawn by other code, which is as it was. A path that meets nothing and bends gently keeps its ribbon to the last vertex; a test holds that.
- The ground, collision, bots, map files, saving and the server: nothing changes.

## Not in the trial

- Two ends by one another (9 places: numbers 3 and 6 above, Backwoods). They look as today.
- The ground (number 5 looks as today) and everything in MapMaker while drawing. MapMaker shows the trial's joins, as it builds the same meshes.
- A race road as one of the two, an end inside a tunnel, tight bends of a path that runs through a tunnel: as today.
- A bullet hole on a rounded corner lies hidden under the paving until packages/client/src/pathLift.ts knows the corners.
- 1,200 random maps with paths in every direction (1,980 joined ends, 404 crossings, 745 tight bends) went through without a crash or a hole. At two places, under 1 m² each, two pavings lie at one height and would flicker: both where two paths cross at the very place where both come in to a third. On our own maps no two pavings are nearer to one another than 5 mm anywhere by a join.
- At a slanting crossing a stub of a dash may be left over, as today (place 7).
- From more than about 50 m straight above (MapMaker zoomed far out) the hidden 20 cm of five of St. Jasper's joins show over the other's edge, about 2 pixels wide.

## Checked, and not checked

Checked: the types of shared and client; 111 tests in the 12 files that deal with paths; the counts and distances above on all maps by script; 55 pictures of the trial's last version by eye, four of them on the new ground, High from above and at eye height, Low at three places; MapMaker by timing and pictures. The branch still merges with main as of 24 December, 23:58 UTC.

Not checked: the full test suite and the browser flows (no screenshot of theirs shows a join); flicker by moving the camera (the distances say no, and the campus session saw none on today's map at places 4, 6 and 8); frame time in a match; the ground's rule in a match or with bots playing (only their navigation audit); two ends drawn as one, and snapping in MapMaker, which don't exist yet.

## Questions

1. **Rounded corners everywhere, also where a walk ends on a street?** My pick: yes. Half the narrower one's width looks right from 3 to 12 m.
2. **A street's edge line goes on past drives and walks and opens only for another street?** My pick: yes. It keeps the street readable, and real streets do the same.
3. **An end is joined when it stops up to 1 m short, or up to half its own width?** My pick: yes. It finds the cairn's drive (1.95 m short, 4 m wide) and nothing wrong on our maps.
4. **The new order of the ground?** My pick: yes, as a landing of its own right after the drawing; lane B puts the one lamp post down and looks at its drives and doors again.
5. **Two equal streets that cross: the later one in the list goes through, with its dashes?** My pick: good enough. The map maker can turn it round by the order in the list.
6. **In MapMaker, while a path is being drawn, a click within 1.5 m of another path ends it there instead of picking the other one?** My pick: yes. It's why ends stop short today.
7. **A marked crossing where a walk goes over a road** (the campus session's wish, place 2). It's a new option and not part of what the owner said yes to. My pick: ask the owner after step 2; as a flat piece in the palette it would need no new field in the map file.
