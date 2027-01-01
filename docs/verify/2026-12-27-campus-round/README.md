# St. Jasper's, steps 94 to 103: the round as a whole

27 December 2026, St. Jasper's helper session (lane A), for lane A's lead. Everything below was measured on the finished map unless it says otherwise.

| Step | What | Page |
|---|---|---|
| 94, 95 | the walk to the chapel; six trees on the green, Brennock's north door | [chapel walk](../2026-12-27-chapel-walk/README.md) |
| 96 | the recess beside Harlan Pryce's lounge closed | [dorm lounge](../2026-12-27-dorm-lounge/README.md) |
| 97 | the stone lookout on DeVarne's roof | [lookout](../2026-12-27-devarne-lookout/README.md) |
| 98 | the pool's shallow and deep end | [pool](../2026-12-27-pool-ends/README.md) |
| 99, 100 | three pairs of old paths joined; a trodden way over the green | [paths](../2026-12-27-joined-paths/README.md) |
| 101 | the open passage on the third floor | [passage](../2026-12-27-open-passage/README.md) |
| 102 | class photographs, honor roll, trophy case, name plates, cadets' things | [details](../2026-12-27-academy-details/README.md) |
| 103 | six look-outs for bots | [look-outs](../2026-12-27-upstairs-lookouts/README.md) |

## Budgets

| | Main's map (step 92) | Now | Limit |
|---|---|---|---|
| Solid blocks | 2,964 | 2,983 | 3,000 |
| Props | 1,481 | 1,491 | 1,500 |
| Kinds of prop | 120 | 120 | 120 |
| Lights | 225 | 225 | 256 |
| Paths | 58 | 61 | 64 |
| Tiles | 258 | 259 | 1,500 |

## Draws from the 41 starts, High

Nobody else on the map, twelve ways round from each start (492 views), main's own build and map beside this branch's, in turn, twice each:

| | Main | Now |
|---|---|---|
| Mean of all views | 363.3, 358.9 | 357.6, 356.3 |
| Dearest single view | 690, 683 | 654, 656 |
| Dearest start, mean of its views | 460.5, 451.6 | 434.5, 433.9 |

**The campus is about 1 % cheaper than main's, and its dearest view about 30 draws.**

Between the two builds three starts read more than 1 % dearer: `spawn_2925` +2.9 %, `spawn_2913` +1.8 %, `spawn_2909` +1.4 %. So I counted these and two more again, on one build, with the map after each step laid in:

| Start | Main's map | after 94 | 95 | 97 | 98 | Now | Now against main |
|---|---|---|---|---|---|---|---|
| `spawn_2925` | 316, 316 | 312 | 319 | 329, 321 | 330 | 318, 319 | +0.8 % |
| `spawn_2913` | 377, 376 | 377 | 376 | 376, 375 | 376 | 376, 376 | -0.1 % |
| `spawn_2909` | 362, 360 | 359 | 358 | 357, 361 | 361 | 361, 360 | -0.1 % |
| `spawn_2918` | 415, 416 | 413 | 412 | 412, 418 | 412 | 411, 413 | -0.8 % |
| `spawn_2908` | 356, 356 | 356 | 356 | 355, 355 | 355 | 356, 360 | +0.6 % |

**No start is more than 1 % dearer because of a step.** The one that moves at all is `spawn_2925`: up by 5 to 14 draws after step 97, the stone lookout, and back by the end. A single start swings by up to 10 draws between two counts.

## Checks

- **1,112 tests on the finished map:** setPiecesAcademy (87), zfight (212), facesUpdate (42), setPiecesCampus (76), navMemory (3) and 692 in the lighter files.
- **Browser flows** `editortools` and `editorux`: all checks pass.
- **Bots' ways:** all 1,888 are there. Against step 97's map none is more than 1 cm longer; through the open passage one is 2.2 m shorter. (What the walk and its trees changed against main is on [their page](../2026-12-27-chapel-walk/README.md).)
- **Starts:** all 41 free for the three body sizes. **Traps:** none.
- The map check has no new warning.

## Not tried

- A phone, a real graphics card, a match with players.
- Matches with bots on the finished map: the owner wants broad playtesting later.
