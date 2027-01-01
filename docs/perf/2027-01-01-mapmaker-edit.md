# MapMaker: an edit on St. Jasper's, a fifth cheaper (lane B's lead, 2027-01-01)

`perf (mapmaker)` was red four tries out of four on check/lane-b-next-12-20270101 (run 53183580378): the Build tool's
opening edit 256, 268, 252 and 228 ms against 207, 211, 219 and 214. Main's own run before it measured 125 ms, so the
question was whether the round made the edit slower.

**It didn't.** Main 9c5e883335 and the round's 411a12325d, unminified builds side by side in one browser, 21 edits each,
turn about, in both orders (this container, software drawing, garbage collected before each edit):

| order | main | the round |
| --- | --- | --- |
| main first | 112 ms | 110 ms |
| the round first | 125 ms | 115 ms |

The gate fails on runners whose baseline is near the usual (factor 1.04 to 1.09) but whose edits come out twice as slow
as others'. The limit and the five edits stay as they are (the owner's decision of 22 December); the edit got cheaper.

## What went (profile of 8 edits, page slowed 2.5 times; ms of about 263 an edit)

| what | before | after |
| --- | --- | --- |
| every door looked for its wall among all the map's things (`doorTrim.ts`): the walls with doorways are listed once | 26 | 6 |
| the map's things gone through twice, by `setMap` and right after it for the selection (`setEntities` `afterMap`) | 9 | 0 |
| five passes over every box's fields for the faces (`facesUpdate.ts`): bounds kept in one array and handed on | 43 | 33 |
| a new list of pieces a dozen times an edit (`piecesFor`): kept with the map's own list | 6 | under 1 |

Smaller: the outlines above, the plants' key and the backdrop's extent read plain numbers and look a piece up once a run.

## Result (16 edits each, page slowed 2.5 times, median ms)

| order | before | after |
| --- | --- | --- |
| before first | 283 | 216 |
| after first | 274 | 214 |

About 23 % less. The profile's own totals swing with the machine: read the table above, not the sum of the parts.

**The same picture.** The trim and the collision boxes of all 90 maps are byte for byte what they were
(4acd04d88c4774c8adcd6ac4b4b8a470), and the tests that hold an edited view against a fresh one, and partial faces
against a full pass, pass unchanged.

Left, each 10 to 17 ms of the slowed edit: the ground under floors, the outlines above, the level's meshes, the edit's
region, the plants' key, the backdrop's extent, the city fronts' key.
