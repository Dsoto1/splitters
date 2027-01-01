# The open passage on the third floor, DeVarne to Wexcombe

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead. Step 101. The owner's words, 20:18 UTC (GPT's MASTER.md, "DeVarne to Wexcombe"): "use MapMaker to replace the single oak door and frame in the white wall on the third-floor stair landing with a clear opening matching the one immediately beyond it. Align the two openings. No door leaves."

![Before and after](sheet-passage.jpg)

- **The opening is 6 m wide and 2.6 m high,** white, between two short wall ends: the same as the one beyond it, and in line with it (both from x 45 to 51).
- **No door, no frame.** The double doors on the second floor and the ground-floor lounge are as they were.
- **It is a choice of the piece:** Stair End Bay (3 floors), "Top-floor door", now also "Open passage". So it can be set back in MapMaker with one click.

| | Before | After | Limit |
|---|---|---|---|
| Solid blocks | 2,980 | 2,983 | 3,000 |
| Props | 1,487 | 1,486 | 1,500 |

Checks: every body size walks through its middle and both sides (stairLobbyDoor.test.ts). All 1,888 ways of the bots are kept, none longer, one 2.2 m shorter at most. The 41 starts are free, no traps.

The step: [steps-101-open-passage.json](../../map-briefs/st_johns/steps-101-open-passage.json), SEED=264.
