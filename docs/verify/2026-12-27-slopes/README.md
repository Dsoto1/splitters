# On a slope, things stay together and on the ground (27 December 2026)

Lane A, Helper 3, on `wip/fixes-20261226-campaign`: 4fae106e8 (moved, turned, mirrored, duplicated, pasted), 2fbdd03cc (a building
that goes up or down), 77df5f1ae (ladders behind a rail). No map file changed, no format number, nothing on the server.

**The fault, found while Repeat was built.** On a map with ground only a prop near the ground was put down again where it
landed. All else kept the height it had, in the hill or in the air: the crate on a table, a lamp post's light, a sign on a hut,
pickups and player starts, and every prop of a copy, a paste or a group turned round.

## Pictures

1. A little camp at the foot of a hill, all eight things picked.

   ![Before](1-before.jpg)
2. Dragged up the hill with the mouse, before the repair: the crate is inside the bale, the light at the lamp post's foot, the
   start 2.5 m and the pickup 1.9 m under the ground, and the list has six warnings.

   ![Dragged, before the repair](2-dragged-old.jpg)
3. The same drag now.

   ![Dragged, after the repair](3-dragged-new.jpg)

## Checked

| What | Result |
|---|---|
| Thirteen tests (`moveOnSlopes.test.ts`): moved, turned, flipped, mirrored, half the map mirrored, duplicated, pasted here and on another map, a house with its furniture | twelve red on the old rule, all right now |
| All maps with ground: 600 clusters of things moved 10 m | all 110 things that stand on, hang on or light another stay with it (91 before); no slower: 1,728 things at once in 130 ms |
| A list of steps recorded for the gym | showed that a pickup must keep its 30 cm over the floor; mended |
| Six MapMaker flows on the built game: `editor` 79, `editorground` 101, `editorfree` 62, `editorpieces` 88, `editorstructure` 84, `editorbuild` 79 checks | all right |
| 144 test files round it, 2,627 tests; types; content check | right |
| Ladders behind a rail: a body walked at all 153 ladders of our maps in the game's own simulation | the check names exactly the 18 a rail bars: Express Lobby 10, Norman Shores 6, Iron Maw 2 |

**As it was, and not touched:** the sculpting brushes leave things outdoors where they are (Smooth all and Fit ground take them
along). Settle brings up what lies at most 1.5 m under the ground.

**Not tried:** a real graphics card, a phone or tablet.
