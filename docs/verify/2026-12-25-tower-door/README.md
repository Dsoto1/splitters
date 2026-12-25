# The Square Corner Tower's door: a round arch in place of steps

25 December 2026, campus session. A proposal for lane A, whose file it is (`content/setpieces/academy.json`): [request 44](../../map-briefs/st_johns/MAPMAKER_REQUESTS.md), `patches/tower-door.patch`. **Not on any branch that lands.**

![Today and with the patch](tower-door.jpg)

Pictures of the game itself (High, 15:00, a computer without a graphics card). The right-hand ones stand on the finished campus copy; the red boards at the left of the last row are Lantern Hall's own draft and have nothing to do with the door.

| | Today | With the patch |
|---|---|---|
| The head of the door | three steps a side, stones laid as steps | eight stones and a keystone in a round, wall behind them |
| Height under it, within half a metre of the middle | 2.60 m | 3.08 m |
| Height at the edges of the opening | 2.20 m | 2.64 m |
| Blocks of a tower | 63 | 64 |

The opening's width (2 m), the jambs, the walls and the ladder are as they were. The piece stands three times in the maps: twice on this campus (Aldergrove's corner, Brennock's west end) and once in the coverage map; the maps' files don't change.

**Checked** on the copy with every hall's list: 11 test files, 277 tests, none failed (the record of the maps' looks renewed first, two lines, as with every change of a piece: `node --experimental-transform-types --no-warnings tools/maps/paint-looks.ts --write`); no two faces of different colours lie in one plane (the whole map, 219,266 faces, 0); bots' floor 0 traps; bodies of three sizes between the lawn and the tower's floor, 360 of 360 walks arrive. High and Low looked at from outside, from under the arch and from inside past the ladder.

**What it leaves over:** the joints between the stones show as thin dark lines from close by, as at the broad porch. The palette's picture of the piece has to be drawn again (`pnpm content:rebuild`).
