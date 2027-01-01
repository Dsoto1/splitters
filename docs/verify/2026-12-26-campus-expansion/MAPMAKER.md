# St. Jasper's in MapMaker: four jobs on the map as it would land

27 December 2026, St. Jasper's helper session (lane A). Tried on `wip/stj-grounds-20261226`, the map with steps 86 to 93, in the browser (the landing on `wip/stj-rooms-20261226` is the same map without step 93, the two cannons), through MapMaker's own clicks and keys (the three tiles of the third job were set down by its own command, not by hand). A copy each time; nothing of it is saved in the map.

**In short:** all four work, each comes back with undo, forward with redo, and is still there after the page is loaded again. What is compared is the map's whole text, only without the stamp a save writes (date, version), not the look.

| Job | What was done | Undo | After a reload |
|---|---|---|---|
| Place a path | Paths, three clicks on the lawn west of the chapel: a dirt trail of three points, 3 m wide | two steps, then the map is as it was, to the letter | the path is there |
| Make unique | the Cottage doubled with Ctrl+D, then "Make unique" on the copy's card: it becomes "Cottage 2", its own structure; nothing looks different | one step, both are linked again | still its own |
| A hidden floor | a street, a frozen lake and a room set down: the lake's card has no Floor row (nobody sees that floor), the room's has one | three steps, the map as it was | the three are there |
| Paint across the map | Paint, "Apply to: Every surface with this finish", one click on the low wall at the chapel's front with Old Brick in hand | one step for all 635 surfaces | still brick |

Before the click the panel says what it will do ("Click paints Old Brick on every surface of the map with this finish: Collegiate Rubble (#fffaed)"), after it what it did ("Collegiate Rubble (#fffaed) is now Old Brick: 635 surfaces changed"). A wall in a colour of its own is another finish and stays. No errors in the page.

[Pictures](mapmaker-jobs.jpg), opened and looked at. (The brush was given Old Brick by command, so the panel in the last row still shows the brick picked before it, Red Brick.) One small thing of MapMaker's own, not of this map: where a lawn is uneven, the ground shows through the green sheen of the level grid round the pointer, in brown patches. The lawn itself is clean.
