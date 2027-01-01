# Harlan Pryce's west door

27 December 2026, St. Jasper's helper session (lane A). Step 87 (SEED=245) on `wip/stj-rooms-20261226`, on top of [the planting](PLANTING.md). The owner, about 01:30 UTC, standing by the volleyball court and looking at the low wing: "this little add on to the building, not even sure why its here, can we just remove it in place of a more elegant exit/entrance to this building on this side of it".

**In short: the wing is gone, and where it stood the hall has a second front door that looks as if it had always been there. From the court and from the street it is the first thing one sees, and the way to it is the natural one to walk.**

- **The wall** closed by itself: string courses, buttresses and the red plinth are back as on the rest of the hall.
- **The door:** a round arch 3 m wide and 3.6 m high in the stair hall's wall, two oak leaves standing open inside, a fanlight over them. The school's crest hangs on the wall that shows through it.
- **The portal:** the hall's own rough stone, two piers on red feet, a heavy pale coping, an iron lantern under each foot of the gable. 1.23 m deep; its point at 4.67 m, under the sill of the window above.
- **The ground:** one broad low step, a cobbled forecourt that runs into the front's walk as one surface, beds with bushes and white flowers at both sides, two lamp posts with the school's banner, six stone steps between low walls, cobbles on to Fallow Street and a branch to the court.
- **Gone:** the wing with its two doors, its plank ceiling and its lamp, and three stones that covered the hall's buttresses beside it. Its building is no longer in the map's file.

## Two pieces with a new choice

Both come as they were first built unless somebody chooses otherwise, so no other place on any map changes.

| Piece | Its new choice | What it costs |
|---|---|---|
| Stair End Bay (3 floors) | "Lobby's end door": Single, or Double under an arch | 5 blocks and one more door leaf |
| Stone Portal | "Top": Cornice, or Gable; with the gable its "Foot" in pale stone or red sandstone | 17 blocks, 2 lanterns, 2 lights in place of 5 blocks and 2 lights |

## Counts

| Count | Before both steps | Now | Limit |
|---|---|---|---|
| Solid blocks | 2,943 | 2,964 | 3,000 |
| Props | 1,477 | 1,481 | 1,500 |
| Kinds of prop | 120 | 120 | 120 |
| Lights | 224 | 225 | 256 |
| Trees and plants | 984 | 1,137 | 4,000 |
| Draws (MapMaker's bar) | 133 | 133 | 136 |

## Checked

Planting and door together, on one map file.

| Check | Result |
|---|---|
| Walks between 21 places round the door, from the court and the street to the first floor, three body sizes, both ways | 2,520 of 2,520 |
| Bodies let loose for 60 s at random round it, 120 of each size | 360: nobody caught, asked 5,394 times |
| Starts | all three sizes can stand at all 41 and walk off; none moved |
| Bots' traps | 0 |
| Bots' ways | 1,888 of 1,888; 7 more than 5 m longer (most: 10.7 m), 25 more than 5 m shorter (most: 15.9 m); to a flag at most 7 m longer |
| Map check | OK, the three known remarks about the first buildings' own pieces |
| Bots at the wheel round the junction by the course, eight drives | buggy, hauler and speeder 7 of 8 each, as before. The eighth, from the north road to the west road, still fails: without the lead's newer driver a bot gives up when the walkers' way is too narrow for its car |
| Bots at the wheel from where the five vehicles stand to 14 places | 20 of 70 arrive within 30 s, before 19: the same and one more (the speeder to the pickup at (−110.5, −76)) |
| Draws on High in a still scene, twelve views | from 1 fewer to 15 more; the dearest start (`spawn_2911`) 516 to 520, by the volleyball court 436 to 439, the road beside the course 181 to 196. Triangles the same within 2 % |
| Unit tests | the two pieces' whole files (`setPiecesAcademy` 87, `setPiecesCampus` and five more 116) green. With main (540ab05ab) merged in and the content rebuilt: the 35 other files that read this map, among them `zfight` (212 tests), `facesUpdate` (42) and `rebed` (3), 820 tests in all, green; content check and types right |

## The start by the hall's front

`spawn_2898` stands 6 m from the hall's corner, and the wing hid it from the south-west. By walls and trunks alone it is now seen from 3,298 of 5,196 places outdoors within 90 m; before, from 2,865 of 5,176. So bushes stand against that view, behind the southern bed and down the bank, and some at the corner of the two walks beside it. With bushes hiding as well it is seen from 2,500 places, before from 2,864.

One more start is seen from more places by walls and trunks alone: `spawn_2900`, from 4,038 instead of 3,944; with bushes from 3,823 instead of 3,924. With bushes hiding, no start on the map is seen from more places than before.

**In real matches it is as safe as before.** Main's map and this one played the same 36 matches: King of the Hill, Capture the Flag and Team Deathmatch, 12 against 12 bots, 5 minutes, seeds 1 to 6, once with the default rules and once with nobody respawning beside a teammate, so that more lives begin on the starts. Counted are the lives begun there after the opening:

| | `spawn_2898`, before | now | The side's 11 other starts, before | now |
|---|---:|---:|---:|---:|
| Lives | 71 | 106 | 1,491 | 1,471 |
| Hit within 3 s | 0 | 1 | 23 | 25 |
| Hit within 5 s | 1 | 3 | 60 | 60 |
| Hit within 10 s | 2 (3 %) | 6 (6 %) | 169 (11 %) | 177 (12 %) |
| Dead within 10 s | 0 | 0 | 60 (4 %) | 55 (4 %) |

The first hits came from the east (3), the north-east (2) and the north (1), before from the east (2): **none from the south-west, where the wing stood.** 2 of 71 and 6 of 106 are too few to call a difference, and the start stays about half as dangerous as the others of its side. The game picks it more often now. No wall is needed there. (`start-lives.mts` in [the scripts' folder](../../map-briefs/st_johns/scripts/README.md).)

## Looked at

Seven places before and after, noon: [High](west-door-high.jpg), and one on [Low](two-wishes-low.jpg). How it came about: [three tops for the portal](draft-entrance-tops.jpg).

## Not tried

A phone, a real graphics card, the browser tests, people at the start by the hall's front (bots don't watch a start and wait).
