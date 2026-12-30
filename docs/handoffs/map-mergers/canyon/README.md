# The Canyon: plan and rough draft

From [Rockfall Canyon](../../../../maps/canyon.json) and [Coldwater Gulch](../../../../maps/coldwater_gulch.json). Both stay as they are. This is a plan to look at before anything is dressed; the draft is on no list. Format 82.

![Board and plan](plan.jpg)

## The plan

- **Valley:** 152 x 114 m of floor. The high cliff stands north, in the sun; the low one south.
- **Two bases**, Embers orange in the west, Tide blue in the east, mirrored. Garage open to the front, roof by an outside stair, eight starts in a closed room behind the garage with four ways out.
- **Vehicle loop:** 190 m, 8 m wide, round a grassy rise with rocks. The rise hides the bases from each other on the ground.
- **Two covered ways on foot**, base to base: a dry stream bed under the ledge (from Rockfall) in the north, broken walls and a watch tower in the south.
- **Ledge** 5 m up with a lookout, a ramp at each end.
- **Per base:** a jeep with a gun, a buggy, a tank. No aircraft (Coldwater has a fighter and speeders).
- **Modes:** Capture the Flag first, then Team Deathmatch, King of the Hill, Deathmatch.

**Turned a quarter.** First drawn with the bases south and north. Tried at 7:30, 12:00 and 15:30, the base facing north stayed dark each time. With the bases west and east both get the same light.

![The rough draft, High, noon](rough-draft.jpg)

The draft is bare on purpose, and still too dark for the board: the garage fronts are in half shade at noon and the ruins stone is nearly black. Light and lighter stone come first when it is dressed.

## Tried in the draft

| | The Canyon | Rockfall Canyon | Coldwater Gulch |
|---|---|---|---|
| First shot, Team Deathmatch, 12 bots | middle 10.0 s (8.5 to 12.2, 12 matches) | 7.5 to 8.9 s (3) | 11.7 to 17.2 s (3) |
| Longest open line | 145 m | 196 m | 306 m |
| Nine in ten open lines are under | 89 m | 89 m | 136 m |
| Draws, Low, three wide views | 118 / 81 / 74 | 101 / 81 / 70 | 189 / 166 / 163 |
| Triangles, Low, thousands | 378 / 218 / 206 | 396 / 274 / 246 | 630 / 452 / 437 |
| Draws, High | 150 / 136 / 117 | 161 / 145 / 128 | not finished in time |
| Triangles, High, thousands | 910 / 684 / 530 | 772 / 685 / 626 | not finished in time |

Draws and triangles were counted before the quarter turn. Each map has its own three views, so they compare only roughly.

- **Team Deathmatch:** those 12 matches of a minute, teams swapped for half: 171 downs, 83 to 88, nobody down in the first 10 s.
- **Capture the Flag:** two matches of 4 minutes, 157 downs, 83 to 74. Captures were not counted.
- **Vehicles:** each kind driven round the loop both ways with the driver's own controls, no damage, never stuck. Jeep 9 s, buggy 13 s, tank 17 to 18 s; 1.5 to 2.6 s from its place to the loop.
- **Into the starts:** no line from the loop, the rise or the other base. What is left (23 and 27 lines out of a fine grid) comes through the side doors: from beside the base, from the yard's corners (a tank parked in its own place comes within about 4 m of one such spot) and from the foot of the ledge.
- **Covered ways:** 28 and 29 s at a run. On average a walker is in view from 22 % of the loop; the longest stretch in view from more than a quarter of it is 6 m in the stream bed and 12 m in the ruins.

## Still weak

- Bots fight mostly on the open grass and the rise; the stream bed and the ruins together see about one down in sixteen in Team Deathmatch. They need a reason to go there (weapons, a hill).
- Bots get caught on the rise's rocks (136 of 230 stuck moments in those 12 minutes). The rocks need wider gaps.
- Two shrubs float; MapMaker's Settle button beds them.

## Questions

1. **Tanks:** keep one per base as on the board, or one in the middle to fight for? I would keep one each.
2. **Aircraft:** leave them out? I would; they would see over all the cover.

Files: [canyon.mts](canyon.mts) builds [rough-draft.json](rough-draft.json) through MapMaker's own commands.
