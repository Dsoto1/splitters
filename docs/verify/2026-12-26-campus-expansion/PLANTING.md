# The planting round the obstacle course

27 December 2026, St. Jasper's helper session (lane A). Step 86 (SEED=244) on `wip/stj-rooms-20261226`, on top of [the gate](GATE.md). The owner, about 01:30 UTC: "where the obstacle course is moved, those trees look unnaturally placed and might be in the way, find better way to fix that and integrate the landscaping/bushes/trees etc".

**In short: nothing hangs over the course any more, the stiff rows are gone, and course, tower and lawn are planted as one place. Bots and players get everywhere they did before, and a bot at the wheel crosses the lawn as fast as before or faster.**

- **Gone:** the four road trees beside the beds and the old orchard's 20 maples in their 5 by 4 grid.
- **New:** 14 oaks and maples, from ×0.7 to ×1.15, in four loose groups with bushes under them: one between the tower and the footpath (round the maple and the two laurels that stood there), three between the footpath and the avenue. The third ends the long view from the chapel's door with a thicket.
- **Along the road:** 18 low bushes in broken groups, open where the plank wall, the ramp and the posts with the logs stand.
- **At the course:** bushes, grass and white flowers at the beds' ends and the tower's foot; trodden ways from the footpath to each half and to the tower's door.
- **Moved:** the next road oak 1.3 m east, so that its crown stays off the bed; the oak at the tower's back corner, whose crown went through the tower's wall, into the first group; a laurel that stood alone, to the tower's foot.

## Measured

| What | Before | Now |
|---|---|---|
| Nearest trunk to a bed | 0.45 m | 5.1 m |
| Tree crowns over a bed | 8 | 0 |
| The chapel's start (`spawn_2919`), places outdoors within 200 m that see it, bushes hiding too | 698 | 466 |
| The same by walls and trunks alone | 801 | 792 |

Trees and bushes have a limit of their own (1,137 of 4,000 with the west door's); props, kinds and blocks don't move. The checks on foot, by car, of the starts and of the draws are one set for both steps: [the west door's page](WEST-DOOR.md#checked).

**Two trees moved again after the first draft.** The oak from the tower's corner first stood by Fallow Street at (−187.4, 59.4). That is exactly the line a bot at the wheel takes from the west road over the lawn: the hauler no longer set off. Two more places close by failed too (the hauler or the buggy stood still), so the oak joined the first group, and that group moved 3 m south, off the line. Now all three vehicles take it: buggy 12.7 s (before 13.9), hauler 11.8 s (11.8), speeder 5.7 s (5.8).

**One small thing in MapMaker's step lists:** `path` takes `lay: false`, the pane's box "Lay into the ground" unticked, with its test and its line in the manual. Laid, a trodden way raised the ground over the bed's end.

## Looked at

Nine places before and after, 15:00: [High](planting-high.jpg), and one on [Low](two-wishes-low.jpg).

**The dark patch in the first sheet** (straight edges, on the lawn under the first group's big oak, seen from 118 m up) came from the picture tool; no player can see it. The engine splits the sun's shadows, 120 m of them, once, as shares of the camera's near and far planes. The game's cameras look 4,000 m far. The tool gave its camera 2,000 m, so every shadow box reached half as far as the light looked, and past about 70 m the edge of the last one was smeared over the ground. With the game's own 4,000 m the same picture is right (`page-camera.js`). All nine pairs were taken again that way, the first from 100 m, so that nothing in it lies past the shadows' end.
