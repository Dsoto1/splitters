# E07: does a moved set piece leave anything behind? St. Jasper's, 2026-12-22

The campus session, for lane B's lead. The memory comparison the audit still asks for: MapMaker with St. Jasper's Military Academy, and
three rounds of a small edit, a Test with 16 bots and Back to MapMaker. One run moves a set piece a cell and back, the other, as the
control, a prop a metre and back. Main's own build of the client (8ed2699c5; main 1b88e1e70 differs only in documents). Nothing changed.
On 23 December the same rounds on the performance session's repair (`wip/fix-moved-wall-keep` 9d875b094).

## In short

- **Repaired on 9d875b094:** 5 thrown-away nodes after every round, with the set piece as with the prop, where main left 96, 108 and 120
  (last part but one). The points below are main as it was.
- **In everything the page draws: no.** After every round both runs hold the same meshes, materials, geometries, textures, nodes and
  scene observers as the freshly opened map. Their script heap differs by 0.5 to 2 MB.
- **One count climbs, and only with the set piece: thrown-away wall meshes that stay in the script's memory.** 96, 108 and 120 after
  the three rounds; with the prop 15 every time. **It is the move that leaves them, not the Test:** exactly 12 a move, also without any
  Test (after 102 moves 1,224 more). They are the wall and floor meshes MapMaker draws anew around the piece, one for each finish.
- **What it weighs: little.** 9 KB a mesh, so about 0.1 MB a move; no geometry and nothing on the graphics card. A hundred moves of the
  piece added 16 MB to the heap, about 11 of them these meshes. A hundred moves of the prop added nothing.
- **What holds them: the list of which finish each mesh wears** (`styleOf`, `packages/client/src/mapMeshes.ts:439`). `patchBoxes` and
  `buildBoxes` throw the old mesh away without taking it off that list. Taken off by hand in the running page after 60 moves, 736 of
  them became 6, and the heap fell from 403.5 to 396.8 MB. The repair does just that in the six places where such a mesh is thrown away.
- **Two things grow in both runs, so the edit doesn't cause them:** eight small pictures on the graphics card after the round that was
  left before its warm-up had ended (LEFT-EARLY-TEXTURES, known), and one picture a round that has left the card but is still held
  in the script's memory (1, 2, 3).

## Back in MapMaker, round by round

Each cell: set piece | prop. The map just opened, before any edit, in the first column.

| | Map open | Round 1 | Round 2 (cold) | Round 3 |
|---|---:|---:|---:|---:|
| Meshes | 4,374 \| 4,374 | 4,374 \| 4,374 | 4,374 \| 4,374 | 4,374 \| 4,374 |
| Materials | 385 \| 385 | 385 \| 385 | 385 \| 385 | 385 \| 385 |
| Geometries | 3,341 \| 3,341 | 3,341 \| 3,341 | 3,341 \| 3,341 | 3,341 \| 3,341 |
| Textures | 134 \| 134 | 134 \| 134 | 134 \| 134 | 134 \| 134 |
| On the graphics card | 176 \| 176 | 176 \| 176 | 184 \| 184 | 184 \| 184 |
| On the graphics card, MB | 250.9 \| 250.9 | 250.9 \| 250.9 | 251.5 \| 251.5 | 251.5 \| 251.5 |
| Nodes | 6,999 \| 6,999 | 6,999 \| 6,999 | 6,999 \| 6,999 | 6,999 \| 6,999 |
| Scene observers | 185 \| 185 | 185 \| 185 | 185 \| 185 | 185 \| 185 |
| Listeners | 8,139 \| 8,139 | 8,143 \| 8,143 | 8,290 \| 8,288 | 8,143 \| 8,143 |
| Elements of the page (DOM nodes) | 35,406 \| 35,406 | 35,514 \| 35,528 | 36,466 \| 36,480 | 35,515 \| 35,529 |
| Script heap, MB | 390.7 \| 391.6 | 474.1 \| 473.6 | 541.4 \| 539.4 | 480.9 \| 479.8 |
| **Thrown-away nodes still in the heap** | 16 \| 16 | **96** \| 15 | **108** \| 15 | **120** \| 15 |
| Pictures off the card still in the heap | 0 \| 0 | 1 \| 1 | 2 \| 2 | 3 \| 3 |

Round 1 is the lead's own first round again (client 30438cd66), count for count.

**Round 1's 80:** the probe first looks for a piece with room beside it, and moves and takes back each one it tries, here three. After
that it is 12 a round. The piece is `setpiece_184pwv0rae`, an Admin Bay; the prop is the cannon on the drill field.

**Rounds 1 and 3 compare with each other.** The probe doesn't wait for a match's warm-up (`PROBE_COLD=1`), and only round 2 was left
before it had ended. Its heap, listeners and page elements are higher in both runs and back down after round 3. From round 1 to round 3
the heap grew by 6.8 MB with the piece and 6.2 MB with the prop.

## The moves alone, without a Test

| | Thrown-away nodes in the heap | Script heap |
|---|---:|---:|
| Map open | 16 | 392.9 MB |
| Set piece moved twice | 40 | 396.3 MB |
| and a hundred times more | 1,240 | 412.5 MB |
| Prop moved twice | 1,240 | 412.3 MB |
| and a hundred times more | 1,240 | 407.7 MB |

In a second page, 60 moves: 736 in the heap, 730 of them on the two `styleOf` lists (370 of the level being edited, 360 of the levels
drawn faint). Off the lists: 6, and 6.7 MB less, so 9 KB each.

## With the repair

The client built from `wip/fix-moved-wall-keep` 9d875b094 as it is (from main 1b88e1e70), the same rounds with the same settings.

| Thrown-away nodes still in the heap, set piece \| prop | Map open | Round 1 | Round 2 (cold) | Round 3 |
|---|---:|---:|---:|---:|
| Main | 16 \| 16 | **96** \| 15 | **108** \| 15 | **120** \| 15 |
| With the repair | 6 \| 6 | **5** \| 5 | **5** \| 5 | **5** \| 5 |
| Script heap with the repair, MB | 391.7 \| 391.1 | 472.2 \| 470.4 | 538.4 \| 537.8 | 480.1 \| 478.5 |

- **Everything the page draws is as in the first table,** number for number: meshes, materials, geometries, textures, nodes, scene
  observers and what is on the graphics card. The heap still grows by about 8 MB from round 1 to round 3, in both runs, so that isn't
  these meshes. Once, after the cold round 2 with the piece, the match's own scene was still in the heap; after round 3 it was gone.
- **What the 15 were:** ten walls and ground meshes of the blank map MapMaker starts with, thrown away as the campus opened (gone now),
  and five empty roots of loaded models, which stay.
- **Undo, redo and delete, which the unit test doesn't take:** 6 thrown-away nodes when the map is open, and 6 again after every step:
  ten moves, their undo, their redo, their undo again, the piece deleted, brought back, deleted again and brought back again. None of
  them on a `styleOf` list. The heap stayed between 397.2 and 397.8 MB.
- **A ground paint stroke gains more than a move.** One of 100 frames (a little over three seconds) leaves 2 nodes with the repair, and
  no more after a second one; thrown away main's way in the same page it left 256 on the lists, about 2 MB.
- **Changing maps leaves about 650 nodes of the map before, once, not again with every map:** 646, 648 and 650 with a blank map open
  after the campus, three times over, and 9 while the campus is open again. None of them is on the lists, so they are another matter; what
  holds them wasn't looked for.
- A test of the campus session's own (ten moves, a style, a theme, a level, painted ground, a turned ghost, another map) is red on main
  and green on 9d875b094. It catches nothing that `packages/client/test/mapStylerHeld.test.ts` doesn't, so it isn't kept.

## How, and what it doesn't say

- `tools/perf/memory-probe.mjs` as on main, with `PROBE_ROUNDS=3 PROBE_MATCHES=0 PROBE_TEST_S=4 PROBE_BOTS=16 PROBE_COLD=1` and
  `PROBE_EDIT=piece` or `prop`; both runs side by side, 22:56 to 23:15 UTC, and with the repair 00:17 to 00:36 UTC on 23 December. The
  moves alone, undo, redo, delete, the paint stroke and the change of maps: small scripts of their own that aren't kept.
- Software drawing, no graphics card, four processors: the counts hold, times and frame rates say nothing.
- One map, one set piece, three rounds. Another piece should leave as many meshes a move as there are finishes in
  the ground squares it touches; that wasn't counted.
- **For the tool's owner:** its counts "elements" and "audioNodes" come back empty once a map is open. Among the things they count are the
  browser's own kinds (such as `HTMLElement.prototype`), and asking one of those whether it is in the page throws. With the 50 kinds
  left out: 5,460 elements, 29 of them not in the page.
